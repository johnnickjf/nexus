// npm run art [nome...] — gera as imagens do jogo a partir dos modelos em 3D.
// Precisa do Playwright instalado (npm i -g playwright && npx playwright install chromium).
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch {
  console.error('Instale o Playwright para gerar a arte.'); process.exit(1);
}
const only = process.argv.slice(2);
const server = await createServer({ server: { port: 5599 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => console.error(e.message));
page.on('console', m => m.type() === 'error' && console.error(m.text()));
await page.goto('http://localhost:5599/tools/art/index.html');
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
mkdirSync('public/art', { recursive: true });
for (const name of await page.evaluate(() => sheetNames())) {
  if (only.length && !only.some(o => name.includes(o))) continue;
  const t = Date.now();
  const r = await page.evaluate(n => renderSheet(n, 0.9), name);
  const buf = Buffer.from(r.url.split(',')[1], 'base64');
  writeFileSync(`public/art/${name}.webp`, buf);
  console.log(`${name} ${r.w}x${r.h} ${(buf.length / 1024).toFixed(0)} KB ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
await browser.close();
await server.close();
