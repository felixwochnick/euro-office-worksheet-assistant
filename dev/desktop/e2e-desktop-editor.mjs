#!/usr/bin/env node
/*
 * End-to-end test in the INSTALLED Euro-Office desktop app (Linux), without a visible window and with a throwaway
 * profile: nothing of the user's own editor, settings or AI programs is touched.
 *
 *   server program of the app (--app) -> installs the plugin into the profile -> the editor opens a document ->
 *   panel "KI" -> an MCP client inserts every block type -> the saved .docx is checked
 *
 * Prerequisites: Euro-Office desktop, gamescope (headless) or xvfb-run, pnpm install, bash scripts/build.sh,
 *                pnpm --filter @worksheet-assistant/server build. Port 8080 must be free (DevTools of the editor).
 *
 *   node dev/desktop/e2e-desktop-editor.mjs [<output folder>]      keeps screenshots, the .docx and a PDF there
 *
 * Env: EDITOR_CMD (default: euro-office-euro-office or desktopeditors), EDITOR_CONVERTER (folder of x2t, for the PDF)
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const { ALL_BLOCKS } = require('../../packages/shared/test/all-blocks.js');
const serverRequire = createRequire(path.join(root, 'apps/server/package.json'));
const { Client, StreamableHTTPClientTransport } = await import(pathToFileURL(serverRequire.resolve('@modelcontextprotocol/client')).href);

const DEVTOOLS = 8080; // fixed in the editor (--ascdesktop-support-debug-info)
const SECRET = 'desktop-e2e-secret-0123456789abcdef';
const out = process.argv[2] ? path.resolve(process.argv[2]) : null;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-desktop-e2e-'));
const home = path.join(tmp, 'home');
const docx = path.join(tmp, 'Test.docx');
const groups = new Set();
const t0 = Date.now();
const step = (msg) => console.log(`ok - ${msg} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);

const which = (cmd) => { try { return execFileSync('which', [cmd], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const portFree = (port) => new Promise((resolve) => {
  const s = net.createServer();
  s.once('error', () => resolve(false));
  s.listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
});
const freePort = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});
async function until(check, what, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await Promise.resolve().then(check).catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(WORKSHEET_|LOG_LEVEL$|CODEX_HOME$|COPILOT_HOME$|CLAUDE_CONFIG_DIR$)/.test(k)) delete env[k];
Object.assign(env, {
  HOME: home, XDG_DATA_HOME: `${home}/.local/share`, XDG_CONFIG_HOME: `${home}/.config`, XDG_CACHE_HOME: `${home}/.cache`, XDG_STATE_HOME: `${home}/.local/state`,
});

/** Start a program as its own process group, so that everything it starts can be stopped with it. */
function start(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'], ...opts });
  child.log = '';
  for (const s of [child.stdout, child.stderr]) s?.on('data', (d) => { child.log = (child.log + d).slice(-20000); });
  child.on('error', (e) => { child.log += e.message; });
  groups.add(child);
  return child;
}
async function stop(child, signal = 'SIGTERM') {
  if (!groups.delete(child) || !child.pid) return;
  const alive = () => { try { process.kill(-child.pid, 0); return true; } catch { return false; } };
  try { process.kill(-child.pid, signal); } catch { return; }
  for (let i = 0; i < 50 && alive(); i++) await new Promise((r) => setTimeout(r, 100));
  if (alive()) try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ }
}

