// Decoração dos setores 2 a 10. As peças são modelos; onde cada plataforma
// entra é calculado pelo espaço que a pista e as torres deixam livre.
import { THREE, M, SIN, metal, glow, crystal, add, box, cyl, cone, torus, plate, ngon, HALF, rng } from './kit.js';
import { THEMES } from './sector.js';
import { towerBase, HEADS, FOES } from './units.js';

const G = () => new THREE.Group();
const glass = Object.assign(new THREE.MeshPhysicalMaterial({ color: '#9fe8ff', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.2, clearcoat: 1 }), { isGlow: true });
const leaf = ['#2f8f4e', '#4fb35a', '#1f6f4a', '#7cc06a'].map(c => metal(c, 0.8, 0.05));

function parts(kit) {
  const { at, deck, deck2, hull, main, warn, r } = kit;
  const paint = c => metal(c, 0.5, 0.4);
  const p = {
    // Pórtico com carga pendurada
    crane(x, y, w = 110, rot = 0) {
      const b = G(), col = paint('#d08a24');
      for (const s of [-1, 1]) {
        for (const k of [-1, 1]) add(b, box(5, 62, 5, 1), col, s * w / 2, 31, k * 15, 0, 0, s * 0.06);
        add(b, box(7, 4, 38, 1), M.dark, s * w / 2, 3, 0); add(b, box(5, 5, 32, 1), col, s * (w / 2 - 2), 60, 0);
      }
      for (const k of [-1, 1]) add(b, box(w + 34, 6, 5, 1), col, 0, 66, k * 9);
      for (let i = -3; i <= 3; i++) add(b, box(3, 3, 18, 0.6), M.dark, i * w / 7, 66, 0);
      add(b, box(18, 9, 24, 2), M.dark, w * 0.16, 72, 0); add(b, box(8, 2, 6, 0.6), warn, w * 0.16, 77.4, 0);
      for (const k of [-6, 6]) add(b, cyl(0.7, 0.7, 26, 6), M.steel, w * 0.16 + k, 52, 0);
      add(b, box(36, 15, 16, 1.4), paint('#2f7f8c'), w * 0.16, 34, 0);
      for (let i = -2; i <= 2; i++) add(b, box(1.6, 15.6, 16.6, 0.4), M.dark, w * 0.16 + i * 7, 34, 0);
      b.rotation.y = rot;
      return at(b, x, y);
    },
    // Fileira de painéis solares inclinados
    panels(x, y, n = 3, s = 1) {
      const b = G(), cell = metal('#123468', 0.16, 0.8);
      for (let i = 0; i < n; i++) {
        const q = G();
        add(q, box(50, 2.4, 34, 0.8), M.steel); add(q, box(47, 1, 31, 0.3), cell, 0, 1.6, 0);
        for (let k = -1; k <= 1; k++) add(q, box(0.8, 0.5, 31, 0.1), metal('#7fb6e8', 0.3, 0.6), k * 12, 2.2, 0);
        add(q, box(47, 0.5, 0.8, 0.1), metal('#7fb6e8', 0.3, 0.6), 0, 2.2, 0);
        q.position.set((i - (n - 1) / 2) * 56, 20, 0); q.rotation.x = 0.42;
        b.add(q);
        add(b, cyl(2, 3, 20, 10), hull, q.position.x, 10, 0);
      }
      b.scale.setScalar(s);
      return at(b, x, y);
    },
    chimney(x, y, h = 62, rad = 8) {
      const b = G();
      add(b, cyl(rad * 0.72, rad, h, 22), hull, 0, h / 2, 0); add(b, cyl(rad * 1.3, rad * 1.4, 8, 22), M.dark, 0, 4, 0);
      for (const k of [0.45, 0.7]) add(b, torus(rad * 0.86, 1.3, 24), warn, 0, h * k, 0, HALF);
      add(b, cyl(rad * 0.9, rad * 0.9, 5, 22), M.dark, 0, h, 0); add(b, cyl(rad * 0.6, rad * 0.6, 1, 22), glow('#ff7a3a', 2.8), 0, h + 2.8, 0);
      return at(b, x, y);
    },
    // Coluna de destilação com anéis e escada
    tower(x, y, h = 70, rad = 11) {
      const b = G();
      add(b, cyl(rad, rad, h, 26), M.plate, 0, h / 2, 0); add(b, new THREE.SphereGeometry(rad, 24, 10, 0, Math.PI * 2, 0, HALF), M.plate, 0, h, 0).scale.y = 0.6;
      for (let i = 1; i < 5; i++) add(b, torus(rad + 0.8, 1.5, 28), i % 2 ? M.dark : main, 0, h * i / 5, 0, HALF);
      add(b, box(3, h * 0.9, 2, 0.4), M.dark, 0, h * 0.45, rad + 1); add(b, cyl(1.6, 1.6, h * 0.8, 10), paint('#b8652a'), rad + 4, h * 0.4, 0);
      return at(b, x, y);
    },
    pipes(x, y, len, k = 3) {
      const b = G(), cols = ['#b8652a', '#8b96ad', '#2f7f8c'];
      for (let i = 0; i < k; i++) {
        add(b, cyl(3, 3, len, 12), paint(cols[i % 3]), 0, 9, (i - (k - 1) / 2) * 9, 0, 0, HALF);
      }
      for (let q = -len / 2 + 8; q < len / 2; q += 34) { add(b, box(4, 14, k * 9 + 6, 1), hull, q, 7, 0); add(b, box(2, 2, 2, 0.4), warn, q, 15, 0); }
      return at(b, x, y);
    },
    // Estufa: cúpula de vidro com plantas
    dome(x, y, rad = 34) {
      const b = G();
      add(b, cyl(rad + 4, rad + 6, 8, 40), hull, 0, 4, 0); add(b, torus(rad + 3, 1.2, 48), main, 0, 8.4, 0, HALF);
      add(b, cyl(rad, rad, 2, 36), metal('#33291f', 0.95, 0), 0, 8, 0);
      const k = Math.round(rad * 0.7);
      for (let i = 0; i < k; i++) {
        const a = i * 2.4, d = Math.sqrt(i / k) * rad * 0.82, s = 4 + r() * 5;
        const m = leaf[Math.floor(r() * 4)];
        if (r() < 0.4) add(b, cone(s * 0.8, s * 2.6, 7), m, Math.cos(a) * d, 9 + s * 1.3, Math.sin(a) * d);
        else add(b, new THREE.IcosahedronGeometry(s, 1), m, Math.cos(a) * d, 9 + s * 0.7, Math.sin(a) * d);
        if (r() < 0.18) add(b, new THREE.SphereGeometry(1.5, 8, 6), glow(r() < 0.5 ? '#ff9ad8' : '#fff0a0', 2.6), Math.cos(a) * d + 2, 13 + s, Math.sin(a) * d + 3);
      }
      const shell = add(b, new THREE.SphereGeometry(rad, 40, 18, 0, Math.PI * 2, 0, HALF), glass, 0, 9, 0);
      shell.castShadow = false;
      for (let i = 0; i < 4; i++) add(b, torus(rad + 0.3, 0.9, 30, Math.PI), M.steel, 0, 9, 0, 0, i * Math.PI / 4);
      return at(b, x, y);
    },
    beds(x, y, n = 3, len = 60) {
      const b = G();
      for (let i = 0; i < n; i++) {
        const z = (i - (n - 1) / 2) * 24;
        add(b, box(len, 8, 16, 2), hull, 0, 4, z); add(b, box(len - 5, 1, 12, 0.4), metal('#33291f', 0.95, 0), 0, 8.2, z);
        for (let q = -len / 2 + 7; q < len / 2 - 3; q += 7) add(b, new THREE.IcosahedronGeometry(3.6 + r() * 1.6, 1), leaf[(i + Math.floor(r() * 2)) % 4], q, 11, z + (r() - 0.5) * 3);
        add(b, box(len, 1, 1, 0.2), glow('#ffd0f0', 2.2), 0, 21, z);
        for (const s of [-1, 1]) add(b, box(1.4, 16, 1.4, 0.3), M.steel, s * (len / 2 - 1), 14, z);
      }
      return at(b, x, y);
    },
    // Turbina deitada
    turbine(x, y, s = 1) {
      const b = G();
      add(b, cyl(21, 21, 62, 36), hull, 0, 25, 0, 0, 0, HALF);
      for (let i = -2; i <= 2; i++) add(b, torus(21.6, i % 2 ? 2 : 1.4, 40), i % 2 ? M.dark : main, i * 13, 25, 0, 0, HALF);
      for (const k of [-1, 1]) {
        add(b, cyl(23, 25, 8, 36), M.plate, k * 34, 25, 0, 0, 0, HALF); add(b, cyl(16, 16, 2, 30), M.black, k * 38.4, 25, 0, 0, 0, HALF);
        add(b, box(16, 14, 46, 2), deck2, k * 22, 6, 0);
      }
      add(b, box(24, 8, 14, 2), M.dark, 0, 47, 0); for (let i = -1; i <= 1; i++) add(b, box(4, 1, 9, 0.3), warn, i * 7, 51.4, 0);
      b.scale.setScalar(s);
      return at(b, x, y);
    },
    // Bobina de energia
    coil(x, y, h = 48) {
      const b = G();
      add(b, cyl(15, 18, 10, 26), hull, 0, 5, 0); add(b, cyl(5, 6, h, 16), M.dark, 0, h / 2 + 8, 0);
      const k = 5;
      for (let i = 0; i < k; i++) add(b, torus(12 - i * 1.2, 2.2, 30), i % 2 ? M.steel : paint('#b8652a'), 0, 15 + i * (h - 14) / k, 0, HALF);
      add(b, new THREE.SphereGeometry(7.5, 22, 14), glow('#8fe8ff', 2.8), 0, h + 12, 0); add(b, torus(10.5, 1, 30), M.steel, 0, h + 12, 0, HALF);
      return at(b, x, y);
    },
    // Esteira levando torres e carcaças
    belt(x, y, len = 150) {
      const b = G();
      add(b, box(len, 10, 30, 3), hull, 0, 7, 0); add(b, box(len - 4, 2, 22, 0.6), M.black, 0, 12, 0);
      for (let q = -len / 2 + 6; q < len / 2 - 4; q += 9) add(b, box(1.4, 0.8, 20, 0.2), M.dark, q, 13.2, 0);
      for (const s of [-1, 1]) add(b, box(len - 6, 1.2, 1.4, 0.3), main, 0, 12.6, s * 13.4);
      const items = [() => towerBase('rail'), () => { const q = towerBase('sniper'); q.add(HEADS.sniper(0)); return q; }, () => towerBase('nova'), () => { const q = towerBase('ice'); q.add(HEADS.ice(0)); return q; }];
      const k = Math.max(2, Math.floor(len / 46));
      for (let i = 0; i < k; i++) { const it = items[i % 4](); it.scale.setScalar(0.42); it.position.set(-len / 2 + (i + 0.5) * len / k, 13, 0); it.rotation.y = i; b.add(it); }
      return at(b, x, y);
    },
    // Braço de montagem
    arm(x, y, rot = 0) {
      const b = G(), col = paint('#d08a24'), a = G();
      add(b, cyl(9, 11, 9, 22), M.dark, 0, 4.5, 0); add(b, cyl(6.5, 7.5, 9, 18), col, 0, 13, 0);
      add(a, box(7, 34, 8, 2), col, 0, 17, 0); add(a, cyl(5, 5, 11, 16), M.dark, 0, 34, 0, HALF);
      const f = G(); add(f, box(30, 6, 6, 1.6), col, 15, 0, 0); add(f, cyl(3, 3, 9, 12), M.dark, 30, -3, 0); add(f, cone(2, 7, 8), glow('#bfeaff', 3), 30, -10, 0, Math.PI);
      f.position.y = 34; f.rotation.z = -0.35; a.add(f); a.position.y = 14; a.rotation.z = -0.25;
      b.add(a); b.rotation.y = rot;
      return at(b, x, y);
    },
    // Silo aberto com a ponta do míssil
    silo(x, y, open = true) {
      const b = G();
      add(b, plate(ngon(24, 8, Math.PI / 8), 8, 2), hull, 0, 0, 0); add(b, cyl(17, 17, 1.4, 34), M.black, 0, 8.6, 0); add(b, torus(17.4, 1.2, 36), glow('#ff5a3c', 2.4), 0, 9, 0, HALF);
      if (open) { add(b, cyl(6, 6, 16, 20), M.steel, 0, 15, 0); add(b, cone(6, 15, 20), paint('#c8382a'), 0, 30.5, 0); add(b, torus(6.2, 0.9, 20), M.dark, 0, 18, 0, HALF); }
      for (const s of [-1, 1]) add(b, box(16, 3, 30, 1), M.plate, s * 25, 12, 0, 0, 0, s * -0.7);
      return at(b, x, y);
    },
    rack(x, y, n = 4) {
      const b = G();
      add(b, box(n * 15 + 6, 6, 30, 2), M.dark, 0, 3, 0);
      for (let i = 0; i < n; i++) {
        const q = G(); q.position.set((i - (n - 1) / 2) * 15, 15, 0); q.rotation.x = -0.5;
        add(q, cyl(5, 5, 30, 16), M.plate, 0, 0, 0, HALF); add(q, cone(5, 11, 16), paint('#c8382a'), 0, 0, 20.5, HALF); add(q, torus(5.2, 0.9, 18), warn, 0, 0, 8);
        b.add(q); add(b, box(4, 13, 4, 1), hull, q.position.x, 8, -7);
      }
      return at(b, x, y);
    },
    // Bloco habitado, com janelas acesas
    block(x, y, w = 60, d = 36, h = 30, floors = 2) {
      const b = G();
      for (let i = 0; i < floors; i++) {
        const k = 1 - i * 0.2, y0 = i * h * 0.8;
        add(b, box(w * k, h, d * k, 3), i % 2 ? deck2 : hull, 0, y0 + h / 2, 0);
        for (let q = -w * k / 2 + 8; q < w * k / 2 - 5; q += 9) if (r() < 0.75) add(b, box(5, 4, 1, 0.3), r() < 0.7 ? glow('#ffe2a0', 2) : main, q, y0 + h * 0.62, d * k / 2 + 0.2);
      }
      const top = floors * h * 0.8 + h * 0.2;
      add(b, box(14, 5, 10, 1), M.plate, -w * 0.12, top + 1, 0); add(b, cyl(0.8, 1, 16, 8), M.steel, w * 0.16, top + 7, 0); add(b, new THREE.SphereGeometry(1.8, 8, 6), glow('#ff5a3c', 3), w * 0.16, top + 16, 0);
      return at(b, x, y);
    },
    // Globo holográfico
    holo(x, y, rad = 24) {
      const b = G();
      add(b, cyl(rad + 8, rad + 13, 10, 44), hull, 0, 5, 0); add(b, torus(rad + 6, 1.3, 50), main, 0, 10.6, 0, HALF); add(b, cyl(rad * 0.5, rad * 0.62, 5, 30), M.dark, 0, 12, 0); add(b, cyl(rad * 0.4, rad * 0.4, 1, 30), main, 0, 15, 0);
      const h = G(); h.position.y = rad + 22;
      for (let i = 0; i < 5; i++) add(h, torus(rad, 0.45, 44), main, 0, 0, 0, 0, i * Math.PI / 5);
      for (const k of [-0.6, 0, 0.6]) add(h, torus(rad * Math.sqrt(1 - k * k), 0.45, 40), main, 0, k * rad, 0, HALF);
      for (let i = 0; i < 9; i++) { const a = i * 2.1, k = Math.sin(i * 1.7) * 0.8, q = Math.sqrt(1 - k * k); add(h, new THREE.SphereGeometry(1.5, 8, 6), i % 3 ? main : warn, Math.cos(a) * q * rad, k * rad, Math.sin(a) * q * rad); }
      h.rotation.z = 0.35; b.add(h);
      return at(b, x, y);
    },
    // Casco em construção, só costelas
    ribs(x, y, len = 150, s = 1) {
      const b = G(), col = paint('#a8773a');
      add(b, box(len, 6, 10, 2), M.dark, 0, 10, 0);
      const k = Math.round(len / 17);
      for (let i = 0; i < k; i++) {
        const u = i / (k - 1), rad = 15 + 13 * Math.sin(Math.PI * (0.18 + u * 0.72));
        add(b, torus(rad, 1.8, 22, Math.PI), i % 3 ? M.steel : col, (u - 0.5) * (len - 8), 12, 0, Math.PI, HALF).scale.y = -0.9;
      }
      for (const z of [-1, 1]) add(b, box(len * 0.5, 13, 2.4, 0.8), hull, -len * 0.2, 24, z * 25, z * -0.32);
      add(b, plate([[26, 0], [-6, -20], [-16, -20], [-16, 20], [-6, 20]], 10, 2.5), hull, len / 2 - 2, 9, 0);
      for (const q of [-0.3, 0.06, 0.31]) add(b, new THREE.SphereGeometry(2.2, 8, 6), glow('#bfeaff', 3.4), len * q, 34, 9);
      b.scale.setScalar(s);
      return at(b, x, y);
    },
    // Heliponto
    helipad(x, y, rad = 34) {
      const b = G();
      add(b, cyl(rad, rad + 3, 5, 44), M.dark, 0, 2.5, 0); add(b, torus(rad - 4, 1, 50), warn, 0, 5.4, 0, HALF); add(b, torus(rad - 11, 0.7, 44), main, 0, 5.4, 0, HALF);
      for (let i = 0; i < 4; i++) add(b, box(9, 0.8, 2.4, 0.3), main, Math.cos(i * HALF) * (rad - 18), 5.4, Math.sin(i * HALF) * (rad - 18), 0, -i * HALF);
      return at(b, x, y);
    },
    // Carcaça de inimigo presa para estudo
    wreck(x, y, type = 'tank', s = 0.9) {
      const b = G(), f = FOES[type]();
      f.traverse(o => { if (o.isMesh && o.material.isGlow) o.material = M.black; });
      f.scale.setScalar(s); f.rotation.set(0.12, r() * 6, 0.1); b.add(f);
      return at(b, x, y, 2);
    },
    vents(x, y, n = 3) {
      const b = G();
      for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * 25; add(b, box(20, 12, 20, 2), hull, q, 6, 0); add(b, cyl(7.5, 7.5, 2, 24), M.black, q, 12.6, 0); add(b, torus(7.6, 0.9, 26), main, q, 13.2, 0, HALF); for (let k = 0; k < 3; k++) add(b, box(13, 0.8, 1.6, 0.2), M.steel, q, 13.8, 0, 0, k * Math.PI / 3); }
      return at(b, x, y);
    },
    crystals(x, y, n = 6) {
      const b = G();
      add(b, box(46, 9, 28, 3), hull, 0, 4.5, 0);
      for (let i = 0; i < n; i++) add(b, cone(3 + r() * 2.4, 14 + r() * 12, 5), crystal('#3affd0', 0.8), (i - (n - 1) / 2) * 7, 17, (r() - 0.5) * 12, (r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5);
      return at(b, x, y);
    }
  };
  return Object.assign(p, kit);
}

