// npm run balance [partidas] [setor...] — taxa de vitória do jogador automático.
// Cada setor roda em paralelo, com as estrelas e habilidades de quem chegou lá
// vencendo os anteriores uma vez. "bom" joga bem, "casual" joga devagar e
// distraído, "fraco" joga bem com metade das estrelas.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { play, treeFor, starsBefore, abilitiesAt } from './bot.js';

if (isMainThread) {
  const n = +process.argv[2] || 40, only = process.argv.slice(3).map(Number);
  const jobs = Array.from({ length: 10 }, (_, i) => i + 1).filter(id => !only.length || only.includes(id)).flatMap(id => ['bom', 'casual', 'fraco'].map(who => [id, who])).reverse();
  const out = {};
  const work = async () => {
    while (jobs.length) {
      const [id, who] = jobs.pop();
      out[`${id}:${who}`] = await new Promise((ok, fail) => new Worker(new URL(import.meta.url), { workerData: { id, who, n } }).on('message', ok).on('error', fail));
    }
  };
  // Deixa metade do processador livre para o resto do computador.
  await Promise.all(Array.from({ length: Math.max(2, Math.floor(availableParallelism() / 2)) }, work));
  for (let id = 1; id <= 10; id++) if (out[`${id}:bom`]) console.log(`setor ${String(id).padStart(2)}  ${['bom', 'casual', 'fraco'].map(who => `${who} ${out[`${id}:${who}`]}`).join('')}`);
} else {
  const { id, who, n } = workerData, waves = [], hp = [];
  let wins = 0;
  for (let s = 1; s <= n; s++) {
    const w = play({ mapId: id, seed: s, tree: treeFor(starsBefore(id) * (who === 'fraco' ? 0.5 : 1)), casual: who === 'casual', abilities: abilitiesAt(id) });
    if (w.result === 'victory') { wins++; hp.push(w.coreHp / w.coreMaxHp); } else waves.push(w.wave);
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  parentPort.postMessage(`${String(Math.round(100 * wins / n)).padStart(3)}% núcleo ${hp.length ? String(Math.round(100 * avg(hp))).padStart(3) + '%' : '  - '}${waves.length ? `, cai na ${avg(waves).toFixed(0)}` : ''}`.padEnd(34));
}
