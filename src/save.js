import { DATA } from './sim/data.js';
import { MAPS } from './sim/maps.js';

// A chave antiga nunca é apagada: ela é a cópia de segurança de quem já jogava.
export const KEY = 'nexus_save';
export const LEGACY_KEY = 'nexus_save_v2';
export const VERSION = 4;
const TOWERS = ['rail', 'ice', 'sniper', 'nova'];

const emptyBranch = () => new Array(10).fill(false);

function makeDefault() {
  return {
    version: VERSION,
    completedMaps: [],
    stars: 0,
    tree: Object.fromEntries(TOWERS.map(t => [t, { A: emptyBranch(), B: emptyBranch(), C: emptyBranch() }])),
    infiniteUnlocked: false,
    best: {},
    medals: {},
    seen: [],
    settings: {
      masterVolume: 0.7, sfxVolume: 0.8, musicVolume: 0.5, showFps: false,
      quality: 'auto', shake: true, damageNumbers: true
    }
  };
}

// Cada passo leva da versão n para a n+1. Versão nova = um passo novo aqui.
const STEPS = {
  1: s => ({ ...s, version: 2 }),
  2: s => ({ ...s, version: 3, best: {} }),
  // Setor já vencido vale uma medalha e conta como todas as waves limpas.
  3: s => {
    const done = Array.isArray(s.completedMaps) ? s.completedMaps.filter(id => MAPS.get(id)) : [];
    return {
      ...s, version: 4, seen: [],
      medals: Object.fromEntries(done.map(id => [id, 1])),
      best: { ...(s.best || {}), ...Object.fromEntries(done.map(id => [`${id}:normal`, MAPS.get(id).totalWaves])) }
    };
  }
};

export function migrate(old) {
  let s = old;
  while (STEPS[s.version]) s = STEPS[s.version](s);
  // Completa o que faltar sem perder o que existe, inclusive de uma versão futura.
  const d = makeDefault();
  const out = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, tree: { ...d.tree, ...(s.tree || {}) } };
  out.stars = Number.isFinite(out.stars) ? out.stars : 0;
  out.completedMaps = Array.isArray(out.completedMaps) ? out.completedMaps : [];
  out.seen = Array.isArray(out.seen) ? out.seen : [];
  return out;
}

// Alguns navegadores bloqueiam o armazenamento; o jogo segue, só não guarda.
export function safeStorage() {
  try { const s = window.localStorage; s.getItem(KEY); return s; } catch { return { getItem: () => null, setItem: () => {} }; }
}

export function createSave(storage) {
  let state = null;

  const save = () => {
    try { storage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error('Save error', e); }
  };

  function load() {
    let raw = null;
    try {
      raw = storage.getItem(KEY) || storage.getItem(LEGACY_KEY);
      const parsed = raw && JSON.parse(raw);
      if (parsed && parsed.version !== VERSION) storage.setItem(`${KEY}_backup_v${parsed.version}`, raw);
      state = parsed ? migrate(parsed) : makeDefault();
    } catch (e) {
      console.error('Save load error', e);
      // Save ilegível: guarda o texto original antes de começar outro.
      try { if (raw) storage.setItem(`${KEY}_corrompido`, raw); } catch { /* sem espaço */ }
      state = makeDefault();
    }
    save();
    return state;
  }

  const get = () => state || load();

  return {
    load, save, get,
    addStars(n) { get().stars += n; save(); },
    purchaseTreeNode(tower, path, node) {
      const branch = get().tree[tower][path], cost = DATA.TREE_NODE_COSTS[node];
      const pre = DATA.TREE_LAYOUT.prereqs[node];
      if (branch[node]) return { ok: false, reason: 'already_owned' };
      if (pre.length && !pre.some(p => branch[p])) return { ok: false, reason: 'previous_locked' };
      if (state.stars < cost) return { ok: false, reason: 'insufficient_stars' };
      state.stars -= cost;
      branch[node] = true;
      save();
      return { ok: true, cost };
    },
    // Devolve as estrelas ganhas por medalhas novas.
    markMapComplete(id, medals = 1) {
      const s = get(), had = s.medals[id] || 0, gain = Math.max(0, medals - Math.max(1, had)) * DATA.ECONOMY.medalStars;
      s.medals[id] = Math.max(had, medals);
      s.stars += gain;
      if (!s.completedMaps.includes(id)) s.completedMaps = [...s.completedMaps, id].sort((a, b) => a - b);
      if (s.completedMaps.length >= 10) s.infiniteUnlocked = true;
      save();
      return gain;
    },
    recordWave(id, mode, wave) {
      const s = get(), k = `${id}:${mode}`;
      const isBest = wave > (s.best[k] || 0);
      if (isBest) { s.best[k] = wave; save(); }
      return isBest;
    },
    best: (id, mode = 'normal') => get().best[`${id}:${mode}`] || 0,
    medals: id => get().medals[id] || 0,
    // Primeira vez que o jogador vê este inimigo ou esta habilidade?
    firstTime(key) {
      const s = get();
      if (s.seen.includes(key)) return false;
      s.seen = [...s.seen, key]; save();
      return true;
    },
    abilities: () => Object.keys(DATA.ABILITIES).filter(k => !DATA.ABILITIES[k].after || get().completedMaps.includes(DATA.ABILITIES[k].after)),
    isMapUnlocked: id => id === 1 || get().completedMaps.includes(id - 1),
    isMapCompleted: id => get().completedMaps.includes(id),
    updateSettings(p) { Object.assign(get().settings, p); save(); },
    resetAll() { state = makeDefault(); save(); }
  };
}
