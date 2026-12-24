import { MATH_UTILS } from './math.js';

function rectHitsSegment(r, a, b, pad) {
  const n = Math.ceil(MATH_UTILS.dist(a.x, a.y, b.x, b.y) / 12) || 1;
  let hits = 0;
  for (let i = 0; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
    if (x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) hits++;
  }
  return hits;
}

export const covers = (r, p, pad = 16) =>
  p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;

// Lugar do painel da torre que menos atrapalha: nunca em cima do núcleo nem da
// própria torre, e com o mínimo de pontos de construção e pista cobertos.
export function bestPanelSpot(map, tower, w, h, area = { x: 16, y: 72, w: 1248, h: 540 }) {
  const core = map.path[map.path.length - 1];
  let best = null;
  const cols = 14, rows = 8;
  for (let i = 0; i <= cols; i++) {
    for (let j = 0; j <= rows; j++) {
      const r = { x: area.x + (area.w - w) * i / cols, y: area.y + (area.h - h) * j / rows, w, h };
      let cost = 0;
      if (covers(r, core, 34)) cost += 1e5;
      if (covers(r, tower, 24)) cost += 1e5;
      for (const s of map.slots) if (covers(r, s)) cost += 900;
      for (let k = 1; k < map.path.length; k++) cost += rectHitsSegment(r, map.path[k - 1], map.path[k], 18) * 14;
      cost += MATH_UTILS.dist(r.x + w / 2, r.y + h / 2, tower.x, tower.y) * 0.6;
      if (!best || cost < best.cost) best = { x: Math.round(r.x), y: Math.round(r.y), cost };
    }
  }
  return best;
}
