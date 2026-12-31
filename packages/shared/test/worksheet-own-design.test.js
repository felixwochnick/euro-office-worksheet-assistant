'use strict';
// Unit tests for worksheet-own-design.js: the look of a teacher's own sheets, and new content that follows it.
const test = require('node:test');
const assert = require('node:assert/strict');
const own = require('../worksheet-own-design.js');

const BODY = { b: false, i: false, u: false, color: null, size: 12, font: 'Liberation Serif' };
const LABEL = { ...BODY, b: true, u: true };
const run = (text, format) => ({ text, ...(format || BODY) });
let next = 0;
function p(runs, extra) {
  const list = (Array.isArray(runs) ? runs : [run(runs)]).filter((r) => r.text);
  return { index: next++, text: list.map((r) => r.text).join(''), style: 'Normal', level: null, runs: list, ...extra };
}
/** "Aufgabe n:" bold and underlined, the instruction behind it. */
const task = (n, rest = 'Lies den Text.', label = LABEL) => p([run(`Aufgabe ${n}:`, label), run(` ${rest}`)]);
function sample(paragraphs, extra) {
  next = 0;
  return { header: null, footer: null, headerMedia: false, border: null, textWidthMm: 170, mine: null, defaults: { font: 'Liberation Serif', size: 12 }, tables: [], paragraphs, ...extra };
}

test('taskPattern splits a task header', () => {
  assert.deepEqual(own.taskPattern('Aufgabe 1: Lies den Text.'), { before: 'Aufgabe ', number: '1', after: ':', gap: ' ', rest: 'Lies den Text.', word: true });
  assert.deepEqual(own.taskPattern('Übung 2b)\tRechne'), { before: 'Übung ', number: '2b', after: ')', gap: '\t', rest: 'Rechne', word: true });
  assert.deepEqual(own.taskPattern('3. Ergänze.'), { before: '', number: '3', after: '.', gap: ' ', rest: 'Ergänze.', word: false });
  assert.equal(own.taskPattern('AUFGABE 4').before, 'AUFGABE ');
  for (const text of ['Aufgaben für heute', 'Der Igel', '1.5 Liter Wasser', '2026 war ein Jahr', '']) assert.equal(own.taskPattern(text), null, text);
});

test('tasks: words, punctuation and formatting of label and text', () => {
  const d = own.derive(sample([p('Der Igel lebt im Garten.'), task(1), p('______'), task(2, 'Schreibe drei Sätze.')]));
  assert.equal(d.own, true);
  assert.equal(d.task.before, 'Aufgabe ');
  assert.equal(d.task.after, ':');
  assert.equal(d.task.gap, ' ');
  assert.equal(d.task.sameLine, true);
  assert.deepEqual([d.task.label.b, d.task.label.u, d.task.text.b, d.task.text.u], [true, true, false, false]);
});

test('tasks: the most common look wins over one odd header', () => {
  const odd = p([run('Aufgabe 1.', { ...BODY, i: true }), run(' Lies.')]);
  const d = own.derive(sample([odd, task(2), task(3)]));
  assert.equal(d.task.after, ':');
  assert.equal(d.task.label.u, true);
});

test('tasks: the instruction on the next line', () => {
  const d = own.derive(sample([p([run('Aufgabe 1', LABEL)]), p('Lies den Text.'), p([run('Aufgabe 2', LABEL)]), p('Male ein Bild.')]));
  assert.equal(d.task.sameLine, false);
  assert.equal(d.task.after, '');
});

test('tasks: numbers alone only when they are formatted as headers', () => {
  const list = own.derive(sample([p('Du brauchst:'), p('1. Eier'), p('2. Mehl'), p('3. Milch')]));
  assert.equal(list.task, null);
  assert.equal(list.own, false);
  const bold = { ...BODY, b: true };
  const heads = own.derive(sample([p([run('1. ', bold), run('Lies den Text.')]), p('Der Igel lebt im Garten.'), p([run('2. ', bold), run('Male.')])]));
  assert.equal(heads.task.before, '');
  assert.equal(heads.task.after, '.');
  assert.equal(heads.task.label.b, true);
  const once = own.derive(sample([p([run('1. ', bold), run('Advent')]), p('Text')]));
  assert.equal(once.task, null, 'one numbered line is not a pattern');
});

