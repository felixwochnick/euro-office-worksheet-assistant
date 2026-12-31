#!/usr/bin/env node
/*
 * End-to-end test of writing into the frames of a teacher's template (docs/superpowers/specs/2026-12-31-write-into-frames-design.md):
 * AI program -> server -> panel -> simulated Euro-Office (mock-editor.js) with a simple layout. Prerequisites: see e2e-lib.mjs.
 *
 *   pnpm e2e:frames [<screenshot-prefix>]
 */
import assert from 'node:assert/strict';
import { TOKEN, freePort, mcp, withHarness } from './e2e-lib.mjs';

const shot = process.argv[2];
const ABC = (notes) => `X:1\nM:4/4\nL:1/4\nK:C clef=treble\n${notes} |]`;
const TOP_LINE = ['Name:', 'Datum:', 'HSU'];
const TOPICS = ['Igel', 'Fuchs', 'Dachs', 'Biber', 'Luchs', 'Marder', 'Otter', 'Wolf'];
/** A sheet about something, starting with task 1. */
const sheet = (topic) => [
  { type: 'heading', text: topic, level: 1 }, { type: 'task', instruction: `Lies den Text ${topic}.` }, { type: 'lines', count: 4 },
  { type: 'task', instruction: `Male ein Bild ${topic}.` },
];
const tasks = (count, name) => Array.from({ length: count }, (_, i) => [{ type: 'task', number: String(i + 3), instruction: `${name} ${i + 3}.` }, { type: 'lines', count: 5 }]).flat();

/** Runs in the page: opens one of the documents. */
function openTemplate(kind) {
  const M = window.HarnessMock;
  const twips = (mm) => Math.round(mm / 25.4 * 1440);
  const text = (t) => M.para(t, 'Normal');
  const blank = (n) => Array.from({ length: n }, () => text(''));
  const row = (heightMm, ...cells) => Object.assign(cells, heightMm ? { height: twips(heightMm) } : {});
  const cell = (widthMm, ...paras) => ({ width: twips(widthMm), paras });
  const table = (...rows) => Object.assign(M.table([]), { rows });
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const holding = (drawing, t = '') => Object.assign(text(t), { drawings: [drawing] });
  const topLine = () => row(14, cell(80, text('Name:')), cell(60, text('Datum:')), cell(53, holding({ src: png, wMm: 10, hMm: 10, wrap: 'inFront', descr: 'Globus' }, 'HSU')));
  const shape = (wMm, hMm, more) => ({ shape: true, wMm, hMm, wrap: 'inFront', ...more });
  const documents = {
    template: () => [table(topLine(), row(0, cell(193, ...blank(56)))), text('')],
    // the teacher has written something into the frame
    written: () => [table(topLine(), row(0, cell(193, text('Wochenplan'), ...blank(55)))), text('')],
    // a line below a smaller frame, on the same page
    below: () => [table(topLine(), row(0, cell(193, ...blank(48)))), text('Viel Erfolg!'), text('')],
    apart: () => [table(topLine()), text(''), table(row(240, cell(193, text('')))), text('')],
    box: () => [text('Name: ________ Datum: ________'), holding(shape(180, 240, { paras: [text('')] })), text('')],
    shape: () => [text('Name: ________ Datum: ________'), holding(shape(180, 240, { paras: null })), text('')],
    // --- no frames ---
    timetable: () => [text('Stundenplan'), table(...[1, 2].map(() => row(110, ...[1, 2, 3, 4, 5].map(() => cell(38, ...blank(6)))))), text('')],
    long: () => [table(row(0, cell(193, text('Der Igel frisst Käfer. '.repeat(150))))), text('')],
    borderless: () => [Object.assign(table(row(200, cell(193, ...blank(10)))), { borders: { Top: 'none', Left: 'none', Bottom: 'none', Right: 'none' } }), text('')],
    small: () => [text('Der Igel'), holding(shape(60, 40, { paras: [text('Tipp')] })), text('')],
    border: () => [holding(shape(190, 270, { paras: null, behindDoc: true })), text('')],
    unframed: () => [text('Lesetext'), holding(shape(180, 150, { paras: [text('Es war einmal ein Igel.')], outline: false })), text('')],
    // the room for the answer of a task, in a worksheet of the teacher
    answer: () => [text('Mathe'), text('Aufgabe 1: Rechne.'), text('Aufgabe 2: Zeichne ein Haus.'), table(row(105, cell(193, text('')))), text('Aufgabe 3: Schreibe.'), text('')],
    // sheets that follow each other without a page break
    flowing: () => ['Igel', 'Fuchs', 'Dachs'].flatMap((t) => [table(topLine(), row(0, cell(193, text(t), ...blank(53)))), text('')]),
    topic: () => [text('Name: ____ Thema: Der Igel Datum: ____'), table(row(200, cell(193, text('')))), text('')],
    plain: () => [text('Der Igel'), text('')],
  };
  M.openDocument({ elements: documents[kind](), margins: [1417, 426, 1417, 568], layout: true });
}

