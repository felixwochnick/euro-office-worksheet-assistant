/*
 * What the end-to-end tests of the panel share (e2e-ai.mjs, e2e-sign-in.mjs, e2e-word.mjs): the static file server, worksheet servers
 * and the browser, everything on free ports.
 *
 * Prerequisites: pnpm install, bash scripts/build.sh, pnpm --filter @worksheet-assistant/server build,
 *                a Chromium/Chrome binary (CHROMIUM_PATH, default /usr/bin/chromium)
 */
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const TOKEN = 'e2e-token-0123456789abcdef';
export const KEY = 'music-notation-plugin.settings.v1';

export const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer();
  s.once('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

export async function until(check, what, ms = 15000) {
  const end = Date.now() + ms;
  for (;;) {
    if (await Promise.resolve().then(check).catch(() => false)) return;
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

let rpcId = 0;
/** One MCP tool call, as an AI client sends it. */
export async function mcp(port, name, args) {
  const res = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json', accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-06-18', authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }),
  });
  const text = await res.text();
  if (res.status !== 200) throw new Error(`MCP answered ${res.status}: ${text}`);
  const data = /^data: (.*)$/m.exec(text);
  return JSON.parse(data ? data[1] : text);
}

export const stop = (child) => new Promise((resolve) => {
  if (child.exitCode !== null || child.signalCode) { resolve(); return; }
  child.once('exit', resolve);
  child.kill('SIGKILL');
});

/** Runs test(env) and stops everything that was started for it. */
export async function withHarness(test) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'worksheet-e2e-'));
  const children = new Set();
  let browser;

  function start(args, env, cwd = root) {
    const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'] });
    children.add(child);
    child.once('exit', () => children.delete(child));
    return child;
  }

  const harnessPort = await freePort();
  const origin = `http://localhost:${harnessPort}`;
  const base = `${origin}/apps/plugin/harness/`;

  /** A worksheet server (without a model unless env says otherwise). */
  async function startServer(port, env) {
    const child = start(['build/src/server.js'], {
      LLM_PROVIDER: 'none', PROXY_TOKEN: TOKEN, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'warn',
      CORS_ORIGINS: origin, DATA_DIR: path.join(dataDir, String(port)), IMAGE_SOURCES: '', IMAGE_FOLDER: '', ...env,
    }, path.join(root, 'apps/server'));
    await until(async () => (await fetch(`http://127.0.0.1:${port}/healthz`)).ok, 'server is up');
    return child;
  }

  /** The harness with the given plugin settings; localConfig = what the app or the installer writes into local-config.js. */
  async function open(settings, localConfig, query = '') {
    const context = await browser.newContext({ viewport: { width: 1300, height: 900 } });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await context.addInitScript(([key, value]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    }, [KEY, settings]);
    const config = { value: localConfig };
    await context.route(/\/worksheet-assistant\/local-config\.js/, (route) => (config.value
      ? route.fulfill({ contentType: 'text/javascript', body: `window.WORKSHEET_LOCAL = ${JSON.stringify(config.value)};` })
      : route.continue()));
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // The harness presets a server when there is none; the panel must see what the test says.
    await context.route((url) => url.origin + url.pathname === base, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace('if (!s.proxyUrl) {', 'if (false) {');
      await route.fulfill({ response, body });
    });
    await page.goto(base + query);
    const panel = () => page.frames().find((f) => /worksheet-assistant\/index\.html/.test(f.url()));
    /** Saved settings of the plugin. */
    const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
    return { context, page, errors, config, panel, saved, frame: page.frameLocator('#panel') };
  }

  try {
    start(['scripts/serve.mjs', String(harnessPort)], {});
    await until(async () => (await fetch(base)).ok, 'harness is up');
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
    await test({ origin, browser, dataDir, startServer, open });
  } finally {
    if (browser) await browser.close();
    await Promise.all([...children].map(stop));
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}
