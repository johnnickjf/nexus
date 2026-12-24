// Torres e inimigos. Todo modelo aponta para +x e nasce com o chão em y = 0.
import { THREE, M, COLOR, metal, glow, crystal, add, box, cyl, cone, torus, plate, ngon, HALF } from './kit.js';

const G = () => new THREE.Group();
const mirror = fn => { fn(1); fn(-1); };

export function towerBase(type) {
  const g = G(), c = COLOR[type];
  add(g, plate(ngon(27, 6, HALF), 5, 1.4), M.dark);
  add(g, plate(ngon(22, 6, HALF), 5, 1.4), M.hull, 0, 4.4, 0);
  add(g, torus(19.4, 0.9), glow(c, 2.6), 0, 10, 0, HALF);
  add(g, cyl(15.5, 17.5, 4, 32), M.dark, 0, 11, 0);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    add(g, box(7, 4, 5, 1), M.plate, Math.cos(a) * 21, 6, Math.sin(a) * 21, 0, -a);
    add(g, box(2.4, 1, 2.4, 0.4), glow(c, 2), Math.cos(a) * 24.2, 8, Math.sin(a) * 24.2, 0, -a);
  }
  return g;
}

function railHead(t) {
  const g = G(), c = COLOR.rail, y = 21;
  add(g, cyl(12, 14, 6), M.hull, 0, 15, 0);
  add(g, plate([[-14, -9], [4, -11], [12, -6], [12, 6], [4, 11], [-14, 9]], 9, 1.8), M.plate, 0, 17, 0);
  add(g, box(13, 5, 9, 1.6), M.dark, -5, 27, 0);
  add(g, box(7, 1.6, 4, 0.6), glow(c, 2.4), -5, 29.8, 0);
  const len = [27, 31, 33, 40][t], gap = t >= 3 ? 5.6 : 4;
  mirror(s => {
    add(g, box(len, 5, 3.2, 0.8), M.steel, 8 + len / 2, y + 2, s * gap);
    add(g, box(len - 5, 1.4, 1.1, 0.4), glow(c, 3), 9 + len / 2, y + 2, s * (gap - 1.7));
  });
  const coils = 2 + t;
  for (let i = 0; i < coils; i++) add(g, torus(gap + 3.4, 1.35, 20), i % 2 ? M.hull : metal('#1f8f77', 0.35), 13 + i * (len - 9) / coils, y + 2, 0, 0, HALF);
  if (t >= 1) mirror(s => add(g, box(11, 7, 3.4, 1), M.hull, -5, 23, s * 11.6, s * -0.18));
  if (t >= 2) mirror(s => {
    add(g, cyl(2.6, 2.6, 13, 14), M.dark, -11, 29, s * 6.4, 0, 0, HALF);
    add(g, cyl(2.75, 2.75, 3, 14), glow(c, 2.6), -11, 29, s * 6.4, 0, 0, HALF);
  });
  if (t >= 3) mirror(s => {
    add(g, plate([[-20, 0], [-2, 0], [-9, 10], [-22, 13]], 2.4, 0.7), M.steel, 0, 27, s * 9, s * -0.5, 0, 0).scale.z = s;
    add(g, box(len + 2, 3, 2, 0.6), M.plate, 9 + len / 2, y + 7, s * gap);
    add(g, box(8, 9, 2.4, 0.7), metal('#1f8f77', 0.35), 8 + len, y + 2, s * (gap + 2.6));
  });
  return g;
}

