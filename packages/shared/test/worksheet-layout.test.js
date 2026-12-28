'use strict';
// Unit tests for packages/shared/worksheet-layout.js (blocks -> layout elements) and packages/shared/worksheet-themes.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const layout = require('../worksheet-layout.js');
const themes = require('../worksheet-themes.js');

const { ALL_BLOCKS } = require('./all-blocks.js');

function walk(elements, fn) {
  elements.forEach((e) => {
    fn(e);
    if (e.t === 'table') e.rows.forEach((r) => r.cells.forEach((c) => walk(c.content, fn)));
  });
}

test('every block type is laid out in every theme', () => {
  for (const id of themes.THEME_IDS) {
    const r = layout.compose(ALL_BLOCKS, { theme: id, lang: 'de', textWidthMm: 170 });
    assert.ok(r.elements.length > ALL_BLOCKS.length, id);
    assert.equal(r.theme, id);
    // The elements go through callCommand as JSON: only finite numbers, strings, booleans, arrays, objects.
    (function check(v, where) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `${id}: ${where} is ${v}`);
      else if (Array.isArray(v)) v.forEach((x, i) => check(x, `${where}[${i}]`));
      else if (v && typeof v === 'object') Object.keys(v).forEach((k) => check(v[k], `${where}.${k}`));
      else assert.ok(v === undefined || v === null || ['string', 'boolean'].includes(typeof v), `${id}: ${where} is ${typeof v}`);
    })(r.elements, 'elements');
    const images = layout.collectImages(r.elements);
    assert.ok(images.length > 20, `${id}: ${images.length} images`);
    for (const im of images) {
      if (im.kind === 'staff' || im.kind === 'empty_staves') assert.ok(im.widthCm > 0);
      else if (im.kind === 'picture') assert.ok(im.widthMm === 30 && im.heightMm === 30, `${id}: picture ${im.widthMm}x${im.heightMm} mm`);
      else {
        assert.match(im.svg, /^<svg[\s>]/);
        assert.ok(im.widthMm > 0 && im.heightMm > 0 && im.widthMm <= 171, `${id}: image ${im.widthMm} mm`);
      }
    }
  }
  assert.ok(themes.THEME_IDS.length === 4);
});

test('the BLOCK_TYPES list covers every builder', () => {
  const used = new Set(ALL_BLOCKS.map((b) => b.type));
  for (const t of layout.BLOCK_TYPES) assert.ok(used.has(t), `test covers ${t}`);
});

test('inline markup: bold, italic, underline, gaps, formulas, check boxes', () => {
  const base = { font: 'X', size: 11 };
  const runs = layout.textRuns('a **b** *c* __d__ ________ \\(x^2\\) [ ] [x]\nneu', base);
  const texts = runs.map((r) => (r.br ? '<br>' : r.math ? `<m:${r.math}>` : (r.b ? 'B:' : r.i ? 'I:' : r.u ? 'U:' : '') + r.text));
  assert.deepEqual(texts, ['a ', 'B:b', ' ', 'I:c', ' ', 'U:d', ' ________ ', '<m:x^2>', ' ', '☐', ' ', '☒', '<br>', 'neu']);
  assert.equal(runs[0].font, 'X');
  assert.equal(runs[9].font, 'DejaVu Sans');
  assert.equal(layout.plainText('**a** \\(b\\) [x]'), 'a b ☒');
});

test('task header: badge with task info, heading, kept with the next element, points at the right', () => {
  const r = layout.compose([
    { type: 'task', number: '3', title: 'Rechnen', instruction: 'Rechne aus.', icons: ['calculate'], points: 2.5 },
    { type: 'lines', count: 2 },
  ], { theme: 'modern', textWidthMm: 160 });
  const head = r.elements[0];
  assert.equal(head.style, 'Heading 2');
  assert.equal(head.keepNext, true);
  assert.deepEqual(head.tabs, [{ pos: layout.tw(9.5), type: 'left' }, { pos: layout.tw(160), type: 'right' }]);
  assert.equal(head.indFirst, -head.indLeft, 'wrapped header lines align with the text after the badge');
  const badge = head.runs[0].image;
  assert.deepEqual(layout.parseMarker(badge.alt, layout.TASK_MARKER), { number: '3', title: 'Rechnen', points: 2.5, level: null });
  assert.ok(head.runs.some((r) => r.text && /___ \/ 2,5 P\./.test(r.text)));
  const instr = r.elements[1];
  assert.equal(instr.runs.map((x) => x.text).join(''), 'Rechne aus.');
  assert.equal(instr.keepNext, true);
  // last element is never kept with "next"
  assert.equal(r.elements[r.elements.length - 1].keepNext, undefined);
});

