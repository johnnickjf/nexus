import gsap from 'gsap';
import { DATA } from '../sim/data.js';
import { Tower, PATHS } from '../sim/tower.js';
import { bestPanelSpot } from '../sim/layout.js';
import { portrait } from './assets.js';

const TYPES = ['rail', 'ice', 'sniper', 'nova'];
const INFO = {
  rail: { role: 'Tiro rápido', tip: 'Boa contra grupos fracos. Não atinge inimigos com escudo.' },
  ice: { role: 'Desacelera', tip: 'Segura a fila para as outras torres. Não afeta inimigos elétricos.' },
  sniper: { role: 'Longo alcance', tip: 'Dano alto num alvo só. Quebra escudos de longe.' },
  nova: { role: 'Explosão', tip: 'Atinge em área e deixa queimando. Dano extra em quem está lento.' }
};
const FOE_NAME = { drone: 'Drone', shield: 'Sentinela', tank: 'Tanque', ghost: 'Espectro', boss: 'Boss' };
const PLACE = { 1: 'Doca Orbital' };
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
const COIN = '<svg class="ico coin" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l8 4.6v8.8L10 19l-8-4.6V5.6z"/><path d="M10 5l4.4 2.5v5L10 15l-4.4-2.5v-5z"/></svg>';
const STAR = '<svg class="ico star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.7 6 6.3.7-4.7 4.3 1.3 6.4L10 15.2 4.4 18.4l1.3-6.4L1 7.7 7.3 7z"/></svg>';
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');

export class UI {
  constructor({ audio, save, actions }) {
    Object.assign(this, { audio, save, actions });
    this.reset();
    this.root = $('#ui');
    this.build();
  }

  reset() {
    Object.assign(this, { buildType: null, hoverSlot: -1, menuSlot: -1, menuHover: null, selected: null, moving: null, aiming: null });
  }

  rangeOf(type) { return new Tower(type, 0, { x: 0, y: 0 }, this.world.tree).range; }

  build() {
    this.root.innerHTML = `
      <header class="top">
        <div class="plate sector"><div class="sec-name"><small id="u-sector"></small><b id="u-place"></b></div>
          <div class="waves"><span id="u-wave"></span><div class="ticks" id="u-ticks"></div></div></div>
        <div class="core" id="u-core"><span class="core-label">Núcleo</span><div class="cells" id="u-cells"></div><b id="u-hp"></b></div>
        <div class="plate purse"><span class="coins" title="Moedas da partida">${COIN}<b id="u-coins">0</b></span><span class="stars" title="Estrelas para a árvore">${STAR}<b id="u-stars">0</b></span>
          <div class="ctl"><button id="b-speed" title="Velocidade (F)">1×</button><button id="b-pause" title="Pausar (P)" aria-label="Pausar"><i class="i-pause"></i></button><button id="b-menu" title="Menu (Esc)" aria-label="Menu"><i class="i-menu"></i></button></div></div>
      </header>
      <div class="bossbar" id="bossbar"><b>Destruidor</b><div class="bb"><i id="u-boss"></i><em id="u-bossghost"></em></div></div>
      <div class="banner" id="banner"><b></b><span></span></div>
      <footer class="bottom">
        <div class="plate next" id="next"><div class="next-head"><b id="u-next"></b><span id="u-timer"></span></div><div class="foes" id="u-foes"></div>
          <button class="go" id="b-go"><span>Iniciar wave</span><kbd>Espaço</kbd></button></div>
        <div class="cards" id="cards"></div>
        <button class="ability" id="b-missile" title="Míssil (Q)"><span class="ab-ico"><svg viewBox="0 0 48 48"><path d="M38 4c-9 1-15 5-20 12l-8 2-5 7 8 1 9 9 1 8 7-5 2-8c7-5 11-11 12-20zM30 14a4 4 0 110 8 4 4 0 010-8zM9 33c-3 2-4 6-4 10 4 0 8-1 10-4z"/></svg></span><b>Míssil</b><kbd>Q</kbd><i class="cool"></i><em class="cd"></em></button>
      </footer>
      <div class="buildmenu" id="buildmenu" hidden></div>
      <aside class="panel" id="panel" hidden></aside>
      <button class="undo" id="undo" hidden></button>
      <div class="paused" id="paused" hidden><b>Pausado</b><span>Espaço ou P para continuar</span></div><div class="hint" id="hint"></div>
      <div class="vignette" id="vignette"></div><div class="bars" id="bars"></div>`;

    const cards = $('#cards');
    TYPES.forEach((t, i) => {
      const b = el('button', `card t-${t}`, `<span class="pic"></span><span class="txt"><b>${DATA.TOWERS[t].name}</b><small>${INFO[t].role}</small></span><span class="cost">${COIN}<b>${DATA.TOWERS[t].cost}</b></span><kbd>${i + 1}</kbd>`);
      b.dataset.type = t;
      b.title = INFO[t].tip;
      $('.pic', b).append(portrait(t, 0, 132));
      b.onclick = () => this.pickBuild(t);
      b.onpointerenter = () => this.audio.play('hover');
      cards.append(b);
    });
    $('#b-go').onclick = () => this.actions.skip();
    $('#b-missile').onclick = () => this.toggleAim();
    $('#b-speed').onclick = () => this.actions.speed();
    $('#b-pause').onclick = () => this.actions.pause();
    $('#b-menu').onclick = () => this.actions.menu();
    $('#undo').onclick = () => { if (!this.world.undoSell()) this.audio.play('error'); this.actions.flush(); };
  }