const many = (k, x, y, cols, rows, dx = 44, dy = 20, stack = 0.4) => {
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cx = x + (i - (cols - 1) / 2) * dx, cy = y + (j - (rows - 1) / 2) * dy;
    k.crate(cx, cy, 2);
    if (k.r() < stack) k.crate(cx, cy, 19);
  }
};

// Arranjos: tamanho em tela [largura, altura] e o que vai em cima.
const SETS = {
  shipL: [290, 78, (k, x, y) => { k.ship(x - 10, y - 2, 0, '#2f7f8c', 0.92, 6); k.mast(x - 126, y - 14, 58); k.crate(x + 118, y + 18, 2); k.crate(x + 118, y - 8, 2); }],
  shipM: [220, 74, (k, x, y) => { k.ship(x, y, Math.PI, '#b8652a', 0.8, 6); k.mast(x + 92, y - 16, 48); }],
  cargoL: [290, 76, (k, x, y) => { many(k, x - 56, y, 4, 3, 43, 19); k.crane(x + 88, y - 4, 74); }],
  cargoM: [200, 70, (k, x, y) => { many(k, x - 12, y, 4, 2, 43, 22, 0.55); }],
  cargoS: [118, 60, (k, x, y) => many(k, x, y, 2, 2, 44, 21, 0.6)],
  cargoXS: [84, 50, (k, x, y) => { k.crate(x, y - 6, 2); k.crate(x, y + 13, 2); k.crate(x, y - 6, 19); }],
  craneM: [190, 74, (k, x, y) => { k.crane(x, y - 4, 118); k.crate(x - 56, y + 20, 2); k.crate(x + 66, y + 18, 2, 0.2); }],
  solarL: [290, 76, (k, x, y) => { k.panels(x - 4, y - 14, 5, 0.92); k.panels(x - 4, y + 18, 5, 0.92); }],
  solarM: [200, 72, (k, x, y) => { k.panels(x, y - 13, 3); k.panels(x, y + 18, 3); }],
  solarS: [122, 66, (k, x, y) => { k.panels(x, y - 11, 2, 0.94); k.panels(x, y + 17, 2, 0.94); }],
  solarXS: [84, 50, (k, x, y) => k.panels(x, y + 3, 1, 1.2)],
  dishM: [190, 76, (k, x, y) => { k.dish(x - 34, y + 8, 0.4, 1.15); k.dish(x + 50, y + 10, -0.5, 0.72); k.mast(x + 82, y - 14, 54); }],
  dishS: [110, 66, (k, x, y) => { k.dish(x - 8, y + 8, 0.3, 0.98); k.mast(x + 40, y - 10, 44); }],
  yardL: [290, 78, (k, x, y) => { k.ribs(x - 14, y + 3, 176); k.crane(x + 96, y - 2, 56); k.crate(x - 122, y + 20, 2); }],
  yardM: [200, 76, (k, x, y) => { k.ribs(x - 10, y + 3, 138, 0.92); k.arm(x + 78, y + 8, 2.6); }],
  yardS: [118, 62, (k, x, y) => { k.arm(x - 30, y + 6, 0.2); k.vents(x + 24, y + 6, 2); }],
  tankL: [290, 78, (k, x, y) => { k.tower(x - 116, y, 62); k.tower(x - 80, y - 8, 50, 9); k.tank(x - 34, y - 4, 1.05); k.tank(x + 14, y - 4, 1.05); k.pipes(x - 6, y + 25, 190); k.chimney(x + 72, y - 6, 58); k.chimney(x + 104, y - 2, 46, 7); }],
  tankM: [200, 74, (k, x, y) => { k.tank(x - 62, y - 2, 1); k.tank(x - 18, y - 2, 0.86); k.tower(x + 24, y - 2, 58); k.chimney(x + 66, y - 2, 52); k.pipes(x - 10, y + 24, 130, 2); }],
  tankS: [112, 64, (k, x, y) => { k.tank(x - 24, y + 4, 0.95); k.tower(x + 24, y + 2, 50, 9); }],
  tankXS: [84, 52, (k, x, y) => k.tank(x, y + 6, 0.95)],
  domeL: [290, 80, (k, x, y) => { k.dome(x - 88, y + 4, 38); k.dome(x, y + 6, 32); k.beds(x + 88, y + 4, 3, 74); }],
  domeM: [200, 78, (k, x, y) => { k.dome(x - 46, y + 4, 37); k.beds(x + 46, y + 4, 3, 66); }],
  domeS: [110, 74, (k, x, y) => k.dome(x, y + 4, 36)],
  domeXS: [88, 58, (k, x, y) => k.dome(x, y + 4, 26)],
  bedsM: [180, 70, (k, x, y) => { k.beds(x - 40, y + 4, 3, 74); k.beds(x + 44, y + 4, 3, 74); }],
  beltL: [290, 78, (k, x, y) => { k.belt(x, y + 12, 262); for (const q of [-88, 0, 88]) k.arm(x + q, y - 20, -1.2); }],
  beltM: [200, 76, (k, x, y) => { k.belt(x, y + 12, 172); k.arm(x - 44, y - 18, -1.2); k.arm(x + 44, y - 18, -1.9); }],
  beltS: [118, 68, (k, x, y) => { k.belt(x, y + 13, 96); k.arm(x - 6, y - 14, -1.3); }],
  ventXS: [88, 50, (k, x, y) => k.vents(x, y + 4, 3)],
  powerL: [290, 78, (k, x, y) => { k.turbine(x - 82, y + 2, 1); k.turbine(x + 12, y + 2, 1); k.coil(x + 84, y + 4); k.coil(x + 122, y + 4, 36); }],
  powerM: [200, 76, (k, x, y) => { k.turbine(x - 40, y + 2, 1.05); k.coil(x + 32, y + 4, 52); k.coil(x + 72, y + 6, 38); }],
  powerS: [110, 68, (k, x, y) => k.turbine(x, y + 2, 1)],
  powerXS: [84, 54, (k, x, y) => k.coil(x, y + 8, 46)],
  armsL: [290, 78, (k, x, y) => { k.silo(x - 104, y); k.silo(x - 36, y); k.rack(x + 40, y + 4, 4); k.block(x + 108, y - 2, 52, 34, 26, 2); }],
  armsM: [200, 74, (k, x, y) => { k.silo(x - 56, y); k.rack(x + 32, y + 4, 5); }],
  armsS: [112, 66, (k, x, y) => { k.silo(x, y); }],
  armsXS: [88, 52, (k, x, y) => k.rack(x, y + 5, 4)],
  wreckS: [116, 64, (k, x, y) => { k.wreck(x - 20, y + 4, 'tank', 1); k.mast(x + 40, y - 8, 40); k.crate(x + 32, y + 18, 2); }],
  baseL: [290, 80, (k, x, y) => { k.holo(x, y + 6, 26); k.block(x - 98, y - 2, 74, 40, 30, 2); k.block(x + 98, y - 2, 74, 40, 30, 3); }],
  baseM: [200, 78, (k, x, y) => { k.block(x - 44, y - 2, 78, 42, 32, 3); k.dish(x + 46, y + 8, 0.2, 0.95); }],
  baseS: [112, 66, (k, x, y) => k.block(x, y, 78, 40, 28, 2)],
  baseXS: [84, 54, (k, x, y) => k.block(x, y + 2, 46, 32, 24, 2)],
  holoS: [112, 76, (k, x, y) => k.holo(x, y + 8, 24)],
  padS: [112, 72, (k, x, y) => k.helipad(x, y, 36)],
  crystalXS: [84, 50, (k, x, y) => k.crystals(x, y + 4)]
};