test('writing lines: equal borders with a line between them (one group, also after saving)', () => {
  const lines = layout.compose([{ type: 'lines', count: 3 }], { theme: 'modern' }).elements.filter((e) => e.borders);
  assert.equal(lines.length, 3);
  for (const l of lines) {
    assert.deepEqual(l.borders, lines[0].borders);
    assert.deepEqual(l.borders.between, l.borders.bottom);
  }
});

test('tasks without number are numbered on', () => {
  const r = layout.compose([{ type: 'task', number: '4', instruction: 'a' }, { type: 'task', instruction: 'b' }], { theme: 'modern' });
  const nums = r.elements.filter((e) => e.style === 'Heading 2').map((e) => layout.parseMarker(e.runs[0].image.alt, layout.TASK_MARKER).number);
  assert.deepEqual(nums, ['4', '5']);
});

test('cloze: gaps, alphabetic word bank, solution version', () => {
  const r = layout.compose([{ type: 'cloze', text: 'Die [[Sonne]] und das [[Ärgernis]] und [[Affe]].' }], { theme: 'modern' });
  const p = r.elements[0];
  assert.match(p.runs.map((x) => x.text).join(''), /^Die _{8,} und das _{8,} und _{8,}\.$/);
  const bank = r.elements[1];
  assert.equal(bank.t, 'table');
  assert.equal(bank.description, 'WSBLOCK {"type":"word_bank","count":3}');
  const words = bank.rows[0].cells[0].content[1].runs.map((x) => x.text).join('');
  assert.equal(words, 'Affe     Ärgernis     Sonne');
  const sol = layout.compose([{ type: 'cloze', text: 'Die [[Sonne]].', show_answers: true }], { theme: 'modern' });
  assert.equal(sol.elements.length, 1);
  assert.ok(sol.elements[0].runs.some((x) => x.text === 'Sonne' && x.u && x.b));
});

test('syllable colouring alternates two colours per word', () => {
  const t = themes.getTheme('primary');
  const r = layout.compose([{ type: 'paragraph', text: 'Die Sonne', syllables: true }], { theme: 'primary' });
  const coloured = r.elements[0].runs.filter((x) => x.text && x.text.trim()).map((x) => [x.text, x.color]);
  assert.deepEqual(coloured, [['Die', t.colors.syllable1], ['Son', t.colors.syllable1], ['ne', t.colors.syllable2]]);
});

test('document theme keeps the document fonts', () => {
  const r = layout.compose([{ type: 'paragraph', text: 'Hallo' }, { type: 'heading', text: 'H', level: 1 }], { theme: 'document' });
  assert.equal(r.elements[0].runs[0].font, undefined);
  assert.equal(r.elements[0].runs[0].size, undefined);
  assert.equal(r.elements[0].after, undefined);
  assert.equal(r.elements[1].runs[0].b, true);
  const m = layout.compose([{ type: 'paragraph', text: 'Hallo' }], { theme: 'modern' });
  assert.equal(m.elements[0].runs[0].font, 'Open Sans');
});

test('reading text: line numbers every 5 lines, lines short enough not to wrap', () => {
  const text = Array(30).fill('Es war einmal ein kleiner Igel im Wald.').join(' ');
  const r = layout.compose([{ type: 'reading_text', text }], { theme: 'modern', textWidthMm: 170 });
  const lines = r.elements.filter((e) => e.t === 'p');
  const numbers = lines.map((l) => l.runs[0].text);
  assert.equal(numbers[4], '5');
  assert.equal(numbers[3], '');
  assert.equal(numbers[9], '10');
  for (const l of lines) assert.ok(l.runs.slice(2).map((x) => x.text).join('').length <= 90);
});

