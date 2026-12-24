import { Assets, Rectangle, Texture } from 'pixi.js';

export const SIN = Math.sin(55 * Math.PI / 180);
export const TOWER_DIRS = 24, FOE_DIRS = 16, TOWER_CELL = 192, TOWER_SCALE = 1 / 1.5;
export const FOE_CELL = { drone: 128, shield: 128, tank: 176, ghost: 176, boss: 352, splitter: 176, colossus: 432 };
const BASE = import.meta.env.BASE_URL + 'art/';
const TYPES = ['rail', 'ice', 'sniper', 'nova'], FOES = Object.keys(FOE_CELL);

const cut = (tex, x, y, w, h) => new Texture({ source: tex.source, frame: new Rectangle(x, y, w, h) });

export const T = { towers: {}, bases: {}, foes: {}, crystal: [], wing: [], fx: {}, sector: null };
export const miniature = id => `${BASE}mini-${id}.webp`;

export async function loadAssets(onProgress) {
  const names = [...TYPES.map(t => `tower-${t}`), 'bases', ...FOES.map(f => `foe-${f}`), 'core-ring', 'core-crystal', 'missile', 'wing', 'gate', 'space', 'planet', 'setor-1'];
  names.forEach(n => Assets.add({ alias: n, src: `${BASE}${n}.webp` }));
  Assets.setPreferences({ preferWorkers: false });
  const a = await Assets.load(names, onProgress);
  for (const t of TYPES) {
    a[`tower-${t}`].source.autoGenerateMipmaps = true;
    T.towers[t] = [0, 1, 2, 3].map(r => Array.from({ length: TOWER_DIRS }, (_, i) =>
      cut(a[`tower-${t}`], (i % 12) * TOWER_CELL, (r * 2 + Math.floor(i / 12)) * TOWER_CELL, TOWER_CELL, TOWER_CELL)));
  }
  TYPES.forEach((t, i) => { T.bases[t] = cut(a.bases, i * 144, 0, 144, 144); });
  for (const f of FOES) {
    const s = FOE_CELL[f];
    T.foes[f] = Array.from({ length: FOE_DIRS }, (_, i) => cut(a[`foe-${f}`], (i % 8) * s, Math.floor(i / 8) * s, s, s));
  }
  T.wing = Array.from({ length: FOE_DIRS }, (_, i) => cut(a.wing, (i % 8) * 128, Math.floor(i / 8) * 128, 128, 128));
  T.crystal = Array.from({ length: 16 }, (_, i) => cut(a['core-crystal'], (i % 8) * 176, Math.floor(i / 8) * 176, 176, 176));
  Object.assign(T, { coreRing: a['core-ring'], missile: a.missile, gate: a.gate, space: a.space, planet: a.planet, sector: a['setor-1'] });
  T.fx = buildFx();
}

// O cenário de cada setor só entra na memória quando vai ser usado. O do Setor 1
// fica, porque é o fundo da tela inicial.
let loaded = 1;
export async function loadSector(id) {
  if (id === loaded) return;
  const name = `setor-${id}`, old = loaded;
  if (id !== 1) Assets.add({ alias: name, src: `${BASE}${name}.webp` });
  T.sector = await Assets.load(name);
  loaded = id;
  return () => { if (old !== 1 && old !== loaded) Assets.unload(`setor-${old}`); };
}