function iceHead(t) {
  const g = G(), c = COLOR.ice;
  add(g, cyl(13, 15, 6), M.hull, 0, 15, 0);
  add(g, new THREE.SphereGeometry(11.5, 28, 14, 0, Math.PI * 2, 0, HALF), M.plate, -1, 17, 0);
  add(g, torus(12, 1.3), M.dark, -1, 18, 0, HALF);
  add(g, cyl(5.4, 7.4, 13, 20), M.dark, 11, 22, 0, 0, 0, -HALF);
  add(g, cyl(7.6, 5.6, 6, 20), M.steel, 19, 22, 0, 0, 0, -HALF);
  add(g, cyl(5.2, 5.2, 1.4, 20), glow(c, 3), 22, 22, 0, 0, 0, -HALF);
  const spikes = [[0, 0, 15, 4.4], [-7, 5, 10, 3], [-7, -5, 10, 3], [3, 7, 9, 2.6], [3, -7, 9, 2.6], [-12, 0, 13, 3.4], [-10, 9, 14, 3.2], [-10, -9, 14, 3.2]];
  spikes.slice(0, [3, 5, 6, 8][t]).forEach(([x, z, h, r], i) => {
    const k = 1 + t * 0.16;
    add(g, cone(r * k, h * k, 5), crystal(c, 0.55), x, 27 + h * k / 2 - 3, z, z * 0.045, i, -x * 0.045);
  });
  if (t >= 2) mirror(s => {
    add(g, cyl(3, 3, 14, 14), M.hull, 3, 20, s * 13, 0, 0, HALF);
    add(g, cyl(3.1, 3.1, 4, 14), glow(c, 2), 3, 20, s * 13, 0, 0, HALF);
  });
  if (t >= 3) {
    add(g, torus(19, 1.5, 48), M.steel, 0, 27, 0, HALF);
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2;
      add(g, cone(2.7, 11, 4), crystal(c, 0.9), Math.cos(a) * 20, 31, Math.sin(a) * 20, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
  }
  return g;
}

function sniperHead(t) {
  const g = G(), c = COLOR.sniper, y = 25;
  add(g, cyl(9, 13, 8), M.hull, 0, 16, 0);
  mirror(s => add(g, box(9, 13, 2.8, 1), M.plate, -1, 22, s * 6.4));
  add(g, plate([[-19, -4], [-8, -5], [11, -4], [11, 4], [-8, 5], [-19, 4]], 8, 1.4), M.dark, 0, y - 4, 0);
  const len = [30, 34, 40, 46][t];
  add(g, cyl(1.7, 2.6, len, 16), M.steel, 10 + len / 2, y, 0, 0, 0, -HALF);
  add(g, box(len * 0.55, 1.2, 1.4, 0.4), glow(c, 2.4), 11 + len * 0.3, y + 2.8, 0);
  add(g, cyl(2.4, 2.4, 13, 16), M.hull, 0, y + 7.6, 0, 0, 0, HALF);
  add(g, cyl(2.7, 2.7, 1.4, 16), glow(c, 3), 6.8, y + 7.6, 0, 0, 0, HALF);
  add(g, box(6, 5, 7, 1.2), M.hull, -18, y - 1, 0);
  if (t >= 1) {
    add(g, box(7, 5.4, 6, 1), M.plate, 11 + len, y, 0);
    add(g, box(3, 6, 1.6, 0.4), M.black, 11 + len, y, 0);
  }
  if (t >= 2) mirror(s => {
    add(g, box(17, 3, 2, 0.6), metal('#8a6a14', 0.35), 14, y - 1, s * 4.4);
    add(g, cyl(1.2, 1.7, len * 0.72, 10), M.steel, 10 + len * 0.36, y - 1.4, s * 3.8, 0, 0, -HALF);
  });
  if (t >= 3) mirror(s => {
    add(g, plate([[-24, 0], [-4, 0], [-13, 14], [-27, 16]], 2.4, 0.7), M.plate, 0, y + 2, s * 4, s * -0.45).scale.z = s;
    add(g, box(13, 1.2, 1.6, 0.4), glow(c, 2.6), -14, y + 6, s * 8, s * -0.45, s * -0.5);
    add(g, box(3, 9, 3, 0.8), glow(c, 2), 5 + len * 0.6, y, s * 4.6);
  });
  return g;
}

function novaHead(t) {
  const g = G(), c = COLOR.nova;
  add(g, plate(ngon(17, 6), 8, 1.8), M.hull, 0, 13, 0);
  add(g, plate(ngon(12.5, 6), 6, 1.6), M.dark, -3, 20, 0);
  const barrel = (z, k) => {
    const b = G();
    add(b, cyl(6.4 * k, 7.6 * k, 20 * k, 20), M.plate, 10 * k, 0, 0, 0, 0, -HALF);
    add(b, cyl(8 * k, 8 * k, 5 * k, 20), M.dark, 17 * k, 0, 0, 0, 0, -HALF);
    add(b, torus(7.2 * k, 1.1 * k, 24), glow(c, 2.4), 6 * k, 0, 0, 0, HALF);
    add(b, cyl(5 * k, 5 * k, 0.8, 20), glow('#ff8a3c', 3.4), 19.8 * k, 0, 0, 0, 0, -HALF);
    b.position.set(2, 25, z);
    b.rotation.z = 0.5;
    g.add(b);
  };
  if (t < 2) barrel(0, 1 + t * 0.14); else mirror(s => barrel(s * 8, 0.95));
  if (t >= 3) barrel(0, 1.28);
  add(g, new THREE.SphereGeometry(5.4, 18, 12), glow('#ff6a3a', 2.4), -9, 27, 0);
  for (let i = 0; i < 3; i++) add(g, torus(6.4, 0.9, 24), M.steel, -9, 27, 0, 0, i * Math.PI / 3);
  if (t >= 1) mirror(s => add(g, box(13, 8, 4, 1.2), M.plate, -2, 19, s * 15, s * 0.2));
  if (t >= 2) mirror(s => {
    add(g, cyl(2.6, 3.2, 11, 12), M.dark, -13, 27, s * 9);
    add(g, cyl(1.9, 1.9, 1.2, 12), glow('#ff8a3c', 3), -13, 32.8, s * 9);
  });
  if (t >= 3) for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) / 6 * Math.PI * 2;
    add(g, cone(3, 15, 4), metal('#7a2018', 0.35), Math.cos(a) * 19, 20, Math.sin(a) * 19, Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75);
  }
  return g;
}

