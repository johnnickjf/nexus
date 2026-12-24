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
import { loadAssets } from './assets.js';
import { createAudio } from './audio.js';
import { Battlefield } from './battlefield.js';
import { UI } from './ui.js';

const SPEEDS = [1, 2, 3];
const save = createSave(safeStorage());
save.load();
const audio = createAudio(() => save.get().settings);
const app = new Application();
let field, ui, world, demo = false, speed = 1, paused = false, slow = 1, runStars = 0, ended = false;

function newWorld(isDemo) {
  demo = isDemo;
  speed = isDemo ? 1 : speed;
  paused = false; ended = false; runStars = 0; slow = 1;
  world = new World({ mapId: 1, tree: isDemo ? null : save.get().tree, combos: COMBOS });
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
function home() {
  newWorld(true);
  gsap.killTweensOf(field.focus);
  Object.assign(field.focus, { x: 700, y: 372, zoom: 1.5 });
  gsap.to(field.focus, { x: 520, duration: 26, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  const title = () => ui.title({ onPlay: play, onSettings: () => ui.settings(title) });
  title();
}

function play() {
  gsap.killTweensOf(field.focus);
  const from = { ...field.focus };
  ui.hideScreen();
  newWorld(false);
  Object.assign(field.focus, from);
  gsap.to(field.focus, { x: field.home.x, y: field.home.y, zoom: 1, duration: 1.3, ease: 'power3.inOut' });
  gsap.fromTo('.top', { y: -110 }, { y: 0, duration: 0.9, delay: 0.4, ease: 'expo.out' });
  gsap.fromTo('.bottom', { y: 190 }, { y: 0, duration: 0.9, delay: 0.5, ease: 'expo.out' });
  gsap.delayedCall(1.2, () => !world.wave && ui.banner('Prepare a defesa', 'Clique num ponto livre para construir'));
}

function openMenu() {
  if (demo || ended) return;
  paused = true;
  const back = () => ui.pauseMenu({
    onResume: () => { paused = false; ui.hideScreen(); },
    onRestart: play, onQuit: home, onSettings: () => ui.settings(back)
  });
  back();
}

function finish(won) {
  if (ended) return;
  ended = true;
  const w = world;
  ui.closeMenus();
  audio.setMood('silencio');
  audio.play(won ? 'vitoria' : 'derrota');
  const record = save.recordWave(1, 'normal', w.wave);
  slow = won ? 1 : 0.35;
  gsap.delayedCall(won ? 2.2 : 3.2, () => {
    if (world !== w) return;
    slow = 1;
    ui.end({ won, world: w, stars: runStars, record, onAgain: play, onHome: home });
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
    case 'waveStart':
      audio.play('wave'); audio.play('gate', { pan: -0.7 });
      if (e.boss) { audio.setMood('boss'); } else { audio.setMood('combate'); ui.banner(`Wave ${e.wave}`); }
      break;
    case 'spawn':
      if (e.enemy.isBoss) { audio.play('alarme'); ui.bossIntro(); field.look(170, 360, 1.5, 1.2); slow = 0.45; gsap.delayedCall(2, () => { slow = 1; }); }
      break;
    case 'waveClear':
      runStars += e.stars; save.addStars(e.stars);
      audio.play('clear'); audio.setMood('calma');
      if (e.wave < world.totalWaves) ui.banner('Wave limpa', `+${e.coins} moedas, +${e.stars} estrelas`);
      break;
    case 'victory': runStars += e.stars; save.addStars(e.stars); save.markMapComplete(1); finish(true); break;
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

function bindInput(c) {
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointermove', e => {
    field.pointer = { x: e.clientX, y: e.clientY };
    if (demo) return;
    const p = field.toWorld(e.clientX, e.clientY);
    if (ui.aiming) Object.assign(ui.aiming, p);
    ui.hoverSlot = ui.aiming ? -1 : slotAt(p, e.pointerType === 'touch');
    c.style.cursor = ui.aiming ? 'crosshair' : ui.hoverSlot >= 0 ? 'pointer' : 'default';
  });
  c.addEventListener('pointerdown', e => {
    if (demo || ended) return;
    const p = field.toWorld(e.clientX, e.clientY), touch = e.pointerType === 'touch', slot = slotAt(p, touch);
    const tower = slot >= 0 ? world.occupied[slot] : null;
    if (e.button === 2) {
      // Direito cancela o que estiver aberto; numa torre, vende (dá para desfazer).
      if (ui.busy) ui.closeMenus(); else if (tower) { world.sell(tower); flush(); }
      return;
    }
    if (ui.aiming) { world.castMissile(p.x, p.y); ui.closeMenus(); flush(); return; }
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
    if (demo || ended || e.repeat || e.ctrlKey || e.metaKey) return;
    const open = document.querySelector('#screen').classList.contains('on');
    if (e.code === 'Escape') { if (open) { paused = false; ui.hideScreen(); } else if (ui.busy) ui.closeMenus(); else openMenu(); return; }
    if (open) return;
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (n >= 0) ui.pickBuild(['rail', 'ice', 'sniper', 'nova'][n]);
    else if (e.code === 'KeyQ') ui.toggleAim();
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
  bindInput(app.canvas);
  home();
  applySettings();
  app.renderer.on('resize', relayout);
  if (import.meta.env.DEV) Object.defineProperty(window, 'nexus', { value: { get world() { return world; }, field, ui, app, play, home, set slow(v) { slow = v; } } });

  const frame = dt => {
    const run = paused ? 0 : dt * slow * speed;
    if (run && !world.result) world.advance(run);
    if (demo && world.waveState === 'betweenWaves') { world.wave = 5; world.breakElapsed = 1e9; world.coreHp = 20; }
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
    let clock = 0;
    window.nexus.manual = () => { app.ticker.stop(); gsap.ticker.remove(gsap.updateRoot); clock = gsap.ticker.time; };
    window.nexus.run = seconds => { for (let i = 0; i < seconds * 60; i++) { clock += 1 / 60; gsap.updateRoot(clock); frame(1 / 60); } app.render(); };
  }
  document.querySelector('#load').classList.add('done');
}
boot().catch(e => {
  console.error(e);
  document.querySelector('#load').innerHTML = '<p>Não foi possível iniciar o jogo neste navegador.<br><a href="./classico.html">Abrir a versão clássica</a></p>';
});