/** Runs in the page: everything that is in the document (pictures without their data). */
function readDocument() {
  const M = window.HarnessMock;
  const all = (el) => (el.type === 'table'
    ? { rows: el.rows.map((r) => ({ height: r.height ?? null, cells: r.map((c) => ({ ...c, paras: c.paras.map(all) })) })), description: el.description }
    : { ...el, id: undefined, drawings: el.drawings.map((d) => ({ ...d, src: undefined, paras: d.paras && d.paras.map(all) })) });
  return JSON.parse(JSON.stringify({ elements: M.state.elements.map(all), props: M.state.props, pages: M.pages() }));
}

// --- the document as readDocument returns it ---
const textOf = (el) => (el.rows ? el.rows.flatMap((r) => r.cells.flatMap((c) => c.paras.map(textOf))).join(' ') : el.text);
const isBlank = (el) => !el.rows && !el.text.trim() && !el.drawings.length && !el.line;
const isTiny = (el) => isBlank(el) && el.pr?.SetSpacingLine === 20 && el.pr.lineRule === 'exact' && el.pr.SetFontSize === 2;
const isBreak = (el) => isTiny(el) && el.pr.SetPageBreakBefore === true;
/** Frames of the templates with a table: { index, row, cell }. */
const cellFrames = (doc) => doc.elements.flatMap((el, index) => (el.rows && !el.description && el.rows.at(-1).cells.length === 1 ? [{ index, head: el.rows.slice(0, -1), row: el.rows.at(-1), cell: el.rows.at(-1).cells[0] }] : []));
const written = (frame) => frame.cell.paras.map(textOf).filter((t) => t.trim());