export const HEADS = { rail: railHead, ice: iceHead, sniper: sniperHead, nova: novaHead };

// ── Inimigos ───────────────────────────────────────────────────────────────
const shell = metal('#2a2430', 0.42, 0.7), bone = metal('#6d6474', 0.4, 0.7);

export const FOES = {
  drone() {
    const g = G(), c = '#ff7a30', y = 16;
    const paint = metal('#c4541c', 0.38, 0.5);
    add(g, plate([[13, 0], [5, -6], [-9, -5], [-12, 0], [-9, 5], [5, 6]], 6, 1.6), paint, 0, y - 2, 0);
    add(g, new THREE.SphereGeometry(4, 16, 10), glow(c, 3), 6, y + 3.4, 0);
    mirror(s => {
      add(g, plate([[4, 0], [-3, 13], [-12, 17], [-8, 0]], 2.2, 0.6), shell, 0, y, s * 4).scale.z = s;
      add(g, cyl(2.2, 2.8, 8, 12), bone, -9, y, s * 9, 0, 0, HALF);
      add(g, cyl(2, 2, 1.2, 12), glow('#ffc27a', 3.4), -13.4, y, s * 9, 0, 0, HALF);
      add(g, cone(1.6, 9, 5), M.steel, 13, y, s * 4.6, 0, 0, -HALF);
    });
    return g;
  },
  shield() {
    const g = G(), c = '#ff4a3a', y = 17;
    add(g, new THREE.SphereGeometry(10.5, 26, 18), metal('#8e2c26', 0.35, 0.55), 0, y, 0);
    add(g, torus(13, 2, 40), bone, 0, y, 0, HALF);
    add(g, torus(13, 0.9, 40), glow(c, 2.4), 0, y + 2, 0, HALF);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.PI / 4;
      add(g, box(9, 8, 5, 1.4), shell, Math.cos(a) * 14, y, Math.sin(a) * 14, 0, -a);
    }
    add(g, cyl(4.2, 4.2, 4, 20), M.black, 9.5, y + 2, 0, 0, 0, -HALF);
    add(g, cyl(3.2, 3.2, 1, 20), glow(c, 3.6), 11.8, y + 2, 0, 0, 0, -HALF);
    return g;
  },
  tank() {
    const g = G(), c = '#ff9a4a', y = 11;
    const armor = metal('#8a5a34', 0.45, 0.55);
    mirror(s => {
      add(g, box(44, 11, 10, 3), M.black, 0, 7, s * 14);
      for (let i = -2; i <= 2; i++) add(g, cyl(4.2, 4.2, 11, 14), bone, i * 8.6, 6.5, s * 14.6, HALF);
      add(g, box(46, 3, 12, 1), armor, 0, 13.4, s * 14);
    });
    add(g, plate([[22, -7], [14, -12], [-19, -12], [-22, -7], [-22, 7], [-19, 12], [14, 12], [22, 7]], 13, 2.4), armor, 0, y - 3, 0);
    add(g, plate([[12, -5], [4, -9], [-12, -8], [-12, 8], [4, 9], [12, 5]], 8, 1.8), shell, 0, 20, 0);
    add(g, box(6, 2.4, 9, 0.8), glow(c, 3), 9.6, 24.5, 0);
    mirror(s => {
      add(g, cyl(1.8, 2.4, 17, 12), M.steel, 17, 23, s * 5.4, 0, 0, -HALF);
      add(g, box(9, 1, 1.6, 0.4), glow(c, 2), -14, 21.4, s * 9);
    });
    add(g, box(5, 5, 12, 1.4), M.dark, -17, 22, 0);
    return g;
  },
  ghost() {
    const g = G(), c = '#c85aff', y = 19;
    const skin = metal('#4a2a66', 0.25, 0.6);
    add(g, plate([[18, 0], [7, -7], [-6, -7], [-14, 0], [-6, 7], [7, 7]], 5, 1.6), skin, 0, y - 2, 0);
    mirror(s => {
      const wing = add(g, plate([[8, 0], [-2, 13], [-19, 24], [-11, 8], [-10, 0]], 1.8, 0.6), skin, 0, y, s * 4, s * -0.24);
      wing.scale.z = s;
      add(g, box(23, 0.9, 1.2, 0.4), glow(c, 2.8), -5, y + 5, s * 14, 0, s * 0.94, 0);
    });
    add(g, box(22, 1.2, 1.8, 0.5), glow(c, 2.6), 0, y + 3.6, 0);
    add(g, new THREE.SphereGeometry(3, 14, 10), glow('#f0c8ff', 3), 10, y + 3, 0);
    add(g, cone(2, 20, 5), skin, -22, y, 0, 0, 0, HALF);
    return g;
  },
  boss() {
    const g = G(), c = '#ff2a3c', y = 26;
    const armor = metal('#5c1a24', 0.36, 0.62);
    add(g, plate([[52, 0], [34, -17], [-6, -26], [-40, -20], [-48, 0], [-40, 20], [-6, 26], [34, 17]], 17, 3.5), armor, 0, y - 9, 0);
    add(g, plate([[36, 0], [20, -11], [-26, -14], [-32, 0], [-26, 14], [20, 11]], 11, 2.6), shell, 0, y + 7, 0);
    add(g, plate([[10, -7], [-18, -9], [-22, 0], [-18, 9], [10, 7], [16, 0]], 9, 2), bone, 0, y + 17, 0);
    add(g, new THREE.SphereGeometry(8, 24, 16), glow(c, 2.8), 20, y + 17, 0);
    add(g, torus(10, 1.8, 30), M.steel, 20, y + 17, 0, 0, HALF - 0.6);
    mirror(s => {
      add(g, plate([[22, 0], [2, 24], [-36, 38], [-28, 12], [-26, 0]], 6, 1.8), armor, 0, y, s * 19, s * -0.14).scale.z = s;
      add(g, box(48, 1.6, 2.2, 0.6), glow(c, 2.6), -8, y + 9, s * 35, 0, s * 0.62);
      add(g, cyl(3.4, 4.4, 28, 16), M.steel, 32, y + 3, s * 23, 0, 0, -HALF);
      add(g, cyl(3, 3, 1.4, 16), glow('#ff8a6a', 3), 46.6, y + 3, s * 23, 0, 0, -HALF);
      add(g, cyl(6, 7.6, 14, 18), M.dark, -42, y, s * 11, 0, 0, HALF);
      add(g, cyl(5.4, 5.4, 1.6, 18), glow('#ffb08a', 3.4), -49.6, y, s * 11, 0, 0, HALF);
      add(g, cone(4, 26, 5), bone, -14, y + 24, s * 11, s * 0.5, 0, 0.7);
      for (let i = 0; i < 3; i++) add(g, box(6, 5, 7, 1.2), M.dark, 8 - i * 14, y + 10, s * 19);
    });
    return g;
  },
  // Três cápsulas presas num núcleo: dá para ver que ele vai se partir.
  splitter() {
    const g = G(), c = '#ffc23a', y = 17, paint = metal('#a8761a', 0.38, 0.5);
    add(g, new THREE.SphereGeometry(8, 22, 14), glow(c, 2.6), 0, y + 2, 0);
    add(g, torus(10.4, 2.2, 30), M.dark, 0, y, 0, HALF);
    for (let i = 0; i < 3; i++) {
      const p = G(), a = i / 3 * Math.PI * 2;
      add(p, plate([[13, 0], [6, -7], [-6, -7.5], [-10, 0], [-6, 7.5], [6, 7]], 8, 2), paint, 14, y - 5, 0);
      add(p, plate([[8, 0], [3, -4], [-5, -4], [-5, 4], [3, 4]], 4, 1), shell, 14, y + 4, 0);
      add(p, box(9, 1.4, 1.8, 0.5), glow(c, 3), 15, y + 8.6, 0);
      add(p, box(1.6, 11, 13, 0.6), bone, 7.4, y, 0);
      add(p, cone(1.8, 9, 5), M.steel, 28, y - 1, 0, 0, 0, -HALF);
      p.rotation.y = -a;
      g.add(p);
    }
    return g;
  },
  // Fortaleza flutuante; os cristais nas costas são o que recupera a vida.
  colossus() {
    const g = G(), c = '#ff2a3c', y = 30, armor = metal('#4c1622', 0.34, 0.66), edge = metal('#7a2432', 0.32, 0.6);
    add(g, plate([[58, -12], [44, -34], [-20, -42], [-54, -26], [-60, 0], [-54, 26], [-20, 42], [44, 34], [58, 12]], 20, 4), armor, 0, y - 14, 0);
    add(g, plate([[46, -8], [30, -25], [-18, -30], [-42, -18], [-46, 0], [-42, 18], [-18, 30], [30, 25], [46, 8]], 13, 3), edge, 0, y + 6, 0);
    add(g, plate([[28, -7], [14, -17], [-20, -19], [-32, 0], [-20, 19], [14, 17], [28, 7]], 10, 2.6), shell, 0, y + 18, 0);
    add(g, cyl(12, 14, 7, 28), M.black, 28, y + 21, 0);
    add(g, new THREE.SphereGeometry(10.5, 28, 18), glow(c, 2.7), 28, y + 25, 0);
    add(g, torus(13, 2.4, 36), M.steel, 28, y + 25, 0, 0, HALF - 0.5);
    for (const [x, z, h, r] of [[-14, 0, 30, 8], [-24, -9, 21, 6], [-24, 9, 21, 6], [-4, -9, 17, 5], [-4, 9, 17, 5]]) {
      const m = add(g, new THREE.OctahedronGeometry(r), crystal('#ff4a5a', 1.6), x, y + 27 + h * 0.42, z, z * -0.018, 0, 0.12);
      m.scale.y = h / r / 1.5;
      add(g, torus(r * 0.95, 1.1, 20), glow(c, 2.4), x, y + 28.4, z, HALF);
    }
    mirror(s => {
      add(g, plate([[30, 0], [16, 20], [-22, 26], [-34, 14], [-30, 0]], 11, 2.6), armor, 0, y - 6, s * 34, s * -0.12).scale.z = s;
      add(g, box(58, 2, 2.6, 0.7), glow(c, 2.6), -4, y + 14, s * 31.5, 0, s * 0.1);
      for (const x of [22, -26]) {
        add(g, cyl(10, 13, 15, 22), M.dark, x, y - 14, s * 47);
        add(g, torus(11, 1.7, 26), glow('#ff8a6a', 3), x, y - 6, s * 47, HALF);
        add(g, cyl(6, 6, 5, 18), bone, x, y - 4, s * 47);
      }
      add(g, cyl(4, 5, 34, 16), M.steel, 50, y + 3, s * 22, 0, 0, -HALF);
      add(g, cyl(3.4, 3.4, 1.6, 16), glow('#ffb08a', 3.4), 67.6, y + 3, s * 22, 0, 0, -HALF);
      add(g, cone(5, 34, 5), bone, 10, y + 30, s * 24, s * 0.62, 0, -0.35);
      add(g, cone(4.4, 28, 5), bone, -34, y + 26, s * 21, s * 0.6, 0, 0.7);
      add(g, cyl(8, 10, 14, 20), M.dark, -58, y - 2, s * 12, 0, 0, HALF);
      add(g, cyl(7, 7, 1.8, 20), glow('#ffb08a', 3.4), -65.6, y - 2, s * 12, 0, 0, HALF);
    });
    return g;
  }
};

