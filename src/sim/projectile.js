export class Projectile {
  constructor(opts) {
    Object.assign(this, {
      kind: 'linear', speed: 600, damage: 0, isCrit: false, critMul: 2, ignoresShield: false,
      pierceLeft: 0, aoeRadius: 0, slow: null, burn: null, fragilityBonus: 0, shieldBreakBonus: 0,
      canExecute: false, headshotKill: false, chainCount: 0, visualDuration: 0.12
    }, opts);
    this.id = Projectile.nextId++;
    this.startX = this.x;
    this.startY = this.y;
    this.hitEnemies = new Set();
    this.dead = false;
    this.exploded = false;
    this.age = 0;

    const dx = this.targetX - this.x, dy = this.targetY - this.y;
    const len = Math.hypot(dx, dy) || 1;
    this.dirX = dx / len;
    this.dirY = dy / len;
    this.vx = this.dirX * this.speed;
    this.vy = this.dirY * this.speed;
    this.totalDist = len;
    this.traveled = 0;
    this.visualTime = this.visualDuration;
  }

  tick(dt) {
    this.age += dt;
    if (this.age > 3) { this.dead = true; return; }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.traveled += this.speed * dt;
    if (this.traveled < this.totalDist) return;
    if (this.kind === 'arc') {
      this.x = this.targetX;
      this.y = this.targetY;
      this.exploded = true;
      this.dead = true;
    } else if (this.pierceLeft <= 0 && this.traveled > this.totalDist + 24) {
      this.dead = true;
    }
  }
}
Projectile.nextId = 1;
