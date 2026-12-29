#!/usr/bin/env node
/*
 * The example worksheets of the website (apps/website/public/examples/<language>/), made in the real Euro-Office
 * editor: the blocks of apps/website/examples/<language>.mjs are inserted over MCP, as an AI program does it, and the
 * document is saved. The PDF and the preview pictures come from the saved file, so the website shows exactly what
 * people download.
 *
 *   start the editor and the server as described in editor-session.mjs, then
 *   node dev/eurooffice/website-examples.mjs [de|en] …
 *
 * ONLY=fable,kit-tasks takes some of them. Needs pdftoppm (poppler) and cwebp.
 *
 *   <id>.docx, <id>.pdf            for downloading
 *   <id>-<page>.webp               page, 1240 px wide; <id>-<page>-s.webp: 620 px
 *   kit-<id>.webp, theme-<id>.webp page excerpts (examples/excerpts.mjs), cut down to their content
 *   app/content/example-files.json number of pages and file sizes, picture sizes of the excerpts
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { EDITOR_URL, browser, call, findPicture, openSession, setLanguage } from './editor-session.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '../../apps/website');
const DS_URL = process.env.DS_URL || 'http://localhost:8090';
const STORAGE_URL = process.env.STORAGE_URL || 'http://storage:8099'; // the storage as the Document Server sees it
const only = (process.env.ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
const languages = process.argv.length > 2 ? process.argv.slice(2) : ['de', 'en'];
const listFile = path.join(site, 'app/content/example-files.json');
const list = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-examples-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const WITH_ANSWERS = new Set(['cloze', 'multiple_choice', 'true_false', 'matching', 'crossword', 'word_search', 'class_diagram', 'structogram']);

/** The solution page: the tasks that have one right answer, with the answers filled in. */
function solutionPage(sheet) {
  if (!sheet.solution) return [];
  const blocks = [{ type: 'page_break' }, { type: 'title', text: `${sheet.solution}: ${sheet.blocks[0].text}` }];
  let task = null;
  for (const block of sheet.blocks) {
    if (block.type === 'task') task = block;
    else if (task && WITH_ANSWERS.has(block.type)) {
      blocks.push({ type: 'task', number: task.number, title: task.title }, { ...block, show_answers: true });
      task = null;
    }
  }
  return blocks;
}

/** Pictures are named by what to look for; the first hit is taken. */
async function withPictures(s, blocks) {
  const result = [];
  for (const block of blocks) {
    if (block.type === 'columns') result.push({ ...block, columns: await Promise.all(block.columns.map((c) => withPictures(s, c))) });
    else if (block.find) {
      const { find, source, ...rest } = block;
      result.push({ ...rest, image_id: await findPicture(s, find, source) });
    } else result.push(block);
  }
  return result;
}

/** Save the open document; returns the name of the saved file. Late callbacks of the session before have another key. */
async function save(s) {
  const saved = async () => (await (await fetch(new URL('/saved', EDITOR_URL))).json()).filter((f) => f.key === s.key);
  const before = (await saved()).length;
  await sleep(3000); // the editor sends its last changes to the server on its own
  await fetch(new URL('/forcesave', EDITOR_URL));
  for (let i = 0; i < 120; i++) {
    const now = await saved();
    if (now.length > before) return path.basename(now.at(-1).file);
    await sleep(250);
  }
  throw new Error('the document was not saved');
}

async function toPdf(name, target) {
  const res = await fetch(`${DS_URL}/converter`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ async: false, filetype: 'docx', outputtype: 'pdf', key: `${name}-${Date.now()}`.replace(/[^\w-]/g, '_'), url: `${STORAGE_URL}/saved/${name}` }),
  });
  const data = await res.json();
  if (!data.fileUrl) throw new Error(`PDF: ${JSON.stringify(data)}`);
  fs.writeFileSync(target, Buffer.from(await (await fetch(data.fileUrl)).arrayBuffer()));
}

