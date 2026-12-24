import { DATA } from '../sim/data.js';
import { Tower } from '../sim/tower.js';
import { crystalFrame, portrait } from './assets.js';
import { TYPES, dec } from './info.js';

// Árvore como uma constelação só: o núcleo no centro, uma torre em cada canto e
// três ramos saindo de cada torre.
const HEX = { rail: '#2dffc8', ice: '#5dc8ff', sniper: '#ffd052', nova: '#ff6a4a' };
const CORNER = { rail: 3, sniper: 2, nova: 1, ice: 4 }; // quadrante
const L = DATA.TREE_LAYOUT, SX = 1.42, SY = 0.96, HUB = 205, START = 318;

const STAT = {
  rail: { A: t => [t.cooldown, 's entre tiros', 2], B: t => [t.pierceBase, ' atravessados', 2], C: t => [t.critChance * 100, '% de crítico', 0] },
  ice: { A: t => [t.slowEffect.percent * 100, '% de lentidão', 0], B: t => [t.fragilityBonus * 100, '% de dano a mais', 0], C: t => [t.slowEffect.duration, 's de frio', 2] },
  sniper: { A: t => [t.range, ' de alcance', 0], B: t => [t.damage, ' de dano', 0], C: t => [1 + t.shieldBreakBonus, ' por tiro no escudo', 1] },
  nova: { A: t => [t.damage, ' de dano', 0], B: t => [t.burnEffect.dps, ' por segundo', 1], C: t => [t.aoeRadius, ' de raio', 0] }
};
const show = ([v, unit, d]) => (v === Infinity ? 'mapa inteiro' : dec(v, d) + unit);

export function treeNodes() {
  const out = [];
  for (const type of TYPES) ['A', 'B', 'C'].forEach((path, k) => {
    const a = (CORNER[type] * 90 - 75 + k * 30) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    L.nodes.forEach(n => {
      const r = START + n.relY * 1.02, q = n.relX * 0.74;
      out.push({ type, path, id: n.id, x: (c * r - s * q) * SX, y: (s * r + c * q) * SY });
    });
  });
  return out;
}

export class TreeView {
  constructor(canvas, { save, onSelect }) {
    Object.assign(this, { canvas, save, onSelect });
    this.g = canvas.getContext('2d');
    this.nodes = treeNodes();
    this.byKey = new Map(this.nodes.map(n => [`${n.type}${n.path}${n.id}`, n]));
    this.hubs = TYPES.map(type => { const a = (CORNER[type] * 90 - 45) * Math.PI / 180; return { type, x: Math.cos(a) * HUB * SX, y: Math.sin(a) * HUB * SY, pic: portrait(type, 3, 300, 0.66) }; });
    this.glow = Object.fromEntries(TYPES.map(t => [t, this.makeGlow(HEX[t])]));
    this.view = { x: 0, y: 0, k: 0.4 };
    this.goal = null;
    this.time = 0;
    this.sparks = [];
    this.selected = null;
    this.hover = null;
    this.bind();
    this.resize();
    this.focus(null, true);
    this.alive = true;
    let last = performance.now();
    const loop = now => {
      if (!this.alive) return;
      this.draw(Math.min(0.05, Math.max(0, now - last) / 1000)); last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  makeGlow(color) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, '#fff'); q.addColorStop(0.18, color); q.addColorStop(0.45, color + '44'); q.addColorStop(1, color + '00');
    g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    return c;
  }

