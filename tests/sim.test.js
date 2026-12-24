import { describe, it, expect } from 'vitest';
import { World } from '../src/sim/world.js';
import { StatusSet, COMBOS } from '../src/sim/effects.js';
import { Tower } from '../src/sim/tower.js';
import { MAPS } from '../src/sim/maps.js';
import { DATA } from '../src/sim/data.js';
import { bestPanelSpot, covers } from '../src/sim/layout.js';
import { play, treeFor, starsBefore, abilitiesAt } from './bot.js';

const IDS = MAPS.allMapIds();

// Uma torre contra um inimigo que não morre: quantos tiros acertam?
function accuracy(type, mapId, mods) {
  let shots = 0, hits = 0;
  MAPS.get(mapId).slots.forEach((_, slot) => {
    const w = new World({ mapId, seed: 7 });
    w.coins = 1e6;
    w.waveState = 'parado';
    w.build(type, slot);
    w.wave = 1;
    const e = w.spawn('drone', mods);
    e.hp = e.maxHp = 1e9;
    for (let i = 0; i < 60 * 60 && !e.reachedEnd; i++) {
      w.step(1 / 60);
      w.enemies.length && (w.enemies[0].status.active = {});
      for (const ev of w.drain()) {
        if (ev.type === 'shot') shots++;
        if (ev.type === 'hit') hits++;
      }
    }
  });
  return hits / shots;
}

describe('mira', () => {
  for (const [type, mods] of [['rail', []], ['rail', ['lightning']], ['ice', []], ['nova', []], ['nova', ['lightning']]]) {
    for (const id of [1, 10]) {
      it(`${type} acerta ${mods[0] || 'normal'} no setor ${id}`, () => {
        expect(accuracy(type, id, mods)).toBeGreaterThan(0.88);
      });
    }
  }
});

describe('efeitos', () => {
  it('o mais forte substitui, o igual renova, o fraco é ignorado', () => {
    const s = new StatusSet();
    s.apply('slow', { percent: 0.4 }, 1);
    s.tick(0.6);
    s.apply('slow', { percent: 0.2 }, 9);
    expect(s.get('slow')).toMatchObject({ percent: 0.4 });
    expect(s.get('slow').timeLeft).toBeCloseTo(0.4);
    s.apply('slow', { percent: 0.4 }, 1);
    expect(s.get('slow').timeLeft).toBeCloseTo(1);
    s.apply('slow', { percent: 0.8 }, 0.5);
    expect(s.multiplier('speed')).toBeCloseTo(0.2);
  });
  it('fragilidade acaba junto com o slow', () => {
    const s = new StatusSet();
    expect(s.apply('fragile', { bonus: 0.3 }, 5)).toBe(false);
    s.apply('slow', { percent: 0.4 }, 1);
    s.apply('fragile', { bonus: 0.3 }, 5);
    expect(s.multiplier('damageTaken')).toBeCloseTo(1.3);
    s.tick(1.01);
    expect(s.multiplier('damageTaken')).toBe(1);
  });
  it('queimadura causa dps × duração, em qualquer passo de tempo', () => {
    for (const dt of [1 / 30, 1 / 144]) {
      const s = new StatusSet();
      s.apply('burn', { dps: 5 }, 2);
      let total = 0;
      for (let i = 0; i < 1000; i++) total += s.tick(dt);
      expect(total).toBeCloseTo(10);
    }
  });
  it('combinação gelo + Nova aumenta o dano', () => {
    const dano = combos => {
      const w = new World({ mapId: 1, seed: 1, combos });
      const e = w.spawn('tank');
      e.status.apply('slow', { percent: 0.3 }, 5);
      const before = e.hp;
      w.applyHit(e, { sourceTowerType: 'nova', damage: 10, critMul: 1 });
      return before - e.hp;
    };
    expect(dano([])).toBeCloseTo(10);
    expect(dano(COMBOS)).toBeCloseTo(13);
  });
});

