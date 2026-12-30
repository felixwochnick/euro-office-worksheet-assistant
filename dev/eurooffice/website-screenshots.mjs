#!/usr/bin/env node
/*
 * Screenshots for the website (apps/website/public/img/): the worksheet in the real Euro-Office editor, the app, and the
 * website's own picture for link previews. Pictures of worksheets are made by website-examples.mjs.
 *
 *   start the editor and the server as described in editor-session.mjs, the server with LLM_PROVIDER=none: the panel
 *   then looks as it does with the app, without the chat
 *   pnpm --filter @worksheet-assistant/desktop generate      # for the app's pages
 *   pnpm dev:website                                         # for the link previews (other address: WEBSITE=…)
 *   node dev/eurooffice/website-screenshots.mjs [<directory>]
 *
 * ONLY=editor,app,preview takes some of them (app and preview need neither editor nor server). Needs cwebp.
 *
 *   editor-<de|en>.webp   Euro-Office with a worksheet, the assistant shows what the AI program has done
 *   app-office.webp       the app, page "Übersicht" (built UI, simulated backend)
 *   app-ai.webp           the app, page "KI verbinden"
 *   preview-<lang>.jpg    link preview (1200 × 630): the exercise book from the top of the website
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DSF, browser, call, openSession, placeCursor, setLanguage } from './editor-session.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = process.argv[2] || path.join(root, 'apps/website/public/img');
const only = (process.env.ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
const wanted = (name) => !only.length || only.includes(name);
fs.mkdirSync(out, { recursive: true });

async function shot(page, name, width) {
  const png = path.join(out, `${name}.png`);
  await page.screenshot({ path: png });
  execFileSync('cwebp', ['-quiet', '-q', '84', '-resize', String(width), '0', png, '-o', path.join(out, `${name}.webp`)]);
  fs.rmSync(png);
  console.log(`${name}.webp`);
}

/** The worksheet about the water cycle, inserted task by task as an AI program does it. */
async function editor(lang) {
  const { default: sheets } = await import(path.join(root, `apps/website/examples/${lang}.mjs`));
  const sheet = sheets.find((s) => s.id === 'water-cycle');
  const s = await openSession({ title: `${sheet.file}.docx`, width: 1280, height: 800, lang, app: true });
  try {
    await s.plugin.locator('.tab[data-tab=ai]').click();
    await setLanguage(s, lang);
    await call(s, 'get_document_outline', {});
    const tasks = sheet.blocks.flatMap((b, i) => (b.type === 'task' ? [i] : []));
    const cuts = [0, ...tasks.slice(1), sheet.blocks.length];
    for (let i = 1; i < cuts.length; i++) {
      await call(s, 'insert_blocks', { position: 'end', theme: sheet.theme, lang, blocks: sheet.blocks.slice(cuts[i - 1], cuts[i]) });
    }
    await call(s, 'check_worksheet', {});
    await placeCursor(s, 0);
    await shot(s.page, `editor-${lang}`, 1800);
  } finally {
    await s.close();
  }
}

/** The app's window: its built UI (apps/desktop/.output/public) with the simulated backend. */
async function app() {
  const dist = path.join(root, 'apps/desktop/.output/public');
  if (!fs.existsSync(dist)) throw new Error('build the desktop UI first: pnpm --filter @worksheet-assistant/desktop generate');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
  for (const [name, link] of [['app-office', ''], ['app-ai', 'KI verbinden']]) {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: DSF, colorScheme: 'light' });
    await page.route('http://app.local/**', (route) => {
      const file = path.join(dist, decodeURIComponent(new URL(route.request().url()).pathname));
      const target = fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(dist, 'index.html');
      return route.fulfill({ contentType: types[path.extname(target)] || 'application/octet-stream', body: fs.readFileSync(target) });
    });
    await page.goto('http://app.local/?scenario=connected');
    await page.locator('aside').waitFor();
    if (link) await page.locator('aside a', { hasText: link }).first().click();
    await page.waitForTimeout(1500);
    await shot(page, name, 1800);
    await page.close();
  }
}

/** The top of the website without menu, word bank and buttons, in the size of a link preview. */
async function preview(lang) {
  const site = (process.env.WEBSITE || 'http://localhost:3000').replace(/\/$/, '');
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto(`${site}${lang === 'de' ? '/' : `/${lang}`}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `
    header, #word-bank, #word-bank ~ *, div:has(> #word-bank), .cover ~ * { display: none !important }
    .cover { height: 630px }
    .cover > div:last-child { max-width: none; height: 100%; padding: 0 64px 0 88px; column-gap: 56px; grid-template-columns: 630px 1fr; grid-template-rows: 1fr }
    .cover > .absolute { display: block }
    .cover h1 { font-size: 54px }
    .cover .label { margin-top: 40px }
    .cover .sentence { font-size: 31px; min-height: 0 }
    .cover .max-lg\\:order-last { display: none }
    .cover > div:last-child > :first-child { align-self: center }
  ` });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, `preview-${lang}.jpg`), type: 'jpeg', quality: 88 });
  await page.close();
  console.log(`preview-${lang}.jpg`);
}

try {
  if (wanted('app')) await app();
  if (wanted('preview')) for (const lang of ['de', 'en', 'fr', 'es', 'it', 'nl', 'pl']) await preview(lang);
  if (wanted('editor')) for (const lang of ['de', 'en']) await editor(lang);
} finally {
  await browser.close();
}
