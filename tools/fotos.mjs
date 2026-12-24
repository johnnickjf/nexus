// Abre o jogo num navegador sem janela e fotografa telas, para conferir por imagem.
// Uso no código: const { page, close } = await openGame({ width, height }).
import { createServer } from 'vite';
import { openBrowser } from './browser.mjs';

export async function openGame({ width = 1280, height = 720, scale = 1, mobile = false, save = null, port = 5571 } = {}) {
  const server = await createServer({ root: new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'), server: { port, strictPort: false }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls.local[0], page = await openBrowser({ width, height });
  await page.size(width, height, { scale, mobile });
  if (save) await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('nexus_save', ${JSON.stringify(JSON.stringify(save))}); }` });
  await page.goto(url);
  await page.waitFor("window.nexus && document.querySelector('#load.done')");
  return { page, url, close: async () => { await page.close(); await server.close(); } };
}