  setWorld(world) {
    this.reset();
    this.world = world;
    this.cache = {};
    this.panelKey = null;
    $('#u-sector').textContent = `Setor ${String(world.map.id).padStart(2, '0')}`;
    $('#u-place').textContent = PLACE[world.map.id] || world.map.tagline;
    $('#u-cells').innerHTML = '<i></i>'.repeat(world.coreMaxHp);
    $('#u-ticks').innerHTML = Array.from({ length: world.totalWaves }, (_, i) => `<i class="${(i + 1) % 5 ? '' : 'boss'}"></i>`).join('');
    this.closeMenus();
    $('#bossbar').classList.remove('on');
  }

  insets() {
    const small = innerHeight < 520;
    return { top: small ? 46 : 74, bottom: small ? 66 : 128 };
  }

  // ── Seleção ──────────────────────────────────────────────────────────────
  closeMenus() {
    this.menuSlot = -1; this.menuHover = null; this.selected = null; this.moving = null; this.aiming = null; this.buildType = null;
    $('#buildmenu').hidden = true;
    $('#panel').hidden = true;
    this.panelKey = null;
    this.hint('');
  }

  get busy() { return this.menuSlot >= 0 || this.selected || this.moving || this.aiming || this.buildType; }

  pickBuild(type) {
    const same = this.buildType === type;
    this.closeMenus();
    if (same) return;
    this.audio.play('select');
    this.buildType = type;
    this.hint(INFO[type].tip);
  }

  toggleAim() {
    if (this.aiming) { this.closeMenus(); return; }
    if (this.world.abilityLeft('missile') > 0 || this.world.result) { this.audio.play('error'); return; }
    this.closeMenus();
    this.audio.play('select');
    this.aiming = { x: 640, y: 360 };
    this.hint('Clique onde o Míssil deve cair. Ele leva 1 segundo para chegar.');
  }

  hint(t) { const h = $('#hint'); h.textContent = t; h.classList.toggle('on', !!t); }