test('graphics carry their source in the alt text', () => {
  const r = layout.compose([{ type: 'number_line', from: 0, to: 10, step: 1, blanks: [3] }], { theme: 'classic' });
  const img = layout.collectImages(r.elements)[0];
  const src = layout.parseMarker(img.alt, layout.GRAPHIC_MARKER);
  assert.equal(src.type, 'number_line');
  assert.deepEqual(src.blanks, [3]);
});

test('invalid blocks name the block and the problem', () => {
  assert.throws(() => layout.compose([{ type: 'paragraph', text: 'x' }, { type: 'cloze', text: 'keine Lücke' }]), /blocks\[1\] \(cloze\): .*\[\[answer\]\]/);
  assert.throws(() => layout.compose([{ type: 'nope' }]), /blocks\[0\] \(nope\): unknown type/);
  assert.throws(() => layout.compose([{ type: 'crossword', entries: [{ answer: 'ABC', clue: 'x' }, { answer: 'XYZ', clue: 'y' }] }]), /blocks\[0\] \(crossword\): .*could not be placed/);
  assert.throws(() => layout.compose([{ type: 'columns', columns: [[{ type: 'page_break' }], []] }]), /not allowed inside columns/);
  assert.throws(() => layout.compose([{ type: 'matching', pairs: [{ left: 'a', right: 'b' }] }]), /2–12/);
});

test('adjacent tables are separated and tables are tagged with their block type', () => {
  const r = layout.compose([{ type: 'table', rows: [['a']] }, { type: 'table', rows: [['b']] }], { theme: 'modern' });
  assert.deepEqual(r.elements.map((e) => e.t), ['table', 'p', 'table']);
  assert.equal(r.elements[0].description, 'WSBLOCK {"type":"table"}');
});

test('labels follow the document language', () => {
  const de = layout.compose([{ type: 'name_line' }], { theme: 'modern', lang: 'de' });
  const en = layout.compose([{ type: 'name_line' }], { theme: 'modern', lang: 'en' });
  const label = (r) => r.elements[0].rows[0].cells[2].content[0].runs[0].text;
  assert.equal(label(de), 'Klasse:');
  assert.equal(label(en), 'Class:');
  for (const l of themes.LANGUAGES) assert.deepEqual(Object.keys(themes.LABELS[l]).sort(), Object.keys(themes.LABELS.de).sort(), l);
});

// ---------------------------------------------------------------------------
// picture
// ---------------------------------------------------------------------------

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('picture: loaded image with size from the aspect ratio, credit below, source in the alt text', () => {
  const r = layout.compose([
    { type: 'picture', image_id: 'commons:Red fox.jpg', width_cm: 6, caption: 'Ein **Fuchs**', align: 'left',
      picture_data: { dataUrl: PNG, width: 800, height: 600, title: 'Rotfuchs', credit: 'Bild: A__B, CC BY-SA 4.0, Wikimedia Commons' } },
  ], { theme: 'primary', textWidthMm: 170 });
  const [pic, caption, credit] = r.elements;
  const im = pic.runs[0].image;
  assert.equal(im.kind, 'picture');
  assert.equal(im.dataUrl, PNG);
  assert.equal(im.widthMm, 60);
  assert.equal(im.heightMm, 45);
  assert.equal(im.wEmu, 60 * 36000);
  assert.equal(im.hEmu, 45 * 36000);
  assert.equal(pic.jc, 'left');
  assert.equal(pic.keepNext, true, 'picture stays with its caption/credit');
  assert.match(im.alt, /^Bild: Rotfuchs/);
  const src = layout.parseMarker(im.alt, layout.GRAPHIC_MARKER);
  assert.deepEqual(src, { type: 'picture', image_id: 'commons:Red fox.jpg', width_cm: 6, align: 'left', caption: 'Ein **Fuchs**' });
  assert.ok(!JSON.stringify(src).includes('base64'), 'no image data in the alt text');
  assert.equal(layout.plainText(caption.runs.map((x) => x.text || '').join('')), 'Ein Fuchs');
  assert.equal(credit.runs.length, 1, 'credit is one plain run (no markup parsing)');
  assert.equal(credit.runs[0].text, 'Bild: A__B, CC BY-SA 4.0, Wikimedia Commons');
  assert.equal(credit.after, 160);
  assert.deepEqual(layout.collectImages(r.elements), [im]);
});

