// Cenário de um setor, montado a partir do traçado e dos pontos de torre.
import { THREE, M, SIN, metal, glow, add, box, cyl, cone, torus, plate, ngon, HALF, rng } from './kit.js';

// Um clima por setor: a luz verde-água é a mesma no capítulo, o metal e a carga mudam.
const BOX = ['#b8652a', '#2f7f8c', '#8b96ad', '#c79a2e'];
export const THEMES = {
  1: { place: 'doca', deck: '#27344a', deck2: '#1b2538', hull: '#3a4a60', box: BOX },
  2: { place: 'carga', deck: '#2e3548', deck2: '#1f2434', hull: '#46506a', box: ['#c2642a', '#d09a2c', '#3f8794', '#9aa3b6'] },
  3: { place: 'solar', deck: '#223a4c', deck2: '#172839', hull: '#365468', box: BOX },
  4: { place: 'estaleiro', deck: '#303642', deck2: '#20242e', hull: '#4d5666', box: ['#c79a2e', '#8b96ad', '#b8652a'] },
  5: { place: 'refinaria', deck: '#322f40', deck2: '#221f2e', hull: '#4f4a62', box: ['#a8512a', '#7a7f92', '#c79a2e'] },
  6: { place: 'viveiro', deck: '#1f3b40', deck2: '#15292e', hull: '#33595c', box: ['#3f8f6a', '#8b96ad', '#c79a2e'] },
  7: { place: 'fabrica', deck: '#2b3344', deck2: '#1d2230', hull: '#475268', box: ['#c2642a', '#3f8794', '#c79a2e'] },
  8: { place: 'maquinas', deck: '#282f52', deck2: '#1a1f38', hull: '#434d78', box: ['#6a5ab0', '#3f8794', '#8b96ad'] },
  9: { place: 'arsenal', deck: '#352f3e', deck2: '#241f2b', hull: '#574c60', box: ['#8a3a34', '#59657c', '#c79a2e'] },
  10: { place: 'comando', deck: '#1f3050', deck2: '#142038', hull: '#37507a', box: ['#8b96ad', '#2f7f8c', '#c79a2e'] }
};

const G = () => new THREE.Group();
// Tela → chão.
const Z = y => y / SIN;

