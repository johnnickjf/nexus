import gsap from 'gsap';
import { DATA } from '../sim/data.js';
import { MAPS } from '../sim/maps.js';
import { makeRng } from '../sim/rng.js';
import { miniature, portrait } from './assets.js';
import { TreeView } from './tree.js';
import { $, ABILITY_ICON, COIN, FOE_INFO, LOCK, MODS, STAR, TOWER_INFO, TYPES, dec, fmt, medals, two } from './info.js';

const IDS = MAPS.allMapIds();
// Posição de cada setor no mapa, em % da área: a rota vai e volta até a Ponte.
const SPOT = { 1: [12, 19], 2: [37, 14], 3: [62, 21], 4: [87, 15], 5: [87, 48], 6: [62, 53], 7: [37, 47], 8: [13.5, 53], 9: [22, 85], 10: [59, 84] };
const HARD = ['', 'Tranquilo', 'Tranquilo', 'Médio', 'Médio', 'Difícil', 'Difícil', 'Difícil', 'Muito difícil', 'Muito difícil', 'Extremo'];
const foesOf = id => {
  const m = MAPS.get(id), rng = makeRng(id), seen = new Set();
  for (let w = 1; w <= m.totalWaves; w++) m.waveGenerator(w, rng).enemies.forEach(e => seen.add(e.type));
  return Object.keys(FOE_INFO).filter(f => seen.has(f));
};
const unlockOf = id => Object.keys(DATA.ABILITIES).find(k => DATA.ABILITIES[k].after === id);

export class Screens {
  constructor({ audio, save, onSettings }) { Object.assign(this, { audio, save, onSettings }); }

  get open() { return $('#screen').classList.contains('on'); }