describe('partida', () => {
  it('morte por fogo paga moeda uma vez só', () => {
    const w = new World({ mapId: 1, seed: 1 });
    w.waveState = 'parado';
    const e = w.spawn('drone');
    const antes = w.coins;
    e.status.apply('burn', { dps: 999 }, 3);
    for (let i = 0; i < 30; i++) w.step(1 / 60);
    expect(w.coins - antes).toBe(e.coinReward);
    expect(w.kills).toBe(1);
  });
  it('o DPS mostrado usa o multiplicador do crítico', () => {
    const t = new Tower('rail', 0, { x: 0, y: 0 }, null);
    ['C', 'C', 'C'].forEach(p => t.applyUpgrade(p));
    t.critChance = 0.3;
    expect(t.dps).toBeCloseTo(8 * (1 + 0.3 * 4) / 0.45);
  });
  it('vender pode ser desfeito e devolve a mesma torre', () => {
    const w = new World({ mapId: 1, seed: 1 });
    const t = w.build('rail', 0), antes = w.coins;
    w.sell(t);
    expect(w.isFree(0)).toBe(true);
    expect(w.undoSell()).toBe(true);
    expect(w.towers).toEqual([t]);
    expect(w.coins).toBe(antes);
  });
  it('a mesma semente dá a mesma partida, e a taxa de quadros não muda o resultado', () => {
    const run = fps => {
      const w = new World({ mapId: 1, seed: 42 });
      w.build('rail', 2); w.build('ice', 1);
      for (let i = 0; i < fps * 60; i++) w.advance(1 / fps);
      return [w.kills, w.coins, w.coreHp, w.wave];
    };
    expect(run(60)).toEqual(run(144));
    expect(run(60)).toEqual(run(30));
  });
  it('o míssil atinge a área, tem recarga e quebra escudo', () => {
    const w = new World({ mapId: 1, seed: 1 });
    w.waveState = 'parado';
    const e = w.spawn('tank', ['shield_blue']);
    expect(w.cast('missile', { x: 80, y: 360 })).toBe(true);
    expect(w.cast('missile', { x: 80, y: 360 })).toBe(false);
    for (let i = 0; i < 80; i++) w.step(1 / 60);
    expect(e.shield).toBe(null);
    expect(w.abilityLeft('missile')).toBeGreaterThan(25);
  });
  it('a armadilha encaixa na pista e segura até inimigo elétrico', () => {
    const w = new World({ mapId: 1, seed: 1 });
    w.waveState = 'parado';
    const e = w.spawn('drone', ['lightning']), antes = e.currentSpeed;
    expect(w.cast('trap', { x: 40, y: 300 })).toBe(true);
    expect(w.zones[0]).toMatchObject({ x: 40, y: 360 });
    w.step(1 / 60);
    expect(e.currentSpeed).toBeCloseTo(antes * 0.3);
    for (let i = 0; i < 60 * 9; i++) w.step(1 / 60);
    expect(w.zones).toHaveLength(0);
  });
  it('o drone de combate mata sozinho e vai embora', () => {
    const w = new World({ mapId: 1, seed: 1 });
    w.waveState = 'parado';
    w.spawn('drone').placeAt(0.5);
    w.cast('drone');
    for (let i = 0; i < 60 * 19; i++) w.step(1 / 60);
    expect(w.kills).toBe(1);
    expect(w.drones).toHaveLength(0);
  });
  it('a sobrecarga dobra a cadência só da torre escolhida', () => {
    const tiros = over => {
      const w = new World({ mapId: 1, seed: 1 });
      w.waveState = 'parado';
      const t = w.build('rail', 0), e = w.spawn('tank');
      e.hp = e.maxHp = 1e9; e.baseSpeed = 0; e.placeAt(0.08);
      if (over) expect(w.cast('overload', t)).toBe(true);
      let n = 0;
      for (let i = 0; i < 60 * 9; i++) { w.step(1 / 60); n += w.drain().filter(ev => ev.type === 'shot').length; }
      return n;
    };
    expect(tiros(true) / tiros(false)).toBeGreaterThan(1.8);
    expect(new World({ mapId: 1 }).cast('overload', null)).toBe(false);
  });
  it('o pulso para os comuns e só atrasa o boss', () => {
    const w = new World({ mapId: 1, seed: 1 });
    w.waveState = 'parado';
    const d = w.spawn('drone'), b = w.spawn('boss');
    w.cast('pulse');
    expect(d.currentSpeed).toBe(0);
    expect(b.currentSpeed).toBeCloseTo(b.baseSpeed * 0.8);
  });
  it('habilidade ainda não liberada não dispara', () => {
    const w = new World({ mapId: 1, seed: 1, abilities: ['missile'] });
    expect(w.cast('pulse')).toBe(false);
  });
  it('o Divisor solta três drones no lugar em que morreu', () => {
    const w = new World({ mapId: 3, seed: 1 });
    w.waveState = 'parado';
    const e = w.spawn('splitter');
    e.placeAt(0.5);
    w.applyHit(e, { sourceTowerType: 'rail', damage: 1e6, critMul: 1 });
    w.step(1 / 60);
    expect(w.enemies.map(x => x.type)).toEqual(['drone', 'drone', 'drone']);
    expect(w.enemies.every(x => Math.abs(x.pathProgress - 0.5) < 0.03)).toBe(true);
  });
  it('o Colosso recupera vida, menos em chamas', () => {
    const w = new World({ mapId: 10, seed: 1 });
    w.waveState = 'parado';
    const e = w.spawn('colossus');
    e.hp = 100;
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(e.hp).toBeGreaterThan(100);
    const vida = e.hp;
    e.status.apply('burn', { dps: 1 }, 5);
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(e.hp).toBeLessThan(vida);
  });
  it('o Setor 10 termina no Colosso', () => {
    const w = new World({ mapId: 10, seed: 1 });
    const types = MAPS.get(10).waveGenerator(20, w.rng).enemies.map(e => e.type);
    expect(types.filter(t => t === 'colossus')).toHaveLength(1);
    expect(types).not.toContain('boss');
  });
  it('repetir um setor vencido rende poucas estrelas', () => {
    const novo = play({ mapId: 1, seed: 3 }), de_novo = play({ mapId: 1, seed: 3, cleared: 10, completed: true });
    expect(novo.starsEarned).toBe(110);
    expect(de_novo.starsEarned).toBe(10);
  });
  it('vitória dá as estrelas do setor uma única vez', () => {
    const w = play({ mapId: 1, seed: 3 });
    const stars = w.starsEarned;
    w.advance(5);
    expect(w.starsEarned).toBe(stars);
  });
});