test('picture: without data (layout check in the proxy) a placeholder of the right size; own pictures without credit', () => {
  const r = layout.compose([
    { type: 'picture', image_id: 'own:Asterix/obelix.png', picture_meta: { title: 'obelix', credit: '' } },
    { type: 'picture', image_id: 'arasaac:1', width_cm: 40, picture_meta: { width: 100, height: 1000, credit: 'x' } },
  ], { theme: 'modern', textWidthMm: 160 });
  const first = r.elements[0].runs[0].image;
  assert.equal(first.dataUrl, undefined);
  assert.equal(first.widthMm, 50, 'default width 5 cm');
  assert.equal(first.heightMm, 37.5, 'unknown aspect ratio: 4:3');
  assert.equal(r.elements[0].after, 160, 'no credit line for own pictures');
  const tall = r.elements[1].runs[0].image;
  assert.equal(tall.heightMm, 160, 'very tall pictures are limited to 16 cm');
  assert.equal(tall.widthMm, 16);
});

test('picture: needs an image id from search_images; works inside columns', () => {
  assert.throws(() => layout.compose([{ type: 'picture', image_id: 'https://example.org/a.png' }], {}), /image_id/);
  const r = layout.compose([
    { type: 'columns', widths: [1, 3], columns: [[{ type: 'picture', image_id: 'arasaac:2', width_cm: 3 }], [{ type: 'paragraph', text: 'Text' }]] },
  ], { theme: 'primary', textWidthMm: 170 });
  const imgs = layout.collectImages(r.elements);
  assert.equal(imgs.length, 1);
  assert.ok(imgs[0].widthMm <= 170 / 4 + 0.01, 'picture fits its column');
});

test('computer science diagrams: theme colours, solution version, printed labels, source in the alt text', () => {
  const block = { type: 'structogram', title: 'Test', steps: [{ if: 'x > 0', then: ['[[y ← x]]'], else: ['y ← 0'] }] };
  const img = (r) => layout.collectImages(r.elements)[0];
  const de = img(layout.compose([block], { theme: 'modern', lang: 'de' }));
  const en = img(layout.compose([block], { theme: 'classic', lang: 'en' }));
  const sol = img(layout.compose([Object.assign({ show_answers: true }, block)], { theme: 'modern', lang: 'de' }));
  assert.match(de.svg, />wahr</);
  assert.match(de.svg, />falsch</);
  assert.match(en.svg, />true</);
  assert.match(de.svg, /fill="#eff6ff"/, 'modern: light accent header');
  assert.match(en.svg, /fill="#f2f2f2"/, 'classic: grey header');
  assert.ok(!de.svg.includes('y ← x'));
  assert.match(sol.svg, /fill="#2563eb"[^>]*font-weight="700">y ← x</);
  assert.equal(sol.widthMm, de.widthMm);
  assert.equal(sol.heightMm, de.heightMm);
  assert.match(de.alt, /^Struktogramm: Test\n\nWSGRAPHIC /);
  assert.deepEqual(layout.parseMarker(de.alt, layout.GRAPHIC_MARKER).steps, block.steps);
  // width_cm, and a precise error for the model
  const wide = img(layout.compose([Object.assign({ width_cm: 15 }, block)], {}));
  assert.ok(Math.abs(wide.widthMm - 152.4) < 0.01);
  assert.throws(() => layout.compose([{ type: 'class_diagram', classes: [{ name: 'A' }], relations: [{ from: 'A', to: 'X' }] }], {}),
    /^Error: blocks\[0\] \(class_diagram\): classDiagram: "relations\[0\]\.to" is "X"/);
  assert.deepEqual(layout.DIAGRAM_TYPES.filter((t) => !layout.GRAPHIC_TYPES.includes(t)), []);
});

test('flowchart: Start/Ende in the language of the worksheet', () => {
  const block = { type: 'flowchart', nodes: [{ kind: 'start' }, 'x ← 1', { kind: 'end' }] };
  const svg = (lang) => layout.collectImages(layout.compose([block], { lang }).elements)[0].svg;
  assert.match(svg('de'), />Ende</);
  assert.match(svg('en'), />End</);
  assert.match(svg('fr'), />Début</);
});


