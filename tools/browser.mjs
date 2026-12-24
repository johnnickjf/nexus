// Abre o Edge ou o Chrome já instalado, sem janela, e conversa com ele.
// Usado para gerar a arte e para conferir o jogo por imagem.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PLACES = [
  process.env.NAVEGADOR,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
];

export async function openBrowser({ width = 1280, height = 720, args = [] } = {}) {
  const exe = PLACES.find(p => p && existsSync(p));
  if (!exe) throw new Error('Nenhum Chrome ou Edge encontrado. Informe o caminho na variável NAVEGADOR.');
  const dir = mkdtempSync(join(tmpdir(), 'nexus-'));
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${width},${height}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--ignore-gpu-blocklist', ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, fail) => {
    let text = '';
    proc.stderr.on('data', d => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
    proc.on('exit', () => fail(new Error('O navegador fechou antes de abrir.')));
  });
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let id = 0;
  const waiting = new Map(), listeners = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.fail(new Error(m.error.message)); else w.ok(m.result); }
    else listeners.forEach(f => f(m));
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => { waiting.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetInfos } = await send('Target.getTargets');
  const { sessionId } = await send('Target.attachToTarget', { targetId: targetInfos.find(t => t.type === 'page').targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);
  await Promise.all([cdp('Page.enable'), cdp('Runtime.enable')]);

  const page = {
    cdp, errors: [],
    async goto(address) { await cdp('Page.navigate', { url: address }); },
    // Roda uma função dentro da página e devolve o resultado.
    async eval(fn, ...params) {
      const expression = typeof fn === 'string' ? fn : `(${fn})(...${JSON.stringify(params)})`;
      const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async waitFor(expression, ms = 60000) {
      for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 100))) {
        if (await page.eval(`!!(${expression})`).catch(() => false)) return;
      }
      throw new Error(`Tempo esgotado esperando: ${expression}`);
    },
    size: (w, h, { scale = 1, mobile = false } = {}) => cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile }),
    async shot(path, clip) {
      const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 88, ...(clip && { clip: { ...clip, scale: 1 } }) });
      writeFileSync(path, Buffer.from(data, 'base64'));
    },
    async click(x, y, button = 'left') {
      await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button, clickCount: 1 });
    },
    move: (x, y) => cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
    async close() {
      await send('Browser.close').catch(() => {});
      await new Promise(r => { if (proc.exitCode !== null) r(); else { proc.on('exit', r); setTimeout(() => { proc.kill(); r(); }, 3000); } });
      ws.close();
      try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* o sistema limpa depois */ }
    }
  };
  listeners.push(m => {
    if (m.method === 'Runtime.exceptionThrown') page.errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') page.errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  });
  return page;
}
