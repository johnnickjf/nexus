// Efeitos da versão clássica, alimentados pelos eventos da simulação.
window.ClassicFx = class ClassicFx {
  constructor() { this.deathFx = []; this.explosions = []; }

  tick(dt) {
    for (const list of [this.deathFx, this.explosions]) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].life -= dt;
        if (list[i].life <= 0) list.splice(i, 1);
      }
    }
  }

  death(e) {
    this.deathFx.push({ x: e.x, y: e.y, size: e.size, color: e.color, life: 0.3, max: 0.3, boss: e.isBoss });
  }

  explosion(x, y, radius, color, life = 0.45) {
    this.explosions.push({ x, y, radius, color, life, max: life });
  }

  renderDeaths(ctx) {
    // death flashes — expanding white ring + fading circle
    this.deathFx.forEach(f => {
      const t = f.life / f.max;
      const grow = 1 - t;
      ctx.save();
      ctx.globalAlpha = t * 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = f.color;
      ctx.shadowBlur = f.boss ? 28 : 16;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * (0.6 + grow * 1.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = t * 0.6;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * (1 + grow * 2.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  renderExplosions(ctx) {
    // explosions: expanding ring + radial burst
    this.explosions.forEach(ex => {
      const t = ex.life / ex.max;
      const grow = 1 - t;
      const r = ex.radius * (0.5 + grow * 1.1);
      ctx.save();
      // soft fill
      const g = ctx.createRadialGradient(ex.x, ex.y, 0, ex.x, ex.y, r);
      g.addColorStop(0, RENDER._withAlpha('#fff0a0', 0.7 * t));
      g.addColorStop(0.3, RENDER._withAlpha(ex.color, 0.55 * t));
      g.addColorStop(1, RENDER._withAlpha(ex.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, r, 0, Math.PI * 2);
      ctx.fill();

      // expanding ring
      ctx.globalAlpha = t * 0.85;
      ctx.strokeStyle = ex.color;
      ctx.shadowColor = ex.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2 * t + 1;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // burst lines
      ctx.shadowBlur = 6;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = t * 0.8;
      const lines = 10;
      for (let i = 0; i < lines; i++) {
        const a = (i / lines) * Math.PI * 2;
        const r1 = r * 0.45;
        const r2 = r * 1.0;
        ctx.beginPath();
        ctx.moveTo(ex.x + Math.cos(a) * r1, ex.y + Math.sin(a) * r1);
        ctx.lineTo(ex.x + Math.cos(a) * r2, ex.y + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();
    });
  }
};