test('scene_3d: a computed picture with its scene in the alt text', () => {
  const block = { type: 'scene_3d', width_cm: 12, bodies: [{ shape: 'cube', size: 2 }, { shape: 'sphere', radius: 1, at: [3, 0] }] };
  const r = layout.compose([block], { theme: 'modern', lang: 'de', textWidthMm: 170 });
  const images = layout.collectImages(r.elements);
  assert.equal(images.length, 1);
  const im = images[0];
  assert.equal(im.kind, 'scene_3d');
  assert.equal(im.widthMm, 120);
  assert.equal(im.scene3d, undefined, 'no coloured pass for the outline style');
  assert.match(im.alt, /^3D-Szene: 1 Würfel, 1 Kugel/);
  const src = layout.parseMarker(im.alt, layout.GRAPHIC_MARKER);
  assert.equal(src.type, 'scene_3d');
  assert.deepEqual(src.bodies, block.bodies);
  // coloured: the plugin gets the camera and the bodies
  const colored = layout.collectImages(layout.compose([{ ...block, style: 'colored' }], { textWidthMm: 170 }).elements)[0];
  assert.equal(colored.scene3d.bodies.length, 2);
  assert.equal(colored.scene3d.viewProj.length, 16);
  // inside columns, limited to the column width
  const cols = layout.collectImages(layout.compose([{ type: 'columns', columns: [[block], [{ type: 'paragraph', text: 'x' }]] }], { textWidthMm: 170 }).elements)[0];
  assert.ok(cols.widthMm < 90, 'column width ' + cols.widthMm);
});

test('scene_3d: errors and warnings', () => {
  assert.throws(() => layout.compose([{ type: 'scene_3d', bodies: [{ id: 'k', shape: 'sphere' }, { shape: 'cube', on: 'k' }] }], { textWidthMm: 170 }),
    /^Error: blocks\[0\] \(scene_3d\): bodies\[1\]: "on" names bodies\[0\] \(sphere\), which has no flat top/);
  const r = layout.compose([{ type: 'scene_3d', bodies: [{ shape: 'cuboid', size: [4, 4, 4] }, { shape: 'cube', size: 1, label: 'A' }] }], { textWidthMm: 170 });
  assert.match(r.warnings.join('\n'), /scene_3d: bodies\[1\] \(cube\) is completely inside bodies\[0\]/);
  assert.match(r.warnings.join('\n'), /scene_3d: bodies\[1\] has the label "A"/);
});

test('scene_3d: validate mode checks the scene without drawing it', () => {
  const block = { type: 'scene_3d', bodies: [{ shape: 'cuboid', size: [4, 4, 4] }, { shape: 'cube', size: 1, label: 'A' }] };
  const r = layout.compose([block], { textWidthMm: 170, validate: true });
  assert.deepEqual(r.warnings, [], 'no drawing, no warnings');
  const im = layout.collectImages(r.elements)[0];
  assert.equal(im.kind, 'scene_3d');
  assert.match(im.alt, /^3D-Szene: 1 Würfel, 1 Quader/);
  assert.throws(() => layout.compose([{ type: 'scene_3d', bodies: [{ shape: 'cone', lying: true }] }], { validate: true }), /bodies\[0\]: only a cylinder or a triangular_prism can be "lying"/);
});

test('centred tables: the first column too, unless it names the rows', () => {
  const columns = (block) => {
    const table = layout.compose([{ type: 'table', align: 'center', rows: [['1', '2'], ['3', '4']], ...block }], { lang: 'de', textWidthMm: 170 }).elements.find((e) => e.t === 'table');
    return table.rows.at(-1).cells.map((c) => c.content[0].jc === 'center');
  };
  assert.deepEqual(columns({ header: false }), [true, true]);
  assert.deepEqual(columns({}), [false, true]);
  assert.deepEqual(columns({ header: false, header_column: true }), [false, true]);
});

test('matching: the solution as one sentence', () => {
  const block = { type: 'matching', pairs: [{ left: 'Verdunstung', right: 'Wasser wird zu Dampf.' }, { left: 'Hagel', right: 'Eis' }], show_answers: true };
  const last = layout.compose([block], { lang: 'de', textWidthMm: 170 }).elements.at(-1);
  assert.equal(last.runs.map((r) => r.text).join(''), 'Lösung: Verdunstung – Wasser wird zu Dampf;  Hagel – Eis');
});
