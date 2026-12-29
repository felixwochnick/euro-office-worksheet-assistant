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

test('our own task headers (with a badge) are not copied', () => {
  assert.equal(own.derive(sample([{ ...task(1), task: true }])).task, null);
});

test('letterhead: header or footer with content, but not the ones the assistant wrote', () => {
  assert.equal(own.derive(sample([p('')], { header: ' \n ' })).own, false, 'an empty paragraph is no header');
  const d = own.derive(sample([p('')], { header: 'Musterschule', footer: 'Seite 1 von 2' }));
  assert.equal(d.letterhead, true);
  assert.equal(d.own, true);
  assert.equal(own.derive(sample([p('')], { header: '', headerMedia: true })).letterhead, true, 'a logo is a header');
  const mine = own.fingerprint('Musterschule', 'Seite 1 von 2');
  assert.equal(own.derive(sample([p('')], { header: 'Musterschule', footer: 'Seite 1 von 3', mine })).own, false, 'the number of pages does not count');
  assert.equal(own.derive(sample([p('')], { header: 'Musterschule 5b, Frau Beispiel', footer: 'Seite 1 von 3', mine })).own, true, 'edited by the teacher');
  assert.ok(mine.length < 40);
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
