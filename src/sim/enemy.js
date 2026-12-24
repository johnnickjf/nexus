import { DATA } from './data.js';
import { MATH_UTILS } from './math.js';
import { StatusSet } from './effects.js';

export class Enemy {
  constructor(type, wave, modifiers = [], mapData, mode = 'normal', rng = Math.random) {
    this.id = Enemy.nextId++;
    this.type = type;
    const def = DATA.ENEMIES[type];
    this.spawnWave = wave;

    let hp = DATA.computeHp(def.baseHp, def.hpPerWave, wave);
    if (mode === 'infinite' && wave > 15) {
      const w = wave - 15;
      let mul = 1 + w * 0.04 + Math.sqrt(w) * 0.3;
      // Boss já escala muito no linear (hpPerWave 80): amortece para não virar invencível.
      if (def.isBoss) mul = 1 + (mul - 1) * 0.45;
      hp = Math.floor(hp * mul);
    }
    // Dificuldade por mapa: boss recebe metade do bônus.
    if (mapData.hpMult && mapData.hpMult !== 1) {
      hp = Math.floor(hp * (def.isBoss ? 1 + (mapData.hpMult - 1) * 0.5 : mapData.hpMult));
    }
    this.maxHp = this.hp = hp;
    this.baseSpeed = def.speed * (mapData.speedMult || 1);
    this.size = def.size;
    this.color = def.color;
    this.shape = def.shape;
    this.isBoss = def.isBoss;
    this.coreDamage = def.coreDamage;
    this.coinReward = Math.floor(def.coinReward * (mapData.coinMult || 1));
    this.name = def.name;
    // Inimigos pesados resistem ao slow.
    this.slowResist = def.isBoss ? 0.4 : (type === 'tank' ? 0.5 : 1);

    this.mapData = mapData;
    this.pathProgress = 0;
    this.x = mapData.path[0].x;
    this.y = mapData.path[0].y;

    this.status = new StatusSet();
    this.shield = null;
    this.hasLightning = false;
    this.blink = null;
    this.immunities = [];
    modifiers.forEach(m => this.applyModifier(m));

    this.dead = false;
    this.reachedEnd = false;
    this.lastHitBy = null;
    // Só leitura para quem desenha.
    this.hitFlash = 0;
    this.dieFlash = 0;
    this.pulseTime = rng() * Math.PI * 2;
  }

  get slow() { return this.status.get('slow'); }
  get burn() { return this.status.get('burn'); }
  get fragile() { return this.status.get('fragile'); }

  applyModifier(mod) {
    const shield = { shield_blue: 'blue', shield_gold: 'gold', shield_red: 'red' }[mod];
    if (shield) {
      const s = DATA.SHIELDS[shield];
      this.shield = { hp: s.hp, maxHp: s.hp, color: s.color, type: shield };
      if (!this.immunities.includes('rail')) this.immunities.push('rail');
    } else if (mod === 'lightning') {
      this.hasLightning = true;
      if (!this.immunities.includes('ice')) this.immunities.push('ice');
    } else if (mod === 'blink') {
      this.blink = { phase: 'vulnerable', timeLeft: DATA.MODIFIERS.blink.vulnerableTime };
    } else if (mod.startsWith('immune_')) {
      this.immunities.push(mod.replace('immune_', ''));
    }
  }

  get invulnerable() { return !!this.blink && this.blink.phase === 'immune'; }

  get currentSpeed() {
    let s = this.baseSpeed;
    if (this.spawnWave > 20) {
      s *= Math.min(this.isBoss ? 1.8 : 2.5, 1 + (this.spawnWave - 20) * 0.01);
    }
    if (this.hasLightning) s *= DATA.MODIFIERS.lightningSpeedMul;
    return s * this.status.multiplier('speed');
  }

  // Onde o inimigo estará daqui a t segundos, se nada mudar.
  positionIn(t) {
    const p = Math.min(1, this.pathProgress + this.currentSpeed * t / this.mapData.pathLength);
    return MATH_UTILS.positionOnPath(this.mapData.path, this.mapData.pathLength, p);
  }

  tick(dt) {
    if (this.blink && (this.blink.timeLeft -= dt) <= 0) {
      const immune = this.blink.phase === 'vulnerable';
      this.blink.phase = immune ? 'immune' : 'vulnerable';
      this.blink.timeLeft = immune ? DATA.MODIFIERS.blink.immuneTime : DATA.MODIFIERS.blink.vulnerableTime;
    }

    const speed = this.currentSpeed;
    this.hp -= this.status.tick(dt);
    if (this.hp <= 0) { this.lastHitBy = this.lastHitBy || 'nova'; this.dead = true; return; }

    if (this.hitFlash > 0) this.hitFlash -= dt;
    this.pulseTime += dt;

    this.pathProgress += speed * dt / this.mapData.pathLength;
    if (this.pathProgress >= 1) { this.pathProgress = 1; this.reachedEnd = true; }
    const pos = MATH_UTILS.positionOnPath(this.mapData.path, this.mapData.pathLength, this.pathProgress);
    this.x = pos.x;
    this.y = pos.y;
  }
}
Enemy.nextId = 1;
