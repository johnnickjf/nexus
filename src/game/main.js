import '@fontsource/orbitron/900.css';
import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import './ui.css';
import 'pixi.js/unsafe-eval'; // o PixiJS passa a funcionar em páginas que proíbem eval
import { Application, BitmapFont } from 'pixi.js';
import gsap from 'gsap';
import { World } from '../sim/world.js';
import { COMBOS } from '../sim/effects.js';
import { DATA } from '../sim/data.js';
import { createSave, safeStorage } from '../save.js';
import { MAPS } from '../sim/maps.js';
import { loadAssets, loadSector } from './assets.js';
import { createAudio } from './audio.js';
import { Battlefield } from './battlefield.js';
import { UI } from './ui.js';
import { Screens } from './screens.js';

const SPEEDS = [1, 2, 3];
const save = createSave(safeStorage());
save.load();
const audio = createAudio(() => save.get().settings);
const app = new Application();
let field, ui, screens, world, demo = false, speed = 1, paused = false, slow = 1, runStars = 0, ended = false, startBest = 0, busy = false;

function newWorld(isDemo, mapId = 1, mode = 'normal') {
  demo = isDemo;
  speed = isDemo ? 1 : speed;
  paused = false; ended = false; runStars = 0; slow = 1;
  startBest = isDemo ? 0 : save.best(mapId, mode);
  world = new World({
    mapId, mode, combos: COMBOS, tree: isDemo ? null : save.get().tree,
    abilities: isDemo ? [] : save.abilities(), cleared: save.best(mapId), completed: save.isMapCompleted(mapId)
  });
  if (isDemo) {
    // Batalha de fundo da tela inicial: torres prontas e waves sem fim.
    world.coins = 1e5;
    [['rail', 0], ['sniper', 1], ['nova', 2], ['rail', 3], ['ice', 5], ['rail', 6], ['nova', 7], ['sniper', 8]].forEach(([t, s], i) => {
      const tw = world.build(t, s);
      for (let k = 0; k < i % 4; k++) world.upgrade(tw, 'B');
    });
    world.wave = 5; world.nextWave = world.map.waveGenerator(6, world.rng); world.breakElapsed = 1e9;
    world.drain();
  }
  field.setWorld(world);
  field.crystal.visible = true;
  ui.setWorld(world);
  document.body.dataset.mode = isDemo ? 'title' : 'play';
  relayout();
  audio.setMood('calma');
}

const view = () => ({ toWorld: (x, y) => field.toWorld(x, y), toScreen: (x, y) => field.toScreen(x, y), scale: field.scale });

function relayout() { field.layout(demo ? { top: 0, bottom: 0 } : ui.insets()); if (ui.selected) ui.placePanel(document.querySelector('#panel'), ui.selected); }

// ── Fluxo ──────────────────────────────────────────────────────────────────
const cover = on => gsap.to('#fade', { autoAlpha: on ? 1 : 0, duration: on ? 0.28 : 0.55, ease: 'power2.inOut' });

// Escurece, troca o cenário e clareia já no lugar novo.
async function travel(id, then) {
  if (busy) return;
  busy = true;
  try {
    await cover(true);
    const release = await loadSector(id);
    then();
    if (release) release();
  } catch (e) {
    console.error(e);
    ui.hint('Não deu para carregar este setor. Confira a internet e tente de novo.');
  }
  busy = false;
  cover(false);
}

