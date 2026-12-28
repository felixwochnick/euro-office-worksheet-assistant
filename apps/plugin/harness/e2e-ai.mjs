#!/usr/bin/env node
/*
 * End-to-end test of the panel without a chat (tab "KI"): a server without a model, once as on a school server and
 * once as with the app on the same computer. Starts the static file server and the servers itself on free ports.
 *
 * Prerequisites: pnpm install, bash scripts/build.sh, pnpm --filter @worksheet-assistant/server build,
 *                a Chromium/Chrome binary (CHROMIUM_PATH, default /usr/bin/chromium)
 *
 *   pnpm e2e:ai [<screenshot-prefix>]
 */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const shot = process.argv[2];
const TOKEN = 'e2e-token-0123456789abcdef';
const KEY = 'music-notation-plugin.settings.v1';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'worksheet-e2e-ai-'));
const children = new Set();

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer();
  s.once('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

async function until(check, what, ms = 15000) {
  const end = Date.now() + ms;
  for (;;) {
    if (await Promise.resolve().then(check).catch(() => false)) return;
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

function start(args, env, cwd = root) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'] });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}

const stop = (child) => new Promise((resolve) => {
  if (child.exitCode !== null || child.signalCode) { resolve(); return; }
  child.once('exit', resolve);
  child.kill('SIGKILL');
});

async function startServer(port, authMode, harnessPort) {
  const child = start(['build/src/server.js'], {
    LLM_PROVIDER: 'none', AUTH_MODE: authMode, PROXY_TOKEN: TOKEN, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'warn',
    CORS_ORIGINS: `http://localhost:${harnessPort}`, DATA_DIR: dataDir, IMAGE_SOURCES: '', IMAGE_FOLDER: '',
  }, path.join(root, 'apps/server'));
  await until(async () => (await fetch(`http://127.0.0.1:${port}/healthz`)).ok, 'server is up');
  return child;
}

let rpcId = 0;
/** One MCP tool call, as an AI client sends it. */
async function mcp(port, name, args) {
  const res = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json', accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-06-18', authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }),
  });
  const text = await res.text();
  assert.equal(res.status, 200, text);
  const data = /^data: (.*)$/m.exec(text);
  return JSON.parse(data ? data[1] : text);
}