  destroy() { this.alive = false; removeEventListener('resize', this.onResize); }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2), r = this.canvas.getBoundingClientRect();
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    // Área livre entre a barra do alto e os botões de baixo.
    const small = this.h < 520, top = small ? 44 : 66, bottom = small ? 50 : 72;
    this.free = this.h - top - bottom; this.cy = top + this.free / 2;
    this.min = Math.min(this.w / 2160, this.free / 1420) * 0.96;
  }

  focus(type, now = false) {
    this.arm = type;
    if (!type) this.goal = { x: 0, y: 0, k: Math.min(this.w / 2160, this.free / 1400) };
    else {
      const a = (CORNER[type] * 90 - 45) * Math.PI / 180;
      this.goal = { x: Math.cos(a) * 470 * SX, y: Math.sin(a) * 470 * SY, k: Math.min(this.w / 1080, this.free / 640) };
    }
    if (now) { Object.assign(this.view, this.goal); this.goal = null; }
  }

  // ── Entrada: arrastar, roda e pinça ──────────────────────────────────────
  bind() {
    const c = this.canvas, pts = new Map();
    let moved = 0, pinch = 0;
    const at = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const zoomAt = (p, f) => {
      const v = this.view, k = Math.max(this.min, Math.min(2.2, v.k * f)), wx = v.x + (p.x - this.w / 2) / v.k, wy = v.y + (p.y - this.cy) / v.k;
      this.goal = null;
      v.x = wx - (p.x - this.w / 2) / k; v.y = wy - (p.y - this.cy) / k; v.k = k;
      this.clampView();
    };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) moved = 0; pinch = 0; });
    c.addEventListener('pointermove', e => {
      const p = at(e), old = pts.get(e.pointerId);
      if (!old) { this.hover = this.pick(p, 6); c.style.cursor = this.hover ? 'pointer' : 'grab'; return; }
      pts.set(e.pointerId, p);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) zoomAt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d / pinch);
        pinch = d; moved = 99;
        return;
      }
      moved += Math.hypot(p.x - old.x, p.y - old.y);
      if (moved < 6) return;
      this.goal = null; c.style.cursor = 'grabbing';
      this.view.x -= (p.x - old.x) / this.view.k; this.view.y -= (p.y - old.y) / this.view.k;
      this.clampView();
    });
    const up = e => {
      const p = pts.get(e.pointerId);
      pts.delete(e.pointerId); pinch = 0;
      if (!p || moved >= 6 || e.type !== 'pointerup') return;
      const n = this.pick(p, e.pointerType === 'touch' ? 16 : 9);
      if (n) this.onSelect(n, this.selected === n);
      else if (!this.arm) { const h = this.hubs.find(q => Math.hypot(...this.toScreen(q, p)) < 70 * this.view.k + 12); if (h) this.onSelect(null, false, h.type); }
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); zoomAt(at(e), Math.exp(-e.deltaY * 0.0014)); }, { passive: false });
    this.onResize = () => { this.resize(); this.focus(this.arm, true); };
    addEventListener('resize', this.onResize);
  }

  toScreen(q, p) { return [(q.x - this.view.x) * this.view.k + this.w / 2 - p.x, (q.y - this.view.y) * this.view.k + this.cy - p.y]; }
  clampView() { this.view.x = Math.max(-1000, Math.min(1000, this.view.x)); this.view.y = Math.max(-700, Math.min(700, this.view.y)); }
  pick(p, slack) {
    let best = null, d = 22 * this.view.k + slack;
    for (const n of this.nodes) { const q = Math.hypot(...this.toScreen(n, p)); if (q < d) { d = q; best = n; } }
    return best;
  }

  // ── Estado de cada ponto ─────────────────────────────────────────────────
  state(n) {
    const s = this.save.get(), b = s.tree[n.type][n.path];
    if (b[n.id]) return 'owned';
    const pre = L.prereqs[n.id];
    if (pre.length && !pre.some(p => b[p])) return 'locked';
    return s.stars >= DATA.TREE_NODE_COSTS[n.id] ? 'open' : 'short';
  }

  // O que muda de verdade na torre com este ponto.
  change(n) {
    const tree = this.save.get().tree, branch = tree[n.type][n.path], at = own => {
      const b = [...branch]; b[n.id] = own;
      return new Tower(n.type, 0, { x: 0, y: 0 }, { ...tree, [n.type]: { ...tree[n.type], [n.path]: b } });
    };
    const f = STAT[n.type][n.path], a = show(f(at(false))), b = show(f(at(true)));
    return a === b ? null : [a, b];
  }

  celebrate(n) { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 260; this.sparks.push({ type: n.type, x: n.x, y: n.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4 }); } this.pop = { n, t: 0 }; }

  // ── Desenho ──────────────────────────────────────────────────────────────
  hex(x, y, r) { const g = this.g; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + 0.5236; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }

  line(a, b, color, width, alpha) { const g = this.g; g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }

  flow(a, b, type, seed) {
    const g = this.g, len = Math.hypot(b.x - a.x, b.y - a.y), u = (this.time * 90 / len + seed) % 1;
    g.globalAlpha = Math.sin(u * Math.PI);
    g.drawImage(this.glow[type], a.x + (b.x - a.x) * u - 9, a.y + (b.y - a.y) * u - 9, 18, 18);
  }

  draw(dt) {
    const g = this.g, v = this.view;
    this.time += dt;
    if (this.goal) {
      const e = 1 - Math.exp(-dt * 7);
      for (const k of ['x', 'y', 'k']) v[k] += (this.goal[k] - v[k]) * e;
      if (Math.abs(v.k - this.goal.k) < 0.0005 && Math.hypot(v.x - this.goal.x, v.y - this.goal.y) < 0.4) this.goal = null;
    }
    const k = v.k * this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(k, 0, 0, k, this.canvas.width / 2 - v.x * k, this.cy * this.dpr - v.y * k);
    g.lineCap = 'round';
    const tree = this.save.get().tree, core = { x: 0, y: 0 };

    // Órbitas ao fundo, para o olho entender que tudo sai do núcleo.
    g.globalAlpha = 0.5; g.strokeStyle = '#1d2c44'; g.lineWidth = 1.5;
    for (const r of [HUB, START + 160, START + 316]) { g.beginPath(); g.ellipse(0, 0, r * SX, r * SY, 0, 0, 7); g.stroke(); }

    for (const h of this.hubs) {
      const any = ['A', 'B', 'C'].some(p => tree[h.type][p][0]);
      this.line(core, h, any ? HEX[h.type] : '#2a3b57', any ? 5 : 4, any ? 0.55 : 0.8);
      if (any) { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) this.flow(core, h, h.type, i / 3); g.globalCompositeOperation = 'source-over'; }
      for (const p of ['A', 'B', 'C']) {
        const on = tree[h.type][p][0], first = this.byKey.get(`${h.type}${p}0`);
        this.line(h, first, on ? HEX[h.type] : '#2a3b57', on ? 4 : 3, on ? 0.6 : 0.8);
        if (on) { g.globalCompositeOperation = 'lighter'; this.flow(h, first, h.type, p.charCodeAt(0) * 0.37); g.globalCompositeOperation = 'source-over'; }
        L.edges.forEach(([a, b], i) => {
          const A = this.byKey.get(`${h.type}${p}${a}`), B = this.byKey.get(`${h.type}${p}${b}`), oa = tree[h.type][p][a], ob = tree[h.type][p][b];
          if (oa && ob) {
            this.line(A, B, HEX[h.type], 9, 0.16); this.line(A, B, HEX[h.type], 3, 0.85);
            g.globalCompositeOperation = 'lighter'; this.flow(A, B, h.type, i * 0.29); g.globalCompositeOperation = 'source-over';
          } else this.line(A, B, oa ? HEX[h.type] : '#2a3b57', oa ? 2 : 2, oa ? 0.45 : 0.75);
        });
      }
    }

    for (const n of this.nodes) {
      const st = this.state(n), last = n.id === 9, c = HEX[n.type], hot = this.hover === n || this.selected === n;
      let r = last ? 27 : 17;
      if (this.pop && this.pop.n === n) { this.pop.t += dt; r *= 1 + 0.7 * Math.max(0, 1 - this.pop.t * 3); if (this.pop.t > 0.4) this.pop = null; }
      if (st === 'owned') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; const q = r * 4.2; g.drawImage(this.glow[n.type], n.x - q / 2, n.y - q / 2, q, q); g.globalCompositeOperation = 'source-over'; }
      if (st === 'open') { g.globalAlpha = 0.25 + 0.25 * Math.sin(this.time * 4 + n.x); g.strokeStyle = c; g.lineWidth = 3; this.hex(n.x, n.y, r + 7 + 2 * Math.sin(this.time * 4 + n.x)); g.stroke(); }
      g.globalAlpha = 1;
      g.fillStyle = st === 'owned' ? c : '#101a2b';
      g.strokeStyle = st === 'locked' ? '#3a4c69' : c; g.lineWidth = hot ? 4 : 2.6;
      this.hex(n.x, n.y, r); g.fill(); g.stroke();
      if (st === 'owned') { g.fillStyle = '#ffffffcc'; this.hex(n.x, n.y, r * 0.42); g.fill(); }
      else if (last) { g.globalAlpha = st === 'locked' ? 0.4 : 1; g.fillStyle = st === 'locked' ? '#5a6d8c' : c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 - 1.5708, q = i % 2 ? 5.5 : 13; g.lineTo(n.x + Math.cos(a) * q, n.y + Math.sin(a) * q); } g.fill(); }
      else if (st === 'open' || st === 'short') { g.globalAlpha = st === 'open' ? 1 : 0.4; g.fillStyle = c; g.fillRect(n.x - 6, n.y - 1.3, 12, 2.6); g.fillRect(n.x - 1.3, n.y - 6, 2.6, 12); }
      if (this.selected === n) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2.5; this.hex(n.x, n.y, r + 9); g.stroke(); }
    }

    // Núcleo, torres e nomes dos ramos.
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(this.glow.rail, -130, -130, 260, 260); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    crystalFrame(g, Math.floor(this.time * 9), 0, -6, 150);
    const px = 1 / v.k;
    for (const h of this.hubs) {
      g.fillStyle = '#0d1524'; g.strokeStyle = HEX[h.type]; g.lineWidth = 3;
      this.hex(h.x, h.y, 60); g.fill(); g.globalAlpha = 0.75; g.stroke(); g.globalAlpha = 1;
      g.drawImage(h.pic, h.x - 122, h.y - 128, 244, 244);
      const size = Math.max(22, 14 * px);
      g.font = `700 ${size}px "Chakra Petch"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = HEX[h.type];
      g.fillText(DATA.TOWERS[h.type].name, h.x, h.y + 60 + size * 0.75);
      ['A', 'B', 'C'].forEach((p, i) => {
        const a = (CORNER[h.type] * 90 - 75 + i * 30) * Math.PI / 180, end = START + 316 + 34 + 12 * px, x = Math.cos(a) * end * SX, y = Math.sin(a) * end * SY;
        const own = tree[h.type][p].filter(Boolean).length, fs = Math.max(19, 12.5 * px);
        g.font = `700 ${fs}px "Chakra Petch"`; g.textAlign = x > 0 ? 'left' : 'right';
        const flat = Math.abs(Math.cos(a)) < 0.5; if (flat) g.textAlign = 'center';
        const ox = flat ? 0 : (x > 0 ? -1 : 1) * 14, oy = flat ? Math.sign(y) * fs * 0.2 : 0;
        g.fillStyle = own ? HEX[h.type] : '#a9b8cd'; g.fillText(DATA.TREE_EFFECTS[h.type][p].label, x + ox, y + oy);
        g.font = `600 ${fs * 0.8}px "Chakra Petch"`; g.fillStyle = '#8193ad'; g.fillText(`${own} de 10`, x + ox, y + oy + fs * 0.98);
      });
    }

    g.globalCompositeOperation = 'lighter';
    this.sparks = this.sparks.filter(s => {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.95; s.vy *= 0.95;
      g.globalAlpha = Math.max(0, Math.min(1, s.life * 2)); g.drawImage(this.glow[s.type], s.x - 10, s.y - 10, 20, 20);
      return s.life > 0;
    });
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
}
