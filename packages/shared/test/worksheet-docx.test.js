'use strict';
// Unit tests for the Word documents: worksheet-docx.js (layout elements -> WordprocessingML), worksheet-docx-read.js (back)
// and latex-omml.js (formulas).
const test = require('node:test');
const assert = require('node:assert/strict');
const { DOMParser } = require('@xmldom/xmldom');
const layout = require('../worksheet-layout.js');
const themes = require('../worksheet-themes.js');
const docx = require('../worksheet-docx.js');
const reader = require('../worksheet-docx-read.js');
const omml = require('../latex-omml.js');
const { ALL_BLOCKS } = require('./all-blocks.js');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const ABC = 'X:1\nL:1/4\nK:C treble\nC D "x<y&z" E F |\n';

/** What the panel does before it writes: pictures are drawn. */
function drawn(blocks, theme) {
  const r = layout.compose(blocks, { theme: theme || 'modern', lang: 'de', textWidthMm: 170 });
  layout.collectImages(r.elements).forEach((im) => {
    Object.assign(im, { dataUrl: PNG, wEmu: 360000, hEmu: 180000 });
    if (im.kind === 'staff' || im.kind === 'empty_staves') im.alt = ABC;
  });
  return r.elements;
}
const parse = (xml) => {
  const errors = [];
  const doc = new DOMParser({ onError: (level, msg) => errors.push(`${level}: ${msg}`) }).parseFromString(xml, 'text/xml');
  assert.deepEqual(errors, []);
  return doc;
};
const read = (built, opts) => { const xml = docx.flatPackage(built, opts); parse(xml); return reader.read(xml, DOMParser); };
const plain = (e) => (e.runs || []).map((r) => r.text || (r.tab ? '\t' : r.br ? '\n' : '')).join('');

test('every block type in every theme is written and read back', () => {
  for (const theme of themes.THEME_IDS) {
    const elements = drawn(ALL_BLOCKS, theme);
    const built = docx.build(elements, { token: theme, textWidth: 9638 });
    assert.deepEqual(built.warnings, [], theme);
    const model = read(built);
    assert.equal(model.elements.length, built.parts.length);
    // paragraphs that separate two tables come in addition
    const separators = elements.filter((e, i) => i && e.t === 'table' && elements[i - 1].t === 'table').length;
    assert.equal(built.parts.length, elements.length + separators);
    let at = 0;
    elements.forEach((e, i) => {
      if (i && e.t === 'table' && elements[i - 1].t === 'table') assert.ok(reader.isEmpty(model.elements[at++]));
      const m = model.elements[at++];
      assert.equal(m.type, e.t === 'table' ? 'table' : 'paragraph');
      if (e.t === 'table') assert.equal(m.rows.length, e.rows.length);
      else if (!(e.runs || []).some((r) => r.math)) assert.equal(m.text, plain(e));
    });
    const out = reader.elements(model, { check: true });
    const descriptions = layout.collectImages(elements).map((im) => im.alt || '');
    assert.equal(out.elements.filter((e) => e.task).length, elements.filter((e) => JSON.stringify(e).includes('WSTASK ')).length, `${theme}: tasks`);
    assert.ok(descriptions.some((d) => d.includes('WSGRAPHIC ')) && out.elements.some((e) => e.graphic), `${theme}: graphics`);
    assert.ok(out.elements.some((e) => e.block), `${theme}: blocks`);
    assert.ok(out.elements.some((e) => e.abc === ABC), `${theme}: the notes keep their line breaks`);
  }
});

test('the outline has what the assistant needs', () => {
  const built = docx.build(drawn([
    { type: 'title', text: 'Brüche' },
    { type: 'heading', text: 'Kürzen', level: 1 },
    { type: 'task', number: 1, text: 'Kürze die Brüche.', points: 4 },
    { type: 'lines', count: 3 },
    { type: 'list', style: 'numbered', items: ['eins', 'zwei'] },
  ], 'document'), { token: 't' });
  const o = reader.outline(read(built), { cursor: 2, props: { theme: 'modern', lang: 'de' } });
  assert.equal(o.total_elements, built.parts.length);
  assert.deepEqual([o.cursor_index, o.worksheet], [2, { theme: 'modern', lang: 'de' }]);
  const heading = o.elements.find((e) => e.text === 'Kürzen');
  assert.deepEqual([heading.is_heading, heading.heading_level, heading.style], [true, 1, 'heading 1']);
  assert.equal(o.elements.filter((e) => e.list_item).length, 2);
  assert.ok(o.elements.some((e) => e.task && String(e.task.number) === '1'));
  // an index outside of the document is no cursor
  assert.equal(reader.outline(read(built), { cursor: 999 }).cursor_index, null);
});

test('texts with special characters', () => {
  const texts = ['a < b & c > d "e" \'f\'', 'Emoji 🎵 und 𝄞', 'halbes Zeichen \ud83c hier', 'Steuer\u0000\u000bzeichen', 'Tab\tund\nZeile', '  zwei Leerzeichen  '];
  const built = docx.build(texts.map((text) => ({ t: 'p', runs: [{ text, b: true, font: 'Open "Sans" & <Co>' }] })), {});
  assert.deepEqual(read(built).elements.map((e) => e.text), ['a < b & c > d "e" \'f\'', 'Emoji 🎵 und 𝄞', 'halbes Zeichen  hier', 'Steuerzeichen', 'Tab\tund\nZeile', '  zwei Leerzeichen  ']);
});

