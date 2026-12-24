// npm run art [nome...] — gera as imagens do jogo a partir dos modelos em 3D.
// Usa o Chrome ou o Edge do computador, sem abrir janela.
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openBrowser } from '../browser.mjs';

const only = process.argv.slice(2);
const server = await createServer({ server: { port: 5599 }, logLevel: 'error' });
await server.listen();
const page = await openBrowser();
try {
  await page.goto('http://localhost:5599/tools/art/index.html');
  await page.waitFor('window.ready');
  mkdirSync('public/art', { recursive: true });
  for (const name of await page.eval(() => window.sheetNames())) {
    // Nome exato ou começo do nome: "setor-1" não gera o "setor-10".
    if (only.length && !only.some(o => name === o || (o.endsWith('-') && name.startsWith(o)))) continue;
    const t = Date.now();
    const r = await page.eval((n, q) => window.renderSheet(n, q), name, 0.9);
    const buf = Buffer.from(r.url.split(',')[1], 'base64');
    writeFileSync(`public/art/${name}.webp`, buf);
    console.log(`${name} ${r.w}x${r.h} ${(buf.length / 1024).toFixed(0)} KB ${((Date.now() - t) / 1000).toFixed(1)}s`);
  }
  page.errors.forEach(e => console.error(e));
} finally {
  await page.close();
  await server.close();
}
