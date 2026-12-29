#!/usr/bin/env node
/*
 * End-to-end test of what a sheet looks like: a teacher's sheet with its own header, page border and way of writing tasks
 * stays the way it is, and the AI program gets pictures of the pages.
 * AI program -> server -> panel -> simulated Euro-Office (mock-editor.js) and simulated Word (word-mock.js).
 * Prerequisites: see e2e-lib.mjs.
 *
 *   pnpm e2e:look
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TOKEN, KEY, freePort, mcp, withHarness } from './e2e-lib.mjs';

const PDF = fs.readFileSync(new URL('../../website/public/examples/de/hedgehog.pdf', import.meta.url)).toString('base64'); // 2 pages
const WORD_MOCK = fs.readFileSync(new URL('./word-mock.js', import.meta.url), 'utf8');

await withHarness(async ({ origin, browser, startServer, open }) => {
  /** Tools of the AI program for the document that is open at `port`. */
  const tools = (port) => async (name, args = {}) => {
    const { result } = await mcp(port, name, args);
    const text = result.content.find((c) => c.type === 'text').text;
    let data = {};
    try { data = JSON.parse(text); } catch { /* the outline is text */ }
    return { ...data, failed: !!result.isError, text, images: result.content.filter((c) => c.type === 'image') };
  };

  async function euroOffice() {
    const port = await freePort();
    await startServer(port, { AUTH_MODE: 'local' });
    const app = await open({ proxyUrl: `http://127.0.0.1:${port}`, token: TOKEN, autoInsert: true }, { proxyUrl: `http://127.0.0.1:${port}`, token: TOKEN, companion: true });
    await app.frame.locator('#ai-state[data-state="connected"]').waitFor();
    return {
      ...app, panel: app.frame, call: tools(port),
      /** kind: 'sheet' (header, border, tasks), 'template' (header and border only) or 'empty' */
      start: (kind) => app.page.evaluate((k) => {
        const M = window.HarnessMock;
        const label = { b: true, u: true };
        const task = (n, text) => M.formatted([[`Aufgabe ${n}:`, label], [` ${text}`, {}]], { SetSpacingBefore: 240, SetSpacingAfter: 60 });
        const letterhead = { header: [M.table([[M.para('Musterschule', 'Normal'), M.para('Name: ________ Klasse: ____', 'Normal')]])], footer: [M.para('Fr. Beispiel', 'Normal')], border: { color: [46, 125, 50], size: 0.53 } };
        if (k === 'sheet') M.openDocument({ elements: [M.formatted([['Der Igel', { b: true, size: 20 }]], { SetJc: 'center' }), M.para('Der Igel lebt im Garten und frisst Käfer.', 'Normal'), task(1, 'Lies den Text.'), task(2, 'Male einen Igel.'), M.para('', 'Normal')], ...letterhead });
        else M.openDocument({ elements: [M.para('', 'Normal')], ...(k === 'template' ? letterhead : {}) });
      }, kind),
      unreadable: (on) => app.page.evaluate((v) => { window.HarnessMock.state.unreadable = v; }, on),
      /** [{ text, runs: [[text, bold, underlined, font]], badge }] of the paragraphs, and what is around them */
      look: () => app.page.evaluate(() => {
        const s = window.HarnessMock.state;
        return {
          paragraphs: s.elements.filter((e) => e.type === 'paragraph').map((e) => ({
            text: e.text, badge: e.drawings.some((d) => /WSTASK/.test(d.descr || '')),
            runs: (e.runs || []).filter((r) => r.text).map((r) => [r.text, !!r.b, !!r.u, r.font || null]),
          })),
          header: s.header.map((h) => (h.rows ? h.rows.map((r) => r.map((c) => c.paras.map((x) => x.text).join())).join(' | ') : h.text)).join('\n'),
          footer: s.footer.map((f) => f.text).join('\n'), props: s.props, margins: s.page.margins,
        };
      }),
    };
  }

  async function word() {
    const port = await freePort();
    await startServer(port, { AUTH_MODE: 'local' });
    const context = await browser.newContext({ viewport: { width: 380, height: 900 } });
    context.setDefaultTimeout(15000);
    await context.addInitScript(([key]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ language: 'auto' })); }, [KEY]);
    await context.addInitScript((pdf) => { window.WORD_MOCK = { pdf, ...window.WORD_MOCK }; }, PDF);
    await context.route('https://officeapis.public.onecdn.static.microsoft/**', (route) => route.fulfill({ contentType: 'text/javascript', body: WORD_MOCK }));
    await context.route(/\/worksheet-assistant\/local-config\.js/, (route) => route.fulfill({
      contentType: 'text/javascript', body: `window.WORKSHEET_LOCAL = ${JSON.stringify({ proxyUrl: `http://127.0.0.1:${port}`, token: TOKEN, companion: true })};`,
    }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${origin}/dist/worksheet-assistant/word.html`);
    await page.locator('#ai-state[data-state="connected"]').waitFor();
    const r = (text, rPr = '') => `<w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
    const p = (runs, pPr = '') => `<w:p><w:pPr>${pPr}</w:pPr>${runs}</w:p>`;
    const task = (n, text) => p(r(`Aufgabe ${n}:`, '<w:b/><w:u w:val="single"/>') + r(` ${text}`), '<w:spacing w:before="240" w:after="60"/>');
    const cell = (text) => `<w:tc>${p(r(text))}</w:tc>`;
    const letterhead = {
      header: `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid><w:tr>${cell('Musterschule')}${cell('Name: ________ Klasse: ____')}</w:tr></w:tbl><w:p/>`,
      footer: p(r('Fr. Beispiel')), sect: '<w:pgBorders><w:top w:val="double" w:sz="12" w:space="24" w:color="2E7D32"/></w:pgBorders>',
    };
    const documents = {
      sheet: [p(r('Der Igel', '<w:b/><w:sz w:val="40"/>'), '<w:jc w:val="center"/>') + p(r('Der Igel lebt im Garten und frisst Käfer.')) + task(1, 'Lies den Text.') + task(2, 'Male einen Igel.') + '<w:p/>', letterhead],
      template: ['<w:p/>', letterhead], empty: ['<w:p/>', {}],
    };
    return {
      page, panel: page, errors, context, call: tools(port),
      start: (kind) => page.evaluate(([xml, parts]) => window.WordMock.open(xml, parts), documents[kind]),
      unreadable: (on) => page.evaluate((v) => { window.WordMock.options.unreadable = v; }, on),
      look: () => page.evaluate(() => {
        const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
        const root = (part) => new DOMParser().parseFromString(window.WordMock.xml(part), 'text/xml').documentElement;
        const text = (n) => [...n.getElementsByTagNameNS(W, 't')].map((t) => t.textContent).join('');
        const on = (n, name) => { const x = n.getElementsByTagNameNS(W, name)[0]; return !!x && !/^(0|none)$/.test(x.getAttributeNS(W, 'val') || ''); };
        const body = root('body');
        return {
          paragraphs: [...body.children].filter((n) => n.localName === 'p').map((n) => ({
            text: text(n), badge: /WSTASK/.test(new XMLSerializer().serializeToString(n)),
            runs: [...n.getElementsByTagNameNS(W, 'r')].filter(text).map((x) => { const f = x.getElementsByTagNameNS(W, 'rFonts')[0]; return [text(x), on(x, 'b'), on(x, 'u'), f ? f.getAttributeNS(W, 'ascii') : null]; }),
          })),
          header: [...root('header').getElementsByTagNameNS(W, 'p')].map(text).filter(Boolean).join(' | '), footer: text(root('footer')), props: window.WordMock.props(),
          margins: body.getElementsByTagNameNS(W, 'pgMar')[0].getAttributeNS(W, 'left'),
        };
      }),
    };
  }

  const scenario = (name, connect) => async () => {
    const { page, panel, errors, context, call, start, look, unreadable } = await connect();
    const ok = async (tool, args) => { const r = await call(tool, args); assert.ok(!r.failed, `${name}, ${tool}: ${r.text}`); return r; };
    /** Another document: with a new panel, which knows nothing about the one before. */
    const another = async (kind) => { await page.reload(); await panel.locator('#ai-state[data-state="connected"]').waitFor(); await start(kind); };
    const taskOf = (l, n) => l.paragraphs.find((x) => x.text.startsWith(`Aufgabe ${n}:`));
    /** Same label and instruction formats as "Aufgabe 1:" of the teacher. */
    const alike = (l, n, instruction) => {
      const t = taskOf(l, n);
      assert.ok(t, `${name}: task ${n} is there: ${JSON.stringify(l.paragraphs)}`);
      assert.equal(t.badge, false, `${name}: no badge`);
      assert.equal(t.text, `Aufgabe ${n}: ${instruction}`);
      assert.deepEqual(t.runs[0].slice(0, 3), [`Aufgabe ${n}:`, true, true], `${name}: the label is bold and underlined`);
      t.runs.slice(1).forEach((x) => assert.deepEqual(x.slice(1, 3), [false, false], `${name}: the instruction is not`));
    };

    // --- a sheet of the teacher: the AI hears about it, new tasks look the same, header and footer stay ---
    await start('sheet');
    const before = await look();
    const outline = await ok('get_document_outline');
    assert.match(outline.text, /OWN DESIGN: .*Musterschule.*Name: _+ Klasse.*Fr\. Beispiel.*page border.*Aufgabe 1: …/s);
    const added = await ok('insert_blocks', {
      position: 'end', theme: 'modern',
      blocks: [{ type: 'name_line' }, { type: 'task', number: '3', instruction: 'Schreibe drei Sätze.' }, { type: 'heading', text: 'Merke', level: 2 }, { type: 'box', variant: 'rule', text: 'Igel schlafen im Winter.' }],
    });
    assert.match(added.warnings.join(), /theme "modern" ignored/);
    assert.match(added.warnings.join(), /name_line left out/);
    let now = await look();
    alike(now, 3, 'Schreibe drei Sätze.');
    assert.equal(now.props.WorksheetTheme, undefined, `${name}: no design of the assistant is stored`);
    assert.ok(!JSON.stringify(now.paragraphs).includes('Open Sans'));
    assert.deepEqual([now.header, now.footer], [before.header, before.footer]);
    /** Formatting mistakes that the check reports. */
    const mistakes = async () => (await ok('check_worksheet')).issues.filter((x) => /^(task_look|font_mix|size_mix|too_wide)$/.test(x.code));
    assert.deepEqual(await mistakes(), [], `${name}: old and new content fit together`);

    // --- page setup leaves it alone, unless the user asked for it ---
    for (const args of [{ header: { left: 'Andere Schule' } }, { page_numbers: true }, { margins_cm: 1 }, { theme: 'modern' }]) {
      const refused = await call('setup_page', args);
      assert.equal(refused.failed, true, JSON.stringify(args));
      assert.match(refused.text, /Nothing was changed: this document already has a header or footer/);
    }
    // nothing would replace the old content: it stays
    const nothing = await call('replace_elements', { from: 0, to: 0, blocks: [{ type: 'name_line' }] });
    assert.equal(nothing.failed, true);
    assert.match(nothing.text, /Nothing was changed.*name_line left out/);
    assert.deepEqual((await look()).paragraphs, now.paragraphs);
    now = await look();
    assert.deepEqual([now.header, now.footer, now.margins, now.props], [before.header, before.footer, before.margins, before.props]);

    // --- "make one about foxes from this": deleted first, then inserted – the look is still known ---
    const total = (await ok('get_elements', { from: 0, to: 0 })).total_elements;
    await ok('delete_elements', { from: 0, to: total - 1 });
    await ok('insert_blocks', { position: 'end', blocks: [{ type: 'title', text: 'Der Fuchs', subject: 'Sachkunde' }, { type: 'task', instruction: 'Lies.' }, { type: 'task', instruction: 'Male.' }] });
    now = await look();
    alike(now, 1, 'Lies.');
    alike(now, 2, 'Male.');
    assert.ok(now.paragraphs.some((x) => x.text === 'Der Fuchs' && x.runs[0][1]), `${name}: the title is bold as before`);
    assert.ok(!now.paragraphs.some((x) => /Sachkunde/i.test(x.text)));
    assert.equal(now.header, before.header);

    // --- another design when the user wants one ---
    await ok('setup_page', { theme: 'modern', header: { left: 'Neue Schule' }, overwrite_own: true });
    await ok('insert_blocks', { position: 'end', blocks: [{ type: 'task', number: '3', instruction: 'Rechne.' }] });
    now = await look();
    assert.match(now.header, /Neue Schule/);
    assert.doesNotMatch(now.header, /Musterschule/);
    assert.ok(now.paragraphs.some((x) => x.badge));
    assert.equal(now.props.WorksheetTheme, 'modern');
    const [odd] = await mistakes();
    assert.equal(odd?.code, 'task_look', `${name}: two written headers and a badge`);
    assert.match(odd.message, /badge/);
    console.log(`ok - ${name}: a teacher's sheet keeps its header, border and look of tasks`);

    // --- a template without content ---
    await another('template');
    assert.match((await ok('get_document_outline')).text, /OWN DESIGN: .*Musterschule/s);
    await ok('insert_blocks', { position: 'end', theme: 'primary', blocks: [{ type: 'title', text: 'Der Dachs' }, { type: 'task', instruction: 'Lies.' }] });
    now = await look();
    assert.ok(now.paragraphs.some((x) => x.badge), `${name}: no tasks to copy: our own`);
    assert.ok(!JSON.stringify(now.paragraphs).includes('Open Sans'), `${name}: the fonts of the template`);
    assert.deepEqual([now.header, now.footer], [before.header, before.footer]);
    console.log(`ok - ${name}: an empty template keeps header, border and fonts`);

    // --- a new sheet by the assistant: its own header is not the teacher's ---
    await another('empty');
    assert.doesNotMatch((await ok('get_document_outline')).text, /OWN DESIGN/);
    await ok('setup_page', { header: { left: 'Schule A', right: 'Klasse 3' }, page_numbers: true, theme: 'classic' });
    await ok('insert_blocks', { position: 'end', blocks: [{ type: 'title', text: 'Rechnen' }, { type: 'task', instruction: 'Rechne.' }] });
    assert.doesNotMatch((await ok('get_document_outline')).text, /OWN DESIGN/);
    await ok('setup_page', { header: { left: 'Schule B' } });
    now = await look();
    assert.match(now.header, /Schule B/);
    assert.equal(now.props.WorksheetTheme, 'classic');
    assert.ok(now.paragraphs.some((x) => x.badge));
    // a header that cannot be read may be the one of a teacher
    await unreadable(true);
    const unread = await call('setup_page', { header: { left: 'Schule C' } });
    await unreadable(false);
    assert.equal(unread.failed, true);
    assert.match(unread.text, /Nothing was changed: the header and footer of this document could not be read/);
    assert.match((await look()).header, /Schule B/);
    console.log(`ok - ${name}: a new sheet of the assistant can be changed freely`);

    assert.deepEqual(errors, []);
    await context.close();
  };

  /** Width, height, and whether something is drawn on white. */
  const inspect = (page, image) => page.evaluate(async ({ data, mimeType }) => {
    const img = new Image();
    img.src = `data:${mimeType};base64,${data}`;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
    c.drawImage(img, 0, 0);
    const { data: px } = c.getImageData(0, 0, img.width, img.height);
    let dark = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] < 300) dark++;
    return { width: img.width, height: img.height, white: px[0] > 250 && px[1] > 250, dark };
  }, image);
  const total = (images) => images.reduce((n, im) => n + im.data.length, 0);

  async function pagesInEuroOffice() {
    const { page, panel, errors, context, call, start } = await euroOffice();
    await start('sheet');
    const state = (values) => page.evaluate((v) => { Object.assign(window.HarnessMock.state, v); return window.HarnessMock.state.printing; }, values);
    let seen = await call('view_pages');
    assert.deepEqual([seen.failed, seen.pages, seen.shown, seen.note], [false, 1, [1], undefined], seen.text);
    assert.equal(seen.images.length, 1);
    const [look] = [await inspect(page, seen.images[0])];
    assert.deepEqual([look.width, look.height, look.white], [1000, 1414, true]);
    assert.ok(look.dark > 500, `the text is drawn: ${look.dark}`);
    assert.equal(await state({ sheets: 5 }), false, 'the editor is as it was before');
    seen = await call('view_pages');
    assert.deepEqual([seen.shown, seen.images.length], [[1, 2, 3], 3]);
    assert.match(seen.note, /first 3 of 5 pages/);
    assert.deepEqual((await call('view_pages', { pages: [5, 4] })).shown, [4, 5]);
    const missing = await call('view_pages', { pages: [9] });
    assert.ok(missing.failed);
    assert.match(missing.text, /has 5 pages, there is no page 9/);
    // pages full of photos: smaller pictures instead of an answer that is too large
    await state({ noise: true });
    seen = await call('view_pages');
    assert.equal(seen.images.length, 3);
    assert.ok(total(seen.images) <= 700000, `${total(seen.images)} characters`);
    await state({ noise: false });
    assert.match(await panel.locator('#chat-log').textContent(), /Seiten angesehen: Seite 4, 5/);
    // a version of the editor without these functions
    await page.evaluate(() => { delete window.AscCommon.CPrintPreview; });
    seen = await call('view_pages');
    assert.ok(seen.failed);
    assert.match(seen.text, /cannot make pictures of the pages/);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - Euro-Office: pictures of the pages');
  }

  async function pagesInWord() {
    const { page, panel, errors, context, call, start } = await word();
    await start('sheet');
    for (let n = 0; n < 3; n++) { // Word only keeps two files open
      const seen = await call('view_pages', n ? { pages: [n] } : {});
      assert.ok(!seen.failed, seen.text);
      assert.deepEqual([seen.pages, seen.shown], [2, n ? [n] : [1, 2]]);
      assert.equal(seen.images.length, seen.shown.length);
      assert.ok(total(seen.images) <= 700000, `${total(seen.images)} characters`);
      for (const image of seen.images) {
        const look = await inspect(page, image);
        assert.equal(Math.max(look.width, look.height), 1414);
        assert.ok(look.white && look.dark > 2000, JSON.stringify(look));
      }
      if (!n && process.env.SAVE_PAGES) seen.images.forEach((im, i) => fs.writeFileSync(`${process.env.SAVE_PAGES}/word${i + 1}.jpg`, Buffer.from(im.data, 'base64')));
    }
    assert.equal(await page.evaluate(() => window.WordMock.openFiles()), 0);
    const missing = await call('view_pages', { pages: [9] });
    assert.ok(missing.failed);
    assert.match(missing.text, /has 2 pages, there is no page 9/);
    // Word that does not export the document, and Word in the browser
    await page.evaluate(() => { window.WordMock.options.pdf = null; });
    assert.match((await call('view_pages')).text, /could not make pictures of the pages \(The file type is not supported/);
    await page.evaluate(() => { window.Office.context.platform = 'OfficeOnline'; });
    const web = await call('view_pages');
    assert.ok(web.failed);
    assert.match(web.text, /Word in the browser cannot/);
    assert.match(await panel.locator('#chat-log').textContent(), /Seiten angesehen: Seite 1, 2/);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - Word: pictures of the pages, from the PDF that Word exports');
  }

  await Promise.all([scenario('Euro-Office', euroOffice)(), scenario('Word', word)(), pagesInEuroOffice(), pagesInWord()]);
});
