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
  constructor({ mapId, mode = 'normal', tree = null, seed = (Math.random() * 2 ** 31) | 0, combos = [] }) {
    this.map = MAPS.get(mapId);
    this.mode = mode;
    this.tree = tree;
    this.combos = combos;
    this.seed = seed;
    this.rng = makeRng(seed);

    this.time = 0;
    this.acc = 0;
    this.enemies = [];
    this.towers = [];
    this.projectiles = [];
    this.strikes = [];
    this.events = [];
    this.occupied = {};

    this.coins = DATA.ECONOMY.startingCoins;
    this.coreMaxHp = this.coreHp = this.map.coreHp;
    this.starsEarned = 0;
    this.kills = 0;
    this.repositionsLeft = DATA.ECONOMY.repositionsPerMap;
    this.abilityReadyAt = { missile: 0 };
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
    this.stepStrikes(dt);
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
      this.emit('waveStart', { wave: this.wave, boss: this.spawnQueue.some(e => e.type === 'boss') });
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
      const stars = E.starsPerWave + (this.wave % 5 === 0 ? E.bossWaveStarBonus : 0);
      this.starsEarned += stars;
      this.coins += E.waveCompleteBonus;
      this.emit('waveClear', { wave: this.wave, stars, coins: E.waveCompleteBonus });
      if (this.wave >= this.totalWaves) {
        this.starsEarned += E.mapCompleteStarBonus;
        this.result = 'victory';
        this.emit('victory', { stars: E.mapCompleteStarBonus });
        return;
      }
      this.waveState = 'betweenWaves';
      this.breakElapsed = 0;
    }
  }

  spawn(type, modifiers = []) {
    const e = new Enemy(type, this.wave, modifiers, this.map, this.mode, this.rng);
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

  castMissile(x, y) {
    if (this.result || this.abilityLeft('missile') > 0) return false;
    const a = DATA.ABILITIES.missile;
    this.abilityReadyAt.missile = this.time + a.cooldown;
    this.strikes.push({ x, y, at: this.time + a.delay });
    this.emit('missileLaunch', { x, y, delay: a.delay, radius: a.radius });
    return true;
  }

  stepStrikes() {
    if (!this.strikes.length) return;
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