const [harnessPort, remotePort, localPort] = [await freePort(), await freePort(), await freePort()];
const BASE = `http://localhost:${harnessPort}/apps/plugin/harness/`;
let browser;
try {
  start(['scripts/serve.mjs', String(harnessPort)], {});
  await Promise.all([
    startServer(remotePort, 'token', harnessPort),
    until(async () => (await fetch(BASE)).ok, 'harness is up'),
  ]);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });

  /** The harness with the given plugin settings; localConfig = what the app writes into local-config.js. */
  async function open(settings, localConfig) {
    const context = await browser.newContext({ viewport: { width: 1300, height: 900 } });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://localhost:${harnessPort}` });
    await context.addInitScript(([key, value]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    }, [KEY, settings]);
    if (localConfig) {
      await context.route('**/worksheet-assistant/local-config.js', (route) => route.fulfill({
        contentType: 'text/javascript', body: `window.WORKSHEET_LOCAL = ${JSON.stringify(localConfig)};`,
      }));
    }
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE);
    return { context, page, errors, frame: page.frameLocator('#panel') };
  }
  const state = (frame, name) => frame.locator(`#ai-state[data-state="${name}"]`).waitFor({ timeout: 15000 });

  // ---- 1) A server without a model: "KI" instead of the chat, access is switched on by the user ----
  const onServer = async () => {
    const { context, page, errors, frame } = await open({ proxyUrl: `http://127.0.0.1:${remotePort}`, token: TOKEN });
    await frame.locator('.tab[data-tab=ai]').waitFor();
    assert.equal(await frame.locator('.tab:visible').first().textContent(), 'KI');
    assert.equal(await frame.locator('.tab[data-tab=chat]').isVisible(), false, 'no chat tab');
    assert.equal(await frame.locator('#chat-text').isVisible(), false, 'no input field');
    await state(frame, 'off');
    assert.match(await frame.locator('#ai-changes').textContent(), /Noch keine Änderungen/);
    await frame.locator('#ai-action').click();
    await state(frame, 'connected');
    console.log('ok - tab "KI" without a model, access switched on');

    // the address for the AI program and an example, copied with one click
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    assert.equal(await frame.locator('#ai-url').textContent(), `http://127.0.0.1:${remotePort}/mcp`);
    await frame.locator('#ai-url-copy').click();
    await until(async () => (await clipboard()) === `http://127.0.0.1:${remotePort}/mcp`, 'address copied');
    const example = frame.locator('.ai-example').first();
    const text = await example.locator('.text').textContent();
    await example.click();
    await until(async () => (await clipboard()) === text, 'example copied');
    assert.match(await example.locator('.copied').textContent(), /Kopiert/);
    console.log('ok - address and example copied on click');

    // without the clipboard API (editor pages are often not a "secure context") the old way is used
    await page.frames().find((f) => /worksheet-assistant/.test(f.url())).evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    });
    const second = frame.locator('.ai-example').nth(1);
    await second.click();
    const secondText = await second.locator('.text').textContent();
    await until(async () => (await clipboard()) === secondText, 'example copied without the clipboard API');
    assert.equal(await frame.locator('.copied:not(:empty)').count(), 1, 'only the last copy is marked');
    await until(async () => (await frame.locator('.copied:not(:empty)').count()) === 0, 'the note disappears');
    console.log('ok - copying without the clipboard API');

    // reading is only noted, changes and errors are listed, the newest first
    await mcp(remotePort, 'get_document_outline', {});
    await frame.locator('#ai-activity', { hasText: /Zuletzt aktiv: \d\d:\d\d/ }).waitFor();
    assert.equal(await frame.locator('#ai-changes li').count(), 0, 'reading is not a change');
    await mcp(remotePort, 'insert_blocks', { blocks: [{ type: 'paragraph', text: 'Von der KI <b>eingefügt</b>' }] });
    await frame.locator('#ai-changes li').first().waitFor();
    assert.match(await frame.locator('#ai-changes li').first().textContent(), /\d\d:\d\d.*eingefügt/);
    assert.ok(await page.evaluate(() => window.HarnessMock.state.elements.some((e) => /Von der KI/.test(e.text))), 'paragraph in the document');
    await mcp(remotePort, 'delete_elements', { from: 900, to: 901 });
    await frame.locator('#ai-changes li.error').waitFor();
    assert.match(await frame.locator('#ai-changes li').first().getAttribute('class'), /error/, 'newest first');
    if (shot) await page.screenshot({ path: `${shot}-server.png` });
    console.log('ok - changes and errors listed, reading noted');

    await frame.locator('#ai-off').click();
    await state(frame, 'off');
    const off = await mcp(remotePort, 'get_document_outline', {});
    assert.equal(off.result.isError, true, 'no access after switching off');
    // the settings do not offer what belongs to the chat, and the test does not mention a model
    await frame.locator('.tab[data-tab=settings]').click();
    assert.equal(await frame.locator('#s-mcp').isChecked(), false, 'same switch in the settings');
    assert.equal(await frame.locator('#s-auto').isVisible(), false);
    await frame.locator('#s-test').click();
    await frame.locator('#s-status.ok').waitFor();
    assert.doesNotMatch(await frame.locator('#s-status').textContent(), /Modell|none/);
    // an address that is only typed does not change the tabs
    await frame.locator('#s-url').fill('http://127.0.0.1:9');
    await frame.locator('#s-test').click();
    await frame.locator('#s-status.error').waitFor();
    assert.equal(await frame.locator('.tab:visible').first().textContent(), 'KI');
    await frame.locator('#s-url').fill(`http://127.0.0.1:${remotePort}`);
    // another language changes the whole view
    await frame.locator('#s-lang').selectOption('en');
    await frame.locator('#s-save').click();
    await frame.locator('.tab[data-tab=ai]').click();
    await frame.locator('#ai-state', { hasText: 'AI access is off' }).waitFor();
    const english = await frame.locator('#ai-state, #ai-connect, #ai-examples').allTextContents();
    assert.equal(english.length, 3);
    assert.doesNotMatch(english.join(' '), /[äöüß]|Kopier|Dokument/);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - access off, settings without the chat, English');
  };

  // ---- 2) No sign-in yet: the panel says so instead of showing a connection error ----
  const signedOut = async () => {
    const { context, frame, errors } = await open({ proxyUrl: `http://127.0.0.1:${remotePort}`, token: '', mcpEnabled: true });
    await state(frame, 'signin');
    await frame.locator('#ai-action').click();
    await frame.locator('#s-token').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - no access data yet: leads to the settings');
  };

  // ---- 3) The app on this computer: not running yet, started, stopped, started again ----
  const withApp = async () => {
    const local = { proxyUrl: `http://127.0.0.1:${localPort}`, token: TOKEN, companion: true };
    const { context, page, errors, frame } = await open({ language: 'de' }, local);
    await state(frame, 'no-app');
    assert.equal(await frame.locator('.tab:visible').first().textContent(), 'KI', '"KI" also while the app is not running');
    assert.match(await frame.locator('#ai-state').textContent(), /App .*läuft nicht/);
    // the retries must not make the text flicker between two states
    const seen = await frame.locator('#ai-state').evaluate((el) => new Promise((resolve) => {
      const states = new Set([el.dataset.state]);
      const mo = new MutationObserver(() => states.add(el.dataset.state));
      mo.observe(el, { attributes: true });
      setTimeout(() => { mo.disconnect(); resolve([...states]); }, 5000);
    }));
    assert.deepEqual(seen, ['no-app']);
    if (shot) await page.screenshot({ path: `${shot}-no-app.png` });

    let app = await startServer(localPort, 'local', harnessPort);
    await state(frame, 'connected');
    assert.equal(await frame.locator('#ai-url').isVisible(), false, 'the app connects the AI, no address to copy');
    assert.match(await frame.locator('#ai-connect').textContent(), /KI verbinden/);
    if (shot) await page.screenshot({ path: `${shot}-app.png` });
    await stop(app);
    await state(frame, 'no-app');
    await new Promise((r) => setTimeout(r, 12000)); // long enough for the retries to slow down
    app = await startServer(localPort, 'local', harnessPort);
    const started = Date.now();
    await state(frame, 'connected');
    assert.ok(Date.now() - started < 7000, `connected again after ${Date.now() - started} ms`);
    await mcp(localPort, 'insert_blocks', { blocks: [{ type: 'paragraph', text: 'Nach dem Neustart' }] });
    await frame.locator('#ai-changes li').first().waitFor();
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - app not running, started, stopped, started again');
  };

  // Independent of each other (own browser profiles and servers)
  await Promise.all([onServer(), signedOut(), withApp()]);
} finally {
  if (browser) await browser.close();
  await Promise.all([...children].map(stop));
  fs.rmSync(dataDir, { recursive: true, force: true });
}