// Peça principal primeiro; o resto preenche os vãos que sobrarem.
const PLAN = {
  carga: { big: ['cargoL', 'craneM', 'cargoL', 'shipM', 'cargoM'], fill: ['cargoM', 'cargoS', 'craneM', 'padS', 'cargoXS', 'cargoXS'] },
  solar: { big: ['solarL', 'dishM', 'solarL', 'solarM', 'dishM'], fill: ['solarM', 'dishS', 'solarS', 'solarXS', 'cargoXS'] },
  estaleiro: { big: ['yardL', 'yardM', 'shipL', 'craneM', 'yardM'], fill: ['yardM', 'yardS', 'craneM', 'cargoS', 'cargoXS', 'ventXS'] },
  refinaria: { big: ['tankL', 'tankM', 'tankL', 'tankM'], fill: ['tankM', 'tankS', 'cargoS', 'tankXS', 'ventXS'] },
  viveiro: { big: ['domeL', 'domeM', 'bedsM', 'domeL', 'domeM'], fill: ['domeM', 'domeS', 'bedsM', 'domeXS', 'tankXS'] },
  fabrica: { big: ['beltL', 'beltM', 'craneM', 'beltL', 'beltM'], fill: ['beltM', 'beltS', 'wreckS', 'ventXS', 'cargoXS'] },
  maquinas: { big: ['powerL', 'powerM', 'powerL', 'powerM'], fill: ['powerM', 'powerS', 'tankS', 'powerXS', 'crystalXS', 'ventXS'] },
  arsenal: { big: ['armsL', 'armsM', 'shipM', 'armsL', 'wreckS'], fill: ['armsM', 'armsS', 'wreckS', 'armsXS', 'cargoXS'] },
  comando: { big: ['baseL', 'baseM', 'holoS', 'dishM', 'baseM'], fill: ['baseM', 'holoS', 'baseS', 'padS', 'dishS', 'baseXS', 'crystalXS'] }
};