function home() { travel(1, showHome); }
function showHome() {
  field.showScene(true);
  newWorld(true);
  gsap.killTweensOf(field.focus);
  Object.assign(field.focus, { x: 700, y: 372, zoom: 1.5 });
  gsap.to(field.focus, { x: 520, duration: 26, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  title();
}
function title() {
  field.showScene(true);
  screens.title({ onPlay: play, onMap: () => map(), onTree: () => tree(title), onHelp: () => screens.help(title), onSettings: () => screens.settings(title) });
}

// Mapa e árvore ficam sobre o espaço, sem a batalha atrás.
function map(opts = {}) {
  document.body.dataset.mode = 'title';
  if (!demo) { demo = true; ended = true; }
  field.showScene(false);
  audio.setMood('calma');
  screens.map({ ...opts, onPlay: play, onTree: () => tree(() => map(opts)), onBack: home });
}
function tree(back) { field.showScene(false); screens.tree(back); }

function play(id = 1, mode = 'normal') {
  travel(id, () => {
    screens.hide();
    field.showScene(true);
    gsap.killTweensOf(field.focus);
    newWorld(false, id, mode);
    Object.assign(field.focus, { x: field.home.x, y: field.home.y, zoom: 1.22 });
    gsap.to(field.focus, { zoom: 1, duration: 1.5, ease: 'power3.out' });
    gsap.fromTo('.top', { y: -110 }, { y: 0, duration: 0.9, delay: 0.3, ease: 'expo.out' });
    gsap.fromTo('.bottom', { y: 190 }, { y: 0, duration: 0.9, delay: 0.4, ease: 'expo.out' });
    const w = world;
    gsap.delayedCall(0.9, () => world === w && !w.wave && ui.banner(w.map.place, w.towers.length ? '' : 'Clique num ponto livre para construir'));
  });
}

function openMenu() {
  if (demo || ended) return;
  paused = true;
  const w = world;
  const back = () => screens.pause({
    onResume: () => { paused = false; screens.hide(); },
    onRestart: () => play(w.map.id, w.mode), onQuit: () => map({ select: w.map.id }),
    onHelp: () => screens.help(back), onSettings: () => screens.settings(back)
  });
  back();
}

function finish(won, info = {}) {
  if (ended) return;
  ended = true;
  const w = world, id = w.map.id;
  ui.closeMenus();
  audio.setMood('silencio');
  audio.play(won ? 'vitoria' : 'derrota');
  const record = save.best(id, w.mode) > startBest, stars = runStars;
  slow = won ? 1 : 0.35;
  gsap.delayedCall(won ? 2.2 : 3.2, () => {
    if (world !== w || demo) return;
    slow = 1;
    const show = () => screens.end({
      won, world: w, stars, record, had: info.had, gift: info.gift,
      onAgain: () => play(id, w.mode), onMap: () => map({ select: won && id < 10 ? id + 1 : id, fresh: info.had === false && id < 10 ? id + 1 : null }),
      onNext: won && id < 10 && w.mode === 'normal' ? () => play(id + 1) : null,
      onTree: () => tree(() => { field.showScene(true); show(); })
    });
    show();
    audio.setMood('calma');
  });
}

const actions = {
  view,
  build(type, slot) {
    if (world.build(type, slot)) ui.closeMenus();
    else { audio.play('error'); ui.hint('Moedas insuficientes.'); }
    flush();
  },
  skip() { if (world.waveState === 'betweenWaves') world.skipBreak(); },
  speed() { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; audio.play('click'); },
  pause() { if (!demo && !ended) { paused = !paused; audio.play('click'); } },
  menu: openMenu,
  settings: applySettings,
  flush: () => flush()
};

// ── Eventos ────────────────────────────────────────────────────────────────
function flush() { world.drain().forEach(onEvent); }
const pan = x => (x - 640) / 800;

function onEvent(e) {
  field.onEvent(e);
  if (demo) return;
  switch (e.type) {
    case 'shot': audio.play(e.tower.type, { pan: pan(e.tower.x) }); break;
    case 'explosion': if (e.source === 'nova') audio.play('boom', { pan: pan(e.x), rate: 1 + e.chain * 0.12 }); if (e.source === 'missile') audio.play('missileHit', { pan: pan(e.x) }); break;
    case 'shieldHit': audio.play(e.broke ? 'shieldBreak' : 'shield', { pan: pan(e.enemy.x) }); break;
    case 'kill':
      if (e.enemy.isBoss) {
        // câmera lenta curta para sentir a queda do boss
        slow = 0.3; gsap.delayedCall(1.25, () => { slow = 1; });
        audio.play('bossDie'); gsap.delayedCall(1, () => audio.play('missileHit'));
        field.look(e.enemy.x, e.enemy.y, 1.25, 0.9);
      } else audio.play(e.enemy.type === 'tank' ? 'killBig' : 'kill', { pan: pan(e.enemy.x) });
      break;
    case 'coreHit': audio.play('coreHit', { pan: 0.5 }); ui.hurt(); break;
    case 'build': audio.play('build', { pan: pan(e.tower.x) }); break;
    case 'move': audio.play('move'); break;
    case 'sell': audio.play('sell'); break;
    case 'upgrade': audio.play('upgrade', { rate: e.tierUp ? 1 : 1.15 }); break;
    case 'missileLaunch': audio.play('missileFly', { pan: pan(e.x), stop: 1.1 }); break;
    case 'trap': audio.play('freeze', { pan: pan(e.zone.x) }); break;
    case 'droneLaunch': audio.play('droneUp', { pan: 0.4, stop: 0.9 }); break;
    case 'droneShot': audio.play('droneShot', { pan: pan(e.drone.x) }); break;
    case 'droneEnd': audio.play('move'); break;
    case 'overload': audio.play('overload', { pan: pan(e.tower.x) }); break;
    case 'pulse': audio.play('pulse'); break;
    case 'waveStart':
      audio.play('wave'); audio.play('gate', { pan: -0.7 });
      if (e.boss) { audio.setMood('boss'); } else { audio.setMood('combate'); ui.banner(`Wave ${e.wave}`); }
      break;
    case 'spawn':
      if (save.firstTime(e.enemy.type) && !e.enemy.isBoss) ui.meet(e.enemy.type);
      if (e.enemy.isBoss) { audio.play('alarme'); ui.bossIntro(e.enemy.type); field.look(e.enemy.x + 170, e.enemy.y, e.enemy.type === 'colossus' ? 1.35 : 1.5, 1.2); slow = 0.45; gsap.delayedCall(2, () => { slow = 1; }); }
      break;
    case 'waveClear':
      runStars += e.stars; save.addStars(e.stars); save.recordWave(world.map.id, world.mode, e.wave);
      audio.play('clear'); audio.setMood('calma');
      if (e.wave < world.totalWaves) ui.banner('Wave limpa', `+${e.coins} moedas, +${e.stars} ${e.stars === 1 ? 'estrela' : 'estrelas'}`);
      break;
    case 'victory': {
      const id = world.map.id, had = save.isMapCompleted(id), before = save.abilities();
      save.addStars(e.stars);
      runStars += e.stars + save.markMapComplete(id, e.medals);
      finish(true, { had, gift: save.abilities().find(k => !before.includes(k)) });
      break;
    }
    case 'defeat': finish(false); break;
  }
}

// ── Entrada ────────────────────────────────────────────────────────────────
function slotAt(p, touch) {
  const r = Math.max(34, (touch ? 26 : 18) / field.scale);
  let best = -1, d = r;
  world.map.slots.forEach((s, i) => { const k = Math.hypot(s.x - p.x, (s.y - p.y) * 1.1); if (k < d) { d = k; best = i; } });
  return best;
}

function aimAt(p, tower) {
  const { id } = ui.aiming, needsTower = DATA.ABILITIES[id].target === 'tower';
  if (needsTower && !tower) { audio.play('error'); return; }
  world.cast(id, needsTower ? tower : p);
  ui.closeMenus(); flush();
}

const KEYS = Object.fromEntries(Object.entries(DATA.ABILITIES).map(([id, a]) => [`Key${a.key}`, id]));
function bindInput(c) {
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointermove', e => {
    field.pointer = { x: e.clientX, y: e.clientY };
    if (demo) return;
    const p = field.toWorld(e.clientX, e.clientY);
    if (ui.aiming) Object.assign(ui.aiming, p);
    ui.hoverSlot = ui.aiming && DATA.ABILITIES[ui.aiming.id].target !== 'tower' ? -1 : slotAt(p, e.pointerType === 'touch');
    c.style.cursor = ui.aiming ? 'crosshair' : ui.hoverSlot >= 0 ? 'pointer' : 'default';
  });
  c.addEventListener('pointerdown', e => {
    document.querySelector('#notice').classList.remove('on');
    if (demo || ended) return;
    const p = field.toWorld(e.clientX, e.clientY), touch = e.pointerType === 'touch', slot = slotAt(p, touch);
    const tower = slot >= 0 ? world.occupied[slot] : null;
    if (e.button === 2) {
      // Direito cancela o que estiver aberto; numa torre, vende (dá para desfazer).
      if (ui.busy) ui.closeMenus(); else if (tower) { world.sell(tower); flush(); }
      return;
    }
    if (ui.aiming) { aimAt(p, tower); return; }
    if (ui.moving) { if (slot >= 0 && !tower) world.move(ui.moving, slot); ui.closeMenus(); flush(); return; }
    if (tower) { if (ui.selected === tower) ui.closeMenus(); else ui.select(tower); return; }
    if (slot >= 0 && ui.buildType) {
      const type = ui.buildType;
      actions.build(type, slot);
      // Shift mantém a torre na mão para construir várias.
      if (e.shiftKey && world.coins >= DATA.TOWERS[type].cost) ui.pickBuild(type);
      return;
    }
    if (slot >= 0) { const s = world.map.slots[slot]; ui.openBuildMenu(slot, { ...field.toScreen(s.x, s.y), scale: field.scale }); return; }
    ui.closeMenus();
  });
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || busy) return;
    const open = screens.open;
    if (e.code === 'Escape' && open) { if (screens.onBack) { audio.play('click'); screens.onBack(); } return; }
    if (demo || ended) return;
    if (e.code === 'Escape') { if (ui.busy) ui.closeMenus(); else openMenu(); return; }
    if (open) return;
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (n >= 0) ui.pickBuild(['rail', 'ice', 'sniper', 'nova'][n]);
    else if (KEYS[e.code]) ui.useAbility(KEYS[e.code]);
    else if (e.code === 'Space') { e.preventDefault(); document.activeElement?.blur(); if (paused) paused = false; else actions.skip(); }
    else if (e.code === 'KeyF') actions.speed();
    else if (e.code === 'KeyP') actions.pause();
    else if (e.code === 'KeyU' && world.undo) { world.undoSell(); flush(); }
  });
  addEventListener('blur', () => { if (!demo && !ended && world.waveState !== 'betweenWaves') paused = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else audio.resume(); });
}

