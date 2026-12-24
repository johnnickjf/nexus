// node tools/audio/music.mjs — compõe a trilha em três camadas sincronizadas e
// os toques de alarme, vitória e derrota. Precisa do ffmpeg.
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';

const SR = 44100, BPM = 108, BEAT = 60 / BPM, BARS = 16, LEN = Math.round(BARS * 4 * BEAT * SR);
// O arquivo leva sobra dos dois lados; o jogo repete só o miolo, sem emenda.
const PAD = Math.round(0.25 * SR);
const hz = m => 440 * 2 ** ((m - 69) / 12);
let seed = 5;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const track = (n = LEN) => ({ l: new Float32Array(n), r: new Float32Array(n), n });
const put = (t, i, v, pan = 0) => {
  i = ((i % t.n) + t.n) % t.n;                // o que passa do fim volta ao começo
  t.l[i] += v * Math.min(1, 1 - pan);
  t.r[i] += v * Math.min(1, 1 + pan);
};
function voice(t, at, dur, fn, pan = 0) {
  const s = Math.round(at * SR), n = Math.round(dur * SR);
  for (let i = 0; i < n; i++) put(t, s + i, fn(i / SR, i / n), pan);
}
const saw = p => 2 * (p - Math.floor(p + 0.5));
function lowpass() { let a = 0, b = 0; return (x, c) => { const k = 1 - Math.exp(-2 * Math.PI * c / SR); a += k * (x - a); b += k * (a - b); return b; }; }
function delay(t, time, fb, mix) {
  const d = Math.round(time * SR), ol = t.l.slice(), or = t.r.slice();
  let g = mix;
  for (let k = 1; k < 7; k++, g *= fb) for (let i = 0; i < t.n; i++) {
    const j = (i + d * k) % t.n;
    t.l[j] += (k % 2 ? or : ol)[i] * g; t.r[j] += (k % 2 ? ol : or)[i] * g;
  }
}
function reverb(t, mix) {
  const taps = Array.from({ length: 46 }, (_, i) => [Math.round((0.013 + 0.052 * i + rnd() * 0.03) * SR), Math.exp(-i / 14) * (rnd() < 0.5 ? -1 : 1), rnd()]);
  const ol = t.l.slice(), or = t.r.slice();
  for (const [d, g, p] of taps) for (let i = 0; i < t.n; i++) {
    const j = (i + d) % t.n;
    t.l[j] += (ol[i] * p + or[i] * (1 - p)) * g * mix; t.r[j] += (or[i] * p + ol[i] * (1 - p)) * g * mix;
  }
}

// Ré menor: i – VI – III – VII, com a segunda metade indo a iv – V.
const CHORDS = [[38, 50, 57, 62, 65], [34, 50, 58, 62, 65], [41, 48, 57, 60, 65], [36, 48, 55, 60, 64], [38, 50, 57, 62, 65], [34, 50, 58, 62, 65], [43, 50, 58, 62, 67], [45, 52, 57, 61, 64]];
const chord = bar => CHORDS[Math.floor(bar / 2) % 8];

function calm() {
  const t = track();
  for (let c = 0; c < 8; c++) {
    const at = c * 8 * BEAT, dur = 9.4 * BEAT;
    CHORDS[c].slice(1).forEach((m, k) => [-0.06, 0.07].forEach((det, d) => {
      const f = hz(m + det), lp = lowpass();
      voice(t, at, dur, (s, u) => lp(saw(f * s + k * 0.3), 420 + 520 * Math.sin(u * Math.PI)) * 0.075 * Math.min(1, s / 1.6) * Math.min(1, (1 - u) * 5), (d ? 1 : -1) * (0.2 + k * 0.14));
    }));
    voice(t, at, 8 * BEAT, (s, u) => Math.sin(2 * Math.PI * hz(CHORDS[c][0]) * s) * 0.17 * Math.min(1, s * 3) * Math.min(1, (1 - u) * 12));
  }
  const p = track();
  for (let i = 0; i < BARS * 8; i++) {
    if (![0, 3, 6].includes(i % 8) || rnd() < 0.18) continue;
    const ch = chord(Math.floor(i / 8)), f = hz(ch[2 + Math.floor(rnd() * 3)] + 12);
    voice(p, i * BEAT / 2, 0.9, s => (Math.sin(2 * Math.PI * f * s) + 0.35 * Math.sin(4 * Math.PI * f * s)) * Math.exp(-s * 6) * 0.075, rnd() - 0.5);
  }
  delay(p, BEAT * 0.75, 0.55, 0.5);
  for (let i = 0; i < t.n; i++) { t.l[i] += p.l[i]; t.r[i] += p.r[i]; }
  reverb(t, 0.13);
  return t;
}

const kick = (t, at, v = 0.55) => voice(t, at, 0.34, s => Math.sin(2 * Math.PI * (46 * s + 26 * (1 - Math.exp(-s * 34)) / 8)) * Math.exp(-s * 10) * v + (s < 0.004 ? 0.2 : 0));
const noiseHit = (t, at, dur, dec, v, cut, pan = 0) => { const lp = lowpass(); voice(t, at, dur, s => { const x = rnd() * 2 - 1; return (x - lp(x, cut)) * Math.exp(-s * dec) * v; }, pan); };

