import { BitmapText, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { AdvancedBloomFilter, ShockwaveFilter } from 'pixi-filters';
import gsap from 'gsap';
import { DATA } from '../sim/data.js';
import { MATH_UTILS } from '../sim/math.js';
import { T, SIN, TOWER_DIRS, FOE_DIRS, TOWER_SCALE, groundAngle, headingFrame, turn } from './assets.js';
import { Particles } from './particles.js';

const COLOR = { rail: 0x2dffc8, ice: 0x5dc8ff, sniper: 0xffd052, nova: 0xff6a3c, missile: 0xffa040, trap: 0x7fd8ff, drone: 0x6dffe0, overload: 0xffe04a, pulse: 0x8fb4ff };
const FOE = {
  drone: { lift: 9, bob: 2.4, tint: 0xff7a30, hp: 26, shadow: 30, lane: 9 },
  shield: { lift: 10, bob: 1.6, tint: 0xff4a3a, hp: 30, shadow: 34, lane: 7 },
  tank: { lift: 6, bob: 0, tint: 0xff9a4a, hp: 40, shadow: 58, lane: 3 },
  ghost: { lift: 11, bob: 3.4, tint: 0xc85aff, hp: 32, shadow: 40, lane: 8 },
  boss: { lift: 16, bob: 2.2, tint: 0xff3a4c, hp: 0, shadow: 120, lane: 0, half: 50, jets: 11, bubble: 190 },
  splitter: { lift: 9, bob: 2.2, tint: 0xffc23a, hp: 34, shadow: 46, lane: 6 },
  colossus: { lift: 18, bob: 1.6, tint: 0xff3a4c, hp: 0, shadow: 176, lane: 0, half: 64, jets: 14, bubble: 250 }
};
// Cor do planeta ao fundo: muda a luz do lugar sem trocar a imagem.
const PLANET = { 1: 0x8696a4, 2: 0xa9917c, 3: 0xbda36e, 4: 0x7f97b4, 5: 0xa07ca8, 6: 0x74ac92, 7: 0x8a94c0, 8: 0x7387c8, 9: 0xb87c70, 10: 0x6ca0d4 };
const MUZZLE = { rail: 38, ice: 23, sniper: 46, nova: 20 };
const MUZZLE_H = { rail: 14, ice: 13, sniper: 15, nova: 20 };
const SHIELD = { blue: 0x5dc8ff, gold: 0xf0c040, red: 0xff3344 };
const SLOT_SCALE_Y = SIN;
const rand = (a, b) => a + Math.random() * (b - a);

export class Battlefield {
  constructor(app) {
    this.app = app;
    this.opts = { shake: true, damageNumbers: true, bloom: true };
    this.trauma = 0;
    this.time = 0;
    this.on = true;
    this.focus = { x: 640, y: 360, zoom: 1 };
    this.pointer = { x: 0, y: 0 };
    this.ghost = { type: null, slot: -1, aim: null };

    const layer = (parent, props = {}) => parent.addChild(Object.assign(new Container(), props));
    this.root = layer(app.stage);
    this.space = this.root.addChild(new Sprite({ texture: T.space, anchor: 0.5 }));
    this.planet = this.root.addChild(new Sprite({ texture: T.planet, anchor: 0.5, tint: 0x8696a4 }));
    this.cam = layer(this.root);
    this.sector = this.cam.addChild(new Sprite({ texture: T.sector, scale: 0.5, x: 640 - 960, y: 360 - 480 }));
    this.ground = layer(this.cam);
    this.flow = layer(this.ground);
    this.decals = layer(this.ground);
    this.rings = this.ground.addChild(new Graphics());
    this.slots = layer(this.ground);
    this.zones = layer(this.ground);
    this.shadows = layer(this.ground);
    this.groundLight = layer(this.ground, { blendMode: 'add' });
    this.units = layer(this.cam, { sortableChildren: true });
    this.smoke = new Particles(700, T.fx.soft, 'normal');
    this.cam.addChild(this.smoke.view);
    this.gate = this.cam.addChild(new Sprite({ texture: T.gate, anchor: 0.5, scale: 0.5 }));
    this.shots = layer(this.cam);
    this.glow = new Particles(2200, T.fx.soft, 'add');
    this.cam.addChild(this.glow.view);
    this.texts = layer(this.cam);
    this.reticle = this.cam.addChild(new Graphics());

    this.bloom = new AdvancedBloomFilter({ threshold: 0.72, bloomScale: 0.42, brightness: 1, blur: 5, quality: 4 });
    this.shock = new ShockwaveFilter({ amplitude: 16, wavelength: 90, speed: 620, brightness: 1.06, radius: 260 });
    this.shockOn = false;
    this.makePools();
    this.applyFilters();
  }

  makePools() {
    this.textPool = Array.from({ length: 60 }, () => {
      const t = new BitmapText({ text: '', anchor: 0.5, visible: false, style: { fontFamily: 'NexusNumbers', fontSize: 16 } });
      this.texts.addChild(t);
      return { t, life: 0 };
    });
    this.textNext = 0;
    this.decalPool = Array.from({ length: 24 }, () => {
      const s = this.decals.addChild(new Sprite({ texture: T.fx.scorch, anchor: 0.5, tint: 0x05070c, alpha: 0 }));
      return { s, life: 0 };
    });
    this.decalNext = 0;
    this.lightPool = Array.from({ length: 36 }, () => {
      const s = this.groundLight.addChild(new Sprite({ texture: T.fx.soft, anchor: 0.5, alpha: 0, blendMode: 'add' }));
      return { s, life: 0, max: 1, power: 0 };
    });
    this.lightNext = 0;
    this.chevrons = Array.from({ length: 26 }, () => this.flow.addChild(new Sprite({ texture: T.fx.chevron, anchor: 0.5, blendMode: 'add', scale: 0.13 })));
  }

  applyFilters() {
    const f = [];
    if (this.opts.bloom) f.push(this.bloom);
    if (this.shockOn) f.push(this.shock);
    this.cam.filters = f;
    this.root.filterArea = this.app.screen;
  }

  setWorld(world) {
    this.world = world;
    this.sector.texture = T.sector;
    this.planet.tint = PLANET[world.map.id];
    for (const l of [this.units, this.shadows, this.slots, this.shots, this.zones]) l.removeChildren().forEach(c => c.destroy({ children: true }));
    this.glow.clear(); this.smoke.clear();
    this.decalPool.forEach(d => { d.life = 0; d.s.alpha = 0; });
    this.textPool.forEach(t => { t.life = 0; t.t.visible = false; });
    this.towerViews = new Map(); this.foeViews = new Map(); this.shotViews = new Map(); this.zoneViews = new Map(); this.wingViews = new Map(); this.missiles = [];
    this.ghost = { type: null, slot: -1, aim: null };

    const path = world.map.path, core = path.at(-1);
    this.core = core;
    this.gate.position.set(path[0].x + 6, path[0].y - 15);
    const c = this.units.addChild(new Container());
    c.position.set(core.x, core.y); c.zIndex = core.y;
    c.addChild(new Sprite({ texture: T.coreRing, anchor: 0.5, scale: 0.5, y: -7 }));
    this.crystal = c.addChild(new Sprite({ texture: T.crystal[0], anchor: 0.5, scale: 0.5, y: -15 }));

    this.slotViews = world.map.slots.map(s => {
      const v = this.slots.addChild(new Container());
      v.position.set(s.x, s.y);
      const ring = v.addChild(new Sprite({ texture: T.fx.ring, anchor: 0.5, tint: COLOR.rail, blendMode: 'add' }));
      const plus = v.addChild(new Graphics().rect(-7, -1.2, 14, 2.4).rect(-1.2, -7, 2.4, 14).fill(0xffffff));
      ring.scale.set(0.5, 0.5 * SLOT_SCALE_Y);
      plus.scale.y = SLOT_SCALE_Y;
      return { v, ring, plus, hover: 0 };
    });
    this.ghostView = this.units.addChild(new Container());
    this.ghostView.addChild(new Sprite({ anchor: 0.5, scale: 0.5, y: -3 }), new Sprite({ anchor: 0.5, scale: TOWER_SCALE, y: -9 }));
    this.ghostView.alpha = 0.75;
    this.ghostView.visible = false;
    world.towers.forEach(t => this.addTower(t));
  }

  // Liga ou desliga a batalha; o espaço continua ao fundo.
  showScene(on) { this.on = on; this.cam.visible = on; }
  idle(dt) {
    this.time += dt;
    const { width: W, height: H } = this.app.screen, px = this.pointer.x / W - 0.5, py = this.pointer.y / H - 0.5;
    this.space.position.set(W / 2 - px * 14, H / 2 - py * 10);
    this.planet.position.set(W * 0.44 - px * 30 + Math.sin(this.time * 0.02) * 18, H * 0.98 - py * 22);
    this.planet.rotation = this.time * 0.0035;
  }

  // ── Câmera ───────────────────────────────────────────────────────────────
  layout(insets) {
    this.insets = insets;
    const { width: W, height: H } = this.app.screen;
    const ys = [...this.world.map.path, ...this.world.map.slots].map(p => p.y);
    const top = Math.min(...ys) - 110, bottom = Math.max(...ys) + 100;
    const freeH = H - insets.top - insets.bottom;
    const xs = this.world.map.path.map(p => p.x), left = Math.min(...xs) - 46, right = Math.max(...xs) + 92, span = right - left;
    this.fit = Math.min(W / span, Math.max(freeH, 160) / (bottom - top));
    // Em tela larga a cena precisa cobrir as bordas do cenário pintado.
    this.fit = Math.min(Math.max(this.fit, W / 1900, H / 950), Math.max(W / span, H / 950));
    this.home = { x: (left + right) / 2, y: (top + bottom) / 2, sy: insets.top + freeH / 2 };
    const cover = Math.max(W / 1920, H / 1080) * 1.12;
    this.space.scale.set(cover);
    this.planet.scale.set(cover * 0.9);
  }

  toWorld(x, y) { return { x: (x - this.cam.x) / this.cam.scale.x, y: (y - this.cam.y) / this.cam.scale.y }; }
  toScreen(x, y) { return { x: x * this.cam.scale.x + this.cam.x, y: y * this.cam.scale.y + this.cam.y }; }
  get scale() { return this.cam.scale.x; }
  shake(n) { this.trauma = Math.min(1, this.trauma + n); }

  look(x, y, zoom, hold = 1.3) {
    gsap.killTweensOf(this.focus);
    gsap.timeline().to(this.focus, { x, y, zoom, duration: 0.7, ease: 'power3.inOut' })
      .to(this.focus, { x: this.home.x, y: this.home.y, zoom: 1, duration: 0.9, ease: 'power2.inOut' }, `+=${hold}`);
  }

  updateCamera(dt) {
    const { width: W, height: H } = this.app.screen, f = this.focus;
    if (f.zoom === 1 && !gsap.isTweening(f)) { f.x = this.home.x; f.y = this.home.y; }
    const s = this.fit * f.zoom;
    // Nunca mostra além da borda do cenário pintado.
    const clamp = (v, half, a, b) => (b - a < half * 2 ? (a + b) / 2 : MATH_UTILS.clamp(v, a + half, b - half));
    const fx = clamp(f.x, W / 2 / s + 16, -320, 1600), fy = f.zoom === 1 ? f.y : clamp(f.y, H / 2 / s + 12, -120, 840);
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const k = this.opts.shake ? this.trauma ** 2 * 15 : 0, t = this.time * 38;
    const sx = Math.sin(t * 1.1) * k + Math.sin(t * 2.3) * k * 0.4, sy = Math.cos(t * 1.4) * k + Math.sin(t * 2.9) * k * 0.4;
    const px = (this.pointer.x / W - 0.5), py = (this.pointer.y / H - 0.5);
    this.cam.scale.set(s);
    this.cam.position.set(W / 2 - fx * s + sx - px * 7, this.home.sy - fy * s + sy - py * 5);
    const drift = Math.sin(this.time * 0.02) * 18;
    this.space.position.set(W / 2 - px * 14, H / 2 - py * 10);
    this.planet.position.set(W * 0.44 - px * 30 + drift + sx * 0.2 - (fx - this.home.x) * 0.12, H * 0.98 - py * 22 + sy * 0.2);
    this.planet.rotation = this.time * 0.0035;
  }

  // Efeito agendado que some junto com a partida.
  later(t, fn) {
    const w = this.world;
    gsap.delayedCall(t, () => { if (this.world === w) fn(); });
  }

  // ── Efeitos básicos ──────────────────────────────────────────────────────
  light(x, y, size, tint, power = 0.8, life = 0.25) {
    const l = this.lightPool[this.lightNext];
    this.lightNext = (this.lightNext + 1) % this.lightPool.length;
    l.life = l.max = life; l.power = power;
    l.s.position.set(x, y); l.s.tint = tint;
    l.s.scale.set(size / 64, size / 64 * SIN);
  }

  scorch(x, y, size, life = 7) {
    const d = this.decalPool[this.decalNext];
    this.decalNext = (this.decalNext + 1) % this.decalPool.length;
    d.life = life; d.s.position.set(x, y); d.s.rotation = Math.random() * 6;
    d.s.scale.set(size / 64, size / 64 * SIN);
  }

  text(str, x, y, { size = 15, tint = 0xffffff, rise = 34, life = 0.9, pop = 1 } = {}) {
    const q = this.textPool[this.textNext];
    this.textNext = (this.textNext + 1) % this.textPool.length;
    Object.assign(q, { life, max: life, rise, pop, base: size / 16 });
    q.t.text = str; q.t.tint = tint; q.t.position.set(x, y); q.t.visible = true;
  }

  sparks(x, y, n, tint, { speed = 160, size = 13, life = 0.4, dir = null, spread = 6.28, grav = 160 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = dir === null ? Math.random() * 6.28 : dir + rand(-spread / 2, spread / 2), v = speed * rand(0.3, 1);
      this.glow.emit(T.fx.streak, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.85, rot: a, life: life * rand(0.5, 1), size: size * rand(0.7, 1.6), end: 3, drag: 3, grav, tint });
    }
  }

  burst(x, y, r, tint, { hot = 0xfff0c8, smoke = 1, ring = true } = {}) {
    const g = this.glow, fx = T.fx;
    g.emit(fx.soft, x, y, { size: r * 2.6, end: r * 1.6, life: 0.16, tint: hot, alpha: 0.9, keep: true });
    g.emit(fx.flare, x, y, { size: r * 2.6, end: r * 1.2, life: 0.16, tint: 0xffffff, keep: true });
    if (ring) g.emit(fx.ring, x, y, { size: r * 0.5, end: r * 2.3, h: SIN, life: 0.42, tint, alpha: 0.95, keep: true });
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.28, d = rand(0, r * 0.75);
      g.emit(fx.smoke, x + Math.cos(a) * d, y + Math.sin(a) * d * SIN, { vx: Math.cos(a) * r * 1.4, vy: Math.sin(a) * r * 1.1 - 14, drag: 4, size: r * rand(0.3, 0.6), end: r * rand(0.7, 1.4), life: rand(0.25, 0.65), tint: i % 4 ? tint : hot, rot: a, spin: rand(-2, 2), alpha: 0.6 });
    }
    for (let i = 0; i < 7 * smoke; i++) {
      const a = Math.random() * 6.28;
      this.smoke.emit(fx.smoke, x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.25, { delay: 0.06, vx: Math.cos(a) * r * 0.5, vy: Math.sin(a) * r * 0.35 - 20, drag: 1.6, size: r * 0.6, end: r * 1.7, life: rand(0.7, 1.5), tint: 0x1b2230, alpha: 0.5, rot: a, spin: rand(-0.7, 0.7), fadeIn: 0.15 });
    }
    this.sparks(x, y, 6 + r * 0.22, hot, { speed: r * 6, life: 0.5 });
    this.light(x, y, r * 3.2, tint, 1, 0.45);
  }

  debris(x, y, n, tint, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = rand(50, 190) * power;
      this.smoke.emit(T.fx.shard, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 70 * power, grav: 330, drag: 0.8, size: rand(5, 13) * Math.sqrt(power), end: 3, life: rand(0.5, 1.1), tint: i % 3 ? tint : 0x4a5266, rot: a, spin: rand(-14, 14), pow: 0.5 });
    }
  }

  shockwave(x, y, power = 1) {
    if (!this.opts.bloom) return;
    const p = this.toScreen(x, y);
    this.shock.center = { x: p.x, y: p.y };
    this.shock.amplitude = 15 * power * this.scale;
    this.shock.radius = 270 * power * this.scale;
    this.shock.speed = 640 * this.scale;
    this.shock.wavelength = 80 * this.scale;
    this.shock.time = 0;
    if (!this.shockOn) { this.shockOn = true; this.applyFilters(); }
  }

  // ── Torres ───────────────────────────────────────────────────────────────
  addTower(t, fresh = false) {
    const v = this.units.addChild(new Container());
    v.zIndex = t.y;
    const base = v.addChild(new Sprite({ texture: T.bases[t.type], anchor: 0.5, scale: 0.5, y: -3 }));
    const head = v.addChild(new Sprite({ anchor: 0.5, scale: TOWER_SCALE }));
    const flash = v.addChild(new Sprite({ anchor: 0.5, scale: TOWER_SCALE, blendMode: 'add', alpha: 0 }));
    const o = { v, base, head, flash, angle: t.x < 640 ? -0.4 : -2.6, recoil: 0, drop: 0, white: 0, seed: Math.random() * 9 };
    this.towerViews.set(t, o);
    v.position.set(t.x, t.y);
    if (fresh) {
      o.drop = 70; o.white = 1; v.alpha = 0;
      gsap.to(v, { alpha: 1, duration: 0.12 });
      gsap.to(o, { drop: 0, duration: 0.32, ease: 'power3.in', onComplete: () => {
        this.glow.emit(T.fx.ring, t.x, t.y, { size: 30, end: 130, h: SIN, life: 0.45, tint: COLOR[t.type] });
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; this.smoke.emit(T.fx.smoke, t.x + Math.cos(a) * 24, t.y + Math.sin(a) * 19, { vx: Math.cos(a) * 70, vy: Math.sin(a) * 50, drag: 3, size: 16, end: 40, life: 0.6, tint: 0x5b6880, alpha: 0.4 }); }
        this.light(t.x, t.y, 110, COLOR[t.type], 1, 0.5);
        this.shake(0.16);
      } });
      gsap.to(o, { white: 0, duration: 0.6 });
    }
    return o;
  }

  muzzle(t, angle) {
    const L = MUZZLE[t.type] * (t.type === 'sniper' ? 1 + t.tier * 0.12 : 1);
    return { x: t.x + Math.cos(angle) * L, y: t.y + Math.sin(angle) * L * SIN - MUZZLE_H[t.type] };
  }

  updateTowers(dt) {
    for (const [t, o] of this.towerViews) {
      if (!this.world.towers.includes(t)) {
        this.towerViews.delete(t);
        gsap.to(o.v, { alpha: 0, duration: 0.2, onComplete: () => o.v.destroy({ children: true }) });
        continue;
      }
      if (t.target && !t.target.dead) {
        const lead = this.world.leadPoint(t, t.target);
        o.angle = turn(o.angle, groundAngle(lead.x - t.x, lead.y - t.y), 1 - Math.exp(-dt * 16));
      } else {
        o.angle += Math.sin(this.time * 0.6 + o.seed) * dt * 0.22;
      }
      const { index, rest } = headingFrame(o.angle, TOWER_DIRS);
      o.recoil *= Math.exp(-dt * 12);
      const tex = T.towers[t.type][t.tier][index], rx = -Math.cos(o.angle) * o.recoil, ry = -Math.sin(o.angle) * o.recoil * SIN;
      for (const s of [o.head, o.flash]) { s.texture = tex; s.rotation = rest * 0.9; s.position.set(rx, -9.4 + ry - o.drop); }
      o.base.y = -3 - o.drop;
      o.flash.alpha = o.white;
    }
  }

  // ── Inimigos ─────────────────────────────────────────────────────────────
  addFoe(e) {
    const c = FOE[e.type], v = this.units.addChild(new Container());
    const body = v.addChild(new Sprite({ anchor: 0.5, scale: 0.5 }));
    const flash = v.addChild(new Sprite({ anchor: 0.5, scale: 0.5, blendMode: 'add', alpha: 0 }));
    const shield = v.addChild(new Sprite({ texture: T.fx.bubble, anchor: 0.5, blendMode: 'add', visible: false }));
    const back = v.addChild(new Sprite({ texture: Texture.WHITE, tint: 0x05080f, alpha: 0.8, visible: false }));
    const bar = v.addChild(new Sprite({ texture: Texture.WHITE, tint: 0xffffff, visible: false }));
    const shadow = this.shadows.addChild(new Sprite({ texture: T.fx.scorch, anchor: 0.5, tint: 0, alpha: 0.75 }));
    shadow.scale.set(c.shadow / 86, c.shadow / 86 * SIN);
    const o = { v, body, flash, shield, back, bar, shadow, c, angle: null, seed: Math.random() * 9, lane: rand(-c.lane, c.lane), white: 0, shieldHit: 0, trail: 0, hpShown: 1 };
    this.foeViews.set(e, o);
    return o;
  }

  foePoint(e) {
    const o = this.foeViews.get(e);
    return o && o.x !== undefined ? { x: o.x, y: o.y - o.c.lift } : { x: e.x, y: e.y - 10 };
  }

  updateFoes(dt) {
    const w = this.world;
    for (const e of w.enemies) {
      const o = this.foeViews.get(e) || this.addFoe(e), c = o.c;
      const p = e.positionIn(w.acc), ahead = e.positionIn(w.acc + 0.12);
      const dx = ahead.x - p.x, dy = ahead.y - p.y;
      if (Math.hypot(dx, dy) > 0.01) {
        const a = groundAngle(dx, dy);
        o.angle = o.angle === null ? a : turn(o.angle, a, 1 - Math.exp(-dt * 9));
      } else if (o.angle === null) o.angle = 0;
      o.x = p.x - Math.sin(o.angle) * o.lane;
      o.y = p.y + Math.cos(o.angle) * o.lane * SIN;
      const { index, rest } = headingFrame(o.angle, FOE_DIRS);
      const bob = Math.sin(this.time * 4 + o.seed) * c.bob;
      o.v.position.set(o.x, o.y - bob); o.v.zIndex = o.y;
      o.body.texture = o.flash.texture = T.foes[e.type][index];
      o.body.rotation = o.flash.rotation = rest * 0.9;
      const off = e.type === 'colossus' ? -13 : e.isBoss ? -9 : -5;
      o.body.y = o.flash.y = off;
      // surge de dentro do portal
      const inside = MATH_UTILS.clamp((e.pathProgress * w.map.pathLength - 4) / 26, 0, 1);
      o.v.alpha = inside * (e.invulnerable ? 0.35 + 0.2 * Math.sin(this.time * 40) : 1);
      o.shadow.position.set(o.x + 4, o.y + 5); o.shadow.alpha = 0.7 * inside;
      o.body.tint = e.slow ? 0x86c8ff : e.burn ? 0xffb090 : 0xffffff;
      o.white = Math.max(0, o.white - dt * 9);
      o.flash.alpha = o.white * 0.9;

      if (e.shield) {
        o.shieldHit = Math.max(0, o.shieldHit - dt * 4);
        const s = (c.bubble || (e.type === 'tank' || e.type === 'splitter' ? 84 : 62)) / 128 * (1 + o.shieldHit * 0.1);
        o.shield.visible = true;
        o.shield.tint = SHIELD[e.shield.type];
        o.shield.scale.set(s, s * 0.88);
        o.shield.y = off - c.lift * 0.5;
        o.shield.alpha = 0.42 + 0.12 * Math.sin(this.time * 5 + o.seed) + o.shieldHit * 0.5 + 0.2 * e.shield.hp / e.shield.maxHp;
      } else o.shield.visible = false;

      const ratio = Math.max(0, e.hp / e.maxHp);
      o.hpShown += (ratio - o.hpShown) * (1 - Math.exp(-dt * 14));
      const show = c.hp > 0 && ratio < 0.999;
      o.bar.visible = o.back.visible = show;
      if (show) {
        const by = -c.lift - (e.type === 'tank' ? 30 : 24);
        o.back.setSize(c.hp + 2, 5); o.back.position.set(-c.hp / 2 - 1, by - 1);
        o.bar.setSize(c.hp * o.hpShown, 3); o.bar.position.set(-c.hp / 2, by);
        o.bar.tint = ratio > 0.5 ? 0x8dffb0 : ratio > 0.25 ? 0xffd052 : 0xff5a4a;
      }

      o.trail -= dt;
      if (o.trail <= 0 && inside === 1) {
        o.trail = 0.045;
        const bx = -Math.cos(o.angle), by = -Math.sin(o.angle) * SIN, L = c.half || 15;
        if (e.type !== 'tank' && e.type !== 'shield') {
          for (const s of c.jets ? [-c.jets, c.jets] : [0]) this.glow.emit(T.fx.soft, o.x + bx * L - by * s, o.y + by * L - c.lift + bx * s * SIN - bob, { vx: bx * 46, vy: by * 46, size: e.isBoss ? 34 : 15, end: 4, life: e.isBoss ? 0.4 : 0.26, tint: c.tint, alpha: 0.75 });
        }
        if (e.regen && !e.burn && e.hp < e.maxHp) this.glow.emit(T.fx.dot, o.x + rand(-52, 52), o.y - c.lift + rand(-34, 22), { vy: rand(-70, -30), size: 8, end: 1, life: 0.8, tint: 0xff8a94, fadeIn: 0.2 });
        if (e.burn) this.glow.emit(T.fx.smoke, o.x + rand(-9, 9), o.y - c.lift + rand(-6, 4), { vy: -52, vx: rand(-9, 9), size: 13, end: 25, life: 0.42, tint: Math.random() < 0.5 ? 0xff7a2a : 0xffc24a, alpha: 0.9, rot: rand(0, 6) });
        if (e.slow && Math.random() < 0.6) this.glow.emit(T.fx.dot, o.x + rand(-13, 13), o.y - c.lift + rand(-12, 8), { vy: 14, size: 5, end: 1, life: 0.6, tint: 0xbfeaff });
        if (e.hasLightning) { const a = rand(0, 6.28); this.glow.emit(T.fx.streak, o.x + Math.cos(a) * 11, o.y - c.lift + Math.sin(a) * 10, { rot: a, size: 30, end: 12, w: 1, h: 0.8, life: 0.14, tint: 0xfff27a }); this.glow.emit(T.fx.streak, o.x + bx * 30, o.y + by * 30 - c.lift, { rot: Math.atan2(-by, -bx), size: 62, end: 30, life: 0.22, tint: 0xffe95a, alpha: 0.5 }); }
      }
    }
    for (const [e, o] of this.foeViews) {
      if (w.enemies.includes(e)) continue;
      this.foeViews.delete(e);
      o.shadow.destroy(); o.v.destroy({ children: true });
    }
  }

  // ── Projéteis ────────────────────────────────────────────────────────────
  updateShots() {
    const w = this.world, seen = new Set();
    for (const p of w.projectiles) {
      if (p.kind === 'hitscan') continue;
      seen.add(p);
      let s = this.shotViews.get(p);
      if (!s) {
        const type = p.sourceTowerType;
        s = this.shots.addChild(new Container());
        s.type = type;
        if (type === 'rail') {
          s.addChild(new Sprite({ texture: T.fx.streak, anchor: { x: 0.85, y: 0.5 }, tint: p.isCrit ? 0xffe07a : COLOR.rail, blendMode: 'add', scale: { x: 0.5, y: 0.6 } }));
          s.addChild(new Sprite({ texture: T.fx.streak, anchor: { x: 0.85, y: 0.5 }, blendMode: 'add', scale: { x: 0.3, y: 0.24 } }));
        } else if (type === 'ice') {
          s.addChild(new Sprite({ texture: T.fx.soft, anchor: 0.5, tint: COLOR.ice, blendMode: 'add', scale: 0.34 }));
          s.addChild(new Sprite({ texture: T.fx.ice, anchor: 0.5, tint: 0xd8f4ff, scale: 0.26 }));
        } else {
          s.addChild(new Sprite({ texture: T.fx.soft, anchor: 0.5, tint: COLOR.nova, blendMode: 'add', scale: 0.52 }));
          s.addChild(new Sprite({ texture: T.fx.dot, anchor: 0.5, tint: 0xffe2b0, blendMode: 'add', scale: 0.15 }));
        }
        this.shotViews.set(p, s);
      }
      const k = w.acc, x = p.x + p.vx * k, y = p.y + p.vy * k, h = MUZZLE_H[p.sourceTowerType];
      s.visible = p.traveled > MUZZLE[p.sourceTowerType] * 0.8;
      if (p.kind === 'arc') {
        const u = Math.min(1, p.traveled / p.totalDist), z = h * (1 - u) + Math.sin(u * Math.PI) * Math.min(70, 26 + p.totalDist * 0.3);
        s.position.set(x, y - z);
        if (s.visible) {
          this.glow.emit(T.fx.smoke, x, y - z, { size: 14, end: 5, life: 0.3, tint: 0xff8a3a, alpha: 0.7, rot: rand(0, 6) });
          if (Math.random() < 0.4) this.smoke.emit(T.fx.smoke, x, y - z, { size: 9, end: 22, life: 0.6, tint: 0x2a3040, alpha: 0.45 });
        }
      } else {
        const u = Math.min(1, p.traveled / Math.max(60, p.totalDist));
        s.position.set(x, y - h * (1 - u * 0.3));
        s.rotation = Math.atan2(p.vy, p.vx);
        if (p.sourceTowerType === 'ice' && s.visible) this.glow.emit(T.fx.dot, x + rand(-3, 3), y - h + rand(-3, 3), { size: 6, end: 1, life: 0.35, tint: 0x9fe0ff, vy: 10 });
      }
    }
    for (const [p, s] of this.shotViews) if (!seen.has(p)) { this.shotViews.delete(p); s.destroy({ children: true }); }
  }

  // ── Eventos da simulação ─────────────────────────────────────────────────
  onEvent(e) {
    const g = this.glow, fx = T.fx;
    switch (e.type) {
      case 'shot': {
        const t = e.tower, o = this.towerViews.get(t);
        if (!o) break;
        const a = groundAngle(e.x - t.x, e.y - t.y), m = this.muzzle(t, a), c = COLOR[t.type], dir = Math.atan2(e.y - t.y, e.x - t.x);
        o.angle = a;
        o.recoil = { rail: 4, ice: 3.4, sniper: 9, nova: 8 }[t.type];
        const big = t.type === 'sniper' || t.type === 'nova';
        g.emit(fx.flare, m.x, m.y, { size: big ? 62 : 34, end: 12, life: big ? 0.14 : 0.09, tint: 0xffffff, rot: dir });
        g.emit(fx.soft, m.x, m.y, { size: big ? 74 : 42, end: 20, life: 0.15, tint: c });
        this.light(m.x, m.y + 12, big ? 120 : 70, c, big ? 0.9 : 0.5, big ? 0.22 : 0.12);
        if (t.type === 'sniper') {
          const to = this.foePoint(e.target), dx = to.x - m.x, dy = to.y - m.y, L = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
          const mx = m.x + dx / 2, my = m.y + dy / 2, col = [0xffd052, 0xffb040, 0xff8a3a, 0xff5a3a][t.abilities.C.level];
          g.emit(fx.beam, mx, my, { rot, size: 128, w: L / 128, h: 0.34, life: 0.34, tint: col, alpha: 0.9, pow: 1.6, keep: true });
          g.emit(fx.beam, mx, my, { rot, size: 128, w: L / 128, h: 0.12, life: 0.2, tint: 0xffffff, keep: true });
          for (let i = 0; i < 9; i++) { const u = Math.random(); g.emit(fx.dot, m.x + dx * u, m.y + dy * u, { size: 5, end: 1, life: rand(0.3, 0.7), tint: col, vx: rand(-14, 14), vy: rand(-22, 4) }); }
          this.sparks(to.x, to.y, 12, 0xffe6a0, { dir: rot, spread: 1.5, speed: 300 });
          this.shake(0.05);
        } else if (t.type === 'nova') {
          for (let i = 0; i < 5; i++) this.smoke.emit(fx.smoke, m.x, m.y, { vx: Math.cos(dir) * rand(20, 80), vy: Math.sin(dir) * rand(20, 80) - 12, drag: 3, size: 14, end: 34, life: 0.7, tint: 0x3a4152, alpha: 0.5 });
        }
        break;
      }
      case 'hit': {
        const o = this.foeViews.get(e.enemy), p = this.foePoint(e.enemy), c = COLOR[e.source];
        if (o) o.white = 1;
        if (e.source === 'rail') { this.sparks(p.x, p.y, e.crit ? 9 : 4, e.crit ? 0xffe07a : c, { speed: 170, size: 11 }); g.emit(fx.soft, p.x, p.y, { size: 28, end: 8, life: 0.1, tint: c }); }
        const top = p.y - (e.enemy.isBoss ? 46 : 22), jitter = rand(-9, 9);
        if (e.finisher) this.text(e.finisher === 'headshot' ? 'HEADSHOT' : 'EXECUÇÃO', p.x, top, { size: 17, tint: 0xffd052, pop: 1.5, life: 1 });
        else if (e.combo) this.text(`${Math.round(e.damage)} ${e.combo.name}`, p.x, top - 6, { size: 15, tint: 0x9fe8ff, pop: 1.4 });
        else if (e.crit) this.text(`${Math.round(e.damage)}!`, p.x + jitter, top, { size: 22, tint: 0xffe07a, pop: 1.6 });
        else if (this.opts.damageNumbers && e.damage >= 1) this.text(String(Math.round(e.damage)), p.x + jitter, top, { size: 13, tint: 0xdfe8f5, life: 0.55, rise: 24 });
        break;
      }
      case 'shieldHit': {
        const o = this.foeViews.get(e.enemy), p = this.foePoint(e.enemy);
        if (o) o.shieldHit = 1;
        if (e.broke) {
          const tint = o ? o.shield.tint : 0x5dc8ff, r = e.enemy.isBoss ? 90 : 32;
          for (let i = 0; i < (e.enemy.isBoss ? 34 : 15); i++) { const a = rand(0, 6.28); g.emit(fx.shard, p.x + Math.cos(a) * r * 0.8, p.y + Math.sin(a) * r * 0.7, { vx: Math.cos(a) * rand(60, 210), vy: Math.sin(a) * rand(60, 180), grav: 240, size: rand(9, 18), end: 3, life: rand(0.4, 0.8), tint, spin: rand(-12, 12), rot: a }); }
          g.emit(fx.ring, p.x, p.y, { size: r * 1.4, end: r * 3.4, life: 0.35, tint });
          if (e.enemy.isBoss) { this.shake(0.3); this.text('ESCUDO QUEBRADO', p.x, p.y - 60, { size: 20, tint: 0xffffff, life: 1.3, pop: 1.5 }); }
        }
        break;
      }
      case 'explosion':
        if (e.source === 'ice') {
          const r = Math.max(20, e.radius), y = e.y - 8;
          g.emit(fx.ring, e.x, y, { size: r * 0.6, end: r * 2.2, h: SIN, life: 0.35, tint: COLOR.ice });
          for (let i = 0; i < 9; i++) { const a = rand(0, 6.28); g.emit(fx.ice, e.x, y, { rot: a, vx: Math.cos(a) * r * 5, vy: Math.sin(a) * r * 4, drag: 5, size: rand(12, 22), end: 6, life: rand(0.25, 0.5), tint: 0xc8f0ff }); }
          g.emit(fx.smoke, e.x, y, { size: r, end: r * 2.4, life: 0.6, tint: 0x4a9ad8, alpha: 0.5, rot: rand(0, 6) });
          this.light(e.x, e.y, r * 3, COLOR.ice, 0.6, 0.3);
        } else if (e.source === 'nova') {
          this.burst(e.x, e.y - 6, e.radius * (e.chain ? 0.85 : 1), COLOR.nova);
          this.scorch(e.x, e.y, e.radius * 0.7);
          this.shake(e.chain ? 0.08 : 0.13);
        } else {
          this.burst(e.x, e.y - 8, e.radius * 1.15, 0xff7a2a, { smoke: 2.4 });
          for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + rand(0, 1), d = e.radius * 0.6; this.later(0.06 + i * 0.045, () => this.burst(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * SIN, 34, 0xff9a3a, { ring: false })); }
          g.emit(fx.ring, e.x, e.y, { size: 40, end: e.radius * 4, h: SIN, life: 0.7, tint: 0xffc080, keep: true });
          this.debris(e.x, e.y, 22, 0x59657c, 1.7);
          this.scorch(e.x, e.y, e.radius * 1.25, 14);
          this.shake(0.75);
          this.shockwave(e.x, e.y);
        }
        break;
      case 'kill': this.killFx(e); break;
      case 'coreHit': {
        const { x, y } = this.core;
        this.burst(x - 26, y - 14, 46, 0xff3a4c);
        g.emit(fx.ring, x, y, { size: 90, end: 330, h: SIN, life: 0.6, tint: 0xff3a4c, keep: true });
        this.text(`-${e.damage}`, x, y - 92, { size: 32, tint: 0xff5a5a, life: 1.2, pop: 1.8 });
        this.light(x, y, 300, 0xff3a4c, 1, 0.7);
        this.coreFlash = 1;
        this.shake(0.5);
        break;
      }
      case 'build': this.addTower(e.tower, true); break;
      case 'move': {
        const o = this.towerViews.get(e.tower);
        g.emit(fx.ring, e.from.x, e.from.y, { size: 90, end: 20, h: SIN, life: 0.3, tint: COLOR[e.tower.type] });
        if (o) { o.v.zIndex = e.tower.y; gsap.to(o.v.position, { x: e.tower.x, y: e.tower.y, duration: 0.45, ease: 'power3.inOut' }); }
        break;
      }
      case 'sell': g.emit(fx.ring, e.tower.x, e.tower.y, { size: 100, end: 16, h: SIN, life: 0.35, tint: 0xffd052 }); this.text(`+${e.refund}`, e.tower.x, e.tower.y - 40, { size: 20, tint: 0xffd052 }); break;
      case 'upgrade': {
        const { x, y, type } = e.tower, o = this.towerViews.get(e.tower);
        if (o) { gsap.fromTo(o, { white: 1 }, { white: 0, duration: 0.7 }); gsap.fromTo(o.v.scale, { x: 1.2, y: 1.2 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(3)' }); }
        g.emit(fx.ring, x, y, { size: 40, end: e.tierUp ? 210 : 130, h: SIN, life: 0.55, tint: COLOR[type] });
        for (let i = 0; i < (e.tierUp ? 26 : 12); i++) { const a = rand(0, 6.28); g.emit(fx.dot, x + Math.cos(a) * 26, y + Math.sin(a) * 21, { vy: rand(-130, -50), drag: 1.4, size: 8, end: 1, life: rand(0.5, 1), tint: COLOR[type] }); }
        this.light(x, y, 170, COLOR[type], 1, 0.6);
        break;
      }
      case 'missileLaunch': {
        const s = this.shots.addChild(new Sprite({ texture: T.missile, anchor: 0.5, scale: 0.85 }));
        this.missiles.push({ s, x: e.x, y: e.y, at: this.world.time + e.delay, delay: e.delay, radius: e.radius });
        break;
      }
      case 'trap': {
        const { x, y, radius: r } = e.zone;
        g.emit(fx.ring, x, y, { size: 30, end: r * 2.6, h: SIN, life: 0.5, tint: COLOR.trap, keep: true });
        for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), d = rand(0.2, 1) * r; g.emit(fx.ice, x + Math.cos(a) * d * 0.3, y + Math.sin(a) * d * 0.3 * SIN, { rot: a, vx: Math.cos(a) * d * 4, vy: Math.sin(a) * d * 3.2 - 30, drag: 4.5, grav: 90, size: rand(14, 30), end: 6, life: rand(0.4, 0.8), tint: 0xd8f4ff }); }
        this.light(x, y, r * 3, COLOR.trap, 1, 0.6);
        this.shake(0.2);
        break;
      }
      case 'droneLaunch': g.emit(fx.ring, e.drone.x, e.drone.y, { size: 40, end: 260, h: SIN, life: 0.6, tint: COLOR.drone, keep: true }); break;
      case 'droneShot': {
        const v = this.wingViews.get(e.drone), to = this.foePoint(e.target);
        if (!v) break;
        const s = v.side = -(v.side || 1), fx0 = v.x + Math.cos(v.angle) * 15 - Math.sin(v.angle) * 8 * s, fy0 = v.y + (Math.sin(v.angle) * 15 + Math.cos(v.angle) * 8 * s) * SIN;
        const dx = to.x - fx0, dy = to.y - fy0, L = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
        g.emit(fx.beam, fx0 + dx / 2, fy0 + dy / 2, { rot, size: 128, w: L / 128, h: 0.13, life: 0.13, tint: COLOR.drone, keep: true });
        g.emit(fx.flare, fx0, fy0, { size: 26, end: 8, life: 0.09, tint: 0xffffff });
        this.sparks(to.x, to.y, 3, COLOR.drone, { dir: rot, spread: 2, speed: 180, size: 9 });
        break;
      }
      case 'droneEnd': { const v = this.wingViews.get(e.drone); if (v) g.emit(fx.ring, v.x, v.y, { size: 60, end: 8, life: 0.4, tint: COLOR.drone }); break; }
      case 'overload': {
        const { x, y } = e.tower, o = this.towerViews.get(e.tower);
        if (o) gsap.fromTo(o, { white: 1 }, { white: 0, duration: 0.6 });
        g.emit(fx.ring, x, y, { size: 200, end: 40, h: SIN, life: 0.35, tint: COLOR.overload });
        this.sparks(x, y - 14, 26, COLOR.overload, { speed: 260, life: 0.6 });
        this.light(x, y, 200, COLOR.overload, 1, 0.7);
        break;
      }
      case 'pulse': {
        for (let i = 0; i < 3; i++) this.later(i * 0.12, () => g.emit(fx.ring, e.x, e.y, { size: 60, end: 2700, h: SIN, life: 1.15, tint: i ? COLOR.pulse : 0xffffff, alpha: 0.9 - i * 0.2, keep: true }));
        this.burst(e.x, e.y - 20, 60, COLOR.pulse, { hot: 0xe0ecff, smoke: 0 });
        this.light(e.x, e.y, 520, COLOR.pulse, 1, 1);
        this.shockwave(e.x, e.y, 1.7);
        this.shake(0.35);
        for (const [f] of this.foeViews) { const p = this.foePoint(f); this.later(Math.hypot(p.x - e.x, p.y - e.y) / 2300, () => this.sparks(p.x, p.y, 7, COLOR.pulse, { speed: 150 })); }
        break;
      }
      case 'waveStart': this.light(this.gate.x, this.gate.y + 15, 260, 0xff5a3c, 1, 1.2); break;
      case 'defeat': this.defeatFx(); break;
      case 'victory': this.victoryFx(); break;
    }
  }

  killFx({ enemy: e, reward, source }) {
    const p = this.foePoint(e), c = FOE[e.type];
    if (e.isBoss) {
      for (let i = 0; i < 9; i++) this.later(i * 0.11, () => { this.burst(p.x + rand(-54, 54), p.y + rand(-28, 28), rand(26, 44), i % 2 ? 0xff5a3a : 0xffa040, { ring: false }); this.shake(0.16); });
      this.later(1.02, () => {
        this.burst(p.x, p.y, 120, 0xff4a3a, { smoke: 3 });
        this.debris(p.x, p.y, 54, 0x7c2432, 2.4);
        this.glow.emit(T.fx.ring, p.x, p.y, { size: 60, end: 700, h: SIN, life: 1.1, tint: 0xffb080, keep: true });
        this.scorch(p.x, e.y, 120, 16);
        this.shake(1); this.shockwave(p.x, p.y, 1.5);
        this.text(`+${reward}`, p.x, p.y - 40, { size: 34, tint: 0xffd052, life: 1.6, pop: 1.6 });
      });
      return;
    }
    const r = e.type === 'tank' ? 40 : e.type === 'splitter' ? 32 : 23;
    this.burst(p.x, p.y, r, source === 'ice' ? 0x7fd0ff : c.tint, { smoke: 0.7 });
    this.debris(p.x, p.y, e.type === 'tank' ? 18 : 9, c.tint, e.type === 'tank' ? 1.3 : 0.9);
    if (e.slow) for (let i = 0; i < 9; i++) { const a = rand(0, 6.28); this.glow.emit(T.fx.ice, p.x, p.y, { rot: a, vx: Math.cos(a) * 170, vy: Math.sin(a) * 130, drag: 3, size: rand(12, 24), end: 5, life: 0.55, tint: 0xc8f0ff }); }
    if (e.type === 'tank') { this.scorch(p.x, e.y, 34); this.shake(0.12); }
    this.text(`+${reward}`, p.x, p.y - 16, { size: 15, tint: 0xffd052, life: 0.9 });
  }

  defeatFx() {
    const { x, y } = this.core;
    for (let i = 0; i < 12; i++) this.later(i * 0.13, () => { this.burst(x + rand(-60, 60), y + rand(-60, 30), rand(30, 60), i % 2 ? 0x2dffc8 : 0xff5a3a); this.shake(0.3); });
    this.later(1.6, () => { this.burst(x, y - 20, 170, 0x2dffc8, { smoke: 3 }); this.shake(1); this.shockwave(x, y, 1.8); this.crystal.visible = false; });
    this.look(x - 60, y, 1.45, 3);
  }

  victoryFx() {
    const { x, y } = this.core;
    for (let i = 0; i < 4; i++) this.later(i * 0.25, () => { this.glow.emit(T.fx.ring, x, y, { size: 60, end: 1500, h: SIN, life: 1.5, tint: 0x2dffc8, keep: true }); this.light(x, y, 400, 0x2dffc8, 1, 0.9); });
  }

  // ── Construção ───────────────────────────────────────────────────────────
  drawRing(x, y, r, tint) {
    const g = this.rings;
    r = Math.min(r, 1600);
    g.circle(x, y, r).fill({ color: tint, alpha: 0.07 }).circle(x, y, r).stroke({ color: tint, width: 1.6, alpha: 0.75 });
    const a0 = this.time * 0.35;
    for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2; g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r).arc(x, y, r, a, a + 0.35).stroke({ color: tint, width: 4, alpha: 0.9 }); }
  }

  updateSlots(dt, ui) {
    const w = this.world, building = ui.buildType || ui.moving;
    this.rings.clear();
    this.slotViews.forEach((s, i) => {
      const free = w.isFree(i);
      s.v.visible = free;
      if (!free) return;
      const hot = ui.hoverSlot === i || ui.menuSlot === i;
      s.hover += ((hot ? 1 : 0) - s.hover) * (1 - Math.exp(-dt * 14));
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.4 + i);
      const base = building ? 0.45 + pulse * 0.4 : 0.12 + pulse * 0.08;
      s.ring.alpha = base + s.hover * 0.5;
      const k = 0.52 + s.hover * 0.1 + (building ? pulse * 0.04 : 0);
      s.ring.scale.set(k, k * SLOT_SCALE_Y);
      s.ring.tint = ui.moving ? 0xffd052 : ui.buildType ? COLOR[ui.buildType] : COLOR.rail;
      s.plus.alpha = (building ? 0.65 : 0.28) + s.hover * 0.35;
    });

    const g = this.ghostView, type = ui.moving ? ui.moving.type : ui.buildType || ui.menuHover;
    const at = ui.menuSlot >= 0 ? ui.menuSlot : ui.hoverSlot;
    g.visible = !!type && at >= 0 && w.isFree(at);
    if (g.visible) {
      const s = w.map.slots[at];
      g.position.set(s.x, s.y); g.zIndex = s.y;
      g.children[0].texture = T.bases[type];
      g.children[1].texture = T.towers[type][ui.moving ? ui.moving.tier : 0][s.x < 640 ? 22 : 14];
      this.drawRing(s.x, s.y, ui.moving ? ui.moving.range : ui.rangeOf(type), COLOR[type]);
    }
    if (ui.selected) this.drawRing(ui.selected.x, ui.selected.y, ui.selected.range, COLOR[ui.selected.type]);
  }

  // ── Habilidades ──────────────────────────────────────────────────────────
  updateAbilities(dt) {
    const w = this.world, g = this.glow, fx = T.fx;
    for (const z of w.zones) {
      let v = this.zoneViews.get(z);
      if (!v) {
        v = this.zones.addChild(new Container());
        v.position.set(z.x, z.y);
        const k = z.radius / 62;
        v.addChild(new Sprite({ texture: fx.soft, anchor: 0.5, tint: 0x3f9fe0, scale: { x: k * 1.5, y: k * 1.5 * SIN }, alpha: 0.75 }));
        v.addChild(new Sprite({ texture: fx.ring, anchor: 0.5, tint: COLOR.trap, blendMode: 'add', scale: { x: k, y: k * SIN } }));
        const spikes = Array.from({ length: 22 }, () => ({ a: rand(0, 6.28), d: Math.sqrt(rand(0.06, 0.92)) * z.radius, h: rand(0.16, 0.34) }));
        spikes.map(s => ({ ...s, x: Math.cos(s.a) * s.d, y: Math.sin(s.a) * s.d * SIN })).sort((a, b) => a.y - b.y).forEach((s, i) => {
          const p = v.addChild(new Sprite({ texture: fx.ice, anchor: { x: 0.18, y: 0.5 }, tint: i % 3 ? 0xa8e2ff : 0xe8f9ff, x: s.x, y: s.y, rotation: -Math.PI / 2 + s.x / z.radius * 0.5, scale: 0 }));
          gsap.to(p.scale, { x: s.h * 1.2, y: s.h * 1.5, duration: 0.35, delay: s.d / z.radius * 0.18, ease: 'back.out(2.2)' });
        });
        this.zoneViews.set(z, v);
      }
      v.alpha = Math.min(1, (z.until - w.time) / 0.8);
      if (Math.random() < dt * 16) { const a = rand(0, 6.28), d = rand(0, z.radius); this.smoke.emit(fx.smoke, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * SIN, { vx: rand(-12, 12), vy: rand(-22, -6), size: 22, end: 54, life: rand(0.9, 1.6), tint: 0x9fdcff, alpha: 0.16, fadeIn: 0.3, rot: a }); }
      if (Math.random() < dt * 14) g.emit(fx.dot, z.x + rand(-1, 1) * z.radius * 0.8, z.y + rand(-1, 1) * z.radius * 0.6, { vy: rand(-40, -14), size: 5, end: 1, life: 0.9, tint: 0xd8f6ff });
    }
    for (const [z, v] of this.zoneViews) if (!w.zones.includes(z)) { this.zoneViews.delete(z); v.destroy({ children: true }); }

    for (const d of w.drones) {
      let v = this.wingViews.get(d);
      if (!v) {
        const s = this.shots.addChild(new Sprite({ anchor: 0.5, scale: 0.62 })), shadow = this.shadows.addChild(new Sprite({ texture: fx.scorch, anchor: 0.5, tint: 0, alpha: 0.5, scale: { x: 0.4, y: 0.4 * SIN } }));
        v = { s, shadow, angle: Math.PI, bank: 0 };
        this.wingViews.set(d, v);
      }
      const age = w.time - d.from, high = 34 + 90 * Math.max(0, 1 - age * 2) ** 2 + 240 * Math.max(0, 1 - (d.until - w.time) * 1.6) ** 2;
      const aim = d.target && !d.target.dead ? groundAngle(d.target.x - d.x, d.target.y - d.y) : groundAngle(d.vx, d.vy);
      v.angle = turn(v.angle, aim, 1 - Math.exp(-dt * 9));
      const { index, rest } = headingFrame(v.angle, FOE_DIRS);
      v.x = d.x + d.vx * w.acc; v.y = d.y + d.vy * w.acc - high - Math.sin(this.time * 5) * 2;
      v.s.texture = T.wing[index]; v.s.rotation = rest * 0.9; v.s.position.set(v.x, v.y);
      v.shadow.position.set(d.x + 8, d.y + 8);
      const bx = -Math.cos(v.angle), by = -Math.sin(v.angle) * SIN;
      if (dt) g.emit(fx.soft, v.x + bx * 16, v.y + by * 16, { vx: bx * 60, vy: by * 60, size: 18, end: 3, life: 0.28, tint: COLOR.drone, alpha: 0.7 });
    }
    for (const [d, v] of this.wingViews) if (!w.drones.includes(d)) { this.wingViews.delete(d); v.s.destroy(); v.shadow.destroy(); }

    for (const [t, o] of this.towerViews) {
      if (t.overloadUntil <= w.time) continue;
      o.flash.alpha = Math.max(o.flash.alpha, 0.22 + 0.16 * Math.sin(this.time * 26));
      if (Math.random() < dt * 30) { const a = rand(0, 6.28); g.emit(fx.streak, t.x + Math.cos(a) * rand(12, 26), t.y - 14 + Math.sin(a) * rand(10, 20), { rot: rand(0, 6.28), size: rand(22, 44), end: 10, life: 0.13, tint: COLOR.overload }); }
      if (Math.random() < dt * 4) g.emit(fx.ring, t.x, t.y, { size: 70, end: 116, h: SIN, life: 0.4, tint: COLOR.overload, alpha: 0.7 });
    }
  }

  updateReticle(ui) {
    const g = this.reticle.clear(), aim = ui.aiming, A = aim && DATA.ABILITIES[aim.id];
    const target = (x, y, u, tint, R = DATA.ABILITIES.missile.radius) => {
      g.ellipse(x, y, R, R * SIN).fill({ color: tint, alpha: 0.09 + u * 0.12 }).ellipse(x, y, R, R * SIN).stroke({ color: tint, width: 2, alpha: 0.9 });
      const k = R * (1.7 - 0.7 * u);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + this.time * 0.8; g.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k * SIN).lineTo(x + Math.cos(a) * (k - 24), y + Math.sin(a) * (k - 24) * SIN).stroke({ color: tint, width: 3 }); }
      g.circle(x, y, 3).fill(tint);
    };
    if (A && A.target === 'point') target(aim.x, aim.y, 0.4, COLOR[aim.id], A.radius);
    if (A && A.target === 'path') { const p = MATH_UTILS.nearestOnPath(this.world.map.path, aim.x, aim.y); target(p.x, p.y, 0.6, COLOR[aim.id], A.radius); }
    if (A && A.target === 'tower') for (const t of this.world.towers) {
      const hot = ui.hoverSlot === t.slotIndex, r = hot ? 46 : 38 + 3 * Math.sin(this.time * 6);
      g.ellipse(t.x, t.y, r, r * SIN).fill({ color: COLOR.overload, alpha: hot ? 0.25 : 0.08 }).ellipse(t.x, t.y, r, r * SIN).stroke({ color: COLOR.overload, width: hot ? 4 : 2, alpha: hot ? 1 : 0.7 });
    }
    this.missiles = this.missiles.filter(m => {
      const u = 1 - (m.at - this.world.time) / m.delay;
      if (u >= 1 || this.world.result) { m.s.destroy(); return false; }
      target(m.x, m.y, u, 0xff5a3a);
      const q = u * u, x = m.x - 420 * (1 - q), y = m.y - 690 * (1 - q);
      m.s.position.set(x, y); m.s.rotation = Math.atan2(690, 420);
      for (let i = 0; i < 2; i++) {
        this.glow.emit(T.fx.soft, x - 9, y - 15, { size: 34, end: 8, life: 0.25, tint: 0xffa040, vx: rand(-30, 0), vy: rand(-60, -10) });
        this.smoke.emit(T.fx.smoke, x - 10, y - 18, { size: 14, end: 44, life: rand(0.6, 1.2), tint: 0x8a93a6, alpha: 0.4, vx: rand(-14, 14), vy: rand(-14, 14), rot: rand(0, 6) });
      }
      return true;
    });
  }

  // ── Quadro ───────────────────────────────────────────────────────────────
  update(dt, simDt, ui) {
    this.time += dt;
    const w = this.world, L = w.map.pathLength;
    const alert = w.enemies.some(e => e.isBoss) ? 0xff4a3a : w.waveState === 'betweenWaves' ? COLOR.rail : 0xffa040;
    this.chevrons.forEach((s, i) => {
      const u = ((i / this.chevrons.length + this.time * 0.035) % 1), p = MATH_UTILS.positionOnPath(w.map.path, L, u), q = MATH_UTILS.positionOnPath(w.map.path, L, Math.min(1, u + 0.004));
      s.position.set(p.x, p.y);
      if (u < 0.99) s.rotation = Math.atan2(q.y - p.y, q.x - p.x);
      s.tint = alert;
      s.alpha = 0.75 * Math.min(1, u * 14, (1 - u) * 9) * (0.55 + 0.45 * Math.sin(this.time * 5 - i * 0.9));
    });
    this.updateTowers(simDt);
    this.updateFoes(simDt);
    this.updateShots();
    this.updateAbilities(simDt);
    this.updateSlots(dt, ui);
    this.updateReticle(ui);

    this.coreFlash = Math.max(0, (this.coreFlash || 0) - dt * 1.6);
    const hp = w.coreHp / w.coreMaxHp;
    this.crystal.texture = T.crystal[Math.floor(this.time * 11) % 16];
    this.crystal.y = -15 + Math.sin(this.time * 1.7) * 3;
    this.crystal.tint = this.coreFlash > 0 ? 0xff6a6a : hp > 0.5 ? 0xffffff : hp > 0.25 ? 0xffe0a0 : 0xff9a90;
    if (this.crystal.visible && Math.random() < dt * 9) this.glow.emit(T.fx.dot, this.core.x + rand(-26, 26), this.core.y + rand(-22, 14), { vy: rand(-46, -20), size: 5, end: 1, life: rand(0.8, 1.5), tint: hp > 0.25 ? 0x7fffe0 : 0xff7a6a, fadeIn: 0.2 });
    if (this.crystal.visible) this.lightCore(hp);

    this.glow.update(simDt); this.smoke.update(simDt);
    for (const l of this.lightPool) { if (l.life > 0) { l.life -= simDt; l.s.alpha = Math.max(0, l.life / l.max) * l.power * 0.6; } }
    for (const d of this.decalPool) { if (d.life > 0) { d.life -= simDt; d.s.alpha = Math.min(0.85, Math.max(0, d.life) / 3); } }
    for (const q of this.textPool) {
      if (q.life <= 0) continue;
      q.life -= simDt;
      const u = 1 - q.life / q.max;
      q.t.y -= q.rise * simDt * (1.6 - u);
      q.t.alpha = Math.min(1, (1 - u) * 2.4);
      q.t.scale.set(q.base * (1 + (q.pop - 1) * Math.max(0, 1 - u * 5)));
      if (q.life <= 0) q.t.visible = false;
    }
    if (this.shockOn) { this.shock.time += simDt; if (this.shock.time > 0.75) { this.shockOn = false; this.applyFilters(); } }
    this.updateCamera(dt);
  }

  lightCore(hp) {
    if (!this.coreLight) this.coreLight = this.ground.addChild(new Sprite({ texture: T.fx.soft, anchor: 0.5, blendMode: 'add' }));
    const l = this.coreLight;
    l.position.set(this.core.x, this.core.y); l.scale.set(3.4, 3.4 * SIN);
    l.tint = hp > 0.5 ? 0x2dffc8 : hp > 0.25 ? 0xffc24a : 0xff4a4a;
    l.alpha = 0.3 + 0.08 * Math.sin(this.time * 2.2);
  }
}