  openBuildMenu(slot, at) {
    this.closeMenus();
    this.menuSlot = slot;
    this.audio.play('select');
    const m = $('#buildmenu');
    m.innerHTML = '';
    m.hidden = false;
    const r = Math.max(74, Math.min(98, 92 * at.scale)), pad = r + 40;
    const x = Math.max(pad, Math.min(innerWidth - pad, at.x)), y = Math.max(pad + 40, Math.min(innerHeight - pad, at.y));
    m.style.transform = `translate(${x}px, ${y}px)`;
    TYPES.forEach((t, i) => {
      const a = [-2.36, -0.785, 2.36, 0.785][i], cost = DATA.TOWERS[t].cost;
      const b = el('button', `rb t-${t}${this.world.coins < cost ? ' poor' : ''}`, `<span class="cost">${COIN}<b>${cost}</b></span>`);
      b.setAttribute('aria-label', `${DATA.TOWERS[t].name}, ${cost} moedas`);
      b.prepend(portrait(t, 0, 132));
      b.style.left = `${Math.cos(a) * r}px`; b.style.top = `${Math.sin(a) * r * 0.86}px`;
      b.onpointerenter = () => { this.menuHover = t; this.audio.play('hover'); this.hint(`${DATA.TOWERS[t].name}: ${INFO[t].tip}`); };
      b.onclick = () => this.actions.build(t, slot);
      m.append(b);
      gsap.from(b, { left: 0, top: 0, scale: 0.3, opacity: 0, duration: 0.28, delay: i * 0.025, ease: 'back.out(1.8)' });
    });
  }

  select(t) {
    this.closeMenus();
    this.selected = t;
    this.audio.play('select');
    this.drawPanel(true);
  }