describe('painel da torre', () => {
  it('nunca cobre o núcleo nem a torre, em nenhum setor', () => {
    for (const id of IDS) {
      const map = MAPS.get(id), core = map.path.at(-1);
      for (const slot of map.slots) {
        const r = { ...bestPanelSpot(map, slot, 260, 312), w: 260, h: 312 };
        expect(covers(r, core, 14)).toBe(false);
        expect(covers(r, slot, 14)).toBe(false);
      }
    }
  });
});

describe('mapas', () => {
  it('os pontos de torre não se encostam nem invadem o núcleo', () => {
    for (const id of IDS) {
      const { path, slots } = MAPS.get(id), core = path.at(-1);
      slots.forEach((s, i) => {
        expect(((s.x - core.x) / 104) ** 2 + ((s.y - core.y) / 88) ** 2).toBeGreaterThan(1);
        slots.slice(i + 1).forEach(o => expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThan(85));
      });
    }
  });
  it('nenhum ponto de torre fica em cima da pista', () => {
    for (const id of IDS) {
      const { path, slots } = MAPS.get(id);
      for (const s of slots) {
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], b = path[i];
          const t = Math.max(0, Math.min(1, ((s.x - a.x) * (b.x - a.x) + (s.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2)));
          expect(Math.hypot(s.x - a.x - t * (b.x - a.x), s.y - a.y - t * (b.y - a.y))).toBeGreaterThan(33);
        }
      }
    }
  });
  it('Setor 1 pode ser vencido sem nada da árvore', () => {
    const wins = Array.from({ length: 20 }, (_, i) => play({ mapId: 1, seed: i + 1, abilities: ['missile'] }).result === 'victory').filter(Boolean).length;
    expect(wins).toBeGreaterThan(14);
  });
  it('Setor 10 não depende de um único ponto da árvore', () => {
    const tree = treeFor(starsBefore(10));
    tree.sniper.A[9] = false; // "Alcança o mapa inteiro"
    const wins = [1, 2, 3, 4].filter(seed => play({ mapId: 10, seed, tree, abilities: abilitiesAt(10) }).result === 'victory').length;
    expect(wins).toBeGreaterThan(2);
  }, 30000);
});
