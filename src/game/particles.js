import { Particle, ParticleContainer } from 'pixi.js';

// Partículas reaproveitadas: nada é criado ou destruído durante a partida.
export class Particles {
  constructor(max, texture, blendMode) {
    this.view = new ParticleContainer({ dynamicProperties: { position: true, vertex: true, rotation: true, color: true, uvs: true } });
    this.view.blendMode = blendMode;
    this.pool = [];
    this.next = 0;
    this.budget = 1;
    for (let i = 0; i < max; i++) {
      const p = new Particle({ texture, anchorX: 0.5, anchorY: 0.5, alpha: 0 });
      const o = { p, on: false };
      this.pool.push(o);
      this.view.addParticle(p);
    }
  }

  // sx/sy: tamanho em px do mundo no início; ex/ey no fim. delay segura a partícula.
  emit(texture, x, y, o) {
    if (this.budget < 1 && !o.keep && Math.random() > this.budget) return;
    const q = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    const s = o.size ?? 10, e = o.end ?? s;
    Object.assign(q, {
      on: true, t: -(o.delay || 0), life: o.life ?? 0.5, x, y, vx: o.vx || 0, vy: o.vy || 0,
      drag: o.drag || 0, grav: o.grav || 0, s, e, w: o.w ?? 1, h: o.h ?? 1, spin: o.spin || 0,
      alpha: o.alpha ?? 1, fadeIn: o.fadeIn || 0, pow: o.pow ?? 1
    });
    q.p.texture = texture;
    q.p.tint = o.tint ?? 0xffffff;
    q.p.rotation = o.rot || 0;
    q.p.alpha = 0;
  }

  update(dt) {
    for (const q of this.pool) {
      if (!q.on) continue;
      q.t += dt;
      if (q.t < 0) continue;
      const u = q.t / q.life, p = q.p;
      if (u >= 1) { q.on = false; p.alpha = 0; continue; }
      if (q.drag) { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; }
      q.vy += q.grav * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      const size = (q.s + (q.e - q.s) * (1 - (1 - u) * (1 - u))) / 128;
      p.x = q.x; p.y = q.y;
      p.scaleX = size * q.w; p.scaleY = size * q.h;
      p.rotation += q.spin * dt;
      p.alpha = q.alpha * (1 - u) ** q.pow * (q.fadeIn ? Math.min(1, u / q.fadeIn) : 1);
    }
  }

  clear() { for (const q of this.pool) { q.on = false; q.p.alpha = 0; } }
}
