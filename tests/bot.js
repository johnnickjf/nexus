import { World } from '../src/sim/world.js';
import { DATA } from '../src/sim/data.js';
import { MAPS } from '../src/sim/maps.js';
import { MATH_UTILS } from '../src/sim/math.js';
import { COMBOS } from '../src/sim/effects.js';
import { makeRng } from '../src/sim/rng.js';

const ORDER = ['rail', 'sniper', 'rail', 'nova', 'sniper', 'ice', 'nova', 'sniper', 'rail', 'nova', 'sniper', 'nova', 'rail', 'sniper', 'nova', 'ice', 'sniper'];
const WANT = { rail: ['B', 'C'], ice: ['A', 'B'], sniper: ['C', 'A'], nova: ['B', 'A'] };

// Árvore de quem gasta as estrelas aos poucos, um pouco em cada ramo.
export function treeFor(stars) {
  const tree = Object.fromEntries(Object.keys(DATA.TOWERS).map(t => [t, { A: Array(10).fill(false), B: Array(10).fill(false), C: Array(10).fill(false) }]));
  const branches = [['sniper', 'B'], ['rail', 'A'], ['nova', 'A'], ['sniper', 'C'], ['rail', 'C'], ['ice', 'A'], ['nova', 'C'], ['nova', 'B'], ['rail', 'B'], ['ice', 'B'], ['sniper', 'A'], ['ice', 'C']];
  for (const [from, to] of [[0, 3], [4, 8], [9, 9]]) for (const [t, p] of branches) for (let n = from; n <= to; n++) {
    if (stars < DATA.TREE_NODE_COSTS[n]) return tree;
    stars -= DATA.TREE_NODE_COSTS[n]; tree[t][p][n] = true;
  }
  return tree;
}

// Estrelas de quem venceu os setores anteriores uma vez, com todas as medalhas.
export function starsBefore(id) {
  const E = DATA.ECONOMY;
  let n = 0;
  for (let k = 1; k < id; k++) { const w = MAPS.get(k).totalWaves; n += w * E.starsPerWave + Math.floor(w / 5) * E.bossWaveStarBonus + E.mapCompleteStarBonus + E.medalStars * 2; }
  return n;
}
export const abilitiesAt = id => Object.keys(DATA.ABILITIES).filter(k => DATA.ABILITIES[k].after < id);

// Jogador automático: constrói onde a pista fica mais tempo no alcance, alterna
// torre nova com upgrade e usa as habilidades que tiver. Joga razoavelmente,
// sem reflexo perfeito: decide quatro vezes por segundo. Com `casual`, demora
// para gastar, escolhe pontos piores e quase não lembra das habilidades.
export function play({ mapId, seed, abilities = [], combos = COMBOS, casual = false, ...rest }) {
  const w = new World({ mapId, seed, combos, abilities, ...rest }), think = driver(w, { casual, seed });
  let guard = 0;
  while (!w.result && guard++ < 60 * 60 * 40) {
    if (guard % (casual ? 180 : 15) === 0) think();
    w.step(1 / 60);
    w.drain();
  }
  return w;
}

// Decisões do jogador automático para uma partida que já existe.
export function driver(w, { casual = false, seed = 1 } = {}) {
  const dice = makeRng(seed + 999);
  const samples = Array.from({ length: 160 }, (_, i) => MATH_UTILS.positionOnPath(w.map.path, w.map.pathLength, i / 159));
  const cover = (slot, range) => samples.filter(p => MATH_UTILS.dist(p.x, p.y, slot.x, slot.y) <= range).length;
  const count = Math.min(ORDER.length, w.map.slots.length);
  const spot = type => {
    const range = Math.min(DATA.TOWERS[type].range, 400);
    const list = w.map.slots.map((s, i) => ({ i, c: cover(s, range) })).filter(s => w.isFree(s.i)).sort((a, b) => b.c - a.c);
    return list[casual ? Math.floor(dice() * Math.ceil(list.length * 0.6)) : 0];
  };
  return () => { spend(); if (w.abilities.length && w.enemies.length && (!casual || dice() < 0.25)) useAbilities(); };

  function spend() {
    const n = w.towers.length;
    let best = null;
    for (const t of [...w.towers].sort((a, b) => b.damageDealt - a.damageDealt)) for (const p of WANT[t.type]) {
      const u = t.nextUpgrade(p);
      if (u.ok && (!best || u.cost < best.u.cost * 0.75)) best = { t, p, u };
    }
    const upgrades = w.towers.reduce((s, t) => s + t.abilities.A.level + t.abilities.B.level + t.abilities.C.level, 0);
    const build = n < count && (n < 4 || upgrades >= (n - 3) * 1.4);
    if (build) { const s = spot(ORDER[n]); if (s) w.build(ORDER[n], s.i); } else if (best && w.coins >= best.u.cost) w.upgrade(best.t, best.p);
  }

  function useAbilities() {
    const front = w.enemies.reduce((a, b) => (b.pathProgress > a.pathProgress ? b : a)), many = w.enemies.length, boss = w.enemies.some(e => e.isBoss);
    if (w.canCast('missile') && (many > 4 || boss)) w.cast('missile', front.positionIn(DATA.ABILITIES.missile.delay));
    if (w.canCast('trap') && (many > 5 || boss) && front.pathProgress > 0.35) w.cast('trap', front.positionIn(0.8));
    if (w.canCast('drone') && (many > 6 || boss || front.pathProgress > 0.7)) w.cast('drone');
    if (w.canCast('overload') && (many > 6 || boss)) { const t = w.towers.filter(q => q.target).sort((a, b) => b.dps - a.dps)[0]; if (t) w.cast('overload', t); }
    if (w.canCast('pulse') && front.pathProgress > 0.72) w.cast('pulse');
  }
}