/** Chrome DevTools connection to the editor page: evaluate in any of its frames. */
async function connectEditor() {
  const target = await until(async () => {
    const list = await (await fetch(`http://127.0.0.1:${DEVTOOLS}/json/list`)).json();
    return list.find((x) => x.url.includes('placement=desktop'));
  }, 'the editor opens the document', 40000);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const waiting = new Map();
  const contexts = new Set();
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const w = waiting.get(d.id);
      waiting.delete(d.id);
      if (d.error) w.reject(new Error(JSON.stringify(d.error))); else w.resolve(d.result);
    } else if (d.method === 'Runtime.executionContextCreated') contexts.add(d.params.context.id);
    else if (d.method === 'Runtime.executionContextDestroyed') contexts.delete(d.params.executionContextId);
    else if (d.method === 'Runtime.exceptionThrown') {
      const e = d.params.exceptionDetails;
      errors.push(`${e.exception?.description || e.text} (${e.url || '?'}:${e.lineNumber})`);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  const evaluate = async (contextId, expression) => {
    const r = await send('Runtime.evaluate', { expression, contextId, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const frame = (condition, what) => until(async () => {
    for (const c of contexts) if (await evaluate(c, condition).catch(() => false)) return c;
    return null;
  }, what);
  const shot = async (name) => {
    if (out) fs.writeFileSync(path.join(out, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  };
  return { evaluate, frame, shot, errors, close: () => ws.close() };
}

/** Pixels of an 8-bit PNG without interlacing (what the browser's canvas writes): share of coloured ones. */
function colouredShare(png) {
  let pos = 8; let width = 0; let height = 0; let channels = 0;
  const idat = [];
  while (pos < png.length) {
    const len = png.readUInt32BE(pos); const type = png.toString('latin1', pos + 4, pos + 8); const data = png.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); channels = { 0: 1, 2: 3, 6: 4 }[data[9]]; assert.equal(data[8], 8); }
    if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)); const stride = width * channels;
  let prev = Buffer.alloc(stride); let coloured = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]; const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? line[i - channels] : 0; const b = prev[i]; const c = i >= channels ? prev[i - channels] : 0;
      const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c);
      line[i] += [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
    if (channels >= 3) for (let x = 0; x < stride; x += channels) if (Math.max(line[x], line[x + 1], line[x + 2]) - Math.min(line[x], line[x + 1], line[x + 2]) > 40) coloured++;
    prev = line;
  }
  return { width, height, share: coloured / (width * height) };
}