await withHarness(async ({ startServer, open }) => {
  /** The panel with a server of its own, connected to an AI program. */
  async function connect() {
    const port = await freePort();
    await startServer(port, { AUTH_MODE: 'local' });
    const settings = { proxyUrl: `http://127.0.0.1:${port}`, token: TOKEN };
    const { page, frame, errors, context } = await open({ ...settings, autoInsert: true }, { ...settings, companion: true });
    const connected = () => frame.locator('#ai-state[data-state="connected"]').waitFor();
    await connected();
    let used = false;
    const call = async (name, args = {}) => {
      const { result } = await mcp(port, name, args);
      const text = result.content.find((c) => c.type === 'text').text;
      let data = {};
      try { data = JSON.parse(text); } catch { /* the outline is text */ }
      return { ...data, failed: !!result.isError, text };
    };
    const ok = async (name, args) => { const r = await call(name, args); assert.ok(!r.failed, `${name} ${JSON.stringify(args)}: ${r.text}`); return r; };
    const read = () => page.evaluate(readDocument);
    return {
      page, panel: frame, call, ok, read,
      /** Another document, with a new panel, which knows nothing about the one before. */
      start: async (kind) => {
        if (used) { await page.reload(); await connected(); }
        used = true;
        await page.evaluate(openTemplate, kind);
      },
      outline: async () => (await ok('get_document_outline')).text,
      /** The tool refuses with this message, and nothing in the document is different. */
      refused: async (name, args, message) => {
        const before = await read();
        const r = await call(name, args);
        assert.ok(r.failed, `${name} ${JSON.stringify(args)} is refused: ${r.text}`);
        assert.match(r.error, message);
        assert.deepEqual(await read(), before, `${name} ${JSON.stringify(args)} changes nothing`);
      },
      /** Issues of check_worksheet with these codes. */
      issues: async (...codes) => { const r = await ok('check_worksheet'); return r.issues.filter((x) => codes.includes(x.code)); },
      screenshot: async (name) => { if (shot) await page.locator('#mock-doc').screenshot({ path: `${shot}-${name}.png` }); },
      finish: async () => { assert.deepEqual(errors, []); await context.close(); },
    };
  }

  /** The template of the teacher: 1) the empty frame, 2) further sheets, 3) too much content. */
  async function templateOfTheTeacher() {
    const { start, ok, read, outline, issues, screenshot, finish } = await connect();
    await start('template');
    const before = await read();
    assert.equal(before.pages, 2, 'as in the real editor: the empty paragraph below the table is on a page of its own');

    // --- 1) the empty frame ---
    const seen = await outline();
    assert.match(seen, /FRAME 1 \(17\d × 26\d mm, EMPTY\)/);
    assert.doesNotMatch(seen, /FRAME 2/);
    assert.match(seen, /OWN DESIGN: .*a frame for the content of each sheet.*Name: \| Datum: \| HSU/s);
    const first = await ok('insert_blocks', { position: 'end', theme: 'modern', blocks: [{ type: 'name_line' }, ...sheet(TOPICS[0])] });
    assert.deepEqual([first.frame, first.frames, first.first_index, first.overflow], [1, 1, 0, undefined]);
    assert.ok(first.free_mm > 100 && first.free_mm < 240, `free: ${first.free_mm}`);
    assert.match(first.warnings.join(), /name_line left out/);
    let doc = await read();
    assert.equal(doc.elements.length, 2, 'nothing below the table');
    assert.deepEqual(doc.elements[0].rows[0], before.elements[0].rows[0], 'the top line and the globe stay');
    assert.equal(doc.elements[0].rows[0].cells[2].paras[0].drawings[0].descr, 'Globus');
    let [frame] = cellFrames(doc);
    assert.deepEqual(written(frame), ['Igel', '\tLies den Text Igel.', '\tMale ein Bild Igel.']);
    assert.ok(frame.cell.paras.length < 12, `the 56 empty paragraphs are gone: ${frame.cell.paras.length}`);
    const height = frame.row.height / 1440 * 25.4;
    assert.ok(height > 255 && height < 265, `the row keeps the height it had: ${height}`);
    for (const side of ['left', 'right']) assert.equal(Math.round(frame.cell.paddings?.[side] * 10), 90, `9 mm ${side}`);
    assert.ok(isTiny(doc.elements[1]) && !isBreak(doc.elements[1]), 'the last empty paragraph takes no room');
    assert.equal(doc.pages, 1);
    assert.match(await outline(), /FRAME 1 \(17\d × 26\d mm, \d+ mm free\):/);

    // --- 2) seven more ---
    for (const [i, topic] of TOPICS.slice(1).entries()) {
      const added = await ok('insert_blocks', { frame: 'new', blocks: sheet(topic) });
      assert.deepEqual([added.frame, added.frames, added.warnings], [i + 2, i + 2, undefined], added.text);
    }
    doc = await read();
    assert.equal(doc.pages, 8);
    const frames = cellFrames(doc);
    assert.equal(doc.elements.length, 16, 'eight sheets, seven page breaks, the last paragraph');
    assert.deepEqual(frames.map((f) => f.index), [0, 2, 4, 6, 8, 10, 12, 14]);
    doc.elements.forEach((el, i) => { if (i % 2) assert.equal(isBreak(el), i < 15, `element ${i}`); });
    assert.ok(isTiny(doc.elements[15]));
    frames.forEach((f, i) => {
      assert.deepEqual(f.head, before.elements[0].rows.slice(0, 1), `sheet ${i + 1}: the same top line`);
      assert.deepEqual(written(f), [TOPICS[i], `\tLies den Text ${TOPICS[i]}.`, `\tMale ein Bild ${TOPICS[i]}.`], `sheet ${i + 1}: only its own content`);
      assert.deepEqual([f.row.height, f.cell.paddings], [frames[0].row.height, frames[0].cell.paddings], `sheet ${i + 1}: the same frame`);
    });
    const checked = await ok('check_worksheet');
    assert.deepEqual([checked.stats.sheets, checked.stats.tasks, checked.stats.pages], [8, 16, 8]);
    assert.deepEqual(checked.issues.filter((x) => /^(task_numbering|frame_\w+|outside_frame|too_wide)$/.test(x.code)), []);
    await screenshot('eight-sheets');
    console.log('ok - the template of the teacher: eight sheets, one on each page');

    // --- 3) too much ---
    const more = await ok('insert_blocks', { frame: 1, position: 'end', blocks: tasks(6, 'Rechne') });
    assert.ok(more.free_mm < -20, `free: ${more.free_mm}`);
    const [, from] = more.overflow.match(/^TOO MUCH: the content is \d+ mm higher than frame 1, element (\d+) of the frame and what follows do not fit/);
    assert.deepEqual((await issues('frame_overflow')).map((x) => [x.severity, x.frame]), [['error', 1]]);
    [frame] = cellFrames(await read());
    assert.equal(frame.cell.paras.length, more.last_index + 1);
    // From the task before that element on, everything goes to a new sheet.
    const move = frame.cell.paras.findLastIndex((p, i) => i <= Number(from) && /Rechne/.test(p.text));
    const number = Number(/\d/.exec(frame.cell.paras[move]?.text));
    assert.ok(number > 3 && number < 8, `the first tasks fit, the last do not: ${number}`);
    const { total_elements: total } = await ok('get_elements', { frame: 1, from: 0 });
    const less = await ok('delete_elements', { frame: 1, from: move, to: total - 1 });
    assert.ok(less.frame === 1 && less.free_mm >= 0 && !less.overflow, less.text);
    const moved = await ok('insert_blocks', { frame: 'new', after_frame: 1, blocks: tasks(6, 'Rechne').slice((number - 3) * 2) });
    assert.deepEqual([moved.frame, moved.frames, moved.overflow], [2, 9, undefined]);
    doc = await read();
    const now = cellFrames(doc);
    assert.equal(doc.pages, 9);
    assert.deepEqual(now.map((f) => written(f)[0]), ['Igel', `\tRechne ${number}.`, ...TOPICS.slice(1)], 'the new sheet follows the first one');
    assert.deepEqual([written(now[0]).at(-1), written(now[1]).at(-1)], [`\tRechne ${number - 1}.`, '\tRechne 8.']);
    assert.ok(isBreak(doc.elements[1]) && isBreak(doc.elements[3]));
    assert.deepEqual(now[1].head, before.elements[0].rows.slice(0, 1));
    assert.deepEqual(await issues('frame_overflow', 'frame_empty'), []);
    await finish();
    console.log('ok - too much content is reported and goes to a new sheet after the first one');
  }

  /** 4) editing in a frame, 5) refusals, 8) the cursor */
  async function editing() {
    const { page, panel, start, ok, read, outline, refused, issues, finish } = await connect();
    await start('template');
    await refused('delete_elements', { frame: 0, from: 0, to: 0 }, /element 0 holds frame 1 .*last sheet of the template cannot be deleted/);
    await refused('delete_elements', { frame: 1, from: 0, to: 0 }, /Frame 1 is empty/);
    // numbers without "frame" may mean both, also when there is only one empty frame
    const [blocks, whichNumbers] = [[{ type: 'task', instruction: 'Neu.' }], /elements in each of them are counted from 0. Pass frame/];
    await refused('insert_blocks', { position: { after_paragraph_index: 0 }, blocks }, whichNumbers);
    await refused('replace_elements', { from: 1, to: 1, blocks }, whichNumbers);
    for (const topic of TOPICS.slice(0, 3)) await ok('insert_blocks', { frame: topic === 'Igel' ? 1 : 'new', blocks: sheet(topic) });
    const before = await read();
    /** Content of frame 2; everything else must be as it was. */
    const second = async () => {
      const doc = await read();
      const [index] = [cellFrames(before)[1].index];
      const rest = (d) => d.elements.map((el, i) => (i === index ? el.rows.slice(0, -1) : el));
      assert.deepEqual(rest(doc), rest(before), 'only frame 2 changes');
      return cellFrames(doc)[1];
    };

    // --- 4) editing in frame 2 ---
    const elements = async () => (await ok('get_elements', { frame: 2, from: 0, to: 60 })).elements;
    let inside = await elements();
    assert.deepEqual(inside.map((e) => e.text).filter((t) => t?.trim()), written(cellFrames(before)[1]));
    assert.deepEqual(inside.map((e) => e.index), inside.map((_, i) => i), 'numbered from 0');
    assert.equal(inside[1].task.number, '1');
    const replaced = await ok('replace_elements', { frame: 2, from: 1, to: 1, blocks: [{ type: 'task', number: '1', instruction: 'Rechne \\(3 \\cdot 4\\).' }] });
    assert.deepEqual([replaced.frame, replaced.first_index, replaced.last_index], [2, 1, 1]);
    assert.deepEqual(written(await second()), ['Fuchs', '\tRechne ⟨3 \\cdot 4⟩.', '\tMale ein Bild Fuchs.']);
    await ok('insert_blocks', { frame: 2, position: { after_heading: 'Aufgabe 1' }, blocks: [{ type: 'paragraph', text: 'Schreibe mit Tinte.' }] });
    assert.deepEqual(written(await second()), ['Fuchs', '\tRechne ⟨3 \\cdot 4⟩.', 'Schreibe mit Tinte.', '\tMale ein Bild Fuchs.']);
    inside = await elements();
    const picture = inside.find((e) => /Male/.test(e.text)).index;
    const lines = inside.filter((e) => e.line).map((e) => e.index);
    assert.equal(lines.length, 4);
    const deleted = await ok('delete_elements', { frame: 2, from: lines[0], to: picture });
    assert.deepEqual([deleted.frame, deleted.frames, deleted.removed_count], [2, 3, picture - lines[0] + 1]);
    let content = await second();
    assert.deepEqual(written(content), ['Fuchs', '\tRechne ⟨3 \\cdot 4⟩.', 'Schreibe mit Tinte.']);
    assert.equal(content.cell.paras.length, 3);

    // staves
    await ok('insert_staff', { frame: 2, position: { after_paragraph_index: 0 }, abc: ABC('C D E F') });
    await ok('insert_empty_staves', { frame: 2, position: 'end', clef: 'treble', count: 1 });
    const stavesOf = (f) => f.cell.paras.map((p) => p.drawings.map((d) => d.descr).find((t) => /^X:/.test(t || ''))?.split('\n').at(-1));
    content = await second();
    assert.deepEqual(stavesOf(content).slice(0, 4), [undefined, 'C D E F |]', undefined, undefined]);
    assert.equal(content.cell.paras.length, 5);
    const exchanged = await ok('replace_staff', { frame: 2, index: 1, abc: ABC('G A B c') });
    assert.deepEqual([exchanged.replaced, /C D E F/.test(exchanged.previous_abc)], [true, true]);
    content = await second();
    assert.equal(stavesOf(content)[1], 'G A B c |]');
    assert.equal(content.cell.paras[1].drawings.length, 1, 'the old staff is gone');
    assert.match(await outline(), /FRAME 2[^]*\[1\][^\n]*STAFF 1[^]*FRAME 3/);
    assert.deepEqual(await issues('frame_overflow', 'frame_empty', 'outside_frame'), []);
    console.log('ok - reading, replacing, deleting, staves and formulas in a frame');

    // --- 5) refused, nothing changes ---
    const howTo = /there are frames 1 to 3/;
    await refused('insert_blocks', { frame: 2, position: 'end', blocks: [{ type: 'page_break' }, ...blocks] }, /page_break would tear the frame apart/);
    await refused('insert_blocks', { position: 'end', blocks }, howTo);
    await refused('insert_blocks', { position: 'start', blocks }, howTo);
    await refused('insert_blocks', { position: { after_paragraph_index: 1 }, blocks }, whichNumbers);
    await refused('insert_blocks', { position: { after_heading: 'Aufgabe 1' }, blocks }, /"Aufgabe 1" is in the frames 1, 2, 3/);
    await refused('insert_staff', { position: 'cursor', abc: ABC('C D E F') }, howTo); // below the table
    await refused('replace_elements', { from: 1, to: 1, blocks }, whichNumbers);
    await refused('delete_elements', { from: 0, to: 4 }, whichNumbers);
    for (const frame of [9, 4]) {
      await refused('insert_blocks', { frame, blocks }, new RegExp(`no frame ${frame}.*frames 1 to 3`));
      await refused('replace_elements', { frame, from: 0, to: 0, blocks }, new RegExp(`no frame ${frame}`));
      await refused('delete_elements', { frame, from: 0, to: 0 }, new RegExp(`no frame ${frame}`));
      await refused('get_elements', { frame, from: 0 }, new RegExp(`no frame ${frame}`));
    }
    await refused('insert_blocks', { frame: 'new', after_frame: 9, blocks }, /no frame 9/);
    await refused('replace_elements', { frame: 0, from: 2, to: 2, blocks }, /element 2 holds frame 2 .*pass frame: 2/);
    await refused('delete_elements', { frame: 0, from: 0, to: 5 }, /last sheet of the template cannot be deleted/);
    await refused('replace_elements', { frame: 2, from: 3, to: 30, blocks }, /out of range .*in frame 2/);
    await refused('replace_staff', { frame: 2, index: 0, abc: ABC('C D E F') }, /contains no staff/);
    // what is clear without "frame"
    await ok('insert_blocks', { position: { after_heading: 'Dachs' }, blocks: [{ type: 'paragraph', text: 'Nur hier.' }] });
    assert.deepEqual(written(cellFrames(await read())[2]).slice(0, 2), ['Dachs', 'Nur hier.']);
    console.log('ok - refusals change nothing');

    // --- 8) the cursor ---
    /** The user clicks into element `index` of the frame in element `table`. */
    const click = (table, index) => page.evaluate(([t, i]) => { const M = window.HarnessMock; M.cursorIn(M.state.elements[t].rows.at(-1)[0], i); }, [table, index]);
    await click(4, 1);
    assert.match(await outline(), /cursor in FRAME 3, element 1[^]*FRAME 3[^]*\[1\] "Nur hier\."[^\n]*<-- CURSOR/);
    await refused('replace_elements', { from: 1, to: 1, blocks }, whichNumbers); // the cursor does not make it clear
    await refused('delete_elements', { from: 1, to: 1 }, whichNumbers);
    await refused('insert_blocks', { position: { after_paragraph_index: 1 }, blocks }, whichNumbers);
    const atCursor = await ok('insert_blocks', { position: 'cursor', blocks: [{ type: 'paragraph', text: 'Beim Cursor.' }] });
    assert.deepEqual([atCursor.frame, atCursor.first_index], [3, 2]);
    await click(0, 0);
    const staff = await ok('insert_staff', { position: 'cursor', abc: ABC('E F G A') });
    assert.equal(staff.frame, 1);
    const frames = cellFrames(await read());
    assert.deepEqual(written(frames[2]).slice(0, 3), ['Dachs', 'Nur hier.', 'Beim Cursor.']);
    assert.equal(stavesOf(frames[0])[1], 'E F G A |]');
    // outside of the frames, although the cursor is in one
    const inFirst = cellFrames(await read())[0];
    await ok('insert_staff', { frame: 0, position: 'cursor', abc: ABC('c B A G') });
    const outside = await read();
    assert.equal(outside.elements[1].drawings[0]?.descr.split('\n').at(-1), 'c B A G |]', 'below the frame');
    assert.deepEqual(cellFrames(outside)[0], inFirst);
    await ok('delete_elements', { frame: 0, from: 1, to: 1 });
    // in the line above the frame: not in it
    await page.evaluate(() => { const M = window.HarnessMock; M.cursorIn(M.state.elements[4].rows[0][0], 0); });
    await refused('insert_blocks', { position: 'cursor', blocks }, howTo);
    // an empty frame with the cursor in it
    await start('template');
    await click(0, 20);
    await ok('insert_blocks', { position: 'cursor', blocks: sheet('Igel') });
    let [only] = cellFrames(await read());
    assert.deepEqual([written(only)[0], textOf(only.cell.paras[0])], ['Igel', 'Igel']);
    // without an AI: the staff from the panel
    const byHand = async () => {
      await panel.locator('.tab[data-tab=manual]').click();
      await panel.locator('#m-template').selectOption('melody');
      await panel.locator('#m-position').selectOption('cursor');
      await panel.locator('#m-insert').click();
      await panel.locator('#m-status.ok').waitFor();
      return cellFrames(await read())[0];
    };
    await click(0, 1);
    only = await byHand();
    assert.deepEqual(stavesOf(only).flatMap((x, i) => (x ? [i] : [])), [2], 'below the element with the cursor');
    await start('template');
    await click(0, 20);
    only = await byHand();
    assert.deepEqual([only.cell.paras.length, stavesOf(only).filter(Boolean).length, (await read()).pages], [1, 1, 1]);
    assert.ok(only.row.height > 0, 'the frame keeps its height');
    await finish();
    console.log('ok - at the cursor');
  }

  /** 6) deleting sheets, 7) other templates */
  async function otherTemplates() {
    const { page, start, ok, read, outline, refused, issues, screenshot, finish } = await connect();
    const add = async (count) => { for (const topic of TOPICS.slice(0, count)) await ok('insert_blocks', { frame: topic === 'Igel' ? 1 : 'new', blocks: sheet(topic) }); };

    // --- 6) one table for each sheet ---
    await start('template');
    await add(4);
    const titles = async () => cellFrames(await read()).map((f) => written(f)[0]);
    const gone = await ok('delete_elements', { frame: 0, from: 2, to: 2 });
    assert.match(gone.removed.join(), /sheet with frame 2: Fuchs/);
    let doc = await read();
    assert.deepEqual([await titles(), doc.pages, doc.elements.length], [['Igel', 'Dachs', 'Biber'], 3, 6], 'its page break is gone as well');
    await ok('delete_elements', { frame: 0, from: 4, to: 4 });
    doc = await read();
    assert.deepEqual([await titles(), doc.pages, doc.elements.length], [['Igel', 'Dachs'], 2, 4], 'the last one');
    await ok('delete_elements', { frame: 0, from: 0, to: 0 });
    doc = await read();
    assert.deepEqual([await titles(), doc.pages, doc.elements.length], [['Dachs'], 1, 2], 'the first one: no page break at the beginning');

    // without page breaks between them: only the sheet that was meant, and the others stay where they are
    await start('flowing');
    assert.deepEqual([await titles(), (await read()).pages], [['Igel', 'Fuchs', 'Dachs'], 3]);
    await ok('delete_elements', { frame: 0, from: 0, to: 0 });
    assert.deepEqual([await titles(), (await read()).pages], [['Fuchs', 'Dachs'], 2]);
    await ok('insert_blocks', { frame: 'new', after_frame: 1, blocks: sheet('Biber') });
    assert.deepEqual([await titles(), (await read()).pages], [['Fuchs', 'Biber', 'Dachs'], 3]);

    // the top line names the topic as well: the heading in the frame is meant
    await start('topic');
    await ok('insert_blocks', { frame: 1, blocks: [{ type: 'heading', text: 'Der Igel', level: 1 }] });
    await refused('insert_blocks', { frame: 'new', position: { after_heading: 'Der Igel' }, blocks: sheet('Fuchs') }, /A new sheet is empty: use position "end"/);
    const under = await ok('insert_blocks', { position: { after_heading: 'Der Igel' }, blocks: [{ type: 'paragraph', text: 'Lies den Text.' }] });
    assert.deepEqual([under.frame, under.first_index], [1, 1]);

    // --- 7) the top line is a table of its own ---
    await start('apart');
    const apart = await read();
    assert.match(await outline(), /FRAME 1 \(17\d × 2[34]\d mm, EMPTY\)/);
    await add(3);
    doc = await read();
    assert.equal(doc.pages, 3);
    const tops = (d) => d.elements.filter((el) => el.rows?.[0].cells.length === 3);
    assert.deepEqual(tops(doc), Array(3).fill(apart.elements[0]), 'every sheet has the top table');
    assert.equal(doc.elements.filter(isBreak).length, 2);
    assert.deepEqual(await issues('frame_empty', 'frame_overflow', 'outside_frame', 'task_numbering'), []);
    const second = cellFrames(doc)[1].index;
    await ok('delete_elements', { frame: 0, from: second, to: second });
    doc = await read();
    assert.deepEqual([await titles(), tops(doc).length, doc.elements.filter(isBreak).length, doc.pages], [['Igel', 'Dachs'], 2, 1, 2], 'the copied top table goes with its sheet');
    console.log('ok - deleting a sheet takes its top line and page break with it');

    // --- the teacher has written something into the frame, or below it ---
    await start('written');
    assert.match(await outline(), /FRAME 1 \([^\n]* mm free\):\n[^\n]*Wochenplan/);
    await ok('insert_blocks', { frame: 1, position: 'end', blocks: sheet('Igel') });
    const [mine] = cellFrames(await read());
    assert.deepEqual(written(mine).slice(0, 3), ['Wochenplan', 'Igel', '\tLies den Text Igel.']);
    assert.equal(textOf(mine.cell.paras[1]), 'Igel', 'directly after it, the empty paragraphs are gone');
    assert.equal(mine.cell.paddings, undefined, 'the frame of the teacher is in use: its distances stay');
    await ok('insert_blocks', { frame: 'new', blocks: sheet('Fuchs') });
    assert.deepEqual(await titles(), ['Wochenplan', 'Fuchs'], 'a new sheet starts empty');

    await start('below');
    await add(2);
    doc = await read();
    assert.deepEqual(doc.elements.map((el) => (el.rows ? 'sheet' : isBreak(el) ? 'break' : el.text)), ['sheet', 'Viel Erfolg!', 'break', 'sheet', 'Viel Erfolg!', '']);
    assert.equal(doc.pages, 2);

    // --- too much in a frame that has a line below it: the line stays with its sheet ---
    const order = (d) => d.elements.map((el) => (el.rows ? written({ cell: el.rows.at(-1).cells[0] })[0] : isBreak(el) ? 'break' : el.text)).filter(Boolean);
    const overfull = async () => {
      await start('below');
      const r = await ok('insert_blocks', { frame: 1, blocks: [...sheet('Igel'), ...tasks(5, 'Schreibe')] });
      assert.match(r.overflow, /TOO MUCH/);
      return r;
    };
    const filled = await overfull();
    await ok('insert_blocks', { frame: 'new', blocks: sheet('Fuchs') });
    assert.deepEqual(order(await read()), ['Igel', 'Viel Erfolg!', 'break', 'Fuchs', 'Viel Erfolg!']);
    // The last index that a tool names can be used in the next call.
    const cut = await ok('delete_elements', { frame: 1, from: filled.last_index - 20, to: filled.last_index });
    assert.ok(!cut.overflow && cut.removed_count === 21, cut.text);
    assert.equal((await read()).pages, 2);
    await overfull();
    await ok('insert_blocks', { frame: 'new', blocks: sheet('Fuchs') });
    await ok('delete_elements', { frame: 0, from: 0, to: 0 });
    doc = await read();
    assert.deepEqual([order(doc), doc.pages], [['Fuchs', 'Viel Erfolg!'], 1], 'the line goes with its sheet');
    console.log('ok - too much content does not separate a sheet from the line below its frame');

    // --- room to draw in is content ---
    await start('template');
    const drawing = await ok('insert_blocks', { frame: 1, blocks: [{ type: 'heading', text: 'Igel', level: 1 }, { type: 'task', instruction: 'Male einen Igel.' }, { type: 'spacer', lines: 10 }] });
    const paras = async () => cellFrames(await read())[0].cell.paras.length;
    assert.equal(await paras(), 12);
    const renamed = await ok('replace_elements', { frame: 1, from: 0, to: 0, blocks: [{ type: 'heading', text: 'Der Igel', level: 1 }] });
    assert.deepEqual([await paras(), renamed.free_mm], [12, drawing.free_mm], 'the room is still there');
    const below = await ok('insert_blocks', { frame: 1, position: 'end', blocks: [{ type: 'task', instruction: 'Beschrifte ihn.' }] });
    assert.equal(below.first_index, 12, 'the next task comes after it');
    assert.ok(below.free_mm < drawing.free_mm && drawing.free_mm < 220, `${below.free_mm} ${drawing.free_mm}`);
    console.log('ok - room to draw in stays');

    // --- text box, and a shape without text ---
    for (const kind of ['box', 'shape']) {
      await start(kind);
      const { elements: [line] } = await read();
      assert.match(await outline(), /OWN DESIGN: .*Name: ________ Datum: ________[^]*FRAME 1 \(170 × 230 mm, EMPTY\)/, kind);
      const inserted = await ok('insert_blocks', { position: 'end', blocks: [...sheet('Igel'), { type: 'formula', latex: 'a^2' }, { type: 'staff', abc: ABC('C D E F') }] });
      assert.deepEqual([inserted.frame, inserted.frames, inserted.math_note], [1, 1, undefined], kind);
      const next = await ok('insert_blocks', { frame: 'new', blocks: sheet('Fuchs') });
      assert.deepEqual([next.frame, next.frames], [2, 2], kind);
      doc = await read();
      const holders = doc.elements.filter((el) => el.drawings?.[0]?.shape);
      const inBox = holders.map((el) => el.drawings[0].paras.map(textOf).filter((t) => t.trim()));
      assert.deepEqual(inBox, [['Igel', '\tLies den Text Igel.', '\tMale ein Bild Igel.', '⟨a^2⟩'], ['Fuchs', '\tLies den Text Fuchs.', '\tMale ein Bild Fuchs.']], kind);
      holders.forEach((el) => assert.deepEqual([el.drawings[0].paddings, el.drawings[0].valign], [{ left: 5, top: 5, right: 5, bottom: 5 }, 'top'], kind));
      assert.deepEqual(doc.elements.filter((el) => el.text), [line, line], `${kind}: the line above, on both sheets`);
      assert.equal(doc.pages, 2, kind);
      const now = await outline();
      assert.equal(now.match(/STAFF \d/g).length, 1, `${kind}: the staff in the box is listed once`);
      assert.match(now, /FRAME 1[^]*STAFF 1[^]*FRAME 2/, kind);
      assert.deepEqual(await issues('frame_empty', 'frame_overflow', 'outside_frame', 'task_numbering'), [], kind);
      // the cursor in the box
      await page.evaluate(() => { const M = window.HarnessMock; M.cursorIn(M.state.elements.filter((el) => el.drawings.length)[1].drawings[0], 0); });
      const at = await ok('insert_blocks', { position: 'cursor', blocks: [{ type: 'paragraph', text: 'Beim Cursor.' }] });
      assert.deepEqual([at.frame, at.first_index], [2, 1], kind);
      const full = await ok('insert_blocks', { frame: 2, position: 'end', blocks: tasks(7, 'Rechne') });
      assert.match(full.overflow, /higher than frame 2/, kind);
      assert.deepEqual((await issues('frame_overflow')).map((x) => x.frame), [2], kind);
      await screenshot(kind);
    }
    await finish();
    console.log('ok - top table, text of the teacher in and below the frame, text box, shape');
  }

  /** 9) nothing that only looks like a frame */
  async function noFrames() {
    const { page, start, ok, call, read, outline, refused, finish } = await connect();
    /** Inserting at the end works as before: before the empty paragraph at the end. */
    const plain = async (kind) => {
      assert.doesNotMatch(await outline(), /FRAME/, kind);
      const before = await read();
      const r = await ok('insert_blocks', { position: 'end', blocks: [{ type: 'paragraph', text: 'Am Ende.' }] });
      assert.deepEqual([r.frame, r.frames, r.free_mm], [undefined, undefined, undefined], kind);
      const after = await read();
      assert.equal(after.elements.at(-2).text, 'Am Ende.', kind);
      assert.deepEqual([...after.elements.slice(0, -2), after.elements.at(-1)], before.elements, `${kind}: the rest stays`);
    };
    for (const kind of ['timetable', 'long', 'borderless', 'small', 'border', 'unframed', 'answer']) { await start(kind); await plain(kind); }

    // our own block, also when somebody has given it borders
    await start('plain');
    await ok('insert_blocks', { position: 'end', blocks: [{ type: 'columns', widths: [3, 1], columns: [[{ type: 'spacer', lines: 10 }, { type: 'spacer', lines: 10 }, { type: 'spacer', lines: 10 }], [{ type: 'paragraph', text: 'Rechts' }]] }] });
    await page.evaluate(() => { window.HarnessMock.state.elements.find((el) => el.type === 'table').borders = null; });
    await plain('columns');

    // "frame" for a document without frames
    const blocks = [{ type: 'paragraph', text: 'Neu.' }];
    for (const frame of [1, 'new']) await refused('insert_blocks', { frame, blocks }, /This document has no frame/);
    await refused('replace_elements', { frame: 1, from: 0, to: 0, blocks }, /This document has no frame/);
    await refused('delete_elements', { frame: 1, from: 0, to: 0 }, /no frame 1, this document has none/);
    await ok('insert_blocks', { frame: 0, position: 'end', blocks });
    const wrong = await call('replace_elements', { frame: 'new', from: 0, to: 0, blocks });
    assert.ok(wrong.failed, 'only inserting makes new sheets');
    assert.equal((await read()).elements.at(-2).text, 'Neu.');
    await finish();
    console.log('ok - timetable, long text, columns, small text box and page border are no frames');
  }

  await Promise.all([templateOfTheTeacher(), editing(), otherTemplates(), noFrames()]);
});