test('tasks: numbered automatically by the editor', () => {
  const bold = { ...BODY, b: true };
  const d = own.derive(sample([p([run('Lies den Text.', bold)], { auto: true }), p('Der Igel lebt im Garten.'), p([run('Male den Igel.', bold)], { auto: true })]));
  assert.equal(d.task.before + '1' + d.task.after, '1.');
  assert.equal(d.task.label.b, true);
  assert.equal(own.derive(sample([p('Eier', { auto: true }), p('Mehl', { auto: true })])).task, null, 'a plain list');
});

test('tasks: also inside a table that lays out the sheet', () => {
  const d = own.derive(sample([{ ...task(1), inTable: true }, { ...task(2), inTable: true }]));
  assert.equal(d.task.before, 'Aufgabe ');
});

test('a sentence about a task is not a task header', () => {
  assert.equal(own.derive(sample([p('Aufgabe 3 fand ich gestern besonders schwer, weil der Text so lang war und ich nicht fertig wurde.')])).task, null);
});

test('a sentence, a timetable, chapters and a list of points are no tasks', () => {
  const bold = { ...BODY, b: true };
  const heading = (text, level = 2) => p([run(text, bold)], { style: `Heading ${level}`, level });
  const cell = (text, index = 1) => p([run(text, bold)], { inTable: true, index });
  for (const [what, list] of Object.entries({
    sentences: [p('Aufgabe 3 fand ich schwer.'), p('Station 4 ist heute geschlossen.')],
    'bold sentence': [p([run('Station 4 ist heute geschlossen.', bold)])],
    timetable: [cell('1. Stunde'), cell('Mathematik'), cell('2. Stunde'), cell('Deutsch')],
    'lessons as headings': [p([run('1. Stunde', bold)]), p('Wir lesen.'), p([run('2. Stunde', bold)])],
    history: [heading('1. Weltkrieg'), p('Er begann 1914.'), heading('2. Weltkrieg')],
    chapters: [p([run('Einleitung', bold)], { level: 1, auto: '%1' }), p([run('Ziele', bold)], { level: 2, auto: '%1.%2' }), p([run('Methoden', bold)], { level: 1, auto: '%1' })],
  })) {
    const d = own.derive(sample([p('Ein ganz normaler Text steht hier und ist lang genug.'), ...list]));
    assert.deepEqual([d.task, d.own], [null, false], what);
  }
  for (const list of [
    [p('Aufgabe 1 Lies den Text.'), p('Aufgabe 2 (4 P.)')],
    [heading('1. Lies den Text'), p('Der Igel lebt im Garten.'), heading('2. Rechne aus')],
    [p([run('Hörverstehen (5 Punkte)', bold)], { auto: '%1.' }), p('Der Igel lebt im Garten.'), p([run('Leseverstehen (5 Punkte)', bold)], { auto: '%1.' })],
  ]) assert.ok(own.derive(sample([p('Ein ganz normaler Text steht hier und ist lang genug.'), ...list])).task, list[0].text);
});

test('a table of points does not decide how tasks look', () => {
  const points = ['Aufgabe 1', 'Aufgabe 2', 'Aufgabe 3', 'Summe'].map((text) => p(text, { inTable: true, index: 0 }));
  const d = own.derive(sample([...points, p([run('Aufgabe 1:', LABEL), run(' Lies den Text.')], { index: 2 }), p('Der Igel lebt im Garten.', { index: 3 })]));
  assert.deepEqual([d.task.after, d.task.label.u, d.task.sameLine], [':', true, true]);
  assert.equal(own.derive(sample([...points, p('Der Igel lebt im Garten.', { index: 3 })])).task, null);
});

test('outline: the tasks and headings of the sheet', () => {
  const s = sample([p([run('Der Igel', { ...BODY, b: true, size: 16 })]), p([run('Station 1:', LABEL), run(' Lies.')]), p('Der Igel lebt im Garten.'), p([run('Station 2:', LABEL), run(' Male.')])]);
  const { tasks, headings } = own.outline(s);
  assert.deepEqual(tasks.map((t) => [t.index, t.number, t.after, t.rest]), [[s.paragraphs[1].index, '1', ':', 'Lies.'], [s.paragraphs[3].index, '2', ':', 'Male.']]);
  assert.deepEqual(headings, [s.paragraphs[0]]);
  assert.deepEqual(own.outline(null), { tasks: [], headings: [] });
});

