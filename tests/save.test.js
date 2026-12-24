import { describe, it, expect } from 'vitest';
import { createSave, LEGACY_KEY, KEY, VERSION } from '../src/save.js';

const storage = (data = {}) => ({ data, getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v; } });
const branch = n => Array.from({ length: 10 }, (_, i) => i < n);
const old = {
  version: 2, completedMaps: [1, 2, 3], stars: 340, infiniteUnlocked: false,
  tree: Object.fromEntries(['rail', 'ice', 'sniper', 'nova'].map(t => [t, { A: branch(4), B: branch(0), C: branch(1) }])),
  settings: { masterVolume: 0.2, sfxVolume: 0.3, showFps: true }
};

describe('save', () => {
  it('traz o progresso do jogo atual e não toca no save antigo', () => {
    const raw = JSON.stringify(old), s = storage({ [LEGACY_KEY]: raw });
    const st = createSave(s).load();
    expect(st).toMatchObject({ version: VERSION, stars: 340, completedMaps: [1, 2, 3] });
    expect(st.tree.rail.A.filter(Boolean)).toHaveLength(4);
    expect(st.settings).toMatchObject({ masterVolume: 0.2, showFps: true, shake: true });
    expect(s.data[LEGACY_KEY]).toBe(raw);
  });
  it('setor já vencido vira uma medalha, e medalha nova paga estrelas uma vez só', () => {
    const save = createSave(storage({ [LEGACY_KEY]: JSON.stringify(old) }));
    save.load();
    expect([save.medals(1), save.medals(4), save.best(3)]).toEqual([1, 0, 10]);
    expect(save.markMapComplete(1, 3)).toBe(30);
    expect(save.markMapComplete(1, 3)).toBe(0);
    expect(save.get().stars).toBe(370);
  });
  it('as habilidades são liberadas conforme os setores vencidos', () => {
    const save = createSave(storage());
    expect(save.abilities()).toEqual(['missile']);
    save.markMapComplete(1); save.markMapComplete(2);
    expect(save.abilities()).toEqual(['missile', 'trap']);
    expect(save.firstTime('drone')).toBe(true);
    expect(save.firstTime('drone')).toBe(false);
  });
  it('versão 1 e versão futura também mantêm estrelas', () => {
    for (const version of [1, 99]) {
      const st = createSave(storage({ [LEGACY_KEY]: JSON.stringify({ ...old, version }) })).load();
      expect(st.stars).toBe(340);
      expect(st.completedMaps).toEqual([1, 2, 3]);
    }
  });
  it('save ilegível é guardado antes de recomeçar', () => {
    const err = console.error; console.error = () => {};
    const s = storage({ [KEY]: '{quebrado' });
    expect(createSave(s).load().stars).toBe(0);
    expect(s.data[`${KEY}_corrompido`]).toBe('{quebrado');
    console.error = err;
  });
});
