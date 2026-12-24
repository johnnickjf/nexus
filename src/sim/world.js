import { DATA } from './data.js';
import { MAPS } from './maps.js';
import { MATH_UTILS } from './math.js';
import { Enemy } from './enemy.js';
import { Tower } from './tower.js';
import { Projectile } from './projectile.js';
import { makeRng } from './rng.js';

export const STEP = 1 / 60;
const UNDO_SECONDS = 5;

// Uma partida inteira, sem desenho, som ou save. Quem mostra o jogo chama
// advance(dt) e lê a lista de eventos em drain().
export class World {
  // `cleared` é a maior wave que o jogador já limpou neste setor e `completed`
  // diz se ele já venceu: os dois só mudam quantas estrelas a partida rende.
  constructor({ mapId, mode = 'normal', tree = null, seed = (Math.random() * 2 ** 31) | 0, combos = [], abilities = Object.keys(DATA.ABILITIES), cleared = 0, completed = false }) {
    this.map = MAPS.get(mapId);
    this.mode = mode;
    this.tree = tree;
    this.combos = combos;
    this.seed = seed;
    this.abilities = abilities;
    this.cleared = cleared;
    this.completed = completed;
    this.rng = makeRng(seed);

    this.time = 0;
    this.acc = 0;
    this.enemies = [];
    this.towers = [];
    this.projectiles = [];
    this.strikes = [];
    this.zones = [];
    this.drones = [];
    this.events = [];
    this.occupied = {};

    this.coins = DATA.ECONOMY.startingCoins;
    this.coreMaxHp = this.coreHp = this.map.coreHp;
    this.starsEarned = 0;
    this.kills = 0;
    this.repositionsLeft = DATA.ECONOMY.repositionsPerMap;
    this.abilityReadyAt = Object.fromEntries(Object.keys(DATA.ABILITIES).map(id => [id, 0]));
    this.undo = null;

    this.wave = 0;
    this.totalWaves = mode === 'infinite' ? Infinity : this.map.totalWaves;
    this.waveState = 'betweenWaves';
    this.breakElapsed = 0;
    this.spawnQueue = [];
    this.waveTime = 0;
    this.nextWave = this.map.waveGenerator(1, this.rng);
    this.result = null;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  // Passo fixo: o resultado não depende da taxa de quadros do monitor.
  advance(dt) {
    this.acc += dt;
    while (this.acc >= STEP - 1e-9 && !this.result) { this.acc -= STEP; this.step(STEP); }
  }

  step(dt) {
    this.time += dt;
    if (this.undo && this.time > this.undo.until) this.undo = null;
    this.stepWave(dt);
    if (this.result) return;
    this.stepEnemies(dt);
    if (this.result) return;
    this.stepTowers();
    this.stepProjectiles(dt);
    this.stepAbilities(dt);
  }

  // ── Waves ────────────────────────────────────────────────────────────────
  get breakDuration() {
    return this.wave === 0 ? DATA.ECONOMY.firstWaveDelay : DATA.ECONOMY.waveBreakDuration;
  }
  get breakLeft() {
    return this.waveState === 'betweenWaves' ? Math.max(0, this.breakDuration - this.breakElapsed) : 0;
  }

  skipBreak() { if (this.waveState === 'betweenWaves') this.breakElapsed = 1e9; }

  // O que vem na próxima wave, para mostrar antes.
  get preview() {
    const types = new Map(), immune = new Set();
    for (const e of this.nextWave.enemies) {
      types.set(e.type, (types.get(e.type) || 0) + 1);
      for (const m of e.modifiers) {
        if (m.startsWith('shield')) immune.add('rail');
        if (m === 'lightning') immune.add('ice');
      }
    }
    return { types: [...types].map(([type, count]) => ({ type, count })), immune: [...immune] };
  }

  stepWave(dt) {
    if (this.waveState === 'betweenWaves') {
      this.breakElapsed += dt;
      if (this.breakElapsed < this.breakDuration) return;
      this.wave++;
      this.spawnQueue = [...this.nextWave.enemies].sort((a, b) => a.delay - b.delay);
      this.nextWave = this.map.waveGenerator(this.wave + 1, this.rng);
      this.waveTime = 0;
      this.waveState = 'spawning';
      this.emit('waveStart', { wave: this.wave, boss: this.spawnQueue.some(e => DATA.ENEMIES[e.type].isBoss) });
      return;
    }
    if (this.waveState === 'spawning') {
      this.waveTime += dt;
      while (this.spawnQueue.length && this.waveTime >= this.spawnQueue[0].delay) {
        const n = this.spawnQueue.shift();
        this.spawn(n.type, n.modifiers);
      }
      if (!this.spawnQueue.length) this.waveState = 'clearing';
    }
    if (this.waveState === 'clearing' && !this.enemies.length) {
      const E = DATA.ECONOMY;
      const fresh = this.mode === 'normal' && this.wave > this.cleared;
      const stars = this.mode === 'infinite' ? E.starsInfiniteWave : fresh ? E.starsPerWave + (this.wave % 5 === 0 ? E.bossWaveStarBonus : 0) : E.starsRepeatWave;
      this.starsEarned += stars;
      this.coins += E.waveCompleteBonus;
      this.emit('waveClear', { wave: this.wave, stars, coins: E.waveCompleteBonus });
      if (this.wave >= this.totalWaves) {
        const bonus = this.completed ? 0 : E.mapCompleteStarBonus;
        this.starsEarned += bonus;
        this.result = 'victory';
        this.emit('victory', { stars: bonus, medals: this.medals });
        return;
      }
      this.waveState = 'betweenWaves';
      this.breakElapsed = 0;
    }
  }

  // Medalhas: vencer, vencer com metade do núcleo, vencer sem perder nada.
  get medals() { return this.coreHp >= this.coreMaxHp ? 3 : this.coreHp * 2 >= this.coreMaxHp ? 2 : 1; }

  spawn(type, modifiers = [], setup = null) {
    const e = new Enemy(type, this.wave, modifiers, this.map, this.mode, this.rng);
    if (setup) setup(e);
    this.enemies.push(e);
    this.emit('spawn', { enemy: e });
    return e;
  }

  // ── Inimigos ─────────────────────────────────────────────────────────────
  stepEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.dead) e.tick(dt);
      if (e.dead) {
        this.creditKill(e);
        this.enemies.splice(i, 1);
      } else if (e.reachedEnd) {
        this.enemies.splice(i, 1);
        this.coreHp = Math.max(0, this.coreHp - e.coreDamage);
        this.emit('coreHit', { enemy: e, damage: e.coreDamage });
        if (this.coreHp === 0) {
          this.result = 'defeat';
          this.emit('defeat');
          return;
        }
      }
    }
  }

  // Toda morte passa por aqui uma vez só, venha de tiro, fogo ou míssil.
  creditKill(e) {
    if (e.credited) return;
    e.credited = true;
    this.coins += e.coinReward;
    this.kills++;
    if (e.lastTower) e.lastTower.kills++;
    this.emit('kill', { enemy: e, reward: e.coinReward, source: e.lastHitBy });
    if (e.split) for (let i = 0; i < e.split.count; i++) {
      this.spawn(e.split.type, [], c => {
        c.hp = c.maxHp = Math.max(1, Math.floor(c.maxHp * e.split.hpMul));
        c.coinReward = Math.ceil(c.coinReward / 2);
        c.fromSplit = true;
        const d = (i - (e.split.count - 1) / 2) * 20 / this.map.pathLength;
        c.placeAt(e.pathProgress + d);
      });
    }
  }

  enemiesInRadius(x, y, r) {
    return this.enemies.filter(e => !e.dead && !e.reachedEnd && MATH_UTILS.distSq(e.x, e.y, x, y) <= r * r);
  }

  findTarget(tower) {
    let best = null, progress = -1;
    for (const e of this.enemies) {
      if (e.dead || e.reachedEnd || e.invulnerable || e.immunities.includes(tower.type)) continue;
      if (MATH_UTILS.distSq(e.x, e.y, tower.x, tower.y) > tower.range * tower.range) continue;
      if (e.pathProgress > progress) { progress = e.pathProgress; best = e; }
    }
    return best;
  }

  // ── Torres ───────────────────────────────────────────────────────────────
  // Ponto onde o tiro e o inimigo se encontram: refina a estimativa do tempo de voo.
  leadPoint(tower, enemy) {
    const speed = tower.projectileDef.speed;
    let p = { x: enemy.x, y: enemy.y };
    if (!speed) return p;
    for (let i = 0; i < 5; i++) {
      p = enemy.positionIn(MATH_UTILS.dist(tower.x, tower.y, p.x, p.y) / speed);
    }
    return p;
  }

  stepTowers() {
    for (const t of this.towers) {
      const target = this.findTarget(t);
      t.target = target;
      if (!target || !t.canFire(this.time)) continue;
      t.lastShotTime = this.time;
      this.fire(t, target);
    }
  }

  fire(t, target) {
    const aim = this.leadPoint(t, target);
    const base = {
      sourceTowerType: t.type, tower: t, x: t.x, y: t.y, targetX: aim.x, targetY: aim.y,
      damage: t.damage, critMul: t.critMul, speed: t.projectileDef.speed
    };
    const crit = () => this.rng() < t.critChance;
    const add = extra => {
      const p = new Projectile({ ...base, ...extra });
      this.projectiles.push(p);
      return p;
    };
    let burst = false;

    if (t.type === 'rail') {
      t.shotCounter = (t.shotCounter || 0) + 1;
      const pierceLeft = Math.floor(t.pierceBase);
      burst = !!t.burstEvery && t.shotCounter % t.burstEvery === 0;
      const angle = Math.atan2(aim.y - t.y, aim.x - t.x);
      const dist = MATH_UTILS.dist(t.x, t.y, aim.x, aim.y);
      for (const i of burst ? [-1, 0, 1] : [0]) {
        const a = angle + i * 0.16, d = burst ? 1500 : dist;
        add({ targetX: t.x + Math.cos(a) * d, targetY: t.y + Math.sin(a) * d, isCrit: crit(), pierceLeft });
      }
    } else if (t.type === 'ice') {
      add({ slow: { ...t.slowEffect }, aoeRadius: t.aoeRadius, fragilityBonus: t.fragilityBonus });
    } else if (t.type === 'nova') {
      add({ kind: 'arc', burn: { ...t.burnEffect }, aoeRadius: t.aoeRadius, chainCount: t.chainCount || 0 });
    } else {
      for (let i = 0; i <= (t.multiShot || 0); i++) {
        add({
          kind: 'hitscan', target, isCrit: crit(), ignoresShield: t.ignoresShield,
          shieldBreakBonus: t.shieldBreakBonus, canExecute: t.canExecute,
          headshotKill: !!t.headshotChance && this.rng() < t.headshotChance
        });
      }
    }
    this.emit('shot', { tower: t, target, x: aim.x, y: aim.y, burst });
  }

  // ── Projéteis e dano ─────────────────────────────────────────────────────
  stepProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.kind === 'hitscan') {
        if (!p.hasFired) {
          p.hasFired = true;
          // O alvo pode ter morrido no disparo anterior do mesmo multi-tiro.
          const t = p.target.dead ? this.findTarget(p.tower) : p.target;
          if (t) { p.targetX = t.x; p.targetY = t.y; this.applyHit(t, p); }
        }
        if ((p.visualTime -= dt) <= 0) p.dead = true;
        continue;
      }
      const px = p.x, py = p.y;
      p.tick(dt);
      if (p.kind === 'arc') {
        if (p.exploded) this.explode(p);
        continue;
      }
      for (const e of this.enemies) {
        if (e.dead || p.hitEnemies.has(e.id)) continue;
        if (!MATH_UTILS.lineCircleHit(px, py, p.x, p.y, e.x, e.y, e.size + 6)) continue;
        p.hitEnemies.add(e.id);
        this.applyHit(e, p);
        if (p.sourceTowerType === 'ice') {
          this.emit('explosion', { x: e.x, y: e.y, radius: p.aoeRadius, source: 'ice', chain: 0 });
          for (const o of this.enemiesInRadius(e.x, e.y, p.aoeRadius)) {
            if (p.hitEnemies.has(o.id)) continue;
            p.hitEnemies.add(o.id);
            this.applyHit(o, p);
          }
        }
        if (p.pierceLeft-- <= 0) { p.dead = true; break; }
      }
    }
    this.projectiles = this.projectiles.filter(p => !p.dead);
  }

  explode(p) {
    this.emit('explosion', { x: p.x, y: p.y, radius: p.aoeRadius, source: 'nova', chain: 0 });
    const victims = this.enemiesInRadius(p.x, p.y, p.aoeRadius);
    victims.forEach(v => this.applyHit(v, p));

    const already = new Set(victims.map(v => v.id));
    let { x, y } = p, damage = p.damage;
    for (let c = 1; c <= p.chainCount; c++) {
      let next = null, best = p.aoeRadius * 1.5;
      for (const e of this.enemies) {
        if (e.dead || already.has(e.id)) continue;
        const d = MATH_UTILS.dist(e.x, e.y, x, y);
        if (d <= best) { best = d; next = e; }
      }
      if (!next) break;
      damage = Math.floor(damage * 0.55);
      x = next.x; y = next.y;
      this.emit('explosion', { x, y, radius: p.aoeRadius, source: 'nova', chain: c });
      for (const v of this.enemiesInRadius(x, y, p.aoeRadius)) {
        if (already.has(v.id)) continue;
        already.add(v.id);
        this.applyHit(v, { ...p, damage });
      }
    }
  }

  applyHit(e, hit) {
    const source = hit.sourceTowerType;
    if (e.dead || e.invulnerable || e.immunities.includes(source)) return;

    let damage = hit.damage * (hit.isCrit ? hit.critMul : 1) * e.status.multiplier('damageTaken');
    let combo = null;
    for (const c of this.combos) {
      if (c.source === source && e.status.has(c.tag)) { damage *= c.mul; combo = c; }
    }

    if (e.shield && !hit.ignoresShield) {
      e.shield.hp -= 1 + hit.shieldBreakBonus;
      const broke = e.shield.hp <= 0;
      if (broke) {
        e.shield = null;
        e.immunities = e.immunities.filter(i => i !== 'rail');
      }
      this.emit('shieldHit', { enemy: e, broke, source });
      if (source === 'ice') this.applyStatuses(e, hit);
      return;
    }

    const dealt = Math.min(damage, e.hp);
    e.hp -= damage;
    e.hitFlash = 0.08;
    e.lastHitBy = source;
    if (hit.tower) { hit.tower.damageDealt += dealt; e.lastTower = hit.tower; }
    this.applyStatuses(e, hit);

    const finisher = !e.isBoss && e.hp > 0 &&
      (hit.headshotKill ? 'headshot' : hit.canExecute && e.hp / e.maxHp <= 0.2 ? 'execute' : null);
    if (finisher && hit.tower) hit.tower.damageDealt += e.hp;
    this.emit('hit', { enemy: e, damage: dealt, crit: hit.isCrit, combo, finisher, source });
    if (e.hp <= 0 || finisher) { e.dead = true; e.dieFlash = 0.3; this.creditKill(e); }
  }

  applyStatuses(e, hit) {
    if (hit.slow) e.status.apply('slow', { percent: hit.slow.percent * e.slowResist }, hit.slow.duration);
    if (hit.burn) e.status.apply('burn', { dps: hit.burn.dps }, hit.burn.duration);
    if (hit.fragilityBonus > 0 && e.slow) e.status.apply('fragile', { bonus: hit.fragilityBonus }, e.slow.timeLeft);
  }

  // ── Habilidades do jogador ───────────────────────────────────────────────
  abilityLeft(id) { return Math.max(0, this.abilityReadyAt[id] - this.time); }
  canCast(id) { return !this.result && this.abilities.includes(id) && this.abilityLeft(id) <= 0; }

  // `where` é um ponto { x, y } ou uma torre, conforme a habilidade pede.
  cast(id, where = null) {
    if (!this.canCast(id)) return false;
    const a = DATA.ABILITIES[id];
    if (a.target === 'tower' && !this.towers.includes(where)) return false;
    if ((a.target === 'point' || a.target === 'path') && !where) return false;
    this.abilityReadyAt[id] = this.time + a.cooldown;
    this[`cast_${id}`](a, where);
    return true;
  }

  cast_missile(a, { x, y }) {
    this.strikes.push({ x, y, at: this.time + a.delay });
    this.emit('missileLaunch', { x, y, delay: a.delay, radius: a.radius });
  }

  // A armadilha encaixa sozinha no ponto da pista mais próximo do clique.
  cast_trap(a, where) {
    const p = MATH_UTILS.nearestOnPath(this.map.path, where.x, where.y);
    const z = { x: p.x, y: p.y, radius: a.radius, from: this.time, until: this.time + a.duration };
    this.zones.push(z);
    this.emit('trap', { zone: z });
  }

  cast_drone(a) {
    const c = this.map.path.at(-1);
    const d = { x: c.x, y: c.y, vx: 0, vy: 0, from: this.time, until: this.time + a.duration, next: this.time + 0.5, target: null };
    this.drones.push(d);
    this.emit('droneLaunch', { drone: d });
  }

  cast_overload(a, tower) {
    tower.overloadUntil = this.time + a.duration;
    this.emit('overload', { tower, duration: a.duration });
  }

  cast_pulse(a) {
    const c = this.map.path.at(-1);
    for (const e of this.enemies) {
      if (e.dead || e.reachedEnd) continue;
      e.status.apply('slow', { percent: a.slow * e.slowResist }, a.duration);
      if (!e.isBoss) e.status.apply('stun', { power: 1 }, a.stun);
    }
    this.emit('pulse', { x: c.x, y: c.y });
  }

  stepAbilities(dt) {
    if (this.strikes.length) {
      const a = DATA.ABILITIES.missile;
      for (const s of this.strikes) {
        if (this.time < s.at) continue;
        s.done = true;
        this.emit('explosion', { x: s.x, y: s.y, radius: a.radius, source: 'missile', chain: 0 });
        for (const e of this.enemiesInRadius(s.x, s.y, a.radius)) {
          this.applyHit(e, {
            sourceTowerType: 'missile', damage: a.damage(this.wave), critMul: 1,
            shieldBreakBonus: a.shieldDamage - 1
          });
        }
      }
      this.strikes = this.strikes.filter(s => !s.done);
    }
    if (this.zones.length) {
      const a = DATA.ABILITIES.trap;
      this.zones = this.zones.filter(z => this.time < z.until);
      for (const z of this.zones) for (const e of this.enemiesInRadius(z.x, z.y, z.radius)) {
        e.status.apply('slow', { percent: a.slow * e.slowResist }, 0.4);
      }
    }
    if (this.drones.length) this.stepDrones(dt);
  }

  stepDrones(dt) {
    const a = DATA.ABILITIES.drone, core = this.map.path.at(-1);
    for (const d of this.drones) {
      let best = null;
      for (const e of this.enemies) {
        if (!e.dead && !e.reachedEnd && !e.invulnerable && (!best || e.pathProgress > best.pathProgress)) best = e;
      }
      d.target = best;
      // Circula o alvo em vez de parar em cima dele.
      const t = this.time * 1.9, goal = best || core;
      const gx = goal.x + Math.cos(t) * 62, gy = goal.y + Math.sin(t) * 46;
      const dx = gx - d.x, dy = gy - d.y, l = Math.hypot(dx, dy) || 1, v = Math.min(a.speed, l * 4);
      const k = 1 - Math.exp(-dt * 6);
      d.vx += (dx / l * v - d.vx) * k; d.vy += (dy / l * v - d.vy) * k;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (best && this.time >= d.next && MATH_UTILS.dist(best.x, best.y, d.x, d.y) <= a.range) {
        d.next = this.time + a.interval;
        this.emit('droneShot', { drone: d, target: best });
        this.applyHit(best, { sourceTowerType: 'drone', damage: a.damage(this.wave), critMul: 1, shieldBreakBonus: 0 });
      }
    }
    const over = this.drones.filter(d => this.time >= d.until);
    if (!over.length) return;
    this.drones = this.drones.filter(d => this.time < d.until);
    over.forEach(d => this.emit('droneEnd', { drone: d }));
  }

  // ── Ações do jogador. Devolvem true quando deram certo. ──────────────────
  isFree(slotIndex) { return !this.occupied[slotIndex]; }

  build(type, slotIndex) {
    const cost = DATA.TOWERS[type].cost;
    if (!this.isFree(slotIndex) || this.coins < cost) return null;
    this.coins -= cost;
    const t = new Tower(type, slotIndex, this.map.slots[slotIndex], this.tree);
    this.towers.push(t);
    this.occupied[slotIndex] = t;
    this.emit('build', { tower: t });
    return t;
  }

  upgrade(t, path) {
    const u = t.nextUpgrade(path);
    if (!u.ok || this.coins < u.cost) return false;
    const before = t.tier;
    this.coins -= u.cost;
    t.applyUpgrade(path);
    this.emit('upgrade', { tower: t, path, tierUp: t.tier > before });
    return true;
  }

  refund(t) { return Math.floor(t.totalSpent * DATA.ECONOMY.sellRefundPercent); }

  sell(t) {
    if (!this.towers.includes(t)) return false;
    const refund = this.refund(t);
    this.coins += refund;
    this.towers = this.towers.filter(o => o !== t);
    delete this.occupied[t.slotIndex];
    this.undo = { tower: t, refund, until: this.time + UNDO_SECONDS };
    this.emit('sell', { tower: t, refund });
    return true;
  }

  undoSell() {
    const u = this.undo;
    if (!u || !this.isFree(u.tower.slotIndex) || this.coins < u.refund) return false;
    this.coins -= u.refund;
    this.towers.push(u.tower);
    this.occupied[u.tower.slotIndex] = u.tower;
    this.undo = null;
    this.emit('build', { tower: u.tower, undo: true });
    return true;
  }

  move(t, slotIndex) {
    if (this.repositionsLeft <= 0 || !this.isFree(slotIndex)) return false;
    const from = { x: t.x, y: t.y }, slot = this.map.slots[slotIndex];
    delete this.occupied[t.slotIndex];
    Object.assign(t, { x: slot.x, y: slot.y, slotIndex });
    this.occupied[slotIndex] = t;
    this.repositionsLeft--;
    this.emit('move', { tower: t, from });
    return true;
  }

  towerAt(x, y, r) {
    return this.towers.find(t => MATH_UTILS.distSq(t.x, t.y, x, y) <= r * r) || null;
  }
}