test('heading levels keep their styles', () => {
  const h = (text, level, size) => p([run(text, { ...BODY, b: true, size })], { style: `Heading ${level}`, level });
  const styled = own.derive(sample([h('Der Igel', 1, 18), h('Nahrung', 2, 14), p('Der Igel frisst Käfer.'), h('Feinde', 2, 14)]));
  const styles = (d) => [1, 2, 3].map((level) => layout.compose([{ type: 'heading', level, text: 'Neu' }], { theme: own.theme(d) }).elements[0].style);
  assert.deepEqual(styles(styled), ['Heading 1', 'Heading 2', 'Heading 3']);
  const typed = own.derive(sample([p([run('Der Igel', { ...BODY, b: true, size: 18 })]), p([run('Nahrung', { ...BODY, b: true })]), p('Der Igel frisst Käfer.')]));
  assert.deepEqual(styles(typed), [undefined, undefined, undefined]);
  const later = own.merge(own.derive(sample([], { border: { color: '#000000', size: 4 } })), { ...styled, own: true });
  assert.deepEqual(styles(later), ['Heading 1', 'Heading 2', 'Heading 3']);
});

test('our own task headers (with a badge) are not copied', () => {
  assert.equal(own.derive(sample([{ ...task(1), task: true }])).task, null);
});

test('letterhead: header or footer with content, but not the ones the assistant wrote', () => {
  assert.equal(own.derive(sample([p('')], { header: ' \n ' })).own, false, 'an empty paragraph is no header');
  const d = own.derive(sample([p('')], { header: 'Musterschule', footer: 'Seite 1 von 2' }));
  assert.equal(d.letterhead, true);
  assert.equal(d.own, true);
  assert.equal(own.derive(sample([p('')], { header: '', headerMedia: true })).letterhead, true, 'a logo is a header');
  const mine = `${own.fingerprint('Musterschule')} ${own.fingerprint('Seite 1 von 2')}`;
  assert.equal(own.derive(sample([p('')], { header: 'Musterschule', footer: 'Seite 1 von 3', mine })).own, false, 'the number of pages does not count');
  assert.equal(own.derive(sample([p('')], { header: 'Musterschule 5b, Frau Beispiel', footer: 'Seite 1 von 3', mine })).own, true, 'edited by the teacher');
  assert.equal(own.derive(sample([p('')], { header: 'Musterschule', footer: 'Seite 1', headerMedia: true, mine })).own, true, 'a logo was added');
  assert.equal(own.derive(sample([p('')], { footer: 'Seite 1', mine: `${own.fingerprint('Musterschule')} -` })).own, true, 'the footer is not the one of the assistant');
  assert.equal(own.fingerprint('Musterschule\tKlasse 3'), own.fingerprint(' Musterschule Klasse 12\n'), 'the editors deliver tabs and lines differently');
  assert.ok(mine.length < 60);
});

test('a footer with nothing but a page number belongs to the teacher', () => {
  const footer = (mine) => own.derive(sample([], { footer: '3', mine })).letterhead;
  assert.equal(footer(null), true);
  assert.equal(footer('abc-3 -'), true);
  assert.equal(footer(`abc-3 ${own.fingerprint('1')}`), false);
});

test('a page border is an own design, two typed lines are not', () => {
  assert.equal(own.derive(sample([p('')], { border: { color: '#2e7d32', size: 12 } })).own, true);
  assert.equal(own.derive(sample([p('Thema: Igel'), p('Klasse 3')])).own, false);
});

test('fields for the name', () => {
  assert.equal(own.derive(sample([p('')], { header: 'Musterschule\tName: ______ Klasse: ___' })).nameIn, 'header');
  assert.equal(own.derive(sample([p('')], { header: 'Name:' })).nameIn, 'header');
  assert.equal(own.derive(sample([p('')], { header: 'Schule ohne Namen, Der Name der Rose' })).nameIn, null);
  const d = own.derive(sample([p('Name: ________ Datum: ____'), task(1)]));
  assert.equal(d.nameIn, 'body');
  assert.equal(d.nameLine.text, 'Name: ________ Datum: ____');
});

