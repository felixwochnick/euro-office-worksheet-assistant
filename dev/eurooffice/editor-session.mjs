/*
 * A session in the real Euro-Office editor for the scripts that make the website's pictures and example files: the
 * test document, the plugin connected to the server and an MCP client.
 *
 *   bash scripts/build.sh && (cd dev/eurooffice && docker compose up -d)          # editor + storage
 *   (cd apps/server && pnpm build && AUTH_MODE=token PROXY_TOKEN=dev-token-change-me-0123 \
 *     CORS_ORIGINS=http://localhost:8090 LLM_PROVIDER=mock PORT=8789 node build/src/server.js)
 *
 * Env: EDITOR_URL, PROXY_URL, PROXY_TOKEN, CHROMIUM_PATH
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const EDITOR_URL = process.env.EDITOR_URL || 'http://localhost:8099/';
const PROXY_URL = process.env.PROXY_URL || 'http://localhost:8789';
const PROXY_TOKEN = process.env.PROXY_TOKEN || 'dev-token-change-me-0123';
export const DSF = 2;
const NAMES = JSON.parse(fs.readFileSync(path.join(root, 'apps/plugin/src/config.json'), 'utf8')).nameLocale;

const sdk = await import(pathToFileURL(path.join(root, 'apps/server/node_modules/@modelcontextprotocol/client/dist/index.mjs')).href);
export const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });

/**
 * `app`: the panel as the app on the own computer sets it up (address and code preset, no sign-in).
 * `keep`: the document stays as it is in files/worksheet.docx; otherwise it is emptied.
 */
export async function openSession({ title, width = 1440, height = 900, lang = 'de', app = false, keep = false }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: DSF, serviceWorkers: app ? 'block' : 'allow' });
  if (app) {
    const local = { proxyUrl: PROXY_URL, token: PROXY_TOKEN, companion: true };
    await page.route(/\/local-config\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: `window.WORKSHEET_LOCAL = ${JSON.stringify(local)};` }));
  }
  const { key } = await (await fetch(new URL('/reset', EDITOR_URL))).json();
  await page.goto(`${EDITOR_URL}?spellcheck=0&lang=${lang}&title=${encodeURIComponent(title)}`);
  await page.waitForFunction(() => window.documentReady === true, null, { timeout: 120000 });
  const editor = page.frame({ name: 'frameEditor' });
  await editor.locator('.ribtab a[data-tab=plugins]').click();
  await editor.getByText(new RegExp(`^${NAMES[lang].replace(/\s+/g, '\\s*')}$`)).first().click(); // long names are wrapped
  let plugin = null;
  for (let i = 0; i < 50 && !plugin; i++) {
    plugin = page.frames().find((f) => /worksheet-assistant\/index\.html/.test(f.url())) || null;
    if (!plugin) await page.waitForTimeout(200);
  }
  if (!plugin) throw new Error('plugin panel did not open');
  for (const value of app ? [] : [PROXY_URL, PROXY_TOKEN]) {
    await plugin.locator(`#sign-in[data-state=${value === PROXY_URL ? 'address' : 'token'}]`).waitFor();
    await plugin.locator('#si-input').fill(value);
    await plugin.locator('#si-next').click();
  }
  await plugin.locator('#sign-in').waitFor({ state: 'hidden' });
  await plugin.locator('.tab[data-tab=settings]').click();
  await plugin.locator('#s-mcp-status.ok').waitFor({ timeout: 15000 });
  // no blinking text cursor in the pictures
  await editor.addStyleTag({ content: '#id_target_cursor { visibility: hidden !important; }' });
  const mcp = new sdk.Client({ name: 'website-screenshots', version: '1' });
  await mcp.connect(new sdk.StreamableHTTPClientTransport(new URL(PROXY_URL + '/mcp'), { requestInit: { headers: { authorization: `Bearer ${PROXY_TOKEN}` } } }));
  const session = {
    page, editor, plugin, mcp, key,
    async close() {
      await mcp.close();
      await page.close();
    },
  };
  if (!keep) await clearDocument(session);
  return session;
}

/** An empty document. */
export async function clearDocument(s) {
  await s.plugin.evaluate(() => window.MusicEditor.callCommand(function () {
    var d = Api.GetDocument();
    d.RemoveAllElements();
    d.Push(Api.CreateParagraph());
  }, {}, false));
}

/** Call an MCP tool; throws on errors. Returns the parsed JSON result. */
export async function call(s, name, args) {
  const r = await s.mcp.callTool({ name, arguments: args });
  const text = r.content?.[0]?.text ?? '';
  let data = null;
  try { data = JSON.parse(text); } catch { /* plain text */ }
  if (r.isError || data?.ok === false) throw new Error(`${name}: ${text.slice(0, 600)}`);
  return data ?? text;
}

/** The language of the text for the spelling check: 'de' or 'en' (the test document is a German one). */
export async function setLanguage(s, lang) {
  await s.plugin.evaluate((code) => window.MusicEditor.callCommand(function () {
    Api.GetDocument().GetDefaultTextPr().SetLanguage(Asc.scope.code);
  }, { code }, false), { de: 'de-DE', en: 'en-US' }[lang]);
}

/** image_id of the first picture found. */
export async function findPicture(s, query, source = 'pictograms') {
  const r = await call(s, 'search_images', { query, source, limit: 3 });
  const hit = r.results?.[0];
  if (!hit) throw new Error(`no picture for "${query}"`);
  return hit.image_id;
}

/** Drop the empty paragraph left at the top and put the cursor into element `index` ('end' = last). */
export async function placeCursor(s, index = 0) {
  await s.plugin.evaluate((idx) => window.MusicEditor.callCommand(function () {
    var d = Api.GetDocument();
    var first = d.GetElement(0);
    if (d.GetElementsCount() > 1 && first.GetClassType && first.GetClassType() === 'paragraph' && !first.GetText().trim()) d.RemoveElement(0);
    var n = d.GetElementsCount();
    var i = Asc.scope.idx === 'end' ? n - 1 : Math.min(Asc.scope.idx, n - 1);
    d.GetElement(i).GetRange(0, 0).Select();
  }, { idx }, false), index);
  await s.page.waitForTimeout(1200);
}