// ── Qualidade ──────────────────────────────────────────────────────────────
let level = 2, probe = { t: 0, n: 0 };
function setLevel(n) {
  level = n;
  field.opts.bloom = n >= 2;
  field.glow.budget = field.smoke.budget = n >= 1 ? 1 : 0.5;
  const res = Math.min(devicePixelRatio || 1, n >= 2 ? 2 : n >= 1 ? 1.5 : 1);
  if (app.renderer.resolution !== res) { app.renderer.resolution = res; app.renderer.resize(innerWidth, innerHeight); }
  field.applyFilters();
}
function applySettings() {
  const s = save.get().settings, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  field.opts.shake = s.shake && !calm;
  field.opts.damageNumbers = s.damageNumbers;
  audio.volumes();
  document.querySelector('#fps').hidden = !s.showFps;
  if (s.quality !== setLevel.mode) { setLevel.mode = s.quality; setLevel(s.quality === 'baixa' ? 0 : 2); }
}
function watchFps(dt) {
  if (document.hidden || dt > 0.5) return;
  probe.t += dt; probe.n++;
  if (probe.t < 2.5) return;
  const fps = probe.n / probe.t;
  probe = { t: 0, n: 0 };
  document.querySelector('#fps').textContent = `${Math.round(fps)} fps`;
  if (save.get().settings.quality === 'auto' && fps < 44 && level > 0) setLevel(level - 1);
}