test('font and size of the text, when they are not those of the document anyway', () => {
  const comic = { ...BODY, font: 'Comic Sans MS', size: 14 };
  const d = own.derive(sample([p([run('Der Igel lebt im Garten und schläft im Winter.', comic)]), p('kurz'), task(1)]));
  assert.deepEqual([d.font, d.size], ['Comic Sans MS', 14]);
  const same = own.derive(sample([p('Der Igel lebt im Garten.'), task(1)]));
  assert.deepEqual([same.font, same.size], [null, null]);
  const template = own.derive(sample([p('', { mark: comic })], { header: 'Schule' }));
  assert.deepEqual([template.font, template.size], ['Comic Sans MS', 14], 'an empty template: what typing there would look like');
});

test('title, headings and accent colour', () => {
  const big = { ...BODY, b: true, size: 20, color: '#2e7d32' };
  const d = own.derive(sample([p([run('Der Igel', big)], { jc: 'center' }), p('Der Igel lebt im Garten.'), task(1), p([run('Merke', { ...BODY, b: true, size: 14 })]), task(2)]));
  assert.equal(d.title.run.size, 20);
  assert.equal(d.title.props.jc, 'center');
  assert.equal(d.heading.run.size, 14);
  assert.equal(d.accent, '#2e7d32');
  assert.equal(own.derive(sample([task(1)], { border: { color: '#1565c0', size: 8 } })).accent, '#1565c0', 'else the colour of the border');
  assert.equal(own.derive(sample([task(1)], { border: { color: '#000000', size: 8 } })).accent, null, 'black and grey are no accent');
});