let editor; let client; let cdp;
try {
  // ---- environment -------------------------------------------------------------------------------------------------
  const cmd = process.env.EDITOR_CMD || which('euro-office-euro-office') || which('desktopeditors');
  assert.ok(cmd, 'Euro-Office desktop is not installed (EDITOR_CMD)');
  const headless = which('gamescope') ? ['gamescope', '--backend', 'headless', '-W', '1500', '-H', '1000', '--'] : which('xvfb-run') ? ['xvfb-run', '-a', '-s', '-screen 0 1500x1000x24'] : null;
  assert.ok(headless, 'needs gamescope or xvfb-run');
  assert.ok(await portFree(DEVTOOLS), `port ${DEVTOOLS} is in use, but the editor's DevTools need it`);
  if (out) fs.mkdirSync(out, { recursive: true });
  fs.mkdirSync(path.join(home, '.local/share/euro-office/desktopeditors'), { recursive: true }); // "was started once"
  const pictures = path.join(tmp, 'Bilder');
  fs.mkdirSync(pictures);
  fs.copyFileSync(path.join(root, 'apps/plugin/src/resources/img/icon@2x.png'), path.join(pictures, 'Testbild.png'));
  fs.copyFileSync(path.join(root, 'dev/eurooffice/files/worksheet.docx'), docx);

  // ---- the app's server program installs the plugin ----------------------------------------------------------------
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const startApp = async () => {
    const child = start(process.execPath, [path.join(root, 'apps/server/build/src/companion/cli.js'), '--app', '--port', String(port), '--plugin-source', path.join(root, 'dist/worksheet-assistant')],
      { env: { ...env, WORKSHEET_ASSISTANT_UI_SECRET: SECRET, WORKSHEET_ASSISTANT_HOME: path.join(home, 'wa') }, stdio: ['pipe', 'pipe', 'pipe'] });
    await until(() => /"event":"ready"/.test(child.log), 'the server program is ready').catch((e) => { throw new Error(`${e.message}\n${child.log}`); });
    return child;
  };
  const api = async (name, body) => {
    const res = await fetch(`${base}/companion/api/${name}`, { method: body ? 'POST' : 'GET', headers: { 'x-companion-secret': SECRET, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const json = await res.json();
    assert.ok(res.ok, `${name}: ${JSON.stringify(json)}`);
    return json;
  };
  let app = await startApp();
  await api('pictures', { folder: pictures, online: false });
  await until(async () => (await api('state')).ok !== false, 'the server program is back');
  await api('install', {});
  const pluginDir = path.join(home, '.local/share/euro-office/desktopeditors/sdkjs-plugins/{DA7D8078-28E2-4FFC-A41B-02BD1B9CE490}');
  assert.match(fs.readFileSync(path.join(pluginDir, 'local-config.js'), 'utf8'), new RegExp(`127\\.0\\.0\\.1:${port}`));
  step('server program started, plugin installed');

  // ---- the installed editor ----------------------------------------------------------------------------------------
  const editorEnv = { ...env, QT_QPA_PLATFORM: 'xcb' };
  delete editorEnv.WAYLAND_DISPLAY;
  editor = start(headless[0], [...headless.slice(1), cmd, '--ascdesktop-support-debug-info', docx], { env: editorEnv });
  cdp = await connectEditor();
  const main = await cdp.frame(`!!document.querySelector('.ribtab a[data-tab=plugins]') && !document.querySelector('.asc-loadmask')`, 'the editor is ready');
  await cdp.evaluate(main, `document.querySelector('.ribtab a[data-tab=plugins]').click()`);
  await until(() => cdp.evaluate(main, `(() => {
    const el = [...document.querySelectorAll('*')].find((x) => !x.children.length && x.textContent.trim() === 'Arbeitsblatt-Assistent' && x.getBoundingClientRect().width);
    if (!el) return false;
    (el.closest('button') || el).click();
    return true;
  })()`), 'the plugin is in the ribbon');
  const panel = await cdp.frame(`!!(window.WorksheetAiView && window.Asc && window.Asc.plugin && window.Asc.plugin.callCommand)`, 'the panel opens');
  const aiState = (name) => until(() => cdp.evaluate(panel, `document.getElementById('ai-state').dataset.state === '${name}'`), `panel state ${name}`);
  await aiState('connected');
  assert.equal(await cdp.evaluate(panel, `[...document.querySelectorAll('.tab')].find((b) => b.offsetWidth).textContent`), 'KI');
  assert.equal(await cdp.evaluate(panel, `document.getElementById('chat-text').offsetWidth`), 0, 'no chat');
  step('document open, panel "KI" is connected to the app');

  await cdp.evaluate(panel, `document.querySelector('.ai-example').click()`);
  await until(() => cdp.evaluate(panel, `document.querySelector('.ai-example .copied').textContent !== ''`), 'an answer to the click on an example');
  assert.match(await cdp.evaluate(panel, `document.querySelector('.ai-example .copied').textContent`), /Kopiert/);
  step('example copied');
  await cdp.shot('1-panel.png');

  // ---- every block type over MCP -----------------------------------------------------------------------------------
  client = new Client({ name: 'desktop-e2e', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    const text = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    if (r.isError) throw new Error(`${name}: ${text}`);
    try { return JSON.parse(text); } catch { return text; }
  };
  assert.match(JSON.stringify(await call('list_open_documents')), /Test/);
  const found = await call('search_images', { query: 'Testbild' });
  const imageId = /own:[^"\\]+/.exec(JSON.stringify(found))?.[0];
  assert.ok(imageId, `own picture found: ${JSON.stringify(found)}`);

  const coloured = { type: 'scene_3d', style: 'colored', bodies: ALL_BLOCKS.find((b) => b.type === 'scene_3d').bodies };
  const problems = [];
  const slow = [];
  for (const b of [...ALL_BLOCKS, coloured]) {
    const { picture_meta, ...block } = b;
    if (block.type === 'picture') block.image_id = imageId;
    const started = Date.now();
    try {
      const r = await call('insert_blocks', { blocks: [block], position: 'end' });
      // the example drawing contains a <script>, which has to be removed
      const warnings = (r.warnings || []).filter((w) => !/^svg: removed unsupported parts: <script>$/.test(w));
      if (block.type === 'svg') assert.equal(r.warnings?.length, 1, 'removing the script is reported');
      if (warnings.length) problems.push(`${block.type}: ${warnings.join(' | ')}`);
      if (!r.count) problems.push(`${block.type}: nothing inserted ${JSON.stringify(r)}`);
    } catch (e) { problems.push(e.message.replace(/^insert_blocks/, block.type)); }
    if (Date.now() - started > 3000) slow.push(`${block.type} ${Date.now() - started} ms`);
  }
  if (slow.length) console.log('   slow: ' + slow.join(', '));
  assert.deepEqual(problems, []);
  step(`${ALL_BLOCKS.length + 1} blocks of every type inserted without a warning`);

  // ---- the other tools ---------------------------------------------------------------------------------------------
  assert.match(await call('get_document_outline'), /Test[\s\S]*Aufgabe/);
  const count = async () => (await call('get_elements', { from: 0, to: 0 })).total_elements;
  const total = await count();
  assert.ok(total > ALL_BLOCKS.length, `${total} elements`);
  // the document has tasks of its own ("Aufgabe 1"), so its look is only changed when the user asked for it
  const page = { header: { left: 'Testschule', right: 'Musik' }, page_numbers: true };
  await assert.rejects(call('setup_page', page), /has its own design/);
  await call('setup_page', { ...page, overwrite_own: true });
  await call('insert_staff', { abc: 'X:1\nM:4/4\nL:1/4\nK:C clef=treble\nC D E F | G4 |]', position: { after_paragraph_index: total - 1 } });
  await call('insert_empty_staves', { clef: 'treble', count: 1, position: { after_paragraph_index: total } });
  assert.equal(await count(), total + 2);
  const added = await call('insert_blocks', { blocks: [{ type: 'paragraph', text: 'Zum Ersetzen' }, { type: 'paragraph', text: 'Zum Löschen' }], position: 'end' });
  await call('replace_elements', { from: added.first_index, to: added.first_index, blocks: [{ type: 'paragraph', text: 'Ersetzt **durch die KI**' }] });
  await call('delete_elements', { from: added.last_index, to: added.last_index });
  const read = JSON.stringify(await call('get_elements', { from: added.first_index }));
  assert.match(read, /Ersetzt/);
  assert.doesNotMatch(read, /Zum (Ersetzen|Löschen)/);
  // "undo it as usual with Ctrl+Z" (text in the panel)
  const beforeUndo = await count();
  await call('insert_blocks', { blocks: [{ type: 'heading', level: 2, text: 'Rückgängig' }, ALL_BLOCKS.find((b) => b.type === 'chart'), { type: 'table', rows: [['a', 'b']] }], position: 'end' });
  assert.ok(await count() > beforeUndo);
  let undone = 0;
  while (undone < 10 && await count() !== beforeUndo) { await cdp.evaluate(main, `window.editor.Undo()`); undone++; }
  console.log(`   undo steps for one change: ${undone}`);
  assert.equal(undone, 1, 'one change of the AI is one undo step');
  await call('check_worksheet', { grade: 5 });
  await assert.rejects(call('delete_elements', { from: 9000, to: 9001 }), /out of range/);
  const seen = await client.callTool({ name: 'view_pages', arguments: { pages: [1, 2] } });
  assert.ok(!seen.isError, seen.content[0].text);
  const pageShots = seen.content.filter((c) => c.type === 'image').map((c) => Buffer.from(c.data, 'base64'));
  assert.equal(pageShots.length, 2);
  for (const [i, jpeg] of pageShots.entries()) {
    assert.equal(jpeg.readUInt16BE(0), 0xffd8, 'a JPEG');
    assert.ok(jpeg.length > 20000, `page ${i + 1} is not empty: ${jpeg.length} bytes`);
    if (out) fs.writeFileSync(path.join(out, `page-${i + 1}.jpg`), jpeg);
  }
  assert.ok(await cdp.evaluate(panel, `document.querySelectorAll('#ai-list li').length`) > 40, 'the changes are listed');
  step('page set up, staves, replace, delete, read, check, pictures of the pages');
  await cdp.shot('2-document.png');

  // ---- the app is quit and started again ---------------------------------------------------------------------------
  await client.close();
  await stop(app);
  await aiState('no-app');
  await cdp.shot('3-no-app.png');
  app = await startApp();
  await aiState('connected');
  step('panel notices that the app stops and comes back');

  // ---- save and look into the file ---------------------------------------------------------------------------------
  const before = fs.statSync(docx).mtimeMs;
  await cdp.evaluate(main, `(window.editor || window.Asc.editor).asc_Save(false)`);
  await until(() => fs.statSync(docx).mtimeMs !== before && execFileSync('unzip', ['-t', docx], { stdio: ['ignore', 'pipe', 'ignore'] }), 'the document is saved');
  if (out) fs.copyFileSync(docx, path.join(out, 'desktop.docx'));
  const part = (name) => execFileSync('unzip', ['-p', docx, name], { maxBuffer: 1 << 28 });
  const xml = part('word/document.xml').toString();
  const rels = new Map([...part('word/_rels/document.xml.rels').toString().matchAll(/<Relationship\b[^>]*>/g)]
    .map(([r]) => [/Id="([^"]*)"/.exec(r)[1], /Target="([^"]*)"/.exec(r)[1]]));
  const files = new Set(execFileSync('unzip', ['-Z1', docx]).toString().split('\n'));
  const drawings = [...xml.matchAll(/<w:drawing>.*?<\/w:drawing>/gs)].map(([d]) => ({
    alt: /<wp:docPr\b[^>]*descr="([^"]*)"/.exec(d)?.[1] || '',
    cx: Number(/<wp:extent cx="(\d+)"/.exec(d)?.[1]), cy: Number(/<wp:extent cx="\d+" cy="(\d+)"/.exec(d)?.[1]),
    target: rels.get(/r:embed="([^"]*)"/.exec(d)?.[1]),
  }));
  const paragraphs = xml.split('</w:p>');
  const textOf = (p) => [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)</g)].map((m) => m[1]).join('');
  const answer = paragraphs.findIndex((p) => textOf(p).endsWith('Antwort:'));
  for (const p of paragraphs.slice(answer + 1, answer + 3)) assert.match(p, /<w:between w:val="single"/, 'every writing line stays a line');
  const options = paragraphs.find((p) => /Wasser\s+☐ Luft/.test(textOf(p)));
  assert.match(options, /DejaVu Sans[^☐]*☐/);
  assert.doesNotMatch(options.split('</w:r>').find((r) => textOf(r).includes('Luft')), /DejaVu/, 'the font of the check box ends with it');
  const footer = part('word/footer1.xml').toString();
  assert.match(footer, /PAGE/, 'page numbers');
  const sizes = footer.split('</w:r>').filter((r) => /instrText|<w:t[ >]/.test(r)).map((r) => /<w:sz w:val="(\d+)"/.exec(r)?.[1]);
  assert.ok(sizes.length > 3 && sizes.every((x) => x && x === sizes[0]), `page numbers look like the text around them: ${sizes}`);
  assert.ok(drawings.length > 30, `${drawings.length} pictures`);
  for (const d of drawings) {
    assert.ok(d.target && files.has(`word/${d.target}`), `picture is embedded: ${d.alt.slice(0, 60)}`);
    assert.ok(d.cx > 0 && d.cy > 0 && d.cx <= 6480000, `size ${d.cx} x ${d.cy}: ${d.alt.slice(0, 60)}`);
  }
  assert.ok(drawings.filter((d) => /^X:1/.test(d.alt)).length >= 2, 'staves keep their ABC');
  const scenes = drawings.filter((d) => /scene_3d/.test(d.alt));
  assert.equal(scenes.length, 2);
  const shares = scenes.map((d) => colouredShare(part(`word/${d.target}`)));
  assert.ok(shares[0].share < 0.001, `the picture to colour in is black and white (${shares[0].share})`);
  assert.ok(shares[1].share > 0.1, `the coloured scene is coloured (${shares[1].share})`);
  step(`saved .docx: ${drawings.length} pictures embedded, coloured 3D scene ${shares[1].width} x ${shares[1].height} px`);

  const converter = process.env.EDITOR_CONVERTER || '/opt/euro-office/euro-office/converter';
  if (out && fs.existsSync(path.join(converter, 'x2t'))) {
    const fonts = path.join(home, '.local/share/euro-office/desktopeditors/data/fonts');
    const params = path.join(tmp, 'convert.xml');
    fs.writeFileSync(params, `<?xml version="1.0" encoding="utf-8"?><TaskQueueDataConvert xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><m_sFileFrom>${docx}</m_sFileFrom>` +
      `<m_sFileTo>${path.join(out, 'desktop.pdf')}</m_sFileTo><m_nFormatTo>513</m_nFormatTo><m_sFontDir>${fonts}</m_sFontDir><m_sAllFontsPath>${fonts}/AllFonts.js</m_sAllFontsPath></TaskQueueDataConvert>`);
    execFileSync(path.join(converter, 'x2t'), [params], { env, stdio: 'ignore' });
    console.log(`   ${path.join(out, 'desktop.pdf')}`);
  }
  const ours = cdp.errors.filter((e) => /sdkjs-plugins|DA7D8078/.test(e));
  assert.deepEqual(ours, [], 'no script errors in the panel');
  step('no script errors in the panel');
} catch (err) {
  try { if (cdp && out) await cdp.shot('failed.png'); } catch { /* the editor is gone */ }
  if (editor && !cdp) console.error(editor.log.slice(-2000));
  throw err;
} finally {
  try { await client?.close(); } catch { /* already closed */ }
  cdp?.close();
  await Promise.all([...groups].map((g) => stop(g)));
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