// Texturas de efeito num único atlas, para as partículas saírem numa chamada só.
function buildFx() {
  const S = 128, c = document.createElement('canvas');
  c.width = S * 4; c.height = S * 3;
  const g = c.getContext('2d'), out = {};
  let n = 0;
  const source = Texture.from(c);
  const cell = (name, draw) => {
    const x = (n % 4) * S, y = Math.floor(n / 4) * S; n++;
    g.save(); g.translate(x + S / 2, y + S / 2); g.beginPath(); g.rect(-S / 2, -S / 2, S, S); g.clip(); g.beginPath(); draw(); g.restore();
    out[name] = [x, y];
  };
  const radial = (stops, r = 62) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, a]) => q.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); };
  cell('soft', () => radial([[0, 1], [0.25, 0.5], [0.6, 0.12], [1, 0]]));
  cell('dot', () => radial([[0, 1], [0.35, 1], [0.6, 0.35], [1, 0]]));
  cell('streak', () => {
    for (let y = -14; y <= 14; y++) {
      const v = Math.exp(-(y * y) / 18), q = g.createLinearGradient(-62, 0, 62, 0);
      q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.78, `rgba(255,255,255,${v})`); q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q; g.fillRect(-62, y, 124, 1);
    }
  });
  cell('beam', () => { for (let y = -20; y <= 20; y++) { g.fillStyle = `rgba(255,255,255,${Math.exp(-(y * y) / 22)})`; g.fillRect(-64, y, 128, 1); } });
  cell('ring', () => radial([[0, 0], [0.72, 0], [0.86, 0.5], [0.93, 1], [0.97, 0.35], [1, 0]]));
  cell('smoke', () => {
    let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28, d = r() * 32, x = Math.cos(a) * d, y = Math.sin(a) * d, k = 12 + r() * 16;
      const q = g.createRadialGradient(x, y, 0, x, y, k); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q; g.fillRect(-64, -64, 128, 128);
    }
  });
  cell('shard', () => { g.fillStyle = '#fff'; g.moveTo(-26, 10); g.lineTo(-8, -20); g.lineTo(28, -6); g.lineTo(10, 18); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(-26, 10); g.lineTo(28, -6); g.lineTo(10, 18); g.fill(); });
  cell('ice', () => { g.fillStyle = 'rgba(255,255,255,.95)'; g.moveTo(-44, 0); g.lineTo(-8, -10); g.lineTo(46, 0); g.lineTo(-8, 10); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-20, -2, 50, 4); });
  cell('flare', () => { for (const [w, h] of [[62, 3], [3, 62], [26, 9], [9, 26]]) { g.save(); g.scale(w / 62, h / 62); radial([[0, 1], [0.3, 0.5], [1, 0]]); g.restore(); } });
  cell('scorch', () => { radial([[0, 0.9], [0.4, 0.6], [0.75, 0.2], [1, 0]]); });
  cell('bubble', () => { radial([[0, 0.05], [0.6, 0.1], [0.82, 0.32], [0.93, 1], [0.985, 0.4], [1, 0]]); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,.35)'; g.ellipse(-20, -28, 18, 9, -0.7, 0, 7); g.fill(); });
  cell('chevron', () => { g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 14; g.moveTo(-14, -24); g.lineTo(14, 0); g.lineTo(-14, 24); g.stroke(); });
  source.source.update();
  for (const k in out) out[k] = cut(source, out[k][0], out[k][1], S, S);
  return out;
}

// Ângulo na tela → ângulo no chão, que é como os modelos foram girados.
export const groundAngle = (dx, dy) => Math.atan2(dy / SIN, dx);
export function headingFrame(angle, dirs) {
  const step = Math.PI * 2 / dirs, i = Math.round(angle / step);
  return { index: ((i % dirs) + dirs) % dirs, rest: angle - i * step };
}
export const turn = (from, to, k) => from + (((to - from + Math.PI * 3) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * k;

export function crystalFrame(g, i, x, y, size) {
  const f = T.crystal[i % 16].frame;
  g.drawImage(T.crystal[0].source.resource, f.x, f.y, f.width, f.height, x - size / 2, y - size / 2, size, size);
}

// Retrato recortado da folha, para a interface em HTML.
export function portrait(type, tier = 0, size = 96, zoom = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const draw = (t, s, oy) => { const f = t.frame; s *= zoom; oy *= zoom; g.drawImage(t.source.resource, f.x, f.y, f.width, f.height, size / 2 - s / 2, size / 2 - s / 2 + oy, s, s); };
  if (T.bases[type]) {
    draw(T.bases[type], size * 0.98, size * 0.12);
    draw(T.towers[type][tier][22], size * 1.75, -size * 0.07);
  } else {
    draw(T.foes[type][15], size * { drone: 1.55, shield: 1.45, tank: 1.3, ghost: 1.35, boss: 1.25, splitter: 1.3, colossus: 1.22 }[type], 0);
  }
  return c;
}