// Drone de Combate do jogador: mesma família das torres, casco claro e ciano.
export function wing() {
  const g = G(), c = COLOR.rail, y = 15, white = metal('#c7d4e8', 0.3, 0.55);
  add(g, plate([[17, 0], [6, -5.5], [-10, -5], [-13, 0], [-10, 5], [6, 5.5]], 6, 1.6), white, 0, y - 2, 0);
  add(g, new THREE.SphereGeometry(3.4, 16, 10), glow(c, 3), 6, y + 3.2, 0);
  mirror(s => {
    add(g, plate([[6, 0], [2, 11], [-9, 16], [-7, 0]], 2.4, 0.7), M.hull, 0, y, s * 4).scale.z = s;
    add(g, box(13, 1, 1.4, 0.4), glow(c, 2.8), -2, y + 3, s * 12, 0, s * 0.45);
    add(g, cyl(1.4, 1.8, 13, 12), M.steel, 10, y, s * 8, 0, 0, -HALF);
    add(g, cyl(2.4, 3, 8, 14), M.dark, -11, y + 1, s * 4.6, 0, 0, HALF);
    add(g, cyl(2.2, 2.2, 1.2, 14), glow('#b8fff0', 3.4), -15.4, y + 1, s * 4.6, 0, 0, HALF);
  });
  return g;
}

