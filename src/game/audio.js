// Som: efeitos com limite de repetição e trilha em camadas que tocam juntas.
const BASE = import.meta.env.BASE_URL + 'audio/';
const LOOP = 35.5556, PRE = 0.25;
// nome: [arquivos, volume, intervalo mínimo entre dois, velocidade]
const SFX = {
  rail: [['rail-0', 'rail-1', 'rail-2'], 0.16, 0.05, 1.15],
  ice: [['ice-0', 'ice-1'], 0.16, 0.09, 1.7],
  sniper: [['sniper-0', 'sniper-1', 'sniper-2'], 0.3, 0.06, 1],
  nova: [['nova-0'], 0.28, 0.08, 0.6],
  boom: [['boom-0', 'boom-1', 'boom-2'], 0.34, 0.06, 1],
  kill: [['boom-0', 'boom-3', 'metal-2'], 0.2, 0.05, 1.45],
  killBig: [['boom-3', 'boom-4'], 0.42, 0.1, 0.9],
  missileFly: [['thruster'], 0.3, 0, 1.3],
  missileHit: [['big-0'], 0.8, 0, 1],
  bossDie: [['big-0', 'big-1'], 0.9, 0.1, 0.8],
  shield: [['shield-0', 'shield-1'], 0.12, 0.08, 1.9],
  shieldBreak: [['shieldbreak'], 0.4, 0.08, 0.9],
  build: [['build'], 0.5, 0, 1], move: [['metal-3'], 0.4, 0, 1],
  upgrade: [['upgrade'], 0.4, 0, 1], sell: [['sell'], 0.4, 0, 1],
  click: [['click'], 0.3, 0.03, 1], select: [['select'], 0.3, 0.03, 1], hover: [['hover'], 0.12, 0.05, 1], error: [['error'], 0.3, 0.1, 1],
  wave: [['wave'], 0.5, 0, 0.8], gate: [['gate'], 0.4, 0.4, 0.8], clear: [['clear'], 0.4, 0, 1],
  coreHit: [['big-1', 'corehit'], 0.6, 0.12, 1],
  freeze: [['shieldbreak', 'ice-0'], 0.5, 0, 0.6], droneUp: [['thruster'], 0.22, 0, 1.9], droneShot: [['rail-0', 'rail-2'], 0.1, 0.08, 1.7],
  overload: [['shield-0'], 0.5, 0, 0.7], pulse: [['big-1'], 0.7, 0, 0.6]
};

export function createAudio(getSettings) {
  let ctx = null, master, sfx, music;
  const buffers = {}, last = {}, layers = {};
  let mood = 'calma', live = 0;

  const files = [...new Set(Object.values(SFX).flatMap(s => s[0]))].map(f => [f, `sfx/${f}.mp3`])
    .concat(['calma', 'combate', 'boss', 'alarme', 'vitoria', 'derrota'].map(f => [f, `music/${f}.mp3`]));

  // Navegador só libera som depois de um gesto; vale clique, toque ou tecla.
  function wake() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5;
    master.connect(comp).connect(ctx.destination);
    sfx = ctx.createGain(); sfx.connect(master);
    music = ctx.createGain(); music.connect(master);
    volumes();
    ctx.resume();
    Promise.all(files.map(async ([name, path]) => {
      try { buffers[name] = await ctx.decodeAudioData(await (await fetch(BASE + path)).arrayBuffer()); }
      catch (e) { console.warn('som indisponível:', name, e.message); }
    })).then(startMusic);
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(t => window.addEventListener(t, wake, { passive: true }));

  function volumes() {
    if (!ctx) return;
    const s = getSettings();
    master.gain.value = s.masterVolume;
    sfx.gain.value = s.sfxVolume;
    music.gain.value = s.musicVolume * 0.75;
  }

  function startMusic() {
    const at = ctx.currentTime + 0.1;
    for (const name of ['calma', 'combate', 'boss']) {
      if (!buffers[name]) continue;
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buffers[name];
      src.loop = true; src.loopStart = PRE; src.loopEnd = PRE + LOOP;
      gain.gain.value = 0;
      src.connect(gain).connect(music);
      src.start(at, PRE);
      layers[name] = gain;
    }
    setMood(mood);
  }

  function setMood(m) {
    mood = m;
    const mix = { calma: [0.9, 0, 0], combate: [0.55, 0.7, 0], boss: [0.3, 0.75, 0.75], silencio: [0, 0, 0] }[m];
    ['calma', 'combate', 'boss'].forEach((n, i) => layers[n] && layers[n].gain.setTargetAtTime(mix[i], ctx.currentTime, m === 'silencio' ? 0.25 : 0.7));
  }

  function play(name, { pan = 0, volume = 1, rate = 1, stop = 0 } = {}) {
    if (!ctx || ctx.state !== 'running') return;
    const def = SFX[name] || [[name], 0.7, 0, 1], now = ctx.currentTime;
    // Muitos tiros ao mesmo tempo viram ruído: segura repetição e total de vozes.
    if (now - (last[name] ?? -9) < def[2] || live > 26) return;
    const buf = buffers[def[0][Math.floor(Math.random() * def[0].length)]];
    if (!buf) return;
    last[name] = now;
    const src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = buf;
    src.playbackRate.value = def[3] * rate * (0.94 + Math.random() * 0.12);
    g.gain.value = def[1] * volume;
    p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    src.connect(g).connect(p).connect(sfx);
    src.start();
    if (stop) { g.gain.setTargetAtTime(0, now + stop * 0.7, stop * 0.12); src.stop(now + stop * 1.5); }
    live++;
    src.onended = () => { live--; };
  }

  return { play, setMood, volumes, wake, suspend: () => ctx && ctx.suspend(), resume: () => ctx && ctx.resume() };
}