const X0 = -310, X1 = 1590, Y0 = -96, Y1 = 822, CELL = 8;

export function dress(map, kit) {
  const k = parts(kit), plan = PLAN[THEMES[map.id].place], r = rng(500 + map.id * 7);
  const path = [{ x: -420, y: map.path[0].y }, ...map.path], core = path.at(-1);
  const cols = Math.ceil((X1 - X0) / CELL), rows = Math.ceil((Y1 - Y0) / CELL);
  const taken = [];
  const block = (x, y, hw, up, down) => taken.push({ x0: x - hw, x1: x + hw, y0: y - up, y1: y + down });
  // A borda de baixo de tudo tem espessura; a de cima esconderia o que está atrás.
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    taken.push({ x0: Math.min(a.x, b.x) - 37, x1: Math.max(a.x, b.x) + 37, y0: Math.min(a.y, b.y) - 32, y1: Math.max(a.y, b.y) + 48, road: true });
  }
  map.slots.forEach(s => block(s.x, s.y, 44, 52, 60));
  block(core.x, core.y, 76, 104, 78);
  block(map.path[0].x, map.path[0].y, 60, 96, 70);
  const free = (q, gap) => !taken.some(t => q.x0 < t.x1 + gap && q.x1 > t.x0 - gap && q.y0 < t.y1 + gap && q.y1 > t.y0 - gap);

  const placed = [];
  const place = (name, gap = 12) => {
    const [w, h, fill] = SETS[name];
    let best = null;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = X0 + i * CELL + w / 2, y = Y0 + j * CELL + h / 2 + 24;
      const q = { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2 - 22, y1: y + h / 2 + 16 };
      if (q.x1 > X1 || q.y1 > Y1 || !free(q, gap)) continue;
      // Perto da ação, longe de outra plataforma igual.
      let near = 1e9;
      for (let e = 1; e < path.length; e++) {
        const a = path[e - 1], b = path[e];
        near = Math.min(near, Math.hypot(Math.max(Math.min(a.x, b.x) - q.x1, 0, q.x0 - Math.max(a.x, b.x)), Math.max(Math.min(a.y, b.y) - q.y1, 0, q.y0 - Math.max(a.y, b.y))));
      }
      let score = -near * 0.9 - Math.max(0, Math.abs(x - 640) - 560) * 0.35 - Math.max(0, Math.abs(y - 360) - 330) * 0.6 + r() * 26;
      for (const p of placed) { const d = Math.hypot(p.x - x, (p.y - y) * 1.5); score -= Math.max(0, (p.name === name ? 620 : 300) - d) * 0.32; }
      if (!best || score > best.score) best = { x, y, w, h, fill, name, score, q };
    }
    if (!best) return false;
    taken.push({ ...best.q, pad: true });
    placed.push(best);
    return true;
  };
  plan.big.forEach(n => place(n));
  for (let i = 0, miss = 0; miss < plan.fill.length && placed.length < 19; i++) miss = place(plan.fill[i % plan.fill.length], 9) ? 0 : miss + 1;

  // Passarelas: reta mais curta até a pista ou até uma plataforma já ligada,
  // sem atravessar nada.
  const roads = path.slice(1).map((b, i) => ({ a: path[i], b, vert: path[i].x === b.x }));
  const hits = (q, t) => q.x0 < t.x1 && q.x1 > t.x0 && q.y0 < t.y1 && q.y1 > t.y0;
  const beams = [], linked = new Set();
  const connect = (p, limit) => {
    const goals = [
      ...roads.map(s => ({ s, x0: Math.min(s.a.x, s.b.x) - (s.vert ? 32 : -12), x1: Math.max(s.a.x, s.b.x) + (s.vert ? 32 : -12), y0: Math.min(s.a.y, s.b.y) - (s.vert ? -8 : 26), y1: Math.max(s.a.y, s.b.y) + (s.vert ? -8 : 26) })),
      ...placed.filter(o => linked.has(o)).map(o => ({ o, x0: o.x - o.w / 2 + 6, x1: o.x + o.w / 2 - 6, y0: o.y - o.h / 2 + 6, y1: o.y + o.h / 2 - 6 }))
    ];
    let best = null;
    for (const t of goals) for (const u of [0, -0.3, 0.3, -0.42, 0.42]) {
      const x = p.x + u * p.w, y = p.y + u * p.h, top = p.y - p.h / 2 + 6, low = p.y + p.h / 2 - 6, left = p.x - p.w / 2 + 6, right = p.x + p.w / 2 - 6;
      let e = null;
      if ((!t.s || !t.s.vert) && x > t.x0 && x < t.x1) e = t.y0 > low ? [x, low, x, t.y0] : t.y1 < top ? [x, t.y1, x, top] : null;
      if (!e && (!t.s || t.s.vert) && y > t.y0 && y < t.y1) e = t.x0 > right ? [right, y, t.x0, y] : t.x1 < left ? [t.x1, y, left, y] : null;
      if (!e) continue;
      const len = e[2] - e[0] + e[3] - e[1];
      if (len < 8 || len > limit || (best && len + (t.o ? 40 : 0) >= best.cost)) continue;
      const q = { x0: e[0] - 9, x1: e[2] + 9, y0: e[1] - 7, y1: e[3] + 7 };
      const mine = k => k.pad && ((k.x0 === p.q.x0 && k.y0 === p.q.y0) || (t.o && k.x0 === t.o.q.x0 && k.y0 === t.o.q.y0));
      if (taken.some(k => !k.road && !mine(k) && hits(q, k)) || beams.some(k => hits(q, k))) continue;
      if (roads.some(o => o !== t.s && hits(q, { x0: Math.min(o.a.x, o.b.x) - 30, x1: Math.max(o.a.x, o.b.x) + 30, y0: Math.min(o.a.y, o.b.y) - 24, y1: Math.max(o.a.y, o.b.y) + 24 }))) continue;
      best = { e, q, cost: len + (t.o ? 40 : 0) };
    }
    if (!best) return;
    beams.push(best.q); linked.add(p);
    k.beam(...best.e, p.w > 180 ? 24 : 18);
  };
  for (const limit of [90, 170, 240, 240]) for (const p of placed) if (!linked.has(p)) connect(p, limit);
  // Sem ligação e longe da pista só viraria enfeite solto.
  const kept = placed.filter(p => linked.has(p) || p.w > 180);
  for (const p of kept) { k.pad(p.x, p.y, p.w, p.h / SIN); p.fill(k, p.x, p.y); }
  return kept.length;
}
