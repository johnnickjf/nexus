// Cenário de um setor, montado a partir do traçado e dos pontos de torre.
import { THREE, M, SIN, metal, glow, add, box, cyl, cone, torus, plate, ngon, HALF, rng } from './kit.js';

export const THEMES = {
  doca: { main: '#2dffc8', warn: '#ffb03a', deck: '#27344a', deck2: '#1b2538', hull: '#3a4a60', box: ['#b8652a', '#2f7f8c', '#8b96ad', '#c79a2e'] }
};

const G = () => new THREE.Group();
// Tela → chão.
const Z = y => y / SIN;

export function buildSector(map, themeName = 'doca', seed = 11) {
  const T = THEMES[themeName], g = G(), r = rng(seed);
  const deck = metal(T.deck, 0.5, 0.6), deck2 = metal(T.deck2, 0.55, 0.6), hull = metal(T.hull, 0.45, 0.65);
  const main = glow(T.main, 2.4), warn = glow(T.warn, 2.4);
  const W = 74, H = 26;                       // largura e espessura da ponte
  const at = (o, x, y, h = 0) => { o.position.set(x, h, Z(y)); g.add(o); return o; };

  // ── Ponte ──
  const seg = (a, b, i, n) => {
    const s = G(), ax = a.x, az = Z(a.y), dx = b.x - ax, dz = Z(b.y) - az, len = Math.hypot(dx, dz);
    const L = len + (i === n ? 0 : 0);
    add(s, box(L + W, H, W, 5), deck2, L / 2, -H / 2 - 1, 0);
    // placas do piso
    const count = Math.round((L + W) / 46), step = (L + W) / count;
    for (let k = 0; k < count; k++) {
      const x = -W / 2 + step * (k + 0.5);
      for (const side of [-1, 1]) {
        add(s, box(step - 2.6, 3, 24, 1.2), r() < 0.22 ? hull : deck, x, -0.9, side * 21.5);
        if (r() < 0.16) add(s, box(step * 0.4, 0.8, 9, 0.4), M.black, x, 0.8, side * 22);
        if (r() < 0.1) for (let q = -1; q <= 1; q++) add(s, box(2, 0.8, 11, 0.3), M.black, x + q * 5, 0.9, side * 21);
      }
      add(s, box(step - 2.6, 2, 15, 0.8), M.black, x, -1.8, 0);
      for (const side of [-1, 1]) add(s, box(step * 0.72, 1, 1.2, 0.4), main, x, -0.6, side * 7.6);
    }
    // bordas, luzes e tubulação na face visível
    for (const side of [-1, 1]) {
      add(s, box(L + W, 6, 4.4, 1.4), hull, L / 2, 1.6, side * (W / 2 - 1));
      for (let x = 0; x < L; x += 92) add(s, box(5, 2, 2, 0.6), warn, x + 20, 5, side * (W / 2 - 1));
    }
    add(s, cyl(3.4, 3.4, L + W - 12, 12), M.steel, L / 2, -11, W / 2 + 1.5, 0, 0, HALF);
    add(s, cyl(2, 2, L + W - 12, 10), metal('#8a4a22', 0.4), L / 2, -18, W / 2 + 1.5, 0, 0, HALF);
    for (let x = 0; x < L; x += 74) {
      add(s, box(9, H - 2, 6, 1.4), hull, x, -H / 2 - 1, W / 2);
      add(s, box(3, 8, 1.4, 0.4), main, x + 37, -13, W / 2 + 4.6);
    }
    s.position.set(ax, 0, az);
    s.rotation.y = -Math.atan2(dz, dx);
    g.add(s);
  };
  const P = map.path, n = P.length - 1;
  // A pista começa num portal; a ponte continua para fora da tela.
  seg({ x: -420, y: P[0].y }, { x: P[0].x, y: P[0].y }, 0, n);
  for (let i = 1; i <= n; i++) seg(P[i - 1], P[i], i, n);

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
    at(p, s.x, s.y);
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
  return { group: g, kit: { crate, tank, dish, pad, ship, beam, mast, r } };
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