function fight() {
  const t = track();
  for (let b = 0; b < BARS * 4; b++) {
    kick(t, b * BEAT);
    if (b % 8 === 7) kick(t, (b + 0.75) * BEAT, 0.36);
    if (b % 2) { noiseHit(t, b * BEAT, 0.24, 17, 0.2, 1400); voice(t, b * BEAT, 0.16, s => Math.sin(2 * Math.PI * 190 * s) * Math.exp(-s * 26) * 0.2); }
    for (let h = 0; h < 4; h++) noiseHit(t, (b + h / 4) * BEAT, 0.05, 80, h === 2 ? 0.1 : 0.045, 7000, h % 2 ? 0.3 : -0.3);
  }
  for (let i = 0; i < BARS * 8; i++) {
    const root = chord(Math.floor(i / 8))[0], f = hz(root + (i % 8 === 6 ? 12 : 0)), lp = lowpass();
    voice(t, i * BEAT / 2, BEAT / 2 * 0.94, (s, u) => lp(saw(f * s) + saw(f * 1.006 * s), 260 + 1100 * Math.exp(-s * 13)) * 0.13 * Math.min(1, s * 300) * Math.min(1, (1 - u) * 9));
  }
  const a = track();
  for (let i = 0; i < BARS * 16; i++) {
    const ch = chord(Math.floor(i / 16)), f = hz(ch[1 + [0, 2, 1, 3][i % 4]] + 12), lp = lowpass();
    voice(a, i * BEAT / 4, 0.2, s => lp(saw(f * s), 2300 * Math.exp(-s * 8) + 300) * Math.exp(-s * 11) * 0.075, i % 2 ? 0.45 : -0.45);
  }
  delay(a, BEAT * 0.75, 0.45, 0.32);
  for (let i = 0; i < t.n; i++) { t.l[i] += a.l[i]; t.r[i] += a.r[i]; }
  return t;
}

function boss() {
  const t = track();
  for (let bar = 0; bar < BARS; bar++) {
    const ch = chord(bar);
    for (const [q, d] of [[0, 1.6], [1.5, 0.45], [2.5, 1.2]]) [ch[0] + 12, ch[2], ch[0]].forEach((m, k) => {
      const f = hz(m), lp = lowpass();
      voice(t, (bar * 4 + q) * BEAT, d * BEAT, (s, u) => lp(saw(f * s) + saw(f * 1.009 * s) + saw(f * 0.992 * s), 260 + 1500 * Math.min(1, s * 9) * (1 - u * 0.7)) * 0.075 * Math.min(1, s * 40) * Math.min(1, (1 - u) * 6), (k - 1) * 0.35);
    });
    for (const q of [0, 0.75, 1.5, 2, 2.75, 3.5]) { voice(t, (bar * 4 + q) * BEAT, 0.4, s => Math.sin(2 * Math.PI * (68 - 22 * Math.min(1, s * 6)) * s) * Math.exp(-s * 9) * 0.3, q % 1 ? 0.25 : -0.2); }
  }
  reverb(t, 0.1);
  return t;
}

const sting = (dur, fn) => { const t = track(Math.round(dur * SR)); fn(t); return t; };
const bell = (t, at, m, d, v, pan = 0) => { const f = hz(m), lp = lowpass(); voice(t, at, d, (s, u) => (lp(saw(f * s) + saw(f * 1.005 * s), 900 + 2600 * Math.exp(-s * 4)) * 0.6 + Math.sin(2 * Math.PI * f * 2 * s) * Math.exp(-s * 5) * 0.5) * v * Math.min(1, s * 60) * (1 - u) ** 1.4, pan); };
const STINGS = {
  vitoria: sting(5, t => { [[0, 62], [0.18, 65], [0.36, 69], [0.56, 74]].forEach(([a, m], i) => bell(t, a, m, 2, 0.16, i * 0.2 - 0.3)); [50, 57, 62, 66, 69].forEach((m, i) => bell(t, 0.8, m, 3.6, 0.13, i * 0.2 - 0.4)); kick(t, 0.8, 0.6); reverb(t, 0.12); }),
  derrota: sting(5, t => { [[0, 57], [0.35, 53], [0.7, 50]].forEach(([a, m]) => bell(t, a, m, 2, 0.17)); [26, 38, 45, 49].forEach((m, i) => bell(t, 1.1, m, 3.6, 0.17, i * 0.2 - 0.3)); kick(t, 1.1, 0.7); reverb(t, 0.12); }),
  alarme: sting(2.6, t => { for (let i = 0; i < 3; i++) { const lp = lowpass(); voice(t, i * 0.8, 0.62, (s, u) => { const f = 330 + 210 * u; return lp(saw(f * s) + saw(f * 1.012 * s), 1500) * 0.24 * Math.min(1, s * 40) * Math.min(1, (1 - u) * 8); }); } reverb(t, 0.07); })
};

function save(t, path, loop, gain) {
  let peak = 0;
  for (let i = 0; i < t.n; i++) peak = Math.max(peak, Math.abs(t.l[i]), Math.abs(t.r[i]));
  const n = loop ? t.n + PAD * 2 : t.n, b = Buffer.alloc(44 + n * 4), g = gain / peak * 32000;
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const j = loop ? (i - PAD + t.n) % t.n : i;
    b.writeInt16LE(Math.round(t.l[j] * g), 44 + i * 4); b.writeInt16LE(Math.round(t.r[j] * g), 46 + i * 4);
  }
  writeFileSync('/tmp/m.wav', b);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', '/tmp/m.wav', '-b:a', '96k', path]);
  rmSync('/tmp/m.wav');
}
const D = 'public/audio/music/';
save(calm(), `${D}calma.mp3`, true, 0.8);
save(fight(), `${D}combate.mp3`, true, 0.9);
save(boss(), `${D}boss.mp3`, true, 0.85);
for (const k in STINGS) save(STINGS[k], `${D}${k}.mp3`, false, 0.85);
console.log(`ciclo: ${(LEN / SR).toFixed(4)}s`);
