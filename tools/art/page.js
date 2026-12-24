import { THREE, setup, stage, shoot, canvas, COLOR } from './kit.js';
import { MAPS } from '../../src/sim/maps.js';
import { buildSector, buildGate, dressSetor1 } from './sector.js';
import { dress } from './dress.js';
import { space, planet } from './backdrop.js';
import { towerBase, HEADS, FOES, coreRing, coreCrystal, missile, wing } from './units.js';

setup();
export const SHEETS = {};

// Folha de quadros: uma linha por variação, uma coluna por direção.
function sheet(rows, dirs, size, scale, opts) {
  const px = size * scale, cols = opts.cols || dirs;
  const out = canvas(px * cols, px * rows.length * Math.ceil(dirs / cols)), c = out.getContext('2d');
  rows.forEach((make, r) => {
    const model = make(), pivot = new THREE.Group();
    pivot.add(model);
    const scene = stage(pivot, { span: size, ...opts });
    for (let i = 0; i < dirs; i++) {
      pivot.rotation.y = -i / dirs * Math.PI * 2 * (opts.arc || 1);
      const f = shoot(scene, size, size, scale, opts);
      c.drawImage(f, (i % cols) * px, (r * Math.ceil(dirs / cols) + Math.floor(i / cols)) * px);
    }
  });
  return out;
}

for (const type of Object.keys(HEADS)) {
  SHEETS[`tower-${type}`] = () => sheet([0, 1, 2, 3].map(t => () => HEADS[type](t)), 24, 128, 1.5, { cols: 12, lift: 14, halo: 3.2, rim: COLOR[type] });
}
SHEETS.bases = () => {
  const out = canvas(4 * 144, 144);
  Object.keys(HEADS).forEach((t, i) => out.getContext('2d').drawImage(
    shoot(stage(towerBase(t), { span: 72, rim: COLOR[t] }), 72, 72, 2, { halo: 3 }), i * 144, 0));
  return out;
};
const FOE_SIZE = { drone: 64, shield: 64, tank: 88, ghost: 88, boss: 176, splitter: 88, colossus: 216 };
for (const [type, size] of Object.entries(FOE_SIZE)) {
  SHEETS[`foe-${type}`] = () => sheet([FOES[type]], 16, size, 2, { cols: 8, lift: type === 'colossus' ? 22 : type === 'boss' ? 16 : 9, halo: 3, rim: '#ff7a5a', rimPower: 1.1 });
}
SHEETS['core-ring'] = () => shoot(stage(coreRing(), { span: 80 }), 160, 160, 2, { lift: 12, halo: 5 });
SHEETS['core-crystal'] = () => sheet([coreCrystal], 16, 88, 2, { cols: 8, arc: 0.25, lift: 26, halo: 7, haloPower: 0.4, envPower: 0.7 });
SHEETS.wing = () => sheet([wing], 16, 64, 2, { cols: 8, lift: 9, halo: 3, rim: COLOR.rail });
SHEETS.missile = () => shoot(stage(missile(), { span: 40 }), 56, 56, 2, { halo: 3 });

SHEETS.gate = () => shoot(stage(buildGate(), { span: 110, rim: '#ff7a5a' }), 176, 176, 2, { lift: 26, halo: 5 });
SHEETS.space = space;
SHEETS.planet = planet;
// Área maior que a tela para cobrir monitores largos.
export const VIEW = { x: 640, y: 360, w: 1920, h: 960 };
const sector = id => () => {
  const map = MAPS.get(id), { group, kit } = buildSector(map);
  if (id === 1) dressSetor1(kit); else dress(map, kit);
  const s = stage(group, { span: 1100, shadow: 8192, key: 2.9, envPower: 0.36, rimPower: 0.9 });
  s.key.position.set(640 - 700, 1300, 440 - 600);
  s.key.target.position.set(640, 0, 440);
  s.key.shadow.radius = 2;
  s.key.shadow.normalBias = 1.2;
  return shoot(s, VIEW.w, VIEW.h, 2, { cx: VIEW.x, cy: VIEW.y, halo: 5, haloPower: 0.8 });
};
for (const id of MAPS.allMapIds()) {
  SHEETS[`setor-${id}`] = sector(id);
  // Miniatura do mapa de setores: o mesmo cenário, sem as bordas vazias.
  SHEETS[`mini-${id}`] = () => {
    const big = SHEETS[`setor-${id}`](), out = canvas(720, 400), g = out.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(big, 2 * 280, 2 * 90, 2 * 1360, 2 * 755, 0, 0, 720, 400);
    return out;
  };
}

window.renderSheet = async (name, q) => {
  const c = await SHEETS[name]();
  document.body.append(c);
  return { w: c.width, h: c.height, url: c.toDataURL('image/webp', q) };
};
window.sheetNames = () => Object.keys(SHEETS);
window.ready = true;
