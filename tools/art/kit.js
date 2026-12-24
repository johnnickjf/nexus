// Peças e materiais usados por todos os modelos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export { THREE };

// Mesma inclinação para tudo: torre, inimigo e cenário têm de casar.
export const ELEV = 55 * Math.PI / 180;
export const SIN = Math.sin(ELEV);
export const COLOR = { rail: '#2dffc8', ice: '#5dc8ff', sniper: '#f0c040', nova: '#ff5544' };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export const metal = (color, rough = 0.42, met = 0.72) => memo(`m${color}${rough}${met}`, () =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: met }));
// Luz pura, fora do mapeamento de tom: assim a cor não estoura para branco.
export const glow = (color, power = 3) => memo(`g${color}${power}`, () =>
  Object.assign(new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color('#fff'), Math.max(0, power - 2.2) * 0.22), toneMapped: false
  }), { isGlow: true }));
export const crystal = (color, power = 0.7) => memo(`c${color}${power}`, () =>
  Object.assign(new THREE.MeshPhysicalMaterial({
    color, emissive: color, emissiveIntensity: power * 0.42, roughness: 0.16, metalness: 0.05,
    clearcoat: 0.6, flatShading: true
  }), { isGlow: true }));

export const M = {
  hull: metal('#46536e'), dark: metal('#1a2133', 0.5), black: metal('#0b0e17', 0.6, 0.5),
  plate: metal('#7f8dab', 0.4), steel: metal('#c9d3e6', 0.25, 0.9)
};

export function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = !mat.isGlow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (w, h, d, r = 1) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r1, r2, h, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n);
export const cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
export const torus = (r, t, n = 40, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 10, n, arc);
export const HALF = Math.PI / 2;

// Placa recortada a partir de um contorno [x, z] com borda chanfrada.
export function plate(points, h, bevel = 1.2) {
  const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.1, h - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2
  });
  g.rotateX(-HALF);
  g.translate(0, bevel, 0);
  return g;
}
export const ngon = (r, n, off = 0) => Array.from({ length: n }, (_, i) => {
  const a = off + i / n * Math.PI * 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

let renderer, env;
export function setup() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
}

export function stage(group, { envPower = 0.42, key = 3.2, rim = '#2dffc8', rimPower = 1.4, span = 100, shadow = 1024 } = {}) {
  const s = new THREE.Scene();
  s.environment = env;
  s.environmentIntensity = envPower;
  const k = new THREE.DirectionalLight('#fff1de', key);
  k.position.set(-0.55, 1, -0.35).multiplyScalar(span * 2);
  k.castShadow = true;
  k.shadow.mapSize.set(shadow, shadow);
  Object.assign(k.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: span * 5 });
  k.shadow.bias = -0.0006;
  k.shadow.normalBias = span / 220;
  k.shadow.radius = 3;
  const r = new THREE.DirectionalLight(rim, rimPower);
  r.position.set(1, 0.35, 0.8);
  const f = new THREE.DirectionalLight('#5a7dff', 0.7);
  f.position.set(0.2, 0.5, -1);
  s.add(k, k.target, r, f, group);
  s.key = k;
  return s;
}

// Renderiza a cena e soma um halo em volta do que brilha. (cx, cy) é o ponto do
// chão que cai no centro da imagem, já em coordenadas de tela.
export function shoot(scene, w, h, scale, { cx = 0, cy = 0, lift = 0, halo = 5, haloPower = 0.9, samples = 1 } = {}) {
  const W = Math.round(w * scale), H = Math.round(h * scale);
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 6000);
  const target = new THREE.Vector3(cx, 0, cy / SIN);
  cam.position.copy(target).add(new THREE.Vector3(0, SIN, Math.cos(ELEV)).multiplyScalar(2500));
  cam.lookAt(target);
  if (lift) cam.setViewOffset(w, h, 0, -lift, w, h);
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0, 0);
  renderer.render(scene, cam);
  const out = canvas(W, H), c = out.getContext('2d');
  c.drawImage(renderer.domElement, 0, 0);
  if (!halo) return out;

  // Passe só da luz: o que não brilha vira preto e continua tapando.
  const swapped = [];
  const black = memo('black', () => new THREE.MeshBasicMaterial({ color: '#000' }));
  scene.traverse(o => {
    if (o.isMesh && !o.material.isGlow) { swapped.push([o, o.material]); o.material = black; }
  });
  const e = scene.environmentIntensity;
  scene.environmentIntensity = 0;
  const lights = [];
  scene.traverse(o => { if (o.isLight) { lights.push([o, o.intensity]); o.intensity = 0; } });
  renderer.render(scene, cam);
  swapped.forEach(([o, m]) => { o.material = m; });
  lights.forEach(([l, i]) => { l.intensity = i; });
  scene.environmentIntensity = e;

  const g = canvas(W, H), gc = g.getContext('2d', { willReadFrequently: true });
  gc.drawImage(renderer.domElement, 0, 0);
  const img = gc.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.max(d[i], d[i + 1], d[i + 2]);
    if (a) { const q = 255 / a; d[i] *= q; d[i + 1] *= q; d[i + 2] *= q; }
    d[i + 3] = a;
  }
  gc.putImageData(img, 0, 0);
  c.globalCompositeOperation = 'lighter';
  for (const [r, p] of [[halo * 0.4, 0.55], [halo, 0.6], [halo * 2.6, 0.45]]) {
    c.filter = `blur(${r * scale}px)`;
    c.globalAlpha = p * haloPower;
    c.drawImage(g, 0, 0);
  }
  c.filter = 'none';
  c.globalAlpha = 1;
  return out;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