async function boot() {
  const bar = document.querySelector('#load i');
  await app.init({ resizeTo: window, antialias: false, resolution: Math.min(devicePixelRatio || 1, 2), autoDensity: true, background: '#05070d', preference: 'webgl', powerPreference: 'high-performance' });
  document.querySelector('#stage').append(app.canvas);
  await Promise.all([loadAssets(p => { bar.style.transform = `scaleX(${p})`; }), document.fonts.load('700 32px "Chakra Petch"'), document.fonts.load('900 32px Orbitron')]);
  BitmapFont.install({ name: 'NexusNumbers', style: { fontFamily: 'Chakra Petch', fontSize: 64, fontWeight: '700', fill: '#ffffff', stroke: { color: '#070b14', width: 9, join: 'round' } }, chars: [['a', 'z'], ['A', 'Z'], ['0', '9'], ' +-!.ÇÃÉ'], resolution: 1 });
  field = new Battlefield(app);
  ui = new UI({ audio, save, actions });
  screens = new Screens({ audio, save, onSettings: applySettings });
  bindInput(app.canvas);
  showHome();
  applySettings();
  app.renderer.on('resize', relayout);
  if (import.meta.env.DEV) Object.defineProperty(window, 'nexus', { value: { get world() { return world; }, field, ui, screens, app, save, play, home, map, tree, MAPS, set slow(v) { slow = v; } } });

  const frame = dt => {
    if (!field.on) { field.idle(dt); return; } // mapa ou árvore na frente: só o espaço se mexe
    const run = paused ? 0 : dt * slow * speed;
    if (run && !world.result) world.advance(run);
    if (demo && !ended && world.waveState === 'betweenWaves') { world.wave = 5; world.breakElapsed = 1e9; world.coreHp = 20; }
    flush();
    field.update(dt, paused ? 0 : dt * slow * Math.sqrt(speed), ui);
    if (!demo) ui.update({ speed, paused });
  };
  let last = performance.now();
  const tick = () => {
    const now = performance.now(), raw = (now - last) / 1000;
    last = now;
    watchFps(raw);
    frame(Math.min(raw, 0.1));
  };
  app.ticker.add(tick);
  if (import.meta.env.DEV) {
    // Avança quadro a quadro, para conferir efeitos sem depender do computador.
    let clock = 0, root = gsap.updateRoot;
    window.nexus.manual = () => { app.ticker.stop(); gsap.ticker.remove(root); clock = Math.max(clock, gsap.ticker.time); };
    window.nexus.auto = () => { const ahead = clock - gsap.ticker.time; root = t => gsap.updateRoot(t + ahead); gsap.ticker.add(root); last = performance.now(); app.ticker.start(); };
    window.nexus.run = (seconds, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) { clock += dt; gsap.updateRoot(clock); frame(dt); } app.render(); };
  }
  document.querySelector('#load').classList.add('done');
}
boot().catch(e => {
  console.error(e);
  document.querySelector('#load').innerHTML = '<p>Não foi possível iniciar o jogo neste navegador.<br>Tente atualizar o navegador ou abrir em outro computador.</p>';
});