function previews(pdf, dir, id) {
  for (const f of fs.readdirSync(dir)) if (f.startsWith(`${id}-`) && /-\d+(-s)?\.webp$/.test(f) && f.replace(/-\d+(-s)?\.webp$/, '') === id) fs.rmSync(path.join(dir, f));
  const base = path.join(tmp, id);
  execFileSync('pdftoppm', ['-r', '220', '-png', pdf, base]);
  const pages = fs.readdirSync(tmp).filter((f) => f.startsWith(`${id}-`)).sort();
  pages.forEach((f, i) => {
    const png = path.join(tmp, f);
    execFileSync('cwebp', ['-quiet', '-q', '82', '-resize', '1240', '0', png, '-o', path.join(dir, `${id}-${i + 1}.webp`)]);
    execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '620', '0', png, '-o', path.join(dir, `${id}-${i + 1}-s.webp`)]);
    fs.rmSync(png);
  });
  return pages.length;
}

/** The first page without its margins. */
function excerpt(pdf, target) {
  const base = path.join(tmp, 'excerpt');
  execFileSync('pdftoppm', ['-r', '220', '-f', '1', '-l', '1', '-singlefile', pdf, base]);
  const ppm = fs.readFileSync(`${base}.ppm`);
  const [header, w, h] = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(ppm.subarray(0, 40).toString('latin1'));
  const [W, H] = [Number(w), Number(h)];
  let [x0, y0, x1, y1] = [W, H, 0, 0];
  for (let y = 0, i = header.length; y < H; y++) {
    for (let x = 0; x < W; x++, i += 3) {
      if (ppm[i] > 244 && ppm[i + 1] > 244 && ppm[i + 2] > 244) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const pad = 44;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  const [cw, ch] = [Math.min(W, x1 + pad) - x0, Math.min(H, y1 + pad) - y0];
  const width = Math.min(1240, cw);
  execFileSync('cwebp', ['-quiet', '-q', '82', '-crop', x0, y0, cw, ch, '-resize', width, 0, `${base}.ppm`, '-o', target].map(String));
  return { width, height: Math.round((ch * width) / cw) };
}

/** Make the document in the editor and save it; returns the name of the saved file. */
async function make(sheet, language, title) {
  const s = await openSession({ title: `${title}.docx` });
  try {
    const lang = sheet.lang || language;
    await setLanguage(s, lang);
    const blocks = await withPictures(s, [...sheet.blocks, ...solutionPage(sheet)]);
    await call(s, 'setup_page', { theme: sheet.theme, lang, ...sheet.page });
    const r = await call(s, 'insert_blocks', { position: 'end', theme: sheet.theme, lang, blocks });
    if (r.warnings?.length) console.log('  warnings:', r.warnings);
    const check = await call(s, 'check_worksheet', sheet.check ?? {});
    if (sheet.file) for (const f of check.findings ?? check.issues ?? []) console.log('  check:', JSON.stringify(f).slice(0, 300));
    return await save(s);
  } finally {
    await s.close();
  }
}

try {
  const load = async (name) => (await import(pathToFileURL(path.join(site, 'examples', `${name}.mjs`)).href)).default;
  const excerpts = await load('excerpts');
  for (const language of languages) {
    const dir = path.join(site, 'public/examples', language);
    fs.mkdirSync(dir, { recursive: true });
    const files = (list[language] ??= {});
    for (const sheet of [...await load(language), ...excerpts[language]]) {
      if (only.length && !only.includes(sheet.id)) continue;
      console.log(`${language}/${sheet.id}`);
      const name = await make(sheet, language, sheet.file ?? sheet.id);
      if (!sheet.file) {
        const pdf = path.join(tmp, `${sheet.id}.pdf`);
        await toPdf(name, pdf);
        files[sheet.id] = excerpt(pdf, path.join(dir, `${sheet.id}.webp`));
        console.log(`  ${files[sheet.id].width}×${files[sheet.id].height}`);
        continue;
      }
      fs.copyFileSync(path.join(here, 'out', name), path.join(dir, `${sheet.id}.docx`));
      const pdf = path.join(dir, `${sheet.id}.pdf`);
      await toPdf(name, pdf);
      const pages = previews(pdf, dir, sheet.id);
      const size = (ext) => fs.statSync(path.join(dir, `${sheet.id}.${ext}`)).size;
      files[sheet.id] = { pages, docx: size('docx'), pdf: size('pdf') };
      console.log(`  ${pages} page(s), docx ${Math.round(size('docx') / 1024)} KB, pdf ${Math.round(size('pdf') / 1024)} KB`);
    }
  }
  fs.writeFileSync(listFile, JSON.stringify(list, null, 2) + '\n');
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
