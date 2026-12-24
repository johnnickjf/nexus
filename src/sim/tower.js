import { DATA } from './data.js';

export const PATHS = ['A', 'B', 'C'];

export class Tower {
  constructor(type, slotIndex, slot, tree) {
    this.id = Tower.nextId++;
    this.type = type;
    this.slotIndex = slotIndex;
    this.x = slot.x;
    this.y = slot.y;

    const def = DATA.TOWERS[type];
    this.damage = def.damage;
    this.range = def.range;
    this.cooldown = def.cooldown;
    this.critChance = def.critChance;
    this.critMul = def.critMul ?? 2;
    this.projectileDef = def.projectile;
    this.color = def.color;
    this.pierceBase = 0;
    this.fragilityBonus = 0;
    this.aoeRadius = def.projectile.aoeRadius || 0;
    this.slowEffect = def.projectile.slow ? { ...def.projectile.slow } : null;
    this.burnEffect = def.projectile.burn ? { ...def.projectile.burn } : null;
    this.ignoresShield = false;
    this.canExecute = false;
    this.shieldBreakBonus = 0;

    this.applyTree(tree);

    // Base depois da árvore: os upgrades da partida partem daqui, nunca do valor atual.
    this._baseCooldown = this.cooldown;
    this._baseDamage = this.damage;
    this._baseAoeRadius = this.aoeRadius;
    this._baseSlowPercent = this.slowEffect ? this.slowEffect.percent : 0;
    this._baseBurnDps = this.burnEffect ? this.burnEffect.dps : 0;

    this.abilities = { A: { level: 0 }, B: { level: 0 }, C: { level: 0 } };
    this.totalSpent = def.cost;
    this.lastShotTime = -99;
    this.overloadUntil = 0;
    this.damageDealt = 0;
    this.kills = 0;
    this.selected = false;
  }

  applyTree(tree) {
    const mine = tree && tree[this.type];
    if (!mine) return;
    PATHS.forEach(path => {
      const owned = mine[path].filter(Boolean).length;
      if (owned) DATA.TREE_EFFECTS[this.type][path].apply(this, owned, mine[path][9] === true);
    });
  }

  // 0 a 3: define a aparência da torre.
  get tier() { return Math.max(...PATHS.map(p => this.abilities[p].level)); }

  // Dano por segundo num alvo só. Crítico entra com o multiplicador real.
  get dps() {
    const crit = 1 + this.critChance * (this.critMul - 1);
    const shots = 1 + (this.multiShot || 0);
    let dps = this.damage * crit * shots / this.cooldown;
    if (this.type === 'nova') dps += this.burnEffect.dps;
    return dps;
  }

  canFire(time) {
    const rate = time < this.overloadUntil ? DATA.ABILITIES.overload.rate : 1;
    return time - this.lastShotTime >= this.cooldown / rate;
  }

  isPathLocked(path) {
    // Só um caminho chega ao nível 3.
    return this.abilities[path].level === 2 &&
      PATHS.some(p => p !== path && this.abilities[p].level >= 3);
  }

  nextUpgrade(path) {
    const ab = this.abilities[path];
    if (ab.level >= 3) return { ok: false, reason: 'max' };
    if (this.isPathLocked(path)) return { ok: false, reason: 'locked' };
    return { ok: true, cost: DATA.RUN_UPGRADES[this.type][path].levels[ab.level].cost };
  }

  applyUpgrade(path) {
    const cfg = DATA.RUN_UPGRADES[this.type][path];
    const level = cfg.levels[this.abilities[path].level++];
    this.totalSpent += level.cost;
    cfg.apply(this, level);
  }
}
Tower.nextId = 1;