// Núcleo: anel fixo e cristal que gira por quadros.
export function coreRing() {
  const g = G(), c = COLOR.rail;
  add(g, cyl(44, 50, 9, 48), M.dark, 0, 4, 0);
  add(g, cyl(38, 40, 5, 48), M.hull, 0, 10, 0);
  add(g, torus(35, 1.5, 64), glow(c, 2.8), 0, 13, 0, HALF);
  add(g, cyl(22, 25, 8, 36), M.dark, 0, 15, 0);
  add(g, torus(20, 1.2, 48), glow(c, 2.4), 0, 19.4, 0, HALF);
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) / 6 * Math.PI * 2, p = G();
    add(p, box(14, 10, 12, 2), M.plate, 0, 8, 0);
    add(p, box(5, 30, 7, 1.6), M.hull, 1, 26, 0, 0, 0, 0.32);
    add(p, box(1.4, 22, 3, 0.5), glow(c, 2.8), -2.4, 27, 0, 0, 0, 0.32);
    p.position.set(Math.cos(a) * 42, 0, Math.sin(a) * 42);
    p.rotation.y = -a;
    g.add(p);
  }
  return g;
}
export function coreCrystal() {
  const g = G(), c = COLOR.rail;
  const o = add(g, new THREE.OctahedronGeometry(15), crystal('#3affd0', 0.9), 0, 44, 0);
  o.scale.y = 1.55;
  add(g, new THREE.OctahedronGeometry(6), glow('#d8fff4', 3), 0, 44, 0).scale.y = 1.7;
  return g;
}
export function missile() {
  const g = G();
  add(g, cyl(3.4, 3.4, 24, 16), M.steel, 0, 0, 0, 0, 0, -HALF);
  add(g, cone(3.4, 9, 16), metal('#d23b2a', 0.35, 0.4), 16.4, 0, 0, 0, 0, -HALF);
  for (let i = 0; i < 4; i++) add(g, box(8, 8, 1, 0.3), M.dark, -9, 0, 0, i * HALF).translateY(5);
  add(g, cyl(2.8, 2, 2, 16), glow('#ffb060', 3.6), -13, 0, 0, 0, 0, -HALF);
  return g;
}
