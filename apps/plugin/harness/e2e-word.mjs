#!/usr/bin/env node
/*
 * End-to-end test of the panel in Microsoft Word: AI program -> server -> panel (word.html) -> simulated Word
 * (word-mock.js in place of Office.js). Prerequisites: see e2e-lib.mjs. When Euro-Office is installed, the finished
 * document is also opened with its converter.
 *
 *   pnpm e2e:word [<folder for the documents and screenshots>]
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { TOKEN, KEY, freePort, mcp, until, withHarness } from './e2e-lib.mjs';
import { zip } from './zip.mjs';

const { ALL_BLOCKS } = createRequire(import.meta.url)('../../../packages/shared/test/all-blocks.js');
const out = process.argv[2] && path.resolve(process.argv[2]);
if (out) fs.mkdirSync(out, { recursive: true });
const MOCK = fs.readFileSync(new URL('./word-mock.js', import.meta.url), 'utf8');
const CONVERTER = process.env.X2T_DIR || '/opt/euro-office/euro-office/converter';

const p = (text) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
const tbl = (text) => `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol w:w="4000"/></w:tblGrid><w:tr><w:tc>${p(text)}</w:tc></w:tr></w:tbl>`;
const EMPTY = '<w:p/>';
const control = (text) => `<w:sdt><w:sdtContent>${p(text)}</w:sdtContent></w:sdt>`;
const BOX = { type: 'box', variant: 'rule', title: 'Merke', text: 'Wasser verdunstet.' };
const ABC = 'X:1\nM:4/4\nL:1/4\nK:C clef=treble\nC D E F |]';

await withHarness(async ({ origin, browser, startServer }) => {
  /** The panel in the simulated Word; port = server of the app, none for the messages that need no server. */
  async function openWord(options = {}, port = 9) {
    const context = await browser.newContext({ viewport: { width: 380, height: 900 } });
    context.setDefaultTimeout(15000);
    if (options.clock) await context.clock.install();
    await context.addInitScript(([key, mock]) => {
      window.WORD_MOCK = mock;
      if (mock.ie) delete window.Promise;
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ language: 'auto' }));
    }, [KEY, options]);
    await context.route('https://officeapis.public.onecdn.static.microsoft/**', (route) => (options.silent ? undefined : options.offline
      ? route.abort() : route.fulfill({ contentType: 'text/javascript', body: MOCK })));
    await context.route(/\/worksheet-assistant\/local-config\.js/, (route) => route.fulfill({
      contentType: 'text/javascript', body: `window.WORKSHEET_LOCAL = ${JSON.stringify({ proxyUrl: `http://127.0.0.1:${port}`, token: TOKEN, companion: true })};`,
    }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${origin}/dist/worksheet-assistant/word.html`, { waitUntil: options.silent ? 'commit' : 'load' });
    return { context, page, errors };
  }

  async function connected(options) {
    const port = await freePort();
    await startServer(port, { AUTH_MODE: 'local' });
    const word = await openWord(options, port);
    await word.page.locator('#ai-state[data-state="connected"]').waitFor();
    const call = async (name, args = {}) => {
      const { result } = await mcp(port, name, args);
      const text = result.content.find((c) => c.type === 'text').text;
      if (result.isError) return { failed: true, text };
      try { return JSON.parse(text); } catch { return { text }; }
    };
    return {
      ...word, call,
      ok: async (name, args) => { const r = await call(name, args); assert.ok(!r.failed, `${name}: ${r.text}`); return r; },
      outline: () => word.page.evaluate(() => window.MusicEditor.getOutline()),
      list: () => word.page.evaluate(() => window.WordMock.list()),
      start: (xml) => word.page.evaluate((x) => window.WordMock.open(x), xml),
      mock: (name, ...args) => word.page.evaluate(([n, a]) => window.WordMock[n](...a), [name, args]),
    };
  }

  // ---- messages instead of an empty panel ----
  const messages = async () => {
    for (const [options, reason, text] of [
      [{ offline: true }, 'offline', /Internetverbindung/], [{ host: 'Excel' }, 'outside', /Microsoft Word/],
      [{ version: 1.1 }, 'old', /zu alt/], [{ version: 1.1, language: 'en-US' }, 'old', /too old/],
      [{ ie: true }, 'old'], [{ silent: true, clock: true }, 'offline'],
    ]) {
      const { context, page, errors } = await openWord(options);
      if (options.silent) {
        await page.waitForFunction(() => window.MusicEditor && document.querySelector('.tabs'));
        await page.clock.fastForward(21000);
      }
      const box = page.locator(`#word-problem[data-reason="${reason}"]`);
      await box.waitFor();
      const offline = reason === 'offline';
      if (!offline && !options.ie) { // else: the language of the browser
        assert.match(await box.textContent(), text);
        assert.equal(await page.evaluate(() => document.documentElement.lang), options.language ? 'en' : 'de');
      }
      assert.equal(await page.locator('.tabs').isVisible(), false);
      assert.equal(await box.locator('button').count(), offline ? 1 : 0);
      if (!options.ie) assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('ok - messages: no connection, no answer, outside of Word, Word too old');
  };

  // ---- every block type, with the different ways Word leaves empty paragraphs behind ----
  const allBlocks = (surplus, desktop, exportTail) => async () => {
    const name = `${surplus}${desktop ? '' : ', older Word'}`;
    const { context, page, errors, ok, call, list, outline, start, mock } = await connected({ surplus, desktop, exportTail });
    const blocks = ALL_BLOCKS.filter((b) => b.type !== 'picture'); // needs the internet
    // no tasks in it, so not a sheet with a design of its own (e2e-own-design.mjs)
    await start('<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Einstieg ins Thema</w:t></w:r></w:p>' + p('Rechne aus.') + EMPTY);
    const old = await list();
    const first = await ok('insert_blocks', { blocks, position: { after_heading: 'Einstieg ins Thema' }, theme: 'modern' });
    assert.equal(first.first_index, 1, JSON.stringify(first));
    let now = await list();
    assert.equal(now.length, old.length + first.count, `${name}: exactly the new elements were added`);
    assert.deepEqual([now[0], ...now.slice(1 + first.count)], old, `${name}: the old text is unchanged`);
    const read = await outline();
    assert.equal(read.elements.length, now.length);
    assert.equal(read.worksheet.theme, 'modern');
    assert.match((await ok('get_document_outline')).text, /Der Wasserkreislauf/);
    const kinds = JSON.stringify(read.elements);
    for (const k of ['"block":"box:rule"', '"task":{', '"graphic":{', '"heading_level":2', '"list_item":true']) assert.ok(kinds.includes(k), `${name}: ${k} is read back`);
    const all = await ok('get_elements', { from: first.first_index, to: first.last_index });
    assert.match(JSON.stringify(all), /Der Wasserkreislauf/);
    const check = await ok('check_worksheet', { grade: 3 });
    assert.equal(/"pages":\d/.test(JSON.stringify(check)), desktop, `${name}: ${JSON.stringify(check).slice(0, 300)}`);

    // a box in place of a box: two tables next to each other for a moment
    const box = read.elements.findIndex((e) => e.block === 'box:rule');
    now = await list();
    // (a box is a table with an empty paragraph after it)
    const replaced = await ok('replace_elements', { from: box, to: box + 1, blocks: [{ ...BOX, title: 'Neu' }] });
    assert.deepEqual([replaced.first_index, replaced.last_index], [box, box + 1]);
    let after = await list();
    assert.equal(after.length, now.length);
    assert.match(after[box], /Neu/);
    assert.deepEqual(after.filter((x, i) => i !== box), now.filter((x, i) => i !== box), `${name}: only the box changed`);
    await ok('delete_elements', { from: 1, to: 3 });
    assert.deepEqual(await list(), [after[0], ...after.slice(4)]);

    // staves: insert, read, change; the old picture is replaced in the text
    const staff = await ok('insert_staff', { abc: ABC, position: { after_paragraph_index: after.length - 5 } });
    after = await list();
    let o = await outline();
    const at = o.elements.map((e) => !!e.abc).lastIndexOf(true);
    assert.equal(o.elements[at].abc, ABC, JSON.stringify(staff));
    await ok('replace_staff', { index: at, abc: ABC.replace('C D E F', 'G A B c') });
    o = await outline();
    assert.match(o.elements[at].abc, /G A B c/);
    assert.equal((await list()).length, after.length);
    assert.equal((await call('replace_staff', { index: 0, abc: ABC })).failed, true, 'no staff there');

    const page1 = await ok('setup_page', { orientation: 'landscape', margins_cm: 2, columns: 2, header: { left: 'Schule', right: 'Klasse 3' }, page_numbers: true });
    const [body, header, footer] = await Promise.all(['body', 'header', 'footer'].map((x) => mock('xml', x)));
    assert.equal(/w:w="16838"/.test(body), desktop, `${name}: landscape`);
    if (desktop) assert.match(body, /w:num="2"/);
    else assert.match(JSON.stringify(page1), /Seite einrichten/, 'says what the user has to do');
    assert.match(header, /Schule/);
    assert.match(header, /w:tab /, 'the tab stops are kept');
    assert.match(footer, /NUMPAGES/);
    assert.match(footer, /w:tab /);

    // the finished document in a real office program
    const files = await page.evaluate(() => window.WordMock.files());
    if (out) { fs.writeFileSync(path.join(out, `word-${surplus}.docx`), zip(files)); await page.screenshot({ path: path.join(out, `word-${surplus}.png`) }); }
    if (fs.existsSync(path.join(CONVERTER, 'x2t'))) convert(zip(files), surplus);

    // ---- places ----
    const put = (position, blocks2 = [{ type: 'paragraph', text: 'neu' }]) => ok('insert_blocks', { position, blocks: blocks2 });
    await start(EMPTY);
    assert.equal((await put('cursor')).first_index, 0, 'an empty document is filled');
    assert.deepEqual((await list()).filter((x) => x !== 'p:'), ['p:neu']);
    // tables without the paragraph that the blocks bring along: Word would join them
    const raw = async (req) => {
      const res = await page.evaluate((x) => window.MusicEditor.run('build', { req: x }), { token: 't', elements: [{ t: 'table', rows: [{ cells: [{ content: [{ t: 'p', runs: [{ text: 'neu' }] }] }] }] }], ...req });
      assert.equal(res.ok, true, JSON.stringify(res));
      return res;
    };
    await start(p('A') + tbl('T'));
    await raw({ op: 'insert', position: { after_paragraph_index: 1 } });
    now = await list();
    assert.deepEqual(now, ['p:A', 'tbl:T', 'p:', 'tbl:neu', 'p:'], name);
    await start(tbl('T') + p('A') + tbl('U') + p('B'));
    await raw({ op: 'insert', position: 'start' });
    assert.deepEqual(await list(), ['tbl:neu', 'p:', 'tbl:T', 'p:A', 'tbl:U', 'p:B'], name);
    await raw({ op: 'delete', from: 3, to: 3 });
    assert.deepEqual(await list(), ['tbl:neu', 'p:', 'tbl:T', 'p:', 'tbl:U', 'p:B'], `${name}: only the text between two tables is deleted`);
    let done = await raw({ op: 'replace', from: 2, to: 2 });
    assert.deepEqual(await list(), ['tbl:neu', 'p:', 'tbl:neu', 'p:', 'tbl:U', 'p:B'], `${name}: a table in place of a table`);
    assert.deepEqual([done.first_index, done.last_index], [2, 2]);
    done = await raw({ op: 'replace', from: 3, to: 3 });
    assert.deepEqual(await list(), ['tbl:neu', 'p:', 'tbl:neu', 'p:', 'tbl:neu', 'p:', 'tbl:U', 'p:B'], `${name}: a table between two tables`);
    assert.deepEqual([done.first_index, done.last_index], [3, 5]);
    done = await raw({ op: 'replace', from: 7, to: 7 });
    assert.deepEqual((await list()).slice(6), ['tbl:U', 'p:', 'tbl:neu', 'p:'], `${name}: at the end of the document`);
    await start(p('A') + p('B') + p('C'));
    await mock('setCursor', 1);
    assert.equal((await outline()).cursor_index, 1);
    await put('cursor');
    assert.deepEqual(await list(), ['p:A', 'p:B', 'p:neu', 'p:C']);
    await put({ after_paragraph_index: 0 });
    assert.deepEqual(await list(), ['p:A', 'p:neu', 'p:B', 'p:neu', 'p:C']);
    // a paragraph with a line to write on: its copy next to it does not stay
    const line = '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="000000"/></w:pBdr></w:pPr></w:p>';
    await start(p('A') + line + line + p('B'));
    await put({ after_paragraph_index: 1 });
    assert.deepEqual(await list(), ['p:A', 'p:', 'p:neu', 'p:', 'p:B']);
    assert.equal(((await mock('xml')).match(/pBdr>/g) || []).length / 2, 2, `${name}: two lines as before`);
    // lines to write on are content, also when nothing else is inserted
    const lines = [{ type: 'lines', count: 4 }];
    const drawn = async () => ((await mock('xml')).match(/<w:pBdr>/g) || []).length;
    await start(p('A') + p('B'));
    await put({ after_paragraph_index: 0 }, lines);
    assert.deepEqual(await list(), ['p:A', 'p:', 'p:', 'p:', 'p:', 'p:', 'p:B']);
    assert.equal(await drawn(), 4, `${name}: four lines`);
    await start(p('A') + EMPTY + p('B'));
    await mock('setCursor', 1);
    await put('cursor', lines);
    assert.deepEqual(await list(), ['p:A', 'p:', 'p:', 'p:', 'p:', 'p:', 'p:B']);
    assert.equal(await drawn(), 4, `${name}: four lines in place of the empty paragraph`);
    // the empty paragraph with the cursor is filled; the next insertion follows
    await start(p('A') + EMPTY + p('B'));
    await mock('setCursor', 1);
    await put('cursor');
    await put('cursor', [{ type: 'paragraph', text: 'danach' }]);
    assert.deepEqual(await list(), ['p:A', 'p:neu', 'p:danach', 'p:B']);
    // unless the user has begun to write there: while the content is written, and before it is read again
    for (const sync of [4, 5]) {
      await start(p('A') + EMPTY + p('B'));
      await mock('setCursor', 1);
      await page.evaluate((n) => { let i = 0; window.WordMock.beforeSync(() => { if (++i === n) window.WordMock.typeAtCursor('getippt'); }); }, sync);
      const typed = await page.evaluate(() => window.MusicEditor.run('build', { req: { op: 'insert', position: 'cursor', token: 't', elements: [{ t: 'p', runs: [{ text: 'neu' }] }] } }));
      await page.evaluate(() => window.WordMock.beforeSync(null));
      assert.deepEqual((await list()).filter((x) => x !== 'p:'), ['p:A', 'p:neu', 'p:getippt', 'p:B'], `${name}: ${JSON.stringify(typed)}`);
    }
    // content controls: next to them, never into them
    await start(control('K1') + tbl('T') + control('K2') + control('K3') + p('B'));
    for (const [index, position] of [[0, 'start'], [3, { after_paragraph_index: 2 }], [5, { after_paragraph_index: 4 }]]) {
      assert.equal((await put(position)).first_index, index);
      assert.equal((await list())[index], 'p:neu');
    }
    assert.deepEqual(await list(), ['p:neu', 'sdt:K1', 'tbl:T', 'p:neu', 'sdt:K2', 'p:neu', 'sdt:K3', 'p:B'], name);
    assert.match((await call('replace_elements', { from: 0, to: 1, blocks: lines })).text, /content control/);
    assert.match((await call('delete_elements', { from: 4, to: 4 })).text, /content control/);
    assert.equal((await list()).length, 8, 'nothing was changed');
    // a section break
    await start(p('A') + '<w:p><w:pPr><w:sectPr/></w:pPr><w:r><w:t>Ende</w:t></w:r></w:p>' + p('B'));
    assert.match((await ok('get_document_outline')).text, /"Ende" \[SECTION BREAK/);
    assert.match(JSON.stringify(await ok('delete_elements', { from: 1, to: 1 })), /section break/);

    await start(p('A') + p('B') + p('C') + p('D') + p('E'));
    await mock('setCursorInHeader');
    assert.equal((await outline()).cursor_index, null, 'the cursor is in the header');
    await ok('delete_elements', { from: 0, to: 4 });
    assert.deepEqual(await list(), ['p:']);
    assert.equal((await call('delete_elements', { from: 5, to: 9 })).failed, true);

    assert.deepEqual(errors, []);
    await context.close();
    console.log(`ok - all blocks, places, page setup (empty paragraphs: ${name})`);
  };

  // ---- "Track Changes": what is deleted stays until the user accepts it ----
  const tracked = async () => {
    const { context, errors, ok, list, outline, start, mock } = await connected({ version: 1.4, tracking: 'TrackAll' });
    await start(p('A') + p('B') + tbl('T') + p('C') + EMPTY + p('D'));
    const text = [{ type: 'paragraph', text: 'neu' }];
    let r = await ok('replace_elements', { from: 1, to: 2, blocks: text });
    assert.deepEqual([r.first_index, r.last_index], [3, 3], JSON.stringify(r));
    assert.match(JSON.stringify(r), /Track Changes/);
    let o = (await outline()).elements;
    assert.deepEqual(o.map((e) => [e.text, !!e.deleted]), [['A', false], ['', true], ['', true], ['neu', false], ['C', false], ['', false], ['D', false]]);
    assert.match((await ok('get_document_outline')).text, /deleted, but the user has not accepted/);
    r = await ok('delete_elements', { from: 4, to: 4 });
    assert.match(JSON.stringify(r), /Track Changes/);
    await mock('setCursor', 5);
    r = await ok('insert_blocks', { position: 'cursor', blocks: text });
    assert.equal(r.first_index, 5);
    o = (await outline()).elements;
    assert.deepEqual(o.map((e) => [e.text, !!e.deleted]).slice(4), [['', true], ['neu', false], ['', false], ['D', false]]);
    assert.equal((await list())[1], 'p:B', 'the user can bring it back');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - changes are recorded');
  };

  // ---- the frame of a template: Word cannot write into it, and nothing lands below it by accident ----
  const frames = async () => {
    const { context, page, errors, ok, call, list, outline, start, mock } = await connected();
    const line = 'w:val="single" w:sz="8" w:color="336699"';
    const cell = (content, span) => `<w:tc><w:tcPr>${span ? `<w:gridSpan w:val="${span}"/>` : ''}</w:tcPr>${content}</w:tc>`;
    const template = `<w:tbl><w:tblPr><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((side) => `<w:${side} ${line}/>`).join('')}</w:tblBorders></w:tblPr>` +
      `<w:tblGrid>${'<w:gridCol w:w="3024"/>'.repeat(3)}</w:tblGrid><w:tr>${['Name:', 'Datum:', 'Deutsch'].map((t) => cell(p(t))).join('')}</w:tr><w:tr>${cell(EMPTY.repeat(40), 3)}</w:tr></w:tbl>`;
    await start(template + EMPTY + p('unten'));
    const before = await mock('xml');
    const read = await ok('get_document_outline');
    assert.match(read.text, /"Name: \| Datum: \| Deutsch"/);
    assert.match(read.text, /FRAME 1 \([^)]*EMPTY, cannot be filled in Word\)/);
    assert.match(read.text, /a frame for the content of each sheet, above it the line "Name: \| Datum: \| Deutsch"/);

    await page.evaluate(() => {
      window.drawn = 0;
      for (const name of ['renderPng', 'rasterizeSvg']) {
        const draw = window.MusicRenderer[name];
        window.MusicRenderer[name] = function (...args) { window.drawn++; return draw.apply(this, args); };
      }
    });
    const blocks = [{ type: 'name_line' }, { type: 'paragraph', text: 'neu' }, { type: 'staff', abc: ABC }];
    const refused = async (name, args, message) => {
      const r = await call(name, args);
      assert.equal(r.failed, true, `${name} ${JSON.stringify(args)}: ${JSON.stringify(r)}`);
      assert.match(r.text, message, `${name} ${JSON.stringify(args)}`);
    };
    const insert = /Nothing was inserted: in Microsoft Word this assistant cannot write into the frame .*\(frame: 0\)\. Only do the second when the user agrees\./;
    await refused('insert_blocks', { blocks, position: 'end' }, insert);
    for (const where of [{}, { position: 'cursor' }, { position: { after_paragraph_index: 2 } }, { position: { after_heading: 'unten' } }, { frame: 1 }, { frame: 'new' }]) {
      await refused('insert_blocks', { blocks, ...where }, insert);
      await refused('insert_staff', { abc: ABC, ...where }, insert);
    }
    await refused('insert_empty_staves', { clef: 'treble', count: 2 }, insert);
    const holds = /Nothing was changed: element 0 holds the frame of the teacher's template/;
    await refused('replace_elements', { from: 0, to: 1, blocks }, holds);
    await refused('delete_elements', { from: 0, to: 2 }, holds);
    await refused('delete_elements', { from: 0, to: 0, frame: 0 }, holds);
    const inside = /Nothing was changed: in Microsoft Word this assistant cannot read or edit single elements in the frame/;
    await refused('replace_elements', { from: 0, to: 0, frame: 1, blocks }, inside);
    await refused('replace_staff', { index: 0, frame: 1, abc: ABC }, inside);
    for (const name of ['get_elements', 'delete_elements']) await refused(name, { from: 1, to: 1, frame: 1 }, inside);
    // the last guard, when a request comes without the question before it
    const raw = (req) => page.evaluate((x) => window.MusicEditor.run('build', { req: x }), { token: 't', elements: [{ t: 'p', runs: [{ text: 'neu' }] }], ...req });
    assert.match((await raw({ op: 'insert', position: 'end' })).error, insert);
    assert.match((await raw({ op: 'delete', from: 0, to: 0 })).error, holds);
    assert.equal(await page.evaluate(() => window.drawn), 0, 'refused before anything was drawn');
    assert.equal(await mock('xml'), before, 'nothing was changed');

    // the user wants it below the frame
    const r = await ok('insert_blocks', { blocks, frame: 0, position: { after_paragraph_index: 0 } });
    assert.deepEqual([r.first_index, r.last_index, r.theme], [1, 2, 'document'], JSON.stringify(r));
    assert.match(JSON.stringify(r.warnings), /name_line left out/);
    assert.deepEqual(await list(), ['tbl:Name:', 'p:neu', 'p:', 'p:', 'p:unten']);
    const table = (xml) => xml.slice(0, xml.indexOf('</w:tbl>'));
    assert.equal(table(await mock('xml')), table(before), 'the template is unchanged');
    // what is outside can be changed like everywhere else
    await ok('replace_elements', { from: 1, to: 1, blocks: [{ type: 'paragraph', text: 'anders' }] });
    await ok('insert_staff', { abc: ABC, frame: 0, position: { after_paragraph_index: 1 } });
    await ok('delete_elements', { from: 3, to: 5, frame: 0 });
    assert.deepEqual(await list(), ['tbl:Name:', 'p:anders', 'p:', 'p:']);
    assert.deepEqual((await outline()).elements.map((e) => !!e.abc), [false, false, true, false]);
    // a person with the music tab: next to where the cursor is, as before
    await mock('setCursor', 0);
    await page.locator('.tab[data-tab=manual]').click();
    await page.locator('#m-abc').fill(ABC);
    await page.locator('#m-insert').click();
    await until(async () => (await outline()).elements.map((e) => !!e.abc).join() === 'false,true,false,true,false', 'the staff is below the frame');

    await start(p('A'));
    await refused('insert_blocks', { blocks, frame: 1 }, /This document has no frame\. Call again without/);
    await refused('get_elements', { from: 0, to: 0, frame: 1 }, /This document has no frame/);
    assert.deepEqual(await list(), ['p:A']);
    await ok('insert_blocks', { blocks: [{ type: 'paragraph', text: 'neu' }], frame: 0, position: 'end' });
    assert.deepEqual((await list()).slice(0, 2), ['p:A', 'p:neu']);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - the frame of a template');
  };

  // ---- a dialog is open in Word: nothing is done twice afterwards ----
  const blocked = async () => {
    const { context, page, errors } = await openWord({ clock: true });
    const list = () => page.evaluate(() => window.WordMock.list());
    await page.waitForFunction(() => document.documentElement.classList.contains('word'));
    /** Starts an insertion and keeps its answer in window.answers. */
    const insert = (text) => page.evaluate((t) => {
      window.answers = window.answers || {};
      window.MusicEditor.run('build', { req: { op: 'insert', position: 'end', token: 't', elements: [{ t: 'p', runs: [{ text: t }] }] } }).then((r) => { window.answers[t] = r; });
    }, text);
    const answer = async (text) => { await page.waitForFunction((t) => window.answers[t], text); return page.evaluate((t) => window.answers[t], text); };
    const dialog = (open) => page.evaluate((o) => window.WordMock.dialog(o), open);

    await page.evaluate((x) => window.WordMock.open(x), p('A'));
    await dialog(true);
    await insert('eins');
    await insert('zwei');
    await page.clock.fastForward(61000);
    for (const [text, message] of [['eins', /may have been made after all/], ['zwei', /Nothing was changed/]]) {
      const r = await answer(text);
      assert.deepEqual([r.ok, r.fatal], [false, true]);
      assert.match(r.error, message);
    }
    await insert('drei');
    await dialog(false);
    assert.equal((await answer('drei')).ok, true);
    assert.deepEqual((await list()).filter((x) => x !== 'p:'), ['p:A', 'p:drei'], 'the insertions that were given up are not made later');

    // the dialog opens just before the text is written: Word writes it afterwards, but nothing else
    await page.evaluate(() => { let i = 0; window.WordMock.beforeSync(() => { if (++i === 3) window.WordMock.dialog(true); }); });
    await insert('vier');
    await page.waitForTimeout(300);
    await page.clock.fastForward(61000);
    assert.match((await answer('vier')).error, /may have been made after all/);
    await page.evaluate(() => { window.WordMock.beforeSync(null); window.WordMock.dialog(false); });
    await insert('fünf');
    assert.equal((await answer('fünf')).ok, true);
    assert.deepEqual((await list()).filter((x) => x !== 'p:'), ['p:A', 'p:drei', 'p:vier', 'p:fünf']);

    // the question whether something can be inserted: no answer is not a yes
    await dialog(true);
    await page.evaluate(() => { window.MusicEditor.run('docInfo', { req: { op: 'insert' } }).then((r) => { window.answers.info = r; }); });
    await page.clock.fastForward(61000);
    assert.match((await answer('info')).error, /Word did not answer/);
    await dialog(false);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - an open dialog');
  };

  // ---- the user and the panel itself ----
  const people = async () => {
    const { context, page, errors, ok, call, list, outline, start } = await connected({ theme: { bodyBackgroundColor: '#262626', bodyForegroundColor: '#FFFFFF', controlBackgroundColor: '#404040' } });
    assert.equal(await page.evaluate(() => window.Asc.plugin.info.documentTitle), 'Mein Arbeitsblatt.docx');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), true, 'dark like Word');
    await page.locator('.tab[data-tab=settings]').click();
    await page.locator('#s-advanced summary').click();
    assert.equal(await page.locator('#s-method').isVisible(), false, 'only Euro-Office has ways to insert');

    // someone types further up while the assistant works: nothing wrong is deleted
    for (const [length, note] of [[5, false], [6, true]]) { // before the old text is deleted; before the document is read again
      await start(p('A') + p('B') + p('C') + p('D'));
      await page.evaluate((n) => {
        let typed = false;
        window.WordMock.beforeSync(() => { if (!typed && window.WordMock.list().length === n) { typed = true; window.WordMock.addParagraph(0, 'getippt'); } });
      }, length);
      const r = await call('replace_elements', { from: 1, to: 1, blocks: [{ type: 'paragraph', text: 'neu' }] });
      assert.deepEqual((await list()).filter((x) => x !== 'p:'), ['p:getippt', 'p:A', 'p:neu', 'p:C', 'p:D'], JSON.stringify(r));
      assert.equal(/changed at the same time/.test(JSON.stringify(r)), note);
      await page.evaluate(() => window.WordMock.beforeSync(null));
    }

    // music without an AI: insert, change the selected staff
    await start(p('A'));
    await page.locator('.tab[data-tab=manual]').click();
    await page.evaluate(() => window.MusicEditor.getSelectedStaff()).then((s) => assert.equal(s.found, false));
    await ok('insert_staff', { abc: ABC, position: { after_paragraph_index: 0 }, width_cm: 10 });
    const index = (await outline()).elements.findIndex((e) => e.abc);
    await page.evaluate((i) => window.WordMock.selectPicture(i), index);
    const selected = await page.evaluate(() => window.MusicEditor.getSelectedStaff());
    assert.equal(selected.abc, ABC);
    assert.ok(Math.abs(selected.width_mm - 100) < 1, `width ${selected.width_mm}`);
    assert.equal((await outline()).elements[index].selected, true);
    // with the buttons of the music tab
    await page.locator('#m-load').click();
    await until(async () => (await page.locator('#m-abc').inputValue()) === ABC, 'the staff is loaded into the tab');
    await page.locator('#m-abc').fill(ABC.replace('C D E F', 'G A B c'));
    await page.locator('#m-width').fill('5');
    await page.locator('#m-replace').click();
    await until(async () => /G A B c/.test((await page.evaluate(() => window.MusicEditor.getSelectedStaff())).abc || ''), 'the staff is replaced');
    const small = await page.evaluate(() => window.MusicEditor.getSelectedStaff());
    assert.ok(Math.abs(small.width_mm - 50) < 1, `width ${small.width_mm}`);
    await page.locator('#m-insert').click();
    await until(async () => (await outline()).elements.filter((e) => e.abc).length === 2, 'a second staff is inserted');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - typing meanwhile, title, dark design, selected staff');
  };

  function convert(docx, name) {
    const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'worksheet-word-'));
    try {
      const fonts = path.join(process.env.HOME || '', '.local/share/euro-office/desktopeditors/data/fonts');
      const from = path.join(dir, 'in.docx');
      const pdf = path.join(dir, 'out.pdf');
      fs.writeFileSync(from, docx);
      fs.mkdirSync(path.join(dir, 'tmp'));
      const fontDir = fs.existsSync(fonts) ? fonts : CONVERTER;
      fs.writeFileSync(path.join(dir, 'p.xml'), '<?xml version="1.0" encoding="utf-8"?><TaskQueueDataConvert>' +
        `<m_sFileFrom>${from}</m_sFileFrom><m_sFileTo>${pdf}</m_sFileTo><m_nFormatTo>513</m_nFormatTo><m_sFontDir>${fontDir}</m_sFontDir>` +
        `<m_sAllFontsPath>${fontDir}/AllFonts.js</m_sAllFontsPath><m_sTempDir>${path.join(dir, 'tmp')}</m_sTempDir></TaskQueueDataConvert>`);
      execFileSync(path.join(CONVERTER, 'x2t'), [path.join(dir, 'p.xml')], { env: { ...process.env, LD_LIBRARY_PATH: CONVERTER }, stdio: 'pipe' });
      assert.ok(fs.statSync(pdf).size > 20000, 'the document has content');
      if (out) fs.copyFileSync(pdf, path.join(out, `word-${name}.pdf`));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }

  const results = await Promise.allSettled([messages(), allBlocks('one', true, false)(), allBlocks('two', true, true)(), allBlocks('none', false, false)(), allBlocks('before', true, false)(), tracked(), frames(), blocked(), people()]);
  const failed = results.filter((r) => r.status === 'rejected');
  for (const f of failed) console.error(f.reason);
  assert.equal(failed.length, 0, `${failed.length} part(s) failed`);
});
