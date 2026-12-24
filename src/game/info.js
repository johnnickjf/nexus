// Textos e ícones que aparecem em mais de uma tela.
export const TYPES = ['rail', 'ice', 'sniper', 'nova'];
export const TOWER_INFO = {
  rail: { role: 'Tiro rápido', tip: 'Boa contra grupos fracos. Não atinge inimigos com escudo.' },
  ice: { role: 'Desacelera', tip: 'Segura a fila para as outras torres. Não afeta inimigos elétricos.' },
  sniper: { role: 'Longo alcance', tip: 'Dano alto num alvo só. Quebra escudos de longe.' },
  nova: { role: 'Explosão', tip: 'Atinge em área e deixa queimando. Dano extra em quem está lento.' }
};
export const FOE_INFO = {
  drone: { name: 'Drone', tip: 'Rápido e frágil. Sozinho não assusta, em bando sim.' },
  shield: { name: 'Sentinela', tip: 'Aguenta mais tiros e costuma trazer um escudo.' },
  ghost: { name: 'Espectro', tip: 'Quase tão rápido quanto o Drone e bem mais resistente.' },
  tank: { name: 'Tanque', tip: 'Lento, com muita vida. O frio só faz metade do efeito nele.' },
  splitter: { name: 'Divisor', tip: 'Ao ser destruído, solta três drones. Dano em área resolve.' },
  boss: { name: 'Destruidor', tip: 'Fecha cada cinco waves. Quase não sente o frio e tira 10 do núcleo.' },
  colossus: { name: 'Colosso', tip: 'Recupera vida o tempo todo, menos enquanto está em chamas. Se chegar ao núcleo, acaba.' }
};
export const MODS = [
  ['Com escudo', 'Bolha azul, dourada ou vermelha, da mais fraca para a mais forte. A Rail não atravessa. Sniper e Míssil quebram rápido.', '#5dc8ff'],
  ['Elétrico', 'Cercado de raios. Corre 70% mais rápido e a torre Ice não o segura. A Armadilha de Gelo segura.', '#fff27a'],
  ['Piscante', 'Fica transparente por meio segundo de tempos em tempos. Nesse instante nada o atinge.', '#c9b4ff']
];

const svg = (d, box = 48) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`;
export const COIN = '<svg class="ico coin" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l8 4.6v8.8L10 19l-8-4.6V5.6z"/><path d="M10 5l4.4 2.5v5L10 15l-4.4-2.5v-5z"/></svg>';
export const STAR = '<svg class="ico star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.7 6 6.3.7-4.7 4.3 1.3 6.4L10 15.2 4.4 18.4l1.3-6.4L1 7.7 7.3 7z"/></svg>';
export const LOCK = '<svg class="ico lock" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 9V6.5a5 5 0 0110 0V9h1.5v9h-13V9zm2.2 0h5.6V6.5a2.8 2.8 0 00-5.6 0z"/></svg>';
export const MEDAL = '<svg class="medal" viewBox="0 0 40 44" aria-hidden="true"><path class="m1" d="M20 1l17 10v21L20 43 3 32V11z"/><path class="m2" d="M20 6.4l12.4 7.2v15.8L20 37.4 7.6 29.4V13.6z"/><path class="m3" d="M20 12l2.8 6.4 6.9.7-5.2 4.6 1.5 6.8-6-3.5-6 3.5 1.5-6.8-5.2-4.6 6.9-.7z"/></svg>';
export const medals = n => `<span class="medals" role="img" aria-label="${n} de 3 medalhas">${[1, 2, 3].map(i => MEDAL.replace('class="medal"', `class="medal${i <= n ? ' on' : ''}"`)).join('')}</span>`;
export const ABILITY_ICON = {
  missile: svg('<path d="M38 4c-9 1-15 5-20 12l-8 2-5 7 8 1 9 9 1 8 7-5 2-8c7-5 11-11 12-20zM30 14a4 4 0 110 8 4 4 0 010-8zM9 33c-3 2-4 6-4 10 4 0 8-1 10-4z"/>'),
  trap: svg('<path d="M22 3h4v7l5-4 2.6 3-7.6 6v5.5l4.8-2.8 1.4-9.6 4 .6-.9 6.2 6-3.5 2 3.5-6 3.5 5.8 2.3-1.5 3.7-9-3.5L23.9 24l4.7 2.7 9-3.5 1.5 3.7-5.8 2.3 6 3.5-2 3.5-6-3.5.9 6.2-4 .6-1.4-9.6-4.8-2.8V32.6l7.6 6-2.6 3-5-4V45h-4v-7.4l-5 4-2.6-3 7.6-6V27l-4.8 2.8-1.4 9.6-4-.6.9-6.2-6 3.5-2-3.5 6-3.5L4.9 27l1.5-3.7 9 3.5 4.7-2.7-4.7-2.8-9 3.5L4.9 21l5.8-2.3-6-3.5 2-3.5 6 3.5-.9-6.2 4-.6 1.4 9.6L22 20.7V15l-7.6-6L17 6l5 4z"/>'),
  drone: svg('<path d="M45 24L31 16l-6-1L11 4 9 6l7 11-3 2-8-2-2 2 7 5-7 5 2 2 8-2 3 2-7 11 2 2 14-11 6-1zM31 20.5a3.5 3.5 0 110 7 3.5 3.5 0 010-7z"/>'),
  overload: svg('<path d="M28 2L9 27h11l-4 19 23-28H27z"/>'),
  pulse: svg('<path d="M24 17a7 7 0 110 14 7 7 0 010-14zm0-7a14 14 0 00-14 14h4a10 10 0 0110-10zm0 28a14 14 0 0014-14h-4a10 10 0 01-10 10zM24 2A22 22 0 002 24h4A18 18 0 0124 6zm0 44a22 22 0 0022-22h-4a18 18 0 01-18 18z"/>')
};

export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
export const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
export const two = n => String(n).padStart(2, '0');
export const dec = (n, d = 1) => Number(n.toFixed(d)).toString().replace('.', ',');
