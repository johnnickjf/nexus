// npm run balance — taxa de vitória do jogador automático por setor.
import { play } from './bot.js';
const n = +process.argv[2] || 40;
for (let id = 1; id <= 10; id++) {
  let wins = 0, hp = 0;
  for (let s = 1; s <= n; s++) { const w = play({ mapId: id, seed: s }); if (w.result === 'victory') { wins++; hp += w.coreHp; } }
  console.log(`setor ${id}: ${Math.round(100 * wins / n)}% vitórias, núcleo médio ${wins ? (hp / wins).toFixed(1) : '-'}`);
}