export function buildSector(map, seed = 11 + map.id) {
  const T = { main: '#2dffc8', warn: '#ffb03a', ...THEMES[map.id] }, g = G(), r = rng(seed);
  const deck = metal(T.deck, 0.5, 0.6), deck2 = metal(T.deck2, 0.55, 0.6), hull = metal(T.hull, 0.45, 0.65);
  const main = glow(T.main, 2.4), warn = glow(T.warn, 2.4);
  const W = 74, H = 26, E = W / 2;            // largura e espessura da ponte
  const at = (o, x, y, h = 0) => { o.position.set(x, h, Z(y)); g.add(o); return o; };

  // ── Ponte ──
  // Traçado em coordenadas de chão, sem pontos no meio de uma reta. A ponte
  // começa fora da tela, antes do portal.
  const P = map.path, n = P.length - 1;
  const way = [{ x: -420, z: Z(P[0].y) }, ...P.map(p => ({ x: p.x, z: Z(p.y) }))]
    .filter((p, i, all) => { const a = all[i - 1], b = all[i + 1]; return !a || !b || !((a.x === p.x && p.x === b.x) || (a.z === p.z && p.z === b.z)); });
  const runs = way.slice(1).map((b, i) => {
    const a = way[i], flip = b.x < a.x || b.z < a.z;
    return { a: flip ? b : a, b: flip ? a : b, vert: a.x === b.x, len: Math.hypot(b.x - a.x, b.z - a.z), cuts: [] };
  });
  // Curvas e cruzamentos ganham uma peça própria; as retas param na borda dela.
  const nodes = [];
  runs.forEach((s, i) => {
    if (i < runs.length - 1) {
      const c = way[i + 1], dir = q => ({ x: Math.sign(q.x - c.x), z: Math.sign(q.z - c.z) });
      nodes.push({ ...c, dirs: [dir(way[i]), dir(way[i + 2])] });
      for (const q of [s, runs[i + 1]]) q.cuts.push(q.vert ? c.z - q.a.z : c.x - q.a.x);
    }
    for (let j = i + 2; j < runs.length; j++) {
      const o = runs[j];
      if (o.vert === s.vert) continue;
      const v = s.vert ? s : o, h = s.vert ? o : s;
      if (v.a.x <= h.a.x || v.a.x >= h.b.x || h.a.z <= v.a.z || h.a.z >= v.b.z) continue;
      nodes.push({ x: v.a.x, z: h.a.z, dirs: null });
      v.cuts.push(h.a.z - v.a.z); h.cuts.push(v.a.x - h.a.x);
    }
  });
  const straight = (s, from, to) => {
    const L = to - from, q = G();
    if (L < 4) return;
    add(q, box(L + 2, H, W, 3), deck2, L / 2, -H / 2 - 1, 0);
    // placas do piso
    const count = Math.max(1, Math.round(L / 46)), step = L / count;
    for (let k = 0; k < count; k++) {
      const x = step * (k + 0.5);
      for (const side of [-1, 1]) {
        add(q, box(step - 2.6, 3, 24, 1.2), r() < 0.22 ? hull : deck, x, -0.9, side * 21.5);
        if (r() < 0.16) add(q, box(step * 0.4, 0.8, 9, 0.4), M.black, x, 0.8, side * 22);
        if (r() < 0.1) for (let i = -1; i <= 1; i++) add(q, box(2, 0.8, 11, 0.3), M.black, x + i * 5, 0.9, side * 21);
      }
      add(q, box(step - 2.6, 2, 15, 0.8), M.black, x, -1.8, 0);
      for (const side of [-1, 1]) add(q, box(step * 0.72, 1, 1.2, 0.4), main, x, -0.6, side * 7.6);
    }
    // bordas, luzes e tubulação na face visível
    for (const side of [-1, 1]) {
      add(q, box(L, 6, 4.4, 1.4), hull, L / 2, 1.6, side * (E - 1));
      for (let x = 20; x < L; x += 92) add(q, box(5, 2, 2, 0.6), warn, x, 5, side * (E - 1));
    }
    if (!s.vert) pipes(q, L);
    q.position.set(s.a.x + (s.vert ? 0 : from), 0, s.a.z + (s.vert ? from : 0));
    if (s.vert) q.rotation.y = -HALF;
    g.add(q);
  };
  const pipes = (q, L, x0 = 0) => {
    add(q, cyl(3.4, 3.4, L, 12), M.steel, x0 + L / 2, -11, E + 1.5, 0, 0, HALF);
    add(q, cyl(2, 2, L, 10), metal('#8a4a22', 0.4), x0 + L / 2, -18, E + 1.5, 0, 0, HALF);
    for (let x = 0; x < L; x += 74) {
      add(q, box(9, H - 2, 6, 1.4), hull, x0 + x, -H / 2 - 1, E);
      if (x + 37 < L) add(q, box(3, 8, 1.4, 0.4), main, x0 + x + 37, -13, E + 4.6);
    }
  };
  for (const s of runs) {
    let from = 0;
    for (const c of [...s.cuts].sort((a, b) => a - b)) { straight(s, from, c - E); from = c + E; }
    straight(s, from, s.len);
  }
  for (const c of nodes) {
    const q = G();
    add(q, box(W + 2, H, W + 2, 3), deck2, 0, -H / 2 - 1, 0);
    if (!c.dirs) {
      for (const i of [-1, 1]) for (const j of [-1, 1]) add(q, box(25, 3, 25, 1.2), hull, i * 22, -0.9, j * 22);
      add(q, box(W, 2, 15, 0.8), M.black, 0, -1.8, 0); add(q, box(15, 2, W, 0.8), M.black, 0, -1.8, 0);
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        add(q, box(24, 1, 1.2, 0.4), main, i * 21, -0.6, j * 7.6); add(q, box(1.2, 1, 24, 0.4), main, i * 7.6, -0.6, j * 21);
        add(q, cyl(2.6, 3.2, 8, 12), M.plate, i * 34, 3, j * 34); add(q, cyl(1.8, 1.8, 1.4, 12), warn, i * 34, 7.6, j * 34);
      }
    } else {
      const [d, e] = c.dirs, ix = d.x + e.x, iz = d.z + e.z;      // para o lado de dentro da curva
      add(q, box(W - 2, 3, W - 2, 1.2), deck, 0, -0.9, 0);
      add(q, box(17, 1, 17, 0.6), hull, -ix * 24, 0.7, -iz * 24);
      // canal de energia em quarto de círculo, com centro no canto de dentro
      const a0 = Math.atan2(-e.z, -e.x), a1 = Math.atan2(-d.z, -d.x);
      const start = Math.abs(Math.sin(a1 - a0) - 1) < 0.1 ? a0 : a1;
      const arc = (rad, k = 14) => Array.from({ length: k + 1 }, (_, i) => { const a = start + i / k * HALF; return [Math.cos(a) * rad, Math.sin(a) * rad]; });
      add(q, plate([...arc(E - 7.4), ...arc(E + 7.4).reverse()], 1, 0.2), M.black, ix * E, 0.3, iz * E);
      for (const k of [-7.6, 7.6]) {
        const ring = add(q, torus(E + k, 0.7, 18, HALF), main, ix * E, 1.3, iz * E, HALF);
        ring.rotation.set(HALF, 0, 0); ring.rotation.z = start;
      }
      for (const v of [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }]) {
        if ((v.x === d.x && v.z === d.z) || (v.x === e.x && v.z === e.z)) continue;
        add(q, box(v.x ? 4.4 : W + 2, 6, v.x ? W + 2 : 4.4, 1.4), hull, v.x * (E - 1), 1.6, v.z * (E - 1));
        if (v.z === 1) pipes(q, W, -E);
      }
      add(q, cyl(4.4, 5, 9, 14), M.plate, -ix * (E - 3), 3, -iz * (E - 3)); add(q, cyl(2.6, 2.6, 1.6, 14), warn, -ix * (E - 3), 8.2, -iz * (E - 3));
    }
    q.position.set(c.x, 0, c.z);
    g.add(q);
  }

  // ── Pontos de torre ──
  const nearest = s => {
    let best = null;
    for (let i = 1; i <= n; i++) {
      const a = P[i - 1], b = P[i], l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((s.x - a.x) * (b.x - a.x) + (s.y - a.y) * (b.y - a.y)) / l));
      const q = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }, d = Math.hypot(q.x - s.x, q.y - s.y);
      if (!best || d < best.d) best = { ...q, d };
    }
    return best;
  };
  for (const s of map.slots) {
    const q = nearest(s), p = G(), ang = Math.atan2(Z(q.y) - Z(s.y), q.x - s.x);
    const reach = Math.hypot(q.x - s.x, Z(q.y) - Z(s.y));
    add(p, plate(ngon(42, 8, Math.PI / 8), 24, 3), deck2, 0, -25, 0);
    add(p, plate(ngon(37, 8, Math.PI / 8), 4, 1.2), hull, 0, -2.4, 0);
    add(p, plate(ngon(31, 6, HALF), 2.4, 0.8), M.black, 0, 0.4, 0);
    add(p, torus(33.5, 0.8, 6), main, 0, 2.2, 0, HALF, 0, 0);
    const arm = G();
    add(arm, box(reach, 14, 34, 3), deck2, reach / 2, -8, 0);
    add(arm, box(Math.max(8, reach - 74), 2, 26, 0.8), deck, 38 + (reach - 74) / 2, 0, 0);
    arm.rotation.y = -ang;
    p.add(arm);
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * Math.PI * 2 + Math.PI / 4;
      add(p, cyl(2.6, 3.2, 8, 12), M.plate, Math.cos(a) * 37, 3, Math.sin(a) * 37);
      add(p, cyl(1.8, 1.8, 1.4, 12), warn, Math.cos(a) * 37, 7.6, Math.sin(a) * 37);
    }
    for (const k of [-1, 1]) add(p, cyl(4, 2.6, 26, 10), M.dark, k * 20, -36, 16);
    // Perto demais da pista: a plataforma encaixa por baixo dela.
    at(p, s.x, s.y, reach < 71 ? -5.5 : 0);
  }

  // ── Base do núcleo ──
  const c = P[n], cb = G();
  add(cb, cyl(112, 104, 30, 56), deck2, 0, -16, 0);
  add(cb, cyl(106, 108, 5, 56), deck, 0, 0, 0);
  for (const [rad, t] of [[98, 1.1], [66, 1.4]]) add(cb, torus(rad, t, 72), main, 0, 3, 0, HALF);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    add(cb, box(25, 1.6, i % 3 ? 3 : 13, 0.5), i % 3 ? M.black : hull, Math.cos(a) * 82, 3, Math.sin(a) * 82, 0, -a);
  }
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + 0.31;
    if (Math.abs(Math.cos(a) + 1) < 0.12) continue;
    add(cb, box(10, 17, 15, 2), hull, Math.cos(a) * 108, 5, Math.sin(a) * 108, 0, -a);
    add(cb, box(1.6, 8, 8, 0.5), main, Math.cos(a) * 113.6, 5, Math.sin(a) * 113.6, 0, -a);
  }
  cb.scale.set(0.62, 1, 0.62);
  at(cb, c.x, c.y);

  // ── Decoração: só onde não atrapalha a leitura da pista ──
  const crate = (x, y, h = 0, rot = 0) => {
    const b = G(), col = T.box[Math.floor(r() * T.box.length)], w = 34 + r() * 10;
    add(b, box(w, 17, 17, 1.4), metal(col, 0.55, 0.35), 0, 8.5, 0);
    for (let i = -2; i <= 2; i++) add(b, box(1.6, 17.6, 17.8, 0.4), M.dark, i * w / 5.2, 8.5, 0);
    b.rotation.y = rot;
    return at(b, x, y, h);
  };
  const tank = (x, y, s = 1) => {
    const b = G();
    add(b, cyl(17, 17, 34, 28), hull, 0, 17, 0);
    add(b, new THREE.SphereGeometry(17, 28, 12, 0, Math.PI * 2, 0, HALF), M.plate, 0, 33, 0).scale.y = 0.5;
    add(b, torus(17.4, 1.2, 36), main, 0, 24, 0, HALF);
    add(b, torus(17.4, 1.6, 36), M.dark, 0, 9, 0, HALF);
    b.scale.setScalar(s);
    return at(b, x, y);
  };
  const dish = (x, y, rot, s = 1) => {
    const b = G();
    add(b, cyl(5, 9, 22, 14), hull, 0, 11, 0);
    const d = G();
    add(d, new THREE.SphereGeometry(30, 30, 12, 0, Math.PI * 2, 0, 0.95), Object.assign(metal('#7f8dab', 0.4).clone(), { side: THREE.DoubleSide }), 0, -30, 0).rotation.x = Math.PI;
    d.children[0].position.y = 30;
    add(d, cyl(1, 1, 24, 8), M.steel, 0, 12, 0);
    add(d, new THREE.SphereGeometry(2.6, 12, 8), glow('#ff5a3c', 3), 0, 25, 0);
    d.position.y = 24;
    d.rotation.set(0.7, 0, 0.5);
    b.add(d);
    b.rotation.y = rot;
    b.scale.setScalar(s);
    return at(b, x, y);
  };
  const pad = (x, y, w, d, h = 22) => {
    const b = G();
    add(b, box(w, h, d, 5), deck2, 0, -h / 2, 0);
    add(b, box(w - 8, 3, d - 8, 1.4), deck, 0, 0, 0);
    const nx = Math.floor((w - 20) / 40);
    for (let i = 0; i < nx; i++) {
      const px = -w / 2 + 30 + i * 40;
      add(b, box(1, 0.8, d - 18, 0.2), M.black, px, 1.6, 0);
      if (r() < 0.5) add(b, box(20, 1, 12, 0.4), M.black, px + 18, 1.6, (r() - 0.5) * (d - 34));
      add(b, box(3, 8, 1.4, 0.4), r() < 0.7 ? main : warn, px, -h / 2, d / 2 + 0.6);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(b, box(7, 2.4, 7, 0.8), warn, sx * (w / 2 - 11), 2, sz * (d / 2 - 11)).scale.set(0.5, 1, 0.5);
    return at(b, x, y);
  };
  const ship = (x, y, rot, col, s = 1, lift = 0) => {
    const b = G(), paint = metal(col, 0.42, 0.5);
    add(b, plate([[92, 0], [70, -15], [10, -22], [-74, -20], [-86, 0], [-74, 20], [10, 22], [70, 15]], 24, 5), hull, 0, 6, 0);
    add(b, plate([[62, 0], [42, -10], [-54, -13], [-60, 0], [-54, 13], [42, 10]], 12, 3), paint, 0, 28, 0);
    add(b, box(20, 8, 13, 3), M.black, 44, 34, 0);
    add(b, box(12, 1.6, 9, 0.6), glow('#9fe8ff', 2.4), 46, 38, 0);
    for (let i = 0; i < 4; i++) add(b, box(13, 4, 17, 1), i % 2 ? M.dark : M.plate, 16 - i * 18, 41, 0);
    for (const k of [-1, 1]) {
      add(b, plate([[10, 0], [-26, 32], [-60, 34], [-52, 0]], 6, 1.6), paint, 0, 12, k * 20).scale.z = k;
      add(b, cyl(8.5, 10, 34, 20), M.dark, -66, 20, k * 30, 0, 0, HALF);
      add(b, cyl(7, 7, 1.6, 20), glow('#7fd8ff', 2.6), -83.6, 20, k * 30, 0, 0, HALF);
      add(b, box(30, 1.2, 1.6, 0.4), warn, 20, 31.4, k * 16);
    }
    b.rotation.y = rot;
    b.scale.setScalar(s);
    return at(b, x, y, lift);
  };
  const beam = (x1, y1, x2, y2, w = 20) => {
    const b = G(), dx = x2 - x1, dz = Z(y2) - Z(y1), l = Math.hypot(dx, dz);
    add(b, box(l, 12, w, 2), deck2, l / 2, -14, 0);
    for (let q = 12; q < l; q += 26) add(b, box(4, 14, w + 4, 1), hull, q, -14, 0);
    add(b, box(l, 1, 1.4, 0.3), main, l / 2, -7.4, 0);
    b.position.set(x1, 0, Z(y1));
    b.rotation.y = -Math.atan2(dz, dx);
    g.add(b);
  };
  const mast = (x, y, h = 60) => {
    const b = G();
    add(b, cyl(1.6, 3.4, h, 8), M.steel, 0, h / 2, 0);
    for (let i = 1; i < 4; i++) add(b, box(16 - i * 3, 1.4, 1.4, 0.4), M.plate, 0, h * i / 4, 0);
    add(b, new THREE.SphereGeometry(2.4, 10, 8), glow('#ff5a3c', 3), 0, h + 2, 0);
    return at(b, x, y);
  };
  return { group: g, kit: { g, at, Z, r, deck, deck2, hull, main, warn, crate, tank, dish, pad, ship, beam, mast } };
}

