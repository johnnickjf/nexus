// Desenho da versão clássica. As regras vivem em src/sim; aqui só se pinta.
import { Enemy } from '../../sim/enemy.js';
import { Tower } from '../../sim/tower.js';
import { Projectile } from '../../sim/projectile.js';

function classicTrail(p) {
  if (p.kind === 'hitscan') return [];
  const arc = p.kind === 'arc';
  const vx = arc ? p.dirX * p.speed : p.vx, vy = arc ? p.dirY * p.speed : p.vy;
  const n = arc ? 10 : 6, life = arc ? 0.25 : 0.12, out = [];
  for (let i = n; i > 0; i--) {
    const back = i / 60;
    if (back > p.age) continue;
    out.push({ x: p.x - vx * back, y: p.y - vy * back, life: Math.max(0, life * (1 - i / (n + 1))) });
  }
  return out;
}

Enemy.prototype.render = function(ctx) {
    const flashing = this.hitFlash > 0;
    const invu = this.invulnerable;

    if (invu) {
      ctx.save();
      ctx.globalAlpha = 0.35;
    }

    // Boss aura
    if (this.isBoss) {
      RENDER.glowCircle(ctx, this.x, this.y, this.size * 2.4, this.color, 0.9);
    }

    ctx.save();
    ctx.fillStyle = flashing ? '#ffffff' : this.color;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 1;

    if (this.shape === 'circle' || this.shape === 'circleRing' || this.shape === 'circleDashed') {
      ctx.beginPath();
      if (this.shape === 'circleDashed') {
        ctx.setLineDash([3, 2]);
        ctx.fillStyle = flashing ? '#ffffff' : this.color;
        ctx.globalAlpha = invu ? 0.35 : 0.5;
      }
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
      if (this.shape === 'circleRing') {
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (this.shape === 'circleDashed') {
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (this.shape === 'square') {
      RENDER.roundedRect(ctx, this.x - this.size, this.y - this.size, this.size * 2, this.size * 2, 2);
      ctx.fill();
    } else if (this.shape === 'hexagon') {
      RENDER.hexagon(ctx, this.x, this.y, this.size);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.3;
      ctx.stroke();
    }
    ctx.restore();

    // Boss crown
    if (this.isBoss) {
      ctx.save();
      ctx.fillStyle = this.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      const cy = this.y - this.size - 4;
      ctx.beginPath();
      ctx.moveTo(this.x - 6, cy + 3);
      ctx.lineTo(this.x - 4, cy - 3);
      ctx.lineTo(this.x - 2, cy + 1);
      ctx.lineTo(this.x, cy - 4);
      ctx.lineTo(this.x + 2, cy + 1);
      ctx.lineTo(this.x + 4, cy - 3);
      ctx.lineTo(this.x + 6, cy + 3);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.stroke();
      ctx.restore();
    }

    if (this.shield && this.shield.hp > 0) {
      const pulse = 0.55 + 0.45 * Math.sin(this.pulseTime * 3);
      ctx.save();
      // outer pulsing ring
      ctx.strokeStyle = this.shield.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.35 * pulse;
      ctx.shadowColor = this.shield.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size + 7, 0, Math.PI * 2);
      ctx.stroke();
      // inner solid shield
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.hasLightning) {
      ctx.save();
      ctx.strokeStyle = '#ffff44';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(this.x - 3, this.y - this.size - 4);
      ctx.lineTo(this.x + 1, this.y - this.size - 1);
      ctx.lineTo(this.x - 1, this.y - this.size - 1);
      ctx.lineTo(this.x + 3, this.y - this.size + 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.burn) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(Date.now() / 80);
      ctx.fillStyle = '#ff6622';
      ctx.beginPath();
      ctx.arc(this.x + this.size, this.y - this.size, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.slow) {
      ctx.save();
      ctx.fillStyle = DATA.COLORS.ice;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(this.x - this.size, this.y - this.size, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.fragile) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const barW = Math.max(this.size * 2.4, 22);
    const barY = this.y - this.size - 10;
    const hpRatio = this.hp / this.maxHp;
    const hpColor = hpRatio < 0.3 ? DATA.COLORS.danger : this.color;
    RENDER.hpBar(ctx, this.x - barW / 2, barY, barW, this.isBoss ? 5 : 4, hpRatio, hpColor,
      { glow: this.isBoss, pulseTime: this.pulseTime });

    // Death flash
    if (this.dieFlash > 0) {
      ctx.save();
      const t = this.dieFlash / 0.3;
      ctx.globalAlpha = t;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size * (1 + (1 - t) * 1.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (invu) ctx.restore();
  };

Tower.prototype.render = function(ctx) {
    if (this.selected) {
      ctx.save();
      ctx.strokeStyle = this.color;
      ctx.fillStyle = this.color;
      ctx.globalAlpha = 0.10;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 5]);
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.range, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // AOE radius preview (ice/nova) — only when > 0
      if (this.aoeRadius > 0) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.06;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.aoeRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.aoeRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    const animTime = (typeof window !== 'undefined' && window.game && window.game.scenes && window.game.scenes.game) ? window.game.scenes.game.gameTime : 0;
    RENDER.towerShape(ctx, this.type, this.x, this.y, 13, this.color, { selected: this.selected, time: animTime });

    const upCount = this.abilities.A.level + this.abilities.B.level + this.abilities.C.level;
    if (upCount > 0) {
      ctx.save();
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 4;
      for (let i = 0; i < Math.min(upCount, 9); i++) {
        const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
        const dx = Math.cos(a) * 18;
        const dy = Math.sin(a) * 18;
        ctx.beginPath();
        ctx.arc(this.x + dx, this.y + dy, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

Projectile.prototype.render = function(ctx) {
    // O rastro é só visual: sai da velocidade, não da simulação.
    this.trail = classicTrail(this);
    if (this.kind === 'hitscan') {
      const alpha = this.visualTime / this.visualDuration;
      const hitscanColor = this.color || DATA.COLORS.sniper;
      ctx.save();
      // wide soft outer pass
      ctx.globalAlpha = alpha * 0.35;
      ctx.strokeStyle = hitscanColor;
      ctx.shadowColor = hitscanColor;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.startX, this.startY);
      ctx.lineTo(this.targetX, this.targetY);
      ctx.stroke();
      // narrow bright inner
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = '#fff8d0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.startX, this.startY);
      ctx.lineTo(this.targetX, this.targetY);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (this.kind === 'arc') {
      const color = DATA.COLORS.nova;
      ctx.save();
      // particle trail
      this.trail.forEach((t, i) => {
        const a = (t.life / 0.25);
        ctx.globalAlpha = a * 0.6;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 3 * a + 1, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const color = this.sourceTowerType === 'ice' ? DATA.COLORS.ice : DATA.COLORS.rail;
    ctx.save();
    // trail
    this.trail.forEach((t, i) => {
      const a = (t.life / 0.12) * 0.7;
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 2 * a + 0.6, 0, Math.PI * 2);
      ctx.fill();
    });
    // tip
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
