import { World } from '../src/sim/world.js';
import { DATA } from '../src/sim/data.js';
import { MATH_UTILS } from '../src/sim/math.js';

// Jogador automático simples: constrói onde a pista fica mais tempo no alcance
// e gasta o resto em upgrades. Serve para medir se um setor pode ser vencido.
export function play({ mapId, seed, missile = false, tree = null, combos = [] }) {
  const w = new World({ mapId, seed, tree, combos });
  const samples = Array.from({ length: 120 }, (_, i) => MATH_UTILS.positionOnPath(w.map.path, w.map.pathLength, i / 119));
  const cover = (slot, range) => samples.filter(p => MATH_UTILS.dist(p.x, p.y, slot.x, slot.y) <= range).length;
  const order = ['rail', 'sniper', 'rail', 'sniper', 'nova', 'rail', 'sniper', 'nova', 'sniper'];
  const paths = { rail: ['B', 'C'], ice: ['A', 'B'], sniper: ['C', 'A'], nova: ['B', 'A'] };
  let guard = 0;
  while (!w.result && guard++ < 60 * 60 * 30) {
    if (guard % 15 === 0) {
      const type = order[w.towers.length];
      if (type && (w.coins >= DATA.TOWERS[type].cost)) {
        const free = w.map.slots.map((s, i) => ({ i, c: cover(s, DATA.TOWERS[type].range) })).filter(s => w.isFree(s.i));
        if (free.length) w.build(type, free.sort((a, b) => b.c - a.c)[0].i);
      } else if (!type) {
        for (const t of w.towers) for (const p of paths[t.type]) {
          const u = t.nextUpgrade(p);
          if (u.ok && w.coins >= u.cost) w.upgrade(t, p);
        }
      }
      if (missile && w.enemies.length > 4 && !w.abilityLeft('missile')) {
        const e = w.enemies.reduce((a, b) => (b.pathProgress > a.pathProgress ? b : a));
        const p = e.positionIn(DATA.ABILITIES.missile.delay);
        w.castMissile(p.x, p.y);
      }
    }
    w.step(1 / 60);
    w.drain();
  }
  return w;
}
