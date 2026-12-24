// Sistema único de efeitos temporários (queimar, congelar, atordoar...).
//
// Um efeito é só dado:
//   tag       etiqueta que o alvo carrega enquanto o efeito dura
//   strength  campo que mede a força; decide quem vence quando dois se encontram
//   attr      atributo que ele multiplica, e mul(ativo) diz por quanto
//   dps       dano por segundo, se houver
//   needs     só existe enquanto o alvo tiver esta etiqueta
//
// Regra de acúmulo: o mais forte substitui, o igual renova o tempo, o mais
// fraco é ignorado.
export const EFFECTS = {
  slow: { tag: 'slowed', strength: 'percent', attr: 'speed', mul: a => 1 - a.percent },
  burn: { tag: 'burning', strength: 'dps', dps: a => a.dps },
  fragile: { tag: 'fragile', strength: 'bonus', attr: 'damageTaken', mul: a => 1 + a.bonus, needs: 'slowed' },
  stun: { tag: 'stunned', strength: 'power', attr: 'speed', mul: () => 0 }
};

// Combinações entre etiqueta do alvo e origem do dano.
export const COMBOS = [
  { id: 'choque-termico', name: 'CHOQUE TÉRMICO', tag: 'slowed', source: 'nova', mul: 1.3 }
];

export class StatusSet {
  constructor() { this.active = {}; }

  get(name) { return this.active[name] || null; }

  has(tag) {
    for (const n in this.active) if (EFFECTS[n].tag === tag) return true;
    return false;
  }

  apply(name, params, duration) {
    const def = EFFECTS[name];
    if (def.needs && !this.has(def.needs)) return false;
    const cur = this.active[name];
    const next = params[def.strength];
    if (!cur || next > cur[def.strength]) {
      this.active[name] = { ...params, timeLeft: duration };
      return true;
    }
    if (next === cur[def.strength]) cur.timeLeft = Math.max(cur.timeLeft, duration);
    return false;
  }

  // Produto de todos os multiplicadores daquele atributo.
  multiplier(attr) {
    let m = 1;
    for (const n in this.active) {
      const def = EFFECTS[n];
      if (def.attr === attr) m *= def.mul(this.active[n]);
    }
    return m;
  }

  // Avança o tempo e devolve o dano contínuo deste passo.
  tick(dt) {
    let damage = 0;
    for (const n in this.active) {
      const def = EFFECTS[n], a = this.active[n];
      if (def.dps) damage += def.dps(a) * Math.min(dt, a.timeLeft);
      a.timeLeft -= dt;
      if (a.timeLeft <= 0) delete this.active[n];
    }
    for (const n in this.active) {
      const needs = EFFECTS[n].needs;
      if (needs && !this.has(needs)) delete this.active[n];
    }
    return damage;
  }
}