test('tables: fixed widths, no merging, a paragraph at the end of a cell', () => {
  const cell = (content) => ({ content });
  const p = { t: 'p', runs: [{ text: 'x' }] };
  const inner = { t: 'table', rows: [{ cells: [cell([p]), cell([p])] }] };
  const built = docx.build([{ t: 'table', widths: [25, 75], rows: [{ cells: [cell([p]), cell([inner])] }] }, inner], { textWidth: 8000 });
  assert.equal(built.parts.length, 3);
  assert.deepEqual([...built.parts[0].matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map((m) => Number(m[1])), [2000, 6000, 2892, 2892]);
  assert.match(built.parts[0], /<\/w:tbl><w:p>.*?<\/w:p><\/w:tc><\/w:tr><\/w:tbl>$/);
  const model = read(built);
  assert.deepEqual(model.elements.map((e) => [e.type, e.firstParagraph, e.lastParagraph]), [['table', 0, 3], ['paragraph', 4, 4], ['table', 5, 6]]);
});

test('rows stay on one page, only columns may go on; the header is repeated', () => {
  const trPr = (block) => [...docx.build(drawn([block])).body.matchAll(/<w:tr>(?:<w:trPr>(.*?)<\/w:trPr>)?/g)].map((m) => m[1] || '');
  assert.deepEqual(trPr({ type: 'table', rows: [['Tier', 'Laut'], ['Hund', 'wau']] }), ['<w:cantSplit/><w:tblHeader/>', '<w:cantSplit/>']);
  assert.deepEqual(trPr({ type: 'box', variant: 'rule', title: 'Merke', text: 'Satz.' }), ['<w:cantSplit/>']);
  assert.equal(trPr({ type: 'columns', columns: [[{ type: 'paragraph', text: 'a' }], [{ type: 'paragraph', text: 'b' }]] })[0], '');
});

test('lists: every list its own numbering, unique across insertions', () => {
  const item = (ref, type) => ({ t: 'p', runs: [{ text: ref }], numbering: { ref, type } });
  const elements = [item('a', 'numbered'), item('a', 'numbered'), item('b', 'checkbox'), item('c', 'letters')];
  const ids = (token) => [...docx.flatPackage(docx.build(elements, { token })).matchAll(/<w:nsid w:val="(\w+)"/g)].map((m) => m[1]);
  assert.equal(ids('one').length, 3);
  assert.equal(new Set([...ids('one'), ...ids('two')]).size, 6);
  assert.deepEqual(read(docx.build(elements, {})).elements.map((e) => e.list), [true, true, true, true]);
});

test('the same picture is stored once, a broken one is left out and reported', () => {
  const pic = (dataUrl) => ({ t: 'p', runs: [{ image: { dataUrl, wEmu: 1000, hEmu: 1000, alt: 'Bild' } }] });
  const built = docx.build([pic(PNG), pic(PNG), pic('data:image/webp;base64,AAAA')], {});
  assert.deepEqual([built.images.length, built.warnings.length], [1, 1]);
  const ids = [...built.body.matchAll(/<wp:docPr id="(\d+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, 2);
});

test('a complete .docx: header, footer, page, properties', () => {
  const p = (runs) => docx.build([{ t: 'p', runs }], { token: 'x' });
  const files = docx.files(p([{ text: 'Inhalt' }]), {
    header: p([{ text: 'Schule' }, { image: { dataUrl: PNG, wEmu: 1, hEmu: 1 } }]), footer: p([{ pageNum: true }, { text: ' von ' }, { pagesCount: true }]),
    page: { width: 16838, height: 11906, columns: 2 }, properties: { WorksheetTheme: 'modern' }, title: 'A & B',
  });
  for (const [name, content] of Object.entries(files)) if (typeof content === 'string') parse(content);
  for (const m of files['[Content_Types].xml'].matchAll(/PartName="\/([^"]+)"/g)) assert.ok(files[m[1]], m[1]);
  for (const name of Object.keys(files).filter((n) => n.endsWith('.rels') && n !== '_rels/.rels')) {
    for (const m of files[name].matchAll(/Target="([^"]+)"/g)) assert.ok(files[`word/${m[1]}`], `${name}: ${m[1]}`);
  }
  const model = reader.read(files['word/document.xml'], DOMParser);
  const info = reader.docInfo(model, { theme: 'modern' });
  assert.deepEqual([info.theme, info.pageWidthMm, info.pageHeightMm, info.empty], ['modern', 297, 210, false]);
  assert.equal(info.textWidthMm, Math.round((297 - 40 - 10) / 2 * 10) / 10);
});

test('documents written by Word: content controls, changes, text boxes, inherited headings', () => {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"';
  const run = (t) => `<w:r><w:t>${t}</w:t></w:r>`;
  const xml = `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">
    <pkg:part pkg:name="/word/document.xml"><pkg:xmlData><w:document ${W}><w:body>
      <w:p><w:pPr><w:pStyle w:val="Eigene"/></w:pPr>${run('Kapitel')}</w:p>
      <w:sdt><w:sdtContent><w:p>${run('Inhalt 1')}</w:p><w:p>${run('Inhalt 2')}</w:p></w:sdtContent></w:sdt>
      <w:p>${run('alt')}<w:del><w:r><w:delText>weg</w:delText></w:r></w:del><w:ins>${run(' neu')}</w:ins>
        <w:r><mc:AlternateContent><mc:Choice><w:txbxContent><w:p>${run('Textfeld')}</w:p></w:txbxContent></mc:Choice><mc:Fallback>${run('doppelt')}</mc:Fallback></mc:AlternateContent></w:r></w:p>
      <w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4"/></w:pBdr></w:pPr></w:p>
      <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1134" w:left="1417"/></w:sectPr>
    </w:body></w:document></pkg:xmlData></pkg:part>
    <pkg:part pkg:name="/word/styles.xml"><pkg:xmlData><w:styles ${W}>
      <w:style w:type="paragraph" w:default="1" w:styleId="Standard"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Aptos"/><w:sz w:val="24"/></w:rPr></w:style>
      <w:style w:type="paragraph" w:styleId="berschrift1"><w:name w:val="heading 1"/><w:basedOn w:val="Standard"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style>
      <w:style w:type="paragraph" w:styleId="Eigene"><w:name w:val="Meine Überschrift"/><w:basedOn w:val="berschrift1"/></w:style>
    </w:styles></pkg:xmlData></pkg:part></pkg:package>`;
  const model = reader.read(xml, DOMParser);
  assert.deepEqual(model.elements.map((e) => [e.type, reader.plain(e), e.firstParagraph, e.lastParagraph]), [
    ['paragraph', 'Kapitel', 0, 0], ['blockLvlSdt', 'Inhalt 1\nInhalt 2', 1, 2], ['paragraph', 'alt neu', 3, 3], ['paragraph', '', 4, 4]]);
  const o = reader.outline(model, {}).elements;
  assert.deepEqual([o[0].is_heading, o[0].heading_level, o[2].is_heading], [true, 1, false]);
  const e = reader.elements(model, { from: 0, to: 3 }).elements;
  assert.deepEqual(e[0].format, { font: 'Aptos', size: 12, bold: false });
  assert.deepEqual([e[3].empty, e[3].line], [true, true]);
  assert.throws(() => reader.read('<kaputt', DOMParser));
});

test('section breaks and recorded changes', () => {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const text = (t, tag = 't') => `<w:r><w:${tag}>${t}</w:${tag}></w:r>`;
  const gone = '<w:p><w:pPr><w:rPr><w:del w:id="1"/></w:rPr></w:pPr></w:p>';
  const row = (pr) => `<w:tr>${pr}<w:tc><w:p>${text('Zelle')}</w:p></w:tc></w:tr>`;
  const model = reader.read(`<w:document ${W}><w:body>
    <w:p><w:pPr><w:sectPr/></w:pPr>${text('Ende')}</w:p>
    <w:p><w:pPr><w:rPr><w:del w:id="2"/></w:rPr></w:pPr><w:del>${text('weg', 'delText')}</w:del></w:p>
    <w:tbl>${row('<w:trPr><w:del w:id="3"/></w:trPr>')}</w:tbl>${gone}
    <w:tbl>${row('<w:trPr><w:del w:id="4"/></w:trPr>')}${row('')}</w:tbl><w:p/>
  </w:body></w:document>`, DOMParser);
  const marks = (list) => list.map((e) => (e.section_break ? 'section' : e.deleted ? 'deleted' : ''));
  const expected = ['section', 'deleted', 'deleted', 'deleted', '', ''];
  assert.deepEqual(marks(reader.outline(model, {}).elements), expected);
  assert.deepEqual(marks(reader.elements(model, { check: true }).elements), expected);
  // a deleted paragraph can still be brought back: it is not simply empty
  assert.deepEqual(model.elements.map(reader.isBlank), [false, false, false, false, false, true]);
});

test('where new content goes', () => {
  const p = (text, more) => ({ type: 'paragraph', text, drawings: [], headingLevel: null, ...more });
  const task = (n) => ({ drawings: [{ descr: `Aufgabe WSTASK {"number":"${n}"}` }] });
  const model = { elements: [p('Brüche', { headingLevel: 1 }), p('Wir üben Brüche kürzen.'), p('', task(1)), p(''), { type: 'table', rows: [] }, p('', task('2a')), p('')] };
  const at = (position, cursor) => { const r = reader.place(model, position, cursor); return r.error || [r.at, r.drop]; };
  assert.deepEqual(at('start', 5), [0, -1]);
  assert.deepEqual(at('end', 0), [6, -1]);
  assert.deepEqual(at('cursor', 1), [2, -1]);
  assert.deepEqual(at('cursor', 3), [3, 3]); // the empty paragraph with the cursor
  assert.deepEqual(at(undefined, null), [6, -1]); // cursor in a header: at the end
  assert.deepEqual(at({ after_paragraph_index: 4 }), [5, -1]);
  assert.match(at({ after_paragraph_index: 7 }), /out of range/);
  assert.deepEqual(at({ after_heading: 'brüche:' }), [1, -1]);
  assert.deepEqual(at({ after_heading: 'Aufgabe 2a' }), [6, -1]);
  assert.match(at({ after_heading: 'Geometrie' }), /No paragraph matching/);
  assert.deepEqual(reader.place({ elements: [p('')] }, 'end', 0), { at: 0, drop: 0 });
});

test('elements in Word\'s list of paragraphs', () => {
  const p = (first) => ({ type: 'paragraph', firstParagraph: first, lastParagraph: first });
  const t = (first, last) => ({ type: 'table', firstParagraph: first, lastParagraph: last });
  const model = { elements: [p(0), t(1, 4), p(5), t(6, 7), t(8, 9), p(10)] };
  assert.deepEqual(reader.locate(model, [0, 1, 1, 2, 1, 0, 1, 1, 1, 1, 0]), [[0, 0], [1, 4], [5, 5], [6, 7], [8, 9], [10, 10]]);
  // with an additional paragraph at the end of each row
  assert.deepEqual(reader.locate({ elements: [p(0), t(1, 4), p(5)] }, [0, 1, 1, 1, 1, 1, 1, 0]), [[0, 0], [1, 6], [7, 7]]);
  // something was typed in between: no guess
  assert.equal(reader.locate(model, [0, 1, 1, 2, 1, 0, 0, 1, 1, 1, 1, 0]), null);
  assert.equal(reader.locate(model, [0, 1, 1]), null);
  assert.equal(reader.locate({ elements: [p(0)] }, [0, 0]), null);
});

test('formulas', () => {
  const text = (latex) => { const r = omml.convert(latex); return [parse(`<x xmlns:m="m" xmlns:w="w">${r.xml}</x>`).documentElement.textContent.replace(/\u200b/g, ''), r.warnings.length]; };
  for (const [latex, expected] of [
    ['x^2+y^2=z^2', 'x2+y2=z2'], ['\\frac{1}{2}', '12'], ['\\sqrt[3]{27}=3', '327=3'], ['\\sum_{i=1}^{n} i', 'i=1ni'],
    ['\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}', '1234'], ['\\text{Fläche} = a \\cdot b', 'Fläche=a⋅b'], ['50\\,\\%', '50\u2009%'], ['90^\\circ', '90°'],
  ]) assert.deepEqual(text(latex), [expected, 0], latex);
  // Word rejects a document whose parts are in another order than the standard says
  assert.match(omml.convert('\\xcancel{12}').xml, /<m:strikeBLTR m:val="1"\/><m:strikeTLBR m:val="1"\/>/);
  // nothing disappears silently, nothing hangs or throws
  const [shown, warnings] = text('\\foo{x}');
  assert.ok(shown.includes('foo') && shown.includes('x') && warnings === 1, shown);
  for (const broken of ['x^', '}', '\\frac', '\\left(', '\\begin{matrix}', '{'.repeat(200), '\\', '&&&', 'a_b_c^d^e', '<&>']) text(broken);
});

// --- the look of a document (for worksheet-own-design.js) ---
const own = require('../worksheet-own-design.js');
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
/** A document as Word delivers it: theme fonts, styles based on each other, numbering. */
function wordDocument(body, { sect = '', styles = '' } = {}) {
  const part = (name, xml) => `<pkg:part pkg:name="${name}"><pkg:xmlData>${xml}</pkg:xmlData></pkg:part>`;
  return reader.read(`<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">${
    part('/word/document.xml', `<w:document ${W}><w:body>${body}<w:sectPr>${sect}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`)
  }${part('/word/theme/theme1.xml', '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements><a:fontScheme><a:majorFont><a:latin typeface="Aptos Display"/></a:majorFont><a:minorFont><a:latin typeface="Aptos"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>')
  }${part('/word/numbering.xml', `<w:numbering ${W}><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/><w:lvlText w:val="Aufgabe %1:"/><w:pPr><w:ind w:left="1418" w:hanging="1418"/></w:pPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num></w:numbering>`)
  }${part('/word/styles.xml', `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:asciiTheme="minorHAnsi"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="278" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
    <w:style w:type="paragraph" w:default="1" w:styleId="Standard"><w:name w:val="Normal"/></w:style>
    <w:style w:type="paragraph" w:styleId="berschrift1"><w:name w:val="heading 1"/><w:basedOn w:val="Standard"/><w:pPr><w:spacing w:before="360"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:rFonts w:asciiTheme="majorHAnsi"/><w:color w:val="2E7D32"/><w:sz w:val="40"/></w:rPr></w:style>
    <w:style w:type="character" w:styleId="Fett"><w:name w:val="Strong"/><w:rPr><w:b/></w:rPr></w:style>
    <w:style w:type="table" w:styleId="Tabellenraster"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="6" w:color="888888"/><w:insideH w:val="single" w:sz="6" w:color="888888"/></w:tblBorders></w:tblPr></w:style>${styles}</w:styles>`)
  }</pkg:package>`, DOMParser);
}
const wp = (runs, pPr = '') => `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${runs.map(([text, rPr = '']) => `<w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`).join('')}</w:p>`;

test('sample: formats as they are shown (defaults, styles, theme fonts, the run itself)', () => {
  const s = reader.sample(wordDocument(
    wp([['Der Igel', '<w:i/>']], '<w:pStyle w:val="berschrift1"/><w:jc w:val="center"/>') +
    wp([['Aufgabe 1:', '<w:rStyle w:val="Fett"/><w:u w:val="single"/>'], [' Lies.']], '<w:spacing w:after="0"/>')), { header: 'Schule', footer: '', headerMedia: false, mine: null });
  assert.deepEqual(s.defaults, { font: 'Aptos', size: 12, line: { value: 1.1583, rule: 'auto' }, after: 160 });
  assert.deepEqual(s.headings.map((h) => h && h.color), ['#2e7d32', null, null]);
  const [title, task] = s.paragraphs;
  assert.deepEqual(title.runs, [{ text: 'Der Igel', b: false, i: true, u: false, color: '#2e7d32', size: 20, font: 'Aptos Display' }]);
  assert.deepEqual([title.level, title.jc, title.before, title.after], [1, 'center', 360, 160]);
  assert.deepEqual(task.runs.map((r) => [r.text, r.b, r.u, r.color]), [['Aufgabe 1:', true, true, null], [' Lies.', false, false, null]]);
  assert.equal(task.after, 0);
  assert.equal(s.header, 'Schule');
  assert.equal(own.derive(s).accent, '#2e7d32');
});

test('sample: page border, tables, tasks in cells, numbered paragraphs', () => {
  const cell = (xml, shd) => `<w:tc><w:tcPr>${shd ? `<w:shd w:val="clear" w:fill="${shd}"/>` : ''}</w:tcPr>${xml}</w:tc>`;
  const s = reader.sample(wordDocument(
    `<w:tbl><w:tblPr><w:tblStyle w:val="Tabellenraster"/></w:tblPr><w:tblGrid><w:gridCol w:w="5670"/><w:gridCol w:w="5670"/></w:tblGrid><w:tr>${cell(wp([['Tier', '<w:b/>']]), 'DDDDDD')}${cell(wp([['Futter']]))}</w:tr><w:tr>${cell(wp([['Aufgabe 1: Lies.', '<w:b/>']]))}${cell('<w:p/>')}</w:tr></w:tbl>` +
    wp([['Lies den Text.']], '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>') +
    wp([['Punkt']], '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr>') +
    wp([], '<w:rPr><w:rFonts w:ascii="Comic Sans MS"/></w:rPr>'),
    { sect: '<w:pgBorders><w:top w:val="double" w:sz="12" w:space="24" w:color="2E7D32"/></w:pgBorders>' }));
  assert.deepEqual(s.border, { color: '#2e7d32', size: 12 });
  assert.deepEqual(s.tables, [{ index: 0, block: null, widthMm: 200, border: { color: '#888888', size: 6 }, head: { shd: '#dddddd', b: true, color: null } }]);
  assert.deepEqual(s.paragraphs.filter((p) => p.inTable).map((p) => [p.index, p.text]), [[0, 'Tier'], [0, 'Futter'], [0, 'Aufgabe 1: Lies.'], [0, '']]);
  const [numbered, bullet, empty] = s.paragraphs.filter((p) => !p.inTable);
  assert.deepEqual([numbered.auto, numbered.indLeft, numbered.indFirst, bullet.auto], ['Aufgabe %1:', 1418, -1418, undefined]);
  assert.equal(empty.mark.font, 'Comic Sans MS');
});

test('automatic numbering "Aufgabe 1:" becomes text that looks the same', () => {
  const numbered = (t) => wp([[t]], '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>');
  const d = own.derive(reader.sample(wordDocument(numbered('Lies den Text.') + wp([['Der Igel lebt im Garten.']]) + numbered('Male den Igel.'))));
  const { elements } = layout.compose([{ type: 'task', number: 3, instruction: 'Rechne.' }], { theme: own.theme(d) });
  assert.equal(plain(elements[0]), 'Aufgabe 3:\tRechne.');
  assert.deepEqual([elements[0].indLeft, elements[0].indFirst], [1418, -1418]);
});

test('tasks written in an own design are read back with the same look', () => {
  const doc = wordDocument(wp([['Aufgabe 1:', '<w:b/><w:u w:val="single"/>'], [' Lies.']], '<w:spacing w:before="120" w:after="60"/>') + wp([['Der Igel lebt im Garten.']]));
  const design = own.derive(reader.sample(doc));
  const { elements } = layout.compose([{ type: 'task', number: 2, instruction: 'Schreibe.' }, { type: 'paragraph', text: 'Text' }], { theme: own.theme(design) });
  const again = own.derive(reader.sample(read(docx.build(elements, { token: 't' }))));
  assert.deepEqual(again.task, design.task);
});

test('the formatting checks find nothing in what the assistant makes itself', () => {
  const check = require('../worksheet-check.js');
  for (const theme of themes.THEME_IDS) {
    const model = read(docx.build(drawn([...ALL_BLOCKS, { type: 'task', number: '3', title: 'Noch eine', instruction: 'Lies.' }], theme), { token: theme, textWidth: 9638 }));
    const { elements } = reader.elements(model, { check: true });
    const issues = check.check({ elements, sample: reader.sample(model, {}) }).issues.filter((x) => /^(task_look|font_mix|size_mix|too_wide)$/.test(x.code));
    assert.deepEqual(issues, [], theme);
  }
});

// --- the frame of a template: Word can only recognise it ---
const LINE = 'w:val="single" w:sz="8" w:color="336699"';
const borders = (tag, sides) => `<w:${tag}>${sides.split(' ').filter(Boolean).map((s) => `<w:${s} ${LINE}/>`).join('')}</w:${tag}>`;
const ALL = 'top left bottom right insideH insideV';
const blank = (n) => '<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:sz w:val="22"/></w:rPr></w:pPr></w:p>'.repeat(n);
const tc = (content, { span, sides } = {}) => `<w:tc><w:tcPr>${span ? `<w:gridSpan w:val="${span}"/>` : ''}${sides === undefined ? '' : borders('tcBorders', sides)}</w:tcPr>${content}</w:tc>`;
const tr = (cells, height) => `<w:tr>${height ? `<w:trPr><w:trHeight ${height}/></w:trPr>` : ''}${cells.join('')}</w:tr>`;
const tbl = (widths, rows, { sides = ALL, description, style } = {}) => `<w:tbl><w:tblPr>${style ? `<w:tblStyle w:val="${style}"/>` : ''}${sides === null ? '' : borders('tblBorders', sides)}${
  description ? `<w:tblDescription w:val="${description}"/>` : ''}</w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;
const TOP = tr(['Name:', 'Datum:', 'Deutsch'].map((t) => tc(wp([[t]]))));
const THIRDS = [3213, 3213, 3213]; // 170 mm, the width of the text
/** Like the template of a teacher: name, date and subject, below them one merged cell that empty paragraphs keep open. */
const TEMPLATE = tbl(THIRDS, [TOP, tr([tc(blank(40), { span: 3 })])]);
const DRAWING = 'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:v="urn:schemas-microsoft-com:vml"';
const emu = (mm) => Math.round(mm * 36000);
const OUTLINE = '<wps:spPr><a:ln w="19050"><a:solidFill><a:srgbClr val="336699"/></a:solidFill></a:ln></wps:spPr>';
const textBox = (width, height, content, { behind = 0, text = '', look = OUTLINE } = {}) => `<w:p ${DRAWING}><w:r><w:t>${text}</w:t></w:r><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>
  <wp:anchor behindDoc="${behind}"><wp:extent cx="${emu(width)}" cy="${emu(height)}"/><wp:docPr id="1" name="Textfeld 1"/><a:graphic><a:graphicData><wps:wsp>${look}${
  content === null ? '' : `<wps:txbx><w:txbxContent>${content}</w:txbxContent></wps:txbx>`}</wps:wsp></a:graphicData></a:graphic></wp:anchor>
  </w:drawing></mc:Choice><mc:Fallback><w:pict/></mc:Fallback></mc:AlternateContent></w:r></w:p>`;
const picture = (width, height) => `<w:p ${DRAWING}><w:r><w:drawing><wp:inline><wp:extent cx="${emu(width)}" cy="${emu(height)}"/><wp:docPr id="2" name="Bild"/><a:graphic><a:graphicData><pic:pic xmlns:pic="p"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
const oldTextBox = (style, content, more = '') => `<w:p ${DRAWING}><w:r><w:pict><v:shapetype id="t"/><v:shape style="position:absolute;${style}" ${more}><v:textbox><w:txbxContent>${content}</w:txbxContent></v:textbox></v:shape></w:pict></w:r></w:p>`;
const framesIn = (body) => reader.outline(wordDocument(body), {}).elements.map((e) => (e.frames || []).map((f) => f.number));

test('frame: a merged cell kept open by empty paragraphs', () => {
  const [table, after] = reader.outline(wordDocument(TEMPLATE + '<w:p/>'), {}).elements;
  const [frame, ...others] = table.frames;
  assert.deepEqual(others, []);
  // 40 lines of 11 pt: about 186 mm, Word does not tell how high the row is
  assert.ok(frame.height_mm > 170 && frame.height_mm < 200, `height ${frame.height_mm}`);
  assert.deepEqual({ ...frame, height_mm: 0 }, { number: 1, width_mm: 170, height_mm: 0, free_mm: null, empty: true, total_elements: 0, elements: [], unavailable: true });
  assert.equal(table.text, 'Name: | Datum: | Deutsch');
  assert.equal(after.frames, undefined);
  // never higher than the page
  assert.equal(reader.outline(wordDocument(tbl(THIRDS, [TOP, tr([tc(blank(90), { span: 3 })])])), {}).elements[0].frames[0].height_mm, 257);
  // the teacher has written something at the top of it
  assert.equal(reader.outline(wordDocument(tbl(THIRDS, [TOP, tr([tc(wp([['Merke!']]) + blank(30), { span: 3 })])])), {}).elements[0].frames[0].empty, false);
});

test('frame: a row with a height of its own, a table of its own, several sheets', () => {
  const high = tbl([9639], [tr([tc('<w:p/>')], 'w:val="11339"')]);
  const frame = reader.outline(wordDocument(high), {}).elements[0].frames[0];
  assert.deepEqual([frame.width_mm, frame.height_mm, frame.empty], [170, 200, true]);
  assert.deepEqual(framesIn(wp([['Name: ____']]) + TEMPLATE + '<w:p/>' + high), [[], [1], [], [2]]);
  // borders: of the cell, of the table, of the style of the table; three sides are enough
  assert.deepEqual(framesIn(tbl([9639], [tr([tc(blank(40), { sides: 'start bottom end' })])], { sides: null })), [[1]]);
  assert.deepEqual(framesIn(tbl([9639], [tr([tc(blank(40))])], { sides: 'left bottom right' })), [[1]]);
  const styled = (sides) => reader.frames(wordDocument(tbl([9639], [tr([tc(blank(40))])], { sides: null, style: 'Rahmen' }),
    { styles: `<w:style w:type="table" w:styleId="Rahmen"><w:name w:val="Rahmen"/><w:tblPr>${borders('tblBorders', sides)}</w:tblPr></w:style>` })).length;
  assert.deepEqual([styled('top left bottom right'), styled('top bottom')], [1, 0]);
});

test('frame: a text box or a shape', () => {
  const [line, box] = reader.outline(wordDocument(wp([['Name:']]) + textBox(170, 240, blank(3), { text: 'Datum:' })), {}).elements;
  assert.equal(line.frames, undefined);
  assert.deepEqual(box.frames, [{ number: 1, width_mm: 170, height_mm: 240, free_mm: null, empty: true, total_elements: 0, elements: [], unavailable: true }]);
  assert.deepEqual([box.text, box.has_image], ['Datum:', undefined]);
  assert.equal(reader.elements(wordDocument(textBox(170, 240, blank(1))), { from: 0 }).elements[0].empty, undefined);
  assert.deepEqual(framesIn(textBox(170, 240, null)), [[1]]);
  // drawn behind the text of the document: that is where the content is, unless the shape has a text of its own
  assert.deepEqual(framesIn(textBox(170, 240, null, { behind: 1 }) + textBox(170, 240, blank(2), { behind: 1 }) + textBox(170, 240, wp([['Text']]), { behind: 1 })), [[], [], [1]]);
  // as Word 2007 and converted documents have it
  assert.deepEqual(framesIn(oldTextBox('width:481.9pt;height:680.3pt;z-index:1', blank(2))), [[1]]);
  assert.deepEqual(framesIn(oldTextBox('width:481.9pt;height:680.3pt;z-index:-1', blank(2)) + oldTextBox('width:200pt;height:680pt', blank(2))), [[], []]);
  // the outline comes from the style of the shape, too
  const style = (idx) => `<wps:spPr/><wps:style><a:lnRef idx="${idx}"/></wps:style>`;
  assert.deepEqual([1, 0].map((idx) => framesIn(textBox(170, 240, blank(2), { look: style(idx) })).flat().length), [1, 0]);
});

test('no frame: a text box without a visible outline', () => {
  for (const look of ['', '<wps:spPr/>', '<wps:spPr><a:ln><a:noFill/></a:ln></wps:spPr><wps:style><a:lnRef idx="2"/></wps:style>']) {
    assert.deepEqual(framesIn(textBox(170, 240, blank(2), { look })), [[]], look);
  }
  const old = (more) => framesIn(oldTextBox('width:481.9pt;height:680.3pt', blank(2), more)).flat().length;
  assert.deepEqual([old(''), old('stroked="t"'), old('stroked="f"'), old('stroked="false"')], [1, 1, 0, 0]);
});

test('no frame: the room for the answer of a task', () => {
  const box = (h = 6000) => tbl([9639], [tr([tc('<w:p/>')], `w:val="${h}"`)]);
  const task = (t) => wp([[t]]);
  const none = {
    'to draw in': task('Mathe') + task('Aufgabe 1: Rechne.') + task('Aufgabe 2: Zeichne ein Haus.') + box() + task('Aufgabe 3: Schreibe.'),
    'the instruction on a line of its own': task('Aufgabe 2:') + task('Zeichne ein Haus.') + '<w:p/>' + box(),
    'the first task is below it': task('Lies den Text.') + box() + '<w:p/>' + task('1. Wer kommt im Text vor?'),
    'a whole page of lines': task('2) Schreibe einen Brief.') + tbl([9639], [tr([tc(blank(60))])]),
    'in the table itself': tbl(THIRDS, [tr([tc(task('Aufgabe 4: Male.'), { span: 3 })]), tr([tc(blank(30), { span: 3 })])]),
    'a text box': task('Aufgabe 1: Zeichne.') + textBox(170, 110, blank(2)),
  };
  for (const [name, xml] of Object.entries(none)) assert.deepEqual(framesIn(xml).flat(), [], name);
  // tasks in the frame or on another page do not count, nor does the line for the class
  const filled = tbl(THIRDS, [TOP, tr([tc(task('Aufgabe 1: Lies.') + blank(30), { span: 3 })])]);
  const newPage = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  const some = {
    filled, 'several sheets': filled + '<w:p/>' + filled,
    'page break above': task('Aufgabe 1: Lies.') + newPage + task('Name') + box(),
    'page break below': box() + newPage + task('Aufgabe 1: Lies.'),
    'no room below on the page': box(14450) + task('Aufgabe 1: Lies.'),
    class: task('3. Klasse   Name: ____   Datum: ____') + box(),
  };
  for (const [name, xml] of Object.entries(some)) assert.deepEqual(framesIn(xml).flat(), name === 'several sheets' ? [1, 2] : [1], name);
});

test('frame: lines to write on are content', () => {
  const tabs = (leader) => `<w:p><w:pPr><w:tabs><w:tab w:val="right" ${leader} w:pos="9000"/></w:tabs></w:pPr><w:r><w:tab/></w:r></w:p>`;
  const spaces = (u) => `<w:p><w:r><w:rPr><w:u w:val="${u}"/></w:rPr><w:t xml:space="preserve">          </w:t></w:r></w:p>`;
  const isEmpty = (line) => reader.frames(wordDocument(tbl([9639], [tr([tc(line.repeat(5))], 'w:val="11339"')])))[0].empty;
  assert.deepEqual([tabs('w:leader="underscore"'), tabs(''), tabs('w:leader="none"'), spaces('single'), spaces('none')].map(isEmpty), [false, true, true, false, true]);
  assert.deepEqual(framesIn(tbl([9639], [tr([tc(tabs('w:leader="underscore"').repeat(40))])])), [[]], 'they do not keep it open');
});

test('no frame: timetable, own blocks, long text, small boxes, tables without borders, pictures', () => {
  const rows = (n, text) => Array.from({ length: n }, () => tr([tc(wp([[text]])), tc('<w:p/>'), tc('<w:p/>')], 'w:val="900"'));
  const long = wp([['Der Igel lebt im Garten und frisst Schnecken. '.repeat(60)]]);
  const none = {
    timetable: tbl(THIRDS, rows(12, 'Mathe')),
    'long text': tbl([9639], [tr([tc(long)])]),
    'our block': tbl([9639], [tr([tc(blank(40))])], { description: 'Spalten WSBLOCK {&quot;type&quot;:&quot;columns&quot;}' }),
    'a few lines': tbl([9639], [tr([tc(blank(8))])]),
    'our block, description cut off': tbl([9639], [tr([tc(blank(40))])], { description: 'Spalten WSBLOCK {&quot;type' }),
    narrow: tbl([3000, 6639], [tr([tc(blank(40)), tc(long, { sides: '' })])]),
    'without borders': tbl([9639], [tr([tc(blank(40))])], { sides: null }),
    'borders switched off': tbl([9639], [tr([tc(blank(40)).replace('</w:tcPr>', '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/></w:tcBorders></w:tcPr>')])]),
    'lines above and below': tbl([9639], [tr([tc(blank(40))])], { sides: 'top bottom' }),
    'height by the content': tbl([9639], [tr([tc('<w:p/>')], 'w:val="11339" w:hRule="auto"')]),
    'small text box': textBox(170, 60, blank(2)),
    'narrow text box': textBox(60, 240, blank(2)),
    picture: picture(170, 240),
  };
  for (const [name, xml] of Object.entries(none)) assert.deepEqual(framesIn(xml).flat(), [], name);
  for (const theme of themes.THEME_IDS) {
    assert.deepEqual(reader.frames(read(docx.build(drawn(ALL_BLOCKS, theme), { token: theme, textWidth: 9638 }))), [], theme);
  }
});

test('frame: refused in Word, unless the AI says that it means the outside', () => {
  const framed = wordDocument(wp([['Name:']]) + TEMPLATE + '<w:p/>' + wp([['unten']]));
  const without = wordDocument(wp([['A']]) + wp([['B']]));
  const insert = (model, more) => reader.refusal(model, { op: 'insert', ...more });
  // no "call again without frame": the same indexes would then mean other elements
  const INSIDE = /^Nothing was changed: in Microsoft Word this assistant cannot read or edit single elements in the frame .* change it by hand\. To read .* get_elements with from: 1, without "frame"/;
  const INSERT = /^Nothing was inserted: in Microsoft Word .*frame: 0\)\. Only do the second when the user agrees\.$/;
  for (const more of [{}, { position: 'cursor' }, { position: 'end' }, { position: { after_paragraph_index: 3 } }, { position: { after_heading: 'unten' } }, { frame: 1 }, { frame: 2 }, { frame: 'new', after_frame: 1 }]) {
    assert.match(insert(framed, more), INSERT, JSON.stringify(more));
  }
  assert.equal(insert(framed, { frame: 0, position: 'end' }), null);
  for (const more of [{}, { frame: 0 }, { frame: null }]) assert.equal(insert(without, more), null);
  for (const frame of [1, 'new']) assert.equal(insert(without, { frame }), 'This document has no frame. Call again without "frame".');

  for (const op of ['replace', 'delete']) {
    const change = (from, to, frame) => reader.refusal(framed, { op, from, to, frame });
    for (const frame of [undefined, null, 0]) {
      assert.deepEqual([change(0, 0, frame), change(0, undefined, frame), change(2, 3, frame)], [null, null, null]);
      for (const [from, to] of [[1, 1], [1, undefined], [0, 3], [0, 99]]) {
        assert.equal(change(from, to, frame), 'Nothing was changed: element 1 holds the frame of the teacher\'s template, which cannot be edited in Microsoft Word.');
      }
    }
    assert.match(change(0, 0, 1), INSIDE);
    assert.equal(reader.refusal(without, { op, from: 0, to: 0 }), null);
    assert.match(reader.refusal(without, { op, from: 0, to: 0, frame: 1 }), /has no frame/);
  }

  assert.match(reader.elements(framed, { from: 0, to: 0, frame: 1 }).error, INSIDE);
  assert.doesNotMatch(reader.refusal(wordDocument(textBox(170, 240, blank(2))), { op: 'replace', from: 0, frame: 1 }), /To read/); // its text is not in the element
  assert.match(reader.elements(without, { from: 0, to: 0, frame: 1 }).error, /has no frame/);
  const all = reader.elements(framed, { from: 0, to: 3 });
  assert.deepEqual([all.error, all.elements.map((e) => e.frames)], [undefined, [undefined, [1], undefined, undefined]]);
  // the worksheet check looks at the whole document: what is in the frame is not listed on its own
  assert.equal(reader.elements(framed, { check: true }).frames, undefined);
});

test('sample: the frame and the line above it belong to the design of the teacher', () => {
  const head = (body) => { const f = reader.sample(wordDocument(body)).frame; return f && f.head; };
  const s = reader.sample(wordDocument(TEMPLATE + '<w:p/>'));
  assert.deepEqual(s.frame, { head: 'Name: | Datum: | Deutsch', border: { color: '#336699', size: 8 } });
  assert.deepEqual(s.tables, []); // not a table whose look new tables take over
  assert.equal(own.derive(s).nameIn, 'header');
  assert.match(own.describe(own.derive(s)), /a frame for the content of each sheet, above it the line "Name: \| Datum: \| Deutsch".*no name_line/);
  assert.equal('frame' in reader.sample(wordDocument(wp([['A']]))), false);
  // above a frame of its own: everything on this page
  const box = tbl([9639], [tr([tc(blank(40))])]);
  assert.equal(head(wp([['Grundschule\tKlasse 3']]) + '<w:p/>' + tbl(THIRDS, [TOP], { sides: null }) + '<w:p/>' + box), 'Grundschule Klasse 3 | Name: | Datum: | Deutsch');
  assert.equal(head(wp([['Hinweise']]) + '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' + wp([['Name:']]) + box), 'Name:');
  assert.equal(head(wp([['Hinweise']]) + wp([['Name:']], '<w:pageBreakBefore/>') + box), 'Name:');
  assert.equal(head(wp([['Hinweise']], '<w:sectPr/>') + wp([['Name:']]) + box), 'Name:');
  // a long text without page breaks before it: only what is close to the frame
  assert.equal(head(Array.from({ length: 30 }, (_, i) => wp([[`Absatz ${i + 1}`]]) + '<w:p/>').join('') + box), 'Absatz 26 | Absatz 27 | Absatz 28 | Absatz 29 | Absatz 30');
  const shape = reader.sample(wordDocument(wp([['Name:']]) + textBox(170, 240, blank(2), { text: 'Datum:' })));
  assert.deepEqual(shape.frame, { head: 'Name: | Datum:', border: null });
  assert.deepEqual(shape.paragraphs.map((p) => [p.text, p.media]), [['Name:', undefined], ['Datum:', undefined]]);
});