  drawPanel(fresh = false) {
    const t = this.selected, w = this.world, p = $('#panel');
    if (!t || !w.towers.includes(t)) { p.hidden = true; this.selected = null; return; }
    const key = [t.id, w.coins, t.totalSpent, w.repositionsLeft, t.kills, Math.round(t.damageDealt / 10), this.moving].join();
    if (key === this.panelKey && !fresh) return;
    this.panelKey = key;
    const def = DATA.TOWERS[t.type];
    p.className = `panel t-${t.type}`;
    p.innerHTML = `
      <div class="p-head"><span class="pic"></span><div><b>${def.name}</b><small>${INFO[t.type].role}</small></div>
      <dl><div><dt>Dano/s</dt><dd>${t.dps.toFixed(t.dps < 100 ? 1 : 0)}</dd></div><div><dt>Tiro a cada</dt><dd>${t.cooldown.toFixed(2)}s</dd></div><div><dt>Alcance</dt><dd>${t.range === Infinity ? '∞' : Math.round(t.range)}</dd></div><div><dt>Abates</dt><dd>${t.kills}</dd></div></dl><button class="x" aria-label="Fechar">×</button></div>
      <div class="ups">${PATHS.map(k => {
        const c = DATA.RUN_UPGRADES[t.type][k], lv = t.abilities[k].level, n = t.nextUpgrade(k);
        const can = n.ok && w.coins >= n.cost;
        const desc = n.ok ? c.desc(c.levels[lv], t) : n.reason === 'max' ? 'No máximo' : 'Só um caminho chega ao nível 3';
        return `<button class="up ${n.ok ? (can ? 'can' : 'poor') : n.reason}" data-k="${k}" ${can ? '' : 'aria-disabled="true"'}><span class="pips">${[0, 1, 2].map(i => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span><span class="ut"><b>${c.label}</b><small>${desc}</small></span>${n.ok ? `<span class="cost">${COIN}<b>${n.cost}</b></span>` : ''}</button>`;
      }).join('')}</div>
      <div class="p-foot"><button class="mv" ${w.repositionsLeft ? '' : 'disabled'}>Mover <small>${w.repositionsLeft} ${w.repositionsLeft === 1 ? 'restante' : 'restantes'}</small></button><button class="sell">Vender <span class="cost">${COIN}<b>${w.refund(t)}</b></span></button></div>`;
    $('.pic', p).append(portrait(t.type, t.tier, 150));
    $('.x', p).onclick = () => this.closeMenus();
    p.querySelectorAll('.up').forEach(b => { b.onclick = () => { if (!w.upgrade(t, b.dataset.k)) this.audio.play('error'); this.actions.flush(); this.drawPanel(true); }; });
    $('.mv', p).onclick = () => { this.moving = t; this.selected = null; p.hidden = true; this.hint('Escolha o novo lugar da torre.'); };
    $('.sell', p).onclick = () => { w.sell(t); this.closeMenus(); this.actions.flush(); };
    p.hidden = false;
    if (fresh) this.placePanel(p, t);
  }

  placePanel(p, t) {
    if (innerHeight < 520) { p.style.transform = ''; return; }
    const v = this.actions.view(), W = p.offsetWidth, H = p.offsetHeight, ins = this.insets();
    const a = v.toWorld(12, ins.top + 4), b = v.toWorld(innerWidth - 12, innerHeight - ins.bottom - 22);
    const s = bestPanelSpot(this.world.map, t, W / v.scale, H / v.scale, { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
    const q = v.toScreen(s.x, s.y);
    p.style.transform = `translate(${Math.round(q.x)}px, ${Math.round(q.y)}px)`;
  }

  // ── Avisos ───────────────────────────────────────────────────────────────
  banner(title, sub = '', cls = '') {
    const b = $('#banner');
    gsap.killTweensOf(b);
    b.className = `banner ${cls}`;
    $('b', b).textContent = title;
    $('span', b).textContent = sub;
    gsap.timeline().fromTo(b, { opacity: 0, scaleX: 0.6, letterSpacing: '0.6em' }, { opacity: 1, scaleX: 1, letterSpacing: '0.12em', duration: 0.45, ease: 'expo.out' }).to(b, { opacity: 0, y: -14, duration: 0.35, ease: 'power2.in' }, cls ? '+=1.9' : '+=1.0').set(b, { y: 0 });
  }

  bossIntro() {
    this.banner('Alerta máximo', 'Destruidor se aproximando', 'boss');
    const v = $('#vignette');
    gsap.fromTo(v, { opacity: 0 }, { opacity: 0.9, duration: 0.4, repeat: 5, yoyo: true, ease: 'sine.inOut' });
    $('#bars').classList.add('on');
    gsap.delayedCall(2.4, () => $('#bars').classList.remove('on'));
  }

  hurt() { gsap.fromTo('#vignette', { opacity: 1 }, { opacity: 0, duration: 0.7 }); gsap.fromTo('#u-core', { x: -7 }, { x: 0, duration: 0.5, ease: 'elastic.out(2, 0.25)' }); }

  // ── Atualização por quadro: só mexe no que mudou ─────────────────────────
  set(key, value, fn) { if (this.cache[key] !== value) { const old = this.cache[key]; this.cache[key] = value; fn(value, old); } }

  update({ speed, paused }) {
    const w = this.world, br = w.waveState === 'betweenWaves';
    this.set('coins', w.coins, (v, old) => {
      const o = { n: old ?? v };
      gsap.killTweensOf(this.coinTween || {});
      this.coinTween = o;
      gsap.to(o, { n: v, duration: 0.3, onUpdate: () => { $('#u-coins').textContent = fmt(o.n); } });
      $('#u-coins').textContent = fmt(o.n);
      document.querySelectorAll('.card').forEach(c => c.classList.toggle('poor', DATA.TOWERS[c.dataset.type].cost > v));
    });
    this.set('stars', this.save.get().stars, v => { $('#u-stars').textContent = fmt(v); });
    this.set('hp', w.coreHp, v => {
      $('#u-hp').textContent = v;
      const r = v / w.coreMaxHp;
      $('#u-core').dataset.state = r > 0.5 ? 'ok' : r > 0.25 ? 'mid' : 'low';
      [...$('#u-cells').children].forEach((c, i) => c.classList.toggle('off', i >= v));
    });
    this.set('wave', `${w.wave}${w.waveState}`, () => {
      $('#u-wave').textContent = w.wave ? `Wave ${w.wave} de ${w.totalWaves}` : 'Preparação';
      [...$('#u-ticks').children].forEach((c, i) => { c.classList.toggle('done', i < w.wave - (br ? 0 : 1)); c.classList.toggle('now', !br && i === w.wave - 1); });
      const last = w.wave >= w.totalWaves;
      $('#next').classList.toggle('idle', !br);
      $('#next').classList.toggle('last', last);
      $('#u-next').textContent = last ? 'Última wave' : `Wave ${w.wave + 1}`;
      const f = $('#u-foes');
      f.innerHTML = '';
      if (last) return;
      const pv = w.preview;
      pv.types.forEach(({ type, count }) => {
        const d = el('span', `foe${type === 'boss' ? ' isboss' : ''}`, `<b>${count}</b>`);
        d.title = `${count} × ${FOE_NAME[type]}`;
        d.prepend(portrait(type, 0, 72));
        f.append(d);
      });
      if (pv.immune.length) f.append(el('span', 'imm', pv.immune.map(i => `resiste a <b class="c-${i}">${DATA.TOWERS[i].name}</b>`).join('<br>')));
    });
    this.set('timer', br ? Math.ceil(w.breakLeft) : -1, v => { $('#u-timer').textContent = v >= 0 ? `em ${v}s` : ''; });
    this.set('speed', speed, v => { $('#b-speed').textContent = `${v}×`; $('#b-speed').classList.toggle('on', v > 1); });
    this.set('paused', paused, v => { $('#b-pause').innerHTML = `<i class="i-${v ? 'play' : 'pause'}"></i>`; $('#b-pause').classList.toggle('on', v); $('#paused').hidden = !v; });
    this.set('build', this.buildType, v => document.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.type === v)));
    const left = w.abilityLeft('missile');
    this.set('cd', left > 0 ? Math.ceil(left) : 0, (v, old) => { $('#b-missile .cd').textContent = v || ''; $('#b-missile').classList.toggle('ready', !v); if (!v && old) this.audio.play('upgrade'); });
    $('#b-missile').style.setProperty('--cool', left / DATA.ABILITIES.missile.cooldown);
    this.set('aim', !!this.aiming, v => $('#b-missile').classList.toggle('on', v));
    const boss = w.enemies.filter(e => e.isBoss).sort((a, b) => b.pathProgress - a.pathProgress)[0];
    this.set('boss', boss ? boss.id : 0, v => { $('#bossbar').classList.toggle('on', !!v); });
    if (boss) { const r = Math.max(0, boss.hp / boss.maxHp); $('#u-boss').style.transform = `scaleX(${r})`; $('#u-bossghost').style.transform = `scaleX(${r})`; }
    const undo = w.undo ? Math.ceil(w.undo.until - w.time) : 0;
    this.set('undo', undo, v => { $('#undo').hidden = !v; $('#undo').innerHTML = `Desfazer venda <b>${v}s</b><kbd>U</kbd>`; });
    if (this.selected) this.drawPanel();
    if (this.menuSlot >= 0) document.querySelectorAll('.rb').forEach((b, i) => b.classList.toggle('poor', w.coins < DATA.TOWERS[TYPES[i]].cost));
  }

  // ── Telas cheias ─────────────────────────────────────────────────────────
  screen(html, cls = '') {
    const s = $('#screen');
    s.className = `screen on ${cls}`;
    s.innerHTML = html;
    s.scrollTop = 0;
    s.querySelectorAll('button').forEach(b => { b.addEventListener('pointerenter', () => this.audio.play('hover')); b.addEventListener('click', () => this.audio.play('click')); });
    return s;
  }
  hideScreen() { const s = $('#screen'); s.className = 'screen'; s.innerHTML = ''; }

  title({ onPlay, onSettings }) {
    document.body.dataset.mode = 'title';
    const s = this.screen(`
      <div class="title-in"><p class="kicker">Tower defense orbital</p><h1>NEXUS<br>LAND<i>.</i></h1>
        <p class="lead">A doca caiu. Entre a frota e o núcleo, só restam as suas torres.</p>
        <button class="play"><b>Defender o Setor 01</b><small>${this.save.isMapCompleted(1) ? 'Concluído' : 'Doca Orbital, 10 waves'}</small></button>
        <nav><button class="s">Configurações</button><a href="./classico.html">Versão clássica, 10 setores</a></nav></div>
      <p class="credit"><a href="${DATA.SUPPORT_URL}" target="_blank" rel="noopener">Johnnick F. Landim</a></p>`, 'title');
    $('.play', s).onclick = onPlay;
    $('.s', s).onclick = onSettings;
    gsap.from('.title-in > *', { x: -40, opacity: 0, duration: 0.8, stagger: 0.09, ease: 'expo.out', delay: 0.15 });
  }

  settings(onBack) {
    const st = this.save.get().settings;
    const range = (k, l) => `<label class="row"><span>${l}</span><input type="range" min="0" max="1" step="0.05" value="${st[k]}" data-k="${k}"></label>`;
    const check = (k, l) => `<label class="row"><span>${l}</span><input type="checkbox" data-k="${k}" ${st[k] ? 'checked' : ''}></label>`;
    const s = this.screen(`<div class="sheet"><h2>Configurações</h2>
      ${range('masterVolume', 'Volume geral')}${range('musicVolume', 'Música')}${range('sfxVolume', 'Efeitos')}
      ${check('shake', 'Tremor de tela')}${check('damageNumbers', 'Números de dano')}${check('showFps', 'Mostrar quadros por segundo')}
      <label class="row"><span>Qualidade</span><select data-k="quality"><option value="auto">Automática</option><option value="alta">Alta</option><option value="baixa">Baixa</option></select></label>
      <button class="main back">Voltar</button></div>`, 'dim');
    $('select', s).value = st.quality;
    s.querySelectorAll('[data-k]').forEach(i => { i.oninput = () => { this.save.updateSettings({ [i.dataset.k]: i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value }); this.actions.settings(); }; });
    $('.back', s).onclick = onBack;
  }

  pauseMenu({ onResume, onRestart, onQuit, onSettings }) {
    const s = this.screen(`<div class="sheet"><h2>Pausado</h2><button class="main r">Continuar</button><button class="n">Recomeçar o setor</button><button class="s">Configurações</button><button class="q">Sair para o início</button>
      <p class="keys"><kbd>1</kbd>–<kbd>4</kbd> torres <kbd>Q</kbd> Míssil <kbd>Espaço</kbd> iniciar wave <kbd>F</kbd> velocidade <kbd>P</kbd> pausa <kbd>U</kbd> desfazer venda</p></div>`, 'dim');
    $('.r', s).onclick = onResume; $('.n', s).onclick = onRestart; $('.q', s).onclick = onQuit; $('.s', s).onclick = onSettings;
  }

  end({ won, world, stars, record, onAgain, onHome }) {
    const all = [...world.towers].sort((a, b) => b.damageDealt - a.damageDealt), mvp = all[0];
    const total = all.reduce((n, t) => n + t.damageDealt, 0) || 1;
    const s = this.screen(`<div class="result ${won ? 'won' : 'lost'}"><p class="kicker">Setor 01, Doca Orbital</p><h2>${won ? 'Setor defendido' : 'Núcleo perdido'}</h2>
      <div class="nums"><div><b data-n="${world.wave}">0</b><small>${won ? 'waves vencidas' : 'última wave'}</small></div><div><b data-n="${world.kills}">0</b><small>abates</small></div><div><b data-n="${world.coreHp}">0</b><small>de núcleo restante</small></div><div class="gold"><b data-n="${stars}">0</b><small>estrelas ganhas</small></div></div>
      ${mvp && mvp.damageDealt > 0 ? `<div class="mvp t-${mvp.type}"><span class="pic"></span><div><small>Torre que mais causou dano</small><b>${DATA.TOWERS[mvp.type].name}</b><span>${fmt(mvp.damageDealt)} de dano (${Math.round(100 * mvp.damageDealt / total)}% do total), ${mvp.kills} abates</span></div></div>` : ''}
      ${record && !won && world.wave > 2 ? `<p class="rec">Novo recorde: wave ${world.wave}</p>` : ''}
      <div class="go2"><button class="main a">${won ? 'Jogar de novo' : 'Tentar de novo'}</button><button class="h">Voltar ao início</button></div></div>`, 'dim end');
    if ($('.pic', s)) $('.pic', s).append(portrait(mvp.type, mvp.tier, 180));
    $('.a', s).onclick = onAgain; $('.h', s).onclick = onHome;
    s.querySelectorAll('[data-n]').forEach((b, i) => { const o = { n: 0 }; gsap.to(o, { n: +b.dataset.n, duration: 1, delay: 0.4 + i * 0.15, ease: 'power2.out', onUpdate: () => { b.textContent = fmt(o.n); } }); });
    gsap.from('.result > *', { y: 30, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'expo.out' });
  }
}