test('theme: colours of the sheet, never the violet of "document"', () => {
  const plain = own.theme(own.derive(sample([task(1)])));
  assert.equal(plain.id, 'document');
  assert.ok(!/4f46e5|3730a3|eef2ff|ebedf5/i.test(JSON.stringify(plain)));
  assert.equal(plain.colors.badgeFill, '#000000');
  assert.equal(plain.boxes.tip.border, '#000000');
  assert.equal(plain.boxes.tip.fill, null);
  const green = own.theme(own.derive(sample([task(1)], { border: { color: '#2e7d32', size: 8 } })));
  assert.equal(green.boxes.tip.border, '#2e7d32');
  assert.match(green.boxes.tip.fill, /^#e[0-9a-f]f[0-9a-f]e[0-9a-f]$/);
  const yellow = own.theme(own.derive(sample([task(1)], { border: { color: '#ffeb3b', size: 8 } })));
  assert.notEqual(yellow.boxes.tip.title, '#ffeb3b', 'text in light yellow could not be read');
  const table = own.theme(own.derive(sample([task(1)], { tables: [{ index: 3, block: null, widthMm: 170, border: { color: '#888888', size: 8 }, head: { shd: '#dddddd', b: true, color: null } }] })));
  assert.deepEqual([table.colors.border, table.colors.tableHeader], ['#888888', '#dddddd']);
});

test('describe tells the AI what is there and what to leave out', () => {
  const text = own.describe(own.derive(sample([task(1)], { header: 'Musterschule\tName: ____', footer: 'Fr. Beispiel', border: { color: '#2e7d32', size: 12 } })));
  assert.match(text, /^OWN DESIGN/);
  assert.match(text, /"Musterschule\s+Name: ____"/);
  assert.match(text, /"Fr\. Beispiel"/);
  assert.match(text, /page border/);
  assert.match(text, /"Aufgabe 1: …"/);
  assert.match(text, /no name_line/);
  assert.equal(own.describe(own.derive(sample([p('Text')]))), '');
});

// ---------------------------------------------------------------------------
// New content in this look (worksheet-layout.js, worksheet-docx.js)
// ---------------------------------------------------------------------------
const layout = require('../worksheet-layout.js');
const docx = require('../worksheet-docx.js');
const compose = (blocks, design, extra) => layout.compose(blocks, { theme: own.theme(design), lang: 'de', textWidthMm: 170, ...extra });
const textOf = (el) => el.runs.map((r) => (r.tab ? '\t' : r.br ? '\n' : r.image ? '▣' : r.text)).join('');
const SHEET = sample([p('Der Igel lebt im Garten.'), { ...task(1), before: 120, after: 60, jc: 'left' }, { ...task(2), before: 120, after: 60, jc: 'left' }]);

test('a new task looks like the ones of the document, without badge and theme fonts', () => {
  const { elements } = compose([{ type: 'task', number: 3, instruction: 'Schreibe **drei** Sätze.' }], own.derive(SHEET));
  assert.equal(elements.length, 1);
  assert.equal(textOf(elements[0]), 'Aufgabe 3: Schreibe drei Sätze.');
  assert.deepEqual(elements[0].runs[0], { text: 'Aufgabe 3:', b: true, i: false, u: true, size: 12, font: 'Liberation Serif', exact: true });
  assert.deepEqual([elements[0].runs[2].b, elements[0].runs[2].u, elements[0].runs[2].exact], [false, false, true]);
  assert.equal(elements[0].runs[3].b, true, 'bold in the instruction stays bold');
  assert.deepEqual([elements[0].before, elements[0].after, elements[0].style], [120, 60, undefined]);
});

test('tasks: the numbers go on, points at the right margin, a title', () => {
  const { elements } = compose([{ type: 'task', instruction: 'Lies.', points: 4 }, { type: 'task', title: 'Schreiben', instruction: 'Schreibe.' }], own.derive(SHEET), { taskStart: 2 });
  assert.equal(textOf(elements[0]), 'Aufgabe 3: Lies.\t___ / 4 P.');
  assert.deepEqual(elements[0].tabs, [{ pos: layout.tw(170), type: 'right' }]);
  assert.equal(textOf(elements[1]), 'Aufgabe 4: Schreiben');
  assert.equal(textOf(elements[2]), 'Schreibe.');
});

test('tasks: a tab after the label keeps its place next to the points', () => {
  const d = own.derive(sample([p([run('1.', { ...BODY, b: true }), run('\tLies den Text.')]), p('Der Igel lebt im Garten.'), p([run('2.', { ...BODY, b: true }), run('\tMale.')])]));
  const { elements } = compose([{ type: 'task', number: 3, instruction: 'Rechne.', points: 2 }], d);
  assert.equal(textOf(elements[0]), '3.\tRechne.\t___ / 2 P.');
  assert.deepEqual(elements[0].tabs.map((t) => t.type), ['left', 'right']);
});

test('tasks: the instruction on the next line', () => {
  const d = own.derive(sample([p([run('Aufgabe 1', LABEL)]), p('Lies den Text.'), p([run('Aufgabe 2', LABEL)]), p('Male ein Bild.')]));
  const { elements } = compose([{ type: 'task', number: 3, instruction: 'Rechne.' }], d);
  assert.deepEqual(elements.map(textOf), ['Aufgabe 3', 'Rechne.']);
  assert.equal(elements[1].runs[0].u, undefined);
});

test('title and headings take the look of the document', () => {
  const big = { ...BODY, b: true, size: 20, color: '#2e7d32' };
  const d = own.derive(sample([p([run('Der Igel', big)], { jc: 'center', level: 1 }), task(1), p([run('Merke', { ...BODY, i: true, size: 14 })]), task(2)]));
  const { elements } = compose([{ type: 'title', text: 'Der Fuchs' }, { type: 'heading', text: 'Zu Hause', level: 2 }], d);
  assert.deepEqual([elements[0].runs[0].size, elements[0].runs[0].color, elements[0].jc, elements[0].style], [20, '#2e7d32', 'center', 'Heading 1']);
  assert.deepEqual([elements[1].runs[0].i, elements[1].runs[0].b, elements[1].style], [true, false, undefined]);
});

test('headings nobody has written yet: the font of the text, not the one of the heading styles', () => {
  const comic = { ...BODY, font: 'Comic Sans MS', size: 14 };
  const d = own.derive(sample([p([run('Der Igel lebt im Garten.', comic)])], { header: 'Schule' }));
  const { elements } = compose([{ type: 'heading', text: 'Merke', level: 2 }], d);
  assert.deepEqual(elements[0].runs[0], { text: 'Merke', font: 'Comic Sans MS', size: 16, b: true, exact: true });
});

test('name line: left out when the header has the field, else as in the document', () => {
  const inHeader = compose([{ type: 'name_line' }, { type: 'paragraph', text: 'Text' }], own.derive(sample([task(1)], { header: 'Name: ____' })));
  assert.equal(inHeader.elements.length, 1);
  assert.match(inHeader.warnings.join(), /name_line left out/);
  const typed = compose([{ type: 'name_line' }], own.derive(sample([p('Name: ________ Datum: ____'), task(1)])));
  assert.equal(textOf(typed.elements[0]), 'Name: ________ Datum: ____');
  assert.equal(compose([{ type: 'name_line' }], own.derive(SHEET)).elements[0].t, 'table');
});

test('subject and grade are not repeated under a letterhead', () => {
  const r = compose([{ type: 'title', text: 'Der Igel', subject: 'Sachkunde', grade: '3a' }], own.derive(sample([task(1)], { header: 'Sachkunde 3a' })));
  assert.equal(r.elements.length, 1);
  assert.match(r.warnings.join(), /subject and grade/);
});

test('without tasks to copy: our layout in the colours of the sheet', () => {
  const d = own.derive(sample([p('')], { header: 'Schule', border: { color: '#2e7d32', size: 12 } }));
  const { elements } = compose([{ type: 'task', number: 1, instruction: 'Lies.' }], d);
  assert.match(elements[0].runs[0].image.svg, /#2e7d32/i);
  assert.equal(elements[0].runs[2].font, undefined);
});

test('templates: headings in the font and colour of the sheet, unless it has heading styles of its own', () => {
  const heading = (color) => ({ b: false, i: false, u: false, color, size: 16, font: 'Arial' });
  const template = (headings, extra) => own.derive(sample([p('', { mark: BODY })], { header: 'Schule', headings, ...extra }));
  const run = (d) => compose([{ type: 'heading', text: 'Merke', level: 2 }], d).elements[0].runs[0];
  // the blue that every program brings along, or no such style at all
  for (const d of [template([1, 2, 3].map(() => heading('#376092')), { border: { color: '#2e7d32', size: 12 } }), template([null, null, null], { border: { color: '#2e7d32', size: 12 } })]) {
    const r = run(d);
    assert.deepEqual([r.exact, r.b, r.font, r.color, r.size], [true, true, 'Liberation Serif', '#2e7d32', 14]);
  }
  const school = template([heading('#c62828'), heading('#c62828'), heading('#0f4761')]);
  assert.equal(run(school).exact, undefined, 'the style of the school');
  assert.equal(school.accent, '#c62828');
  assert.equal(run(template([null, heading(null), null])).exact, undefined, 'black was chosen, too');
});

test('spacing that was set by hand is copied, the one of the document style is not', () => {
  const line = { value: 1.5, rule: 'auto' };
  const defaults = { font: 'Liberation Serif', size: 12, line: { value: 1, rule: 'auto' }, after: 0 };
  const loose = own.derive(sample([p('Der Igel lebt.', { line, after: 0 }), { ...task(1), line, after: 0 }], { defaults }));
  assert.deepEqual([loose.line, loose.after], [1.5, null]);
  assert.deepEqual(compose([{ type: 'paragraph', text: 'Text' }], loose).elements[0].line, line);
});

test('every block can be built in an own design, without the violet of "document"', () => {
  const blocks = require('./all-blocks.js');
  for (const d of [own.derive(SHEET), own.derive(sample([p('')], { header: 'Schule', border: { color: '#2e7d32', size: 12 } }))]) {
    for (const b of Array.isArray(blocks) ? blocks : blocks.ALL_BLOCKS || Object.values(blocks)[0]) {
      const r = compose([b], d);
      assert.ok(!/4f46e5|3730a3|eef2ff|ebedf5/i.test(JSON.stringify(r.elements).replace(/"abc":"[^"]*"/g, '')), b.type);
    }
  }
});

test('Word content: copied formats say what they are not, and keep their font', () => {
  const { elements } = compose([{ type: 'task', number: 3, instruction: 'Lies.' }], own.derive(SHEET));
  const xml = docx.build(elements, { token: 't' }).body;
  const runs = xml.split('<w:r>').slice(1);
  assert.match(runs[0], /<w:b\/><w:bCs\/><w:i w:val="0"\/>.*<w:color w:val="auto"\/>.*<w:u w:val="single"\/>/);
  assert.match(runs[2], /w:ascii="Liberation Serif".*<w:b w:val="0"\/>.*<w:u w:val="none"\/>/);
});

test('the look stays known after the old content was deleted', () => {
  const before = own.derive(sample([p([run('Der Igel lebt im Garten.', { ...BODY, font: 'Comic Sans MS' })]), task(1)]));
  const after = own.merge(own.derive(sample([p('')])), before);
  assert.deepEqual([after.own, after.task, after.font], [true, before.task, 'Comic Sans MS']);
  const other = own.merge(own.derive(sample([p([run('Übung 1)', { ...BODY, b: true }), run(' Lies.')])])), before);
  assert.equal(other.task.before, 'Übung ', 'what the document shows counts');
  const none = own.derive(sample([p('')]));
  assert.equal(own.merge(none, null), none);
  const letterhead = own.derive(sample([p('')], { header: 'Musterschule' }));
  assert.equal(own.merge(none, letterhead).own, false, 'the user wanted another header');
});

/** The template of a teacher: a line for the name above a large frame. head: its format, mark: the one of the empty frame. */
function template({ head = { ...BODY, font: 'Arial', size: 16 }, mark = { ...BODY, font: 'Calibri', size: 11 }, inside = [], border = '#000000' } = {}) {
  const cells = ['Name:', 'Datum:', 'HSU'].map((t) => p([run(t, head)], { inTable: true }));
  const frame = inside.length ? inside : [p([], { mark })];
  return sample([...cells, ...frame.map((x, i) => ({ ...x, index: i, frame: 1 }))], {
    defaults: { font: 'Calibri', size: 11 }, frame: { head: 'Name: | Datum: | HSU', border: { color: border, size: 4 } },
  });
}

test('frame: a template with a frame is an own design, the line above it has the field for the name', () => {
  const d = own.derive(template());
  assert.equal(d.own, true);
  assert.equal(d.nameIn, 'header');
  assert.equal(d.accent, null);
  assert.equal(own.derive(template({ border: '#c00000' })).accent, '#c00000');
  const text = own.describe(d);
  assert.match(text, /a frame for the content of each sheet, above it the line "Name: \| Datum: \| HSU"/);
  assert.match(text, /no name_line \(the top of the sheet has the field\)/);
  assert.match(text, /text in Arial 16 pt/);
});

test('frame: font of the text – what is in the frame, else what was chosen for it, else the one of the line above', () => {
  const font = (d) => [d.font, d.size];
  assert.deepEqual(font(own.derive(template())), ['Arial', 16]);
  assert.deepEqual(font(own.derive(template({ mark: { ...BODY, font: 'Verdana', size: 14 } }))), ['Verdana', 14]);
  assert.deepEqual(font(own.derive(template({ inside: [p([run('Der Igel lebt im Garten.', { ...BODY, font: 'Verdana', size: 13 })])] }))), ['Verdana', 13]);
  // small print or a huge line above the frame says nothing about the size of the text
  assert.deepEqual(font(own.derive(template({ head: { ...BODY, font: 'Arial', size: 9 } }))), ['Arial', null]);
  assert.deepEqual(font(own.derive(template({ head: { ...BODY, font: 'Arial', size: 28 } }))), ['Arial', null]);
});

test('frame: tasks in tables of different frames are told apart', () => {
  // the same index in two frames: a table of points next to a table with the tasks
  const points = ['Aufgabe 1', 'Aufgabe 2'].map((t) => ({ ...p([run(t)], { inTable: true }), index: 3, frame: 1 }));
  const tasks = [1, 2].map((n) => ({ ...task(n, 'Schreibe einen Satz über den Igel.'), inTable: true, index: 3, frame: 2 }));
  const s = sample([...points, ...tasks], { frame: { head: '', border: null } });
  assert.deepEqual(own.outline(s).tasks.map((t) => t.paragraph.frame), [2, 2]);
});