  show(html, cls = '', onBack = null) {
    this.leave();
    const s = $('#screen');
    s.className = `screen on ${cls}`;
    s.innerHTML = html;
    s.scrollTop = 0;
    this.onBack = onBack;
    s.querySelectorAll('button').forEach(b => { b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && this.audio.play('hover')); b.addEventListener('click', () => this.audio.play('click')); });
    if (onBack) s.querySelectorAll('.back').forEach(b => { b.onclick = onBack; });
    return s;
  }
  leave() { if (this.treeView) { this.treeView.destroy(); this.treeView = null; } gsap.killTweensOf('#screen *'); }
  hide() { this.leave(); this.onBack = null; const s = $('#screen'); s.className = 'screen'; s.innerHTML = ''; }

  // Setor onde o jogador está: o primeiro aberto que ele ainda não venceu.
  get current() { return IDS.find(id => !this.save.isMapCompleted(id)) || 10; }

  // ── Início ───────────────────────────────────────────────────────────────
  title({ onPlay, onMap, onTree, onHelp, onSettings }) {
    document.body.dataset.mode = 'title';
    const id = this.current, m = MAPS.get(id), done = this.save.get().completedMaps.length, all = done >= 10;
    const s = this.show(`
      <div class="title-in"><p class="kicker">Tower defense orbital</p><h1>NEXUS<br>LAND<i>.</i></h1>
        <p class="lead">A doca caiu. Entre a frota e o núcleo, só restam as suas torres.</p>
        <button class="play"><b>${all ? 'Mapa de setores' : done ? 'Continuar' : 'Começar a defesa'}</b><small>${all ? 'Capítulo 1 concluído' : `Setor ${two(id)}, ${m.place}`}</small></button>
        <nav>${all ? '' : '<button class="m">Mapa de setores</button>'}<button class="t">Árvore</button><button class="h">Como jogar</button><button class="s">Configurações</button></nav></div>
      <p class="credit"><a href="${DATA.SUPPORT_URL}" target="_blank" rel="noopener">Johnnick F. Landim</a></p>`, 'title');
    $('.play', s).onclick = () => (all ? onMap() : onPlay(id));
    if ($('.m', s)) $('.m', s).onclick = () => onMap();
    $('.t', s).onclick = onTree; $('.h', s).onclick = onHelp; $('.s', s).onclick = onSettings;
    gsap.from('.title-in > *', { x: -40, opacity: 0, duration: 0.8, stagger: 0.09, ease: 'expo.out', delay: 0.15 });
  }

  // ── Mapa de setores ──────────────────────────────────────────────────────
  map({ onPlay, onTree, onBack, select = this.current, fresh = null }) {
    const sv = this.save, done = sv.get().completedMaps.length, won = IDS.reduce((n, id) => n + sv.medals(id), 0);
    const route = IDS.slice(1).map(id => {
      const [a, b] = [SPOT[id - 1], SPOT[id]], on = sv.isMapUnlocked(id);
      // Curva nas viradas de linha para a rota parecer um caminho só.
      const bend = Math.abs(a[1] - b[1]) > 20 ? `C ${a[0] + (a[0] > 50 ? 9 : -9)} ${a[1] + 8}, ${b[0] + (b[0] > 50 ? 9 : -5)} ${b[1] - 8}, ${b[0]} ${b[1]}` : `L ${b[0]} ${b[1]}`;
      const d = `M ${a[0]} ${a[1]} ${bend}`;
      return `<path class="${on ? 'on' : ''}" d="${d}" vector-effect="non-scaling-stroke"/>${on ? `<path class="run" d="${d}" pathLength="100" vector-effect="non-scaling-stroke"/>` : ''}`;
    }).join('');
    const s = this.show(`
      <header class="bar"><button class="back" aria-label="Voltar">‹ Início</button><div><h2>Capítulo 1</h2><p>Estação Orbital</p></div>
        <span class="prog"><b>${done}</b> de 10 setores</span><span class="prog"><b>${won}</b> de 30 medalhas</span>
        <button class="tree">${STAR}<b>${fmt(sv.get().stars)}</b><span>Árvore</span></button></header>
      <div class="chart"><div class="field"><svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${route}</svg>
        ${IDS.map(id => {
          const m = MAPS.get(id), open = sv.isMapUnlocked(id), ok = sv.isMapCompleted(id);
          return `<button class="stop ${open ? '' : 'shut'} ${ok ? 'done' : ''} ${open && !ok ? 'here' : ''} ${id === 10 ? 'last' : ''}" data-id="${id}" style="left:${SPOT[id][0]}%;top:${SPOT[id][1]}%"><img src="${miniature(id)}" alt="" draggable="false"><span class="tag"><small>${open ? `Setor ${two(id)}` : `${LOCK}Setor ${two(id)}`}</small><b>${m.place}</b>${ok ? medals(sv.medals(id)) : ''}</span></button>`;
        }).join('')}</div></div>
      <aside class="brief" id="brief"></aside>`, 'map', onBack);
    $('.tree', s).onclick = onTree;
    const pick = (id, quiet) => {
      s.querySelectorAll('.stop').forEach(b => b.classList.toggle('sel', +b.dataset.id === id));
      this.brief(id, onPlay);
      if (!quiet) { this.audio.play('select'); if (innerHeight < 520) $(`.stop[data-id="${id}"]`, s).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }
    };
    s.querySelectorAll('.stop').forEach(b => { b.onclick = () => pick(+b.dataset.id); b.ondblclick = () => sv.isMapUnlocked(+b.dataset.id) && onPlay(+b.dataset.id, 'normal'); });
    pick(select, true);
    $(`.stop[data-id="${select}"]`, s).scrollIntoView({ inline: 'center', block: 'nearest' });
    gsap.from('.stop img', { scale: 0.5, opacity: 0, duration: 0.7, stagger: 0.05, ease: 'back.out(1.6)', clearProps: 'transform,opacity' });
    gsap.from('.route path', { opacity: 0, duration: 0.5, stagger: 0.03, delay: 0.2, clearProps: 'opacity' });
    gsap.from('.brief', { x: 60, opacity: 0, duration: 0.6, ease: 'expo.out', clearProps: 'transform,opacity' });
    if (fresh) gsap.fromTo(`.stop[data-id="${fresh}"]`, { filter: 'brightness(4)' }, { filter: 'brightness(1)', duration: 1.2, delay: 0.5, clearProps: 'filter' });
  }

  brief(id, onPlay) {
    const sv = this.save, m = MAPS.get(id), open = sv.isMapUnlocked(id), ok = sv.isMapCompleted(id), n = sv.medals(id), gift = unlockOf(id);
    const p = $('#brief'), best = sv.best(id), inf = sv.best(id, 'infinite'), E = DATA.ECONOMY;
    p.innerHTML = `
      <small>Setor ${two(id)}</small><h3>${m.place}</h3><p class="line">${m.tagline}. ${HARD[id]}.</p>
      <dl><div><dt>Waves</dt><dd>${m.totalWaves}</dd></div><div><dt>Núcleo</dt><dd>${m.coreHp}</dd></div><div><dt>Torres</dt><dd>${m.slots.length}</dd></div><div><dt>Recorde</dt><dd>${best ? `${best}/${m.totalWaves}` : 'nenhum'}</dd></div></dl>
      <div class="who"></div>
      <ul class="goals">${[['Vencer o setor', E.mapCompleteStarBonus], ['Terminar com metade do núcleo', E.medalStars], ['Terminar com o núcleo inteiro', E.medalStars]].map(([t, v], i) => `<li class="${n > i ? 'on' : ''}">${medals(0).match(/<svg.*?<\/svg>/)[0].replace('class="medal"', `class="medal${n > i ? ' on' : ''}"`)}<span>${t}</span><b>${n > i ? 'feito' : `${STAR}${v}`}</b></li>`).join('')}</ul>
      ${gift && !ok ? `<p class="gift"><i>${ABILITY_ICON[gift]}</i><span>Vencer aqui libera <b>${DATA.ABILITIES[gift].name}</b></span></p>` : ''}
      <div class="acts">${open ? `<button class="main p">${ok ? 'Jogar de novo' : 'Defender este setor'}</button>` : `<p class="shutmsg">${LOCK}Vença o Setor ${two(id - 1)} para abrir</p>`}
        ${sv.get().infiniteUnlocked ? `<button class="inf">Modo infinito<small>${inf ? `recorde: ${inf} waves` : 'até onde você aguenta?'}</small></button>` : ''}</div>`;
    foesOf(id).forEach(f => { const c = portrait(f, 0, 96); c.title = FOE_INFO[f].name; $('.who', p).append(c); });
    p.querySelectorAll('button').forEach(b => b.addEventListener('click', () => this.audio.play('click')));
    if (open) $('.p', p).onclick = () => onPlay(id, 'normal');
    if ($('.inf', p)) $('.inf', p).onclick = () => onPlay(id, 'infinite');
  }

  // ── Árvore ───────────────────────────────────────────────────────────────
  tree(onBack, focus = null) {
    const s = this.show(`<canvas class="sky"></canvas>
      <header class="bar"><button class="back" aria-label="Voltar">‹ Voltar</button><div><h2>Árvore</h2><p>Melhorias que valem para sempre</p></div><span class="purse2">${STAR}<b></b></span></header>
      <div class="arms"><button data-t="">Tudo</button>${TYPES.map(t => `<button class="t-${t}" data-t="${t}">${DATA.TOWERS[t].name}</button>`).join('')}</div>
      <aside class="node" id="node"></aside>`, 'treeview', onBack);
    const purse = () => { $('.purse2 b', s).textContent = fmt(this.save.get().stars); };
    purse();
    const arm = t => { s.querySelectorAll('.arms button').forEach(b => b.classList.toggle('on', b.dataset.t === (t || ''))); this.treeView.focus(t || null); };
    const card = n => {
      const p = $('#node'), v = this.treeView;
      if (!n) { p.innerHTML = '<p class="tipline">Escolha um ponto para ver o que ele melhora. Arraste para andar e use a roda ou dois dedos para aproximar.</p>'; p.className = 'node'; return; }
      const fx = DATA.TREE_EFFECTS[n.type][n.path], st = v.state(n), cost = DATA.TREE_NODE_COSTS[n.id], ch = st === 'owned' ? null : v.change(n);
      p.className = `node t-${n.type}`;
      p.innerHTML = `<small>${DATA.TOWERS[n.type].name}</small><h3>${fx.label}</h3><p class="line">${fx.desc}</p>
        <p class="what">${n.id === 9 ? fx.finalText : fx.nodeText}</p>${ch ? `<p class="ch"><span>${ch[0]}</span><i></i><b>${ch[1]}</b></p>` : ''}
        ${st === 'owned' ? '<p class="have">Ativado</p>' : st === 'locked' ? `<p class="shutmsg">${LOCK}Ative um ponto ligado a este antes</p>` : `<button class="main buy" ${st === 'short' ? 'aria-disabled="true"' : ''}><span>${st === 'short' ? 'Faltam estrelas' : 'Ativar'}</span><b>${STAR}${cost}</b></button>`}`;
      if ($('.buy', p)) $('.buy', p).onclick = () => buy(n);
    };
    const buy = n => {
      const r = this.save.purchaseTreeNode(n.type, n.path, n.id);
      if (!r.ok) { this.audio.play('error'); gsap.fromTo('#node', { x: -8 }, { x: 0, duration: 0.4, ease: 'elastic.out(2, .3)' }); return; }
      this.audio.play('upgrade', { rate: n.id === 9 ? 0.8 : 1 + n.id * 0.04 });
      if (n.id === 9) this.audio.play('clear');
      this.treeView.celebrate(n);
      purse(); card(n);
    };
    this.treeView = new TreeView($('.sky', s), {
      save: this.save,
      onSelect: (n, again, hub) => {
        if (hub) { this.audio.play('select'); arm(hub); return; }
        if (again && this.treeView.state(n) === 'open') { buy(n); return; }
        this.treeView.selected = n; this.audio.play('select'); card(n);
      }
    });
    s.querySelectorAll('.arms button').forEach(b => { b.onclick = () => arm(b.dataset.t); });
    card(null);
    arm(focus || (innerHeight < 520 ? 'rail' : null));
    gsap.from('.arms button', { y: 40, opacity: 0, stagger: 0.05, duration: 0.5, ease: 'expo.out', clearProps: 'transform,opacity' });
  }

  // ── Como jogar ───────────────────────────────────────────────────────────
  help(onBack, tab = 'partida') {
    const has = this.save.abilities(), E = DATA.ECONOMY;
    const tabs = { partida: 'A partida', torres: 'Torres', inimigos: 'Inimigos', habilidades: 'Habilidades', estrelas: 'Estrelas' };
    const body = {
      partida: () => `<ol class="steps">
        <li><b>Construa.</b> Clique num ponto livre ao lado da pista e escolha uma torre. Cada abate rende moedas para a próxima.</li>
        <li><b>Melhore.</b> Clique numa torre para ver três caminhos de melhoria. Só um deles chega ao nível 3, então escolha.</li>
        <li><b>Combine.</b> A Ice deixa lento, e a Nova causa 30% a mais em quem está lento. Olhe a próxima wave antes de gastar.</li>
        <li><b>Segure o núcleo.</b> Cada inimigo que passa tira vida dele. Quando zera, a partida termina.</li></ol>
        <p class="keys"><kbd>1</kbd> a <kbd>4</kbd> torres <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>T</kbd> habilidades <kbd>Espaço</kbd> chamar a wave <kbd>F</kbd> velocidade <kbd>P</kbd> pausa <kbd>U</kbd> desfazer venda <kbd>Shift</kbd> construir várias</p>`,
      torres: () => `<div class="book">${TYPES.map(t => { const d = DATA.TOWERS[t]; return `<article class="t-${t}" data-pic="${t}"><span class="pic"></span><div><h4>${d.name} <span class="cost">${COIN}${d.cost}</span></h4><p>${TOWER_INFO[t].tip}</p><small>${d.damage ? `Dano ${d.damage}, ` : ''}alcance ${d.range}, um tiro a cada ${dec(d.cooldown, 2)}s</small></div></article>`; }).join('')}</div>`,
      inimigos: () => `<div class="book two">${Object.entries(FOE_INFO).map(([f, i]) => `<article data-pic="${f}"><span class="pic"></span><div><h4>${i.name}</h4><p>${i.tip}</p></div></article>`).join('')}</div>
        <h4 class="sub">Alguns vêm reforçados</h4><div class="book two">${MODS.map(([n, t, c]) => `<article class="mod" style="--c:${c}"><div><h4>${n}</h4><p>${t}</p></div></article>`).join('')}</div>`,
      habilidades: () => `<div class="book">${Object.entries(DATA.ABILITIES).map(([k, a]) => `<article class="ab a-${k} ${has.includes(k) ? '' : 'shut'}"><i>${ABILITY_ICON[k]}</i><div><h4>${a.name} <kbd>${a.key}</kbd></h4><p>${a.tip}</p><small>${has.includes(k) ? `Recarrega em ${a.cooldown} segundos` : `Vença o Setor ${two(a.after)} para liberar`}</small></div></article>`).join('')}</div>`,
      estrelas: () => `<ul class="goals big"><li><span>Cada wave limpa pela primeira vez</span><b>${STAR}${E.starsPerWave}</b></li><li><span>A cada cinco waves, um extra</span><b>${STAR}${E.bossWaveStarBonus}</b></li><li><span>Vencer um setor pela primeira vez</span><b>${STAR}${E.mapCompleteStarBonus}</b></li><li><span>Segunda e terceira medalhas de cada setor</span><b>${STAR}${E.medalStars}</b></li><li><span>Repetir uma wave já limpa</span><b>${STAR}${E.starsRepeatWave}</b></li><li><span>Cada wave do modo infinito</span><b>${STAR}${E.starsInfiniteWave}</b></li></ul>
        <p class="line">As estrelas são suas para sempre, mesmo quando você perde. Gaste na Árvore para deixar as torres mais fortes em todas as partidas.</p>`
    };
    const s = this.show(`<header class="bar"><button class="back">‹ Voltar</button><div><h2>Como jogar</h2></div></header>
      <div class="guide"><nav class="tabs">${Object.entries(tabs).map(([k, l]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</nav><div class="page">${body[tab]()}</div></div>`, 'dim help', onBack);
    s.querySelectorAll('.tabs button').forEach(b => { b.onclick = () => this.help(onBack, b.dataset.k); });
    s.querySelectorAll('[data-pic]').forEach(a => $('.pic', a).append(portrait(a.dataset.pic, 0, 160)));
  }

  // ── Configurações, pausa e fim ───────────────────────────────────────────
  settings(onBack) {
    const st = this.save.get().settings;
    const range = (k, l) => `<label class="row"><span>${l}</span><input type="range" min="0" max="1" step="0.05" value="${st[k]}" data-k="${k}"></label>`;
    const check = (k, l) => `<label class="row"><span>${l}</span><input type="checkbox" data-k="${k}" ${st[k] ? 'checked' : ''}></label>`;
    const s = this.show(`<div class="sheet"><h2>Configurações</h2>
      ${range('masterVolume', 'Volume geral')}${range('musicVolume', 'Música')}${range('sfxVolume', 'Efeitos')}
      ${check('shake', 'Tremor de tela')}${check('damageNumbers', 'Números de dano')}${check('showFps', 'Mostrar quadros por segundo')}
      <label class="row"><span>Qualidade</span><select data-k="quality"><option value="auto">Automática</option><option value="alta">Alta</option><option value="baixa">Baixa</option></select></label>
      <button class="main back">Voltar</button><button class="wipe">Apagar todo o progresso</button></div>`, 'dim', onBack);
    $('select', s).value = st.quality;
    s.querySelectorAll('[data-k]').forEach(i => { i.oninput = () => { this.save.updateSettings({ [i.dataset.k]: i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value }); this.onSettings(); }; });
    const w = $('.wipe', s);
    w.onclick = () => {
      if (!w.classList.contains('sure')) { w.classList.add('sure'); w.textContent = 'Clique de novo para apagar estrelas, setores e árvore'; return; }
      const keep = { ...this.save.get().settings };
      this.save.resetAll(); this.save.updateSettings(keep);
      w.disabled = true; w.textContent = 'Progresso apagado';
    };
  }

  pause({ onResume, onRestart, onQuit, onSettings, onHelp }) {
    const s = this.show(`<div class="sheet"><h2>Pausado</h2><button class="main back">Continuar</button><button class="n">Recomeçar o setor</button><button class="h">Como jogar</button><button class="s">Configurações</button><button class="q">Sair para o mapa</button></div>`, 'dim', onResume);
    $('.n', s).onclick = onRestart; $('.q', s).onclick = onQuit; $('.s', s).onclick = onSettings; $('.h', s).onclick = onHelp;
  }

  end({ won, world, stars, record, had, gift, onAgain, onNext, onMap, onTree }) {
    const id = world.map.id, inf = world.mode === 'infinite';
    const all = [...world.towers].sort((a, b) => b.damageDealt - a.damageDealt), mvp = all[0], total = all.reduce((n, t) => n + t.damageDealt, 0) || 1;
    const cleared = won ? world.wave : Math.max(0, world.wave - 1), rich = this.save.get().stars >= 5;
    const s = this.show(`<div class="result ${won ? 'won' : 'lost'}"><p class="kicker">Setor ${two(id)}, ${world.map.place}${inf ? ', modo infinito' : ''}</p><h2>${won ? (id === 10 ? 'Estação salva' : 'Setor defendido') : 'Núcleo perdido'}</h2>
      ${won ? `<div class="stamp">${medals(world.medals)}<p>${world.medals === 3 ? 'O núcleo não sofreu nenhum dano' : world.medals === 2 ? 'Termine com o núcleo inteiro para a terceira medalha' : 'Termine com metade do núcleo para a segunda medalha'}</p></div>` : ''}
      <div class="nums"><div><b data-n="${cleared}">0</b><small>${cleared === 1 ? 'wave vencida' : 'waves vencidas'}</small></div><div><b data-n="${world.kills}">0</b><small>abates</small></div><div><b data-n="${world.coreHp}">0</b><small>de núcleo restante</small></div><div class="gold"><b data-n="${stars}">0</b><small>estrelas ganhas</small></div></div>
      ${gift ? `<p class="gift wide a-${gift}"><i>${ABILITY_ICON[gift]}</i><span><small>Nova habilidade, tecla ${DATA.ABILITIES[gift].key}</small><b>${DATA.ABILITIES[gift].name}</b>${DATA.ABILITIES[gift].tip}</span></p>` : ''}
      ${!gift && mvp && mvp.damageDealt > 0 ? `<div class="mvp t-${mvp.type}"><span class="pic"></span><div><small>Torre que mais causou dano</small><b>${DATA.TOWERS[mvp.type].name}</b><span>${fmt(mvp.damageDealt)} de dano (${Math.round(100 * mvp.damageDealt / total)}% do total), ${mvp.kills} abates</span></div></div>` : ''}
      ${won && id === 10 && !had ? '<p class="rec">Capítulo 1 concluído. O modo infinito está aberto em todos os setores.</p>' : ''}
      ${record && !won && cleared > 1 ? `<p class="rec">Novo recorde: ${cleared} waves</p>` : ''}
      <div class="go2">${onNext ? `<button class="main next">Próximo setor: ${MAPS.get(id + 1).place}</button>` : ''}<button class="${onNext ? '' : 'main '}a">${won ? 'Jogar de novo' : 'Tentar de novo'}</button>${rich ? `<button class="t">${STAR}Gastar estrelas</button>` : ''}<button class="m">Mapa</button></div></div>`, 'dim end');
    if ($('.mvp .pic', s)) $('.mvp .pic', s).append(portrait(mvp.type, mvp.tier, 180));
    $('.a', s).onclick = onAgain; $('.m', s).onclick = onMap;
    if (onNext) $('.next', s).onclick = onNext;
    if (rich) $('.t', s).onclick = onTree;
    s.querySelectorAll('[data-n]').forEach((b, i) => { const o = { n: 0 }; gsap.to(o, { n: +b.dataset.n, duration: 1, delay: 0.4 + i * 0.15, ease: 'power2.out', onUpdate: () => { b.textContent = fmt(o.n); } }); });
    gsap.from('.result > *', { y: 30, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'expo.out', clearProps: 'transform,opacity' });
    s.querySelectorAll('.stamp .medal.on').forEach((m, i) => {
      gsap.from(m, { scale: 3.2, opacity: 0, rotate: -25, duration: 0.42, delay: 0.75 + i * 0.32, ease: 'power3.in', onComplete: () => this.audio.play('build', { rate: 1 + i * 0.18 }) });
    });
  }
}