// Portal por onde os inimigos entram. Fica numa imagem à parte, por cima deles.
export function buildGate() {
  const g = G(), hull = metal('#3a4a60', 0.45, 0.65), red = glow('#ff5a3c', 2.5), warn = glow('#ffb03a', 2.4);
  for (const s of [-1, 1]) {
    add(g, box(44, 66, 20, 5), hull, 0, 22, s * 52);
    add(g, box(30, 74, 9, 3), M.dark, 0, 24, s * 48);
    add(g, box(1.6, 46, 3, 0.6), red, 22.6, 26, s * 52);
    add(g, box(26, 2, 12, 1), M.plate, 0, 56, s * 52);
    add(g, cyl(5, 5, 44, 14), M.steel, -29, 12, s * 52);
  }
  add(g, box(34, 13, 112, 4), hull, 0, 60, 0);
  add(g, box(24, 3, 92, 1), M.black, 0, 66.6, 0);
  for (let i = -4; i <= 4; i++) add(g, box(20, 1.4, 4, 0.4), i % 2 ? warn : metal('#5a4418', 0.5), 0, 68.4, i * 9.6, 0, 0.5);
  add(g, box(1.6, 4, 84, 0.6), red, 17.4, 60, 0);
  return g;
}

// Arranjo feito à mão para o Setor 1: tudo longe da pista (y 360) e das torres.
export function dressSetor1({ crate, tank, dish, pad, ship, beam, mast, r }) {
  // cais superior
  beam(255, 150, 255, 330); beam(735, 140, 735, 330); beam(1180, 170, 1180, 280, 30); beam(-60, 160, -60, 330);
  pad(230, 118, 380, 96); pad(735, 92, 330, 84); pad(1240, 120, 300, 90); pad(-150, 130, 250, 100);
  ship(250, 112, 0, '#2f7f8c', 0.92, 6);
  ship(-190, 128, Math.PI, '#8b96ad', 0.8, 6);
  for (const [x, y] of [[620, 78], [664, 78], [620, 104], [708, 104]]) crate(x, y, 2);
  crate(642, 78, 19); crate(752, 80, 2, 0.4);
  tank(808, 78, 0.9); tank(850, 88, 0.72); mast(872, 112, 56);
  dish(1210, 116, 0.4, 1.05); tank(1310, 112, 0.8); mast(1140, 100, 74); crate(1330, 142, 2);
  mast(60, 98, 66); crate(64, 140, 2); crate(400, 138, 2);
  // cais inferior
  beam(330, 390, 330, 560); beam(870, 390, 870, 560); beam(1180, 440, 1180, 600, 30); beam(-60, 390, -60, 590);
  pad(330, 566, 330, 92); pad(890, 572, 400, 96); pad(1290, 590, 260, 96); pad(-140, 600, 280, 110);
  ship(900, 566, Math.PI, '#b8652a', 0.98, 6);
  for (const [x, y] of [[212, 552], [256, 552], [212, 580], [300, 580], [256, 580]]) crate(x, y, 2);
  crate(234, 552, 19); crate(234, 580, 19);
  tank(400, 556, 0.95); tank(446, 566, 0.74); mast(468, 590, 50); dish(362, 590, -0.6, 0.6);
  mast(712, 556, 64); crate(1074, 590, 2, 0.2); crate(1070, 560, 2);
  ship(1310, 584, 0.2, '#8b96ad', 0.72, 6);
  tank(-60, 600, 1); tank(-110, 600, 0.8); for (let i = 0; i < 5; i++) crate(-240 + i * 42, 620, 2);
  void r;
}
