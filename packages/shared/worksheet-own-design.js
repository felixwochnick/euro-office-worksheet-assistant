/*
 * worksheet-own-design.js – the look of the sheets teachers have made themselves (MIT License).
 *
 *   derive(sample)   -> design      what makes up the look of this document, and whether it has one of its own
 *   theme(design)    -> theme       for WorksheetLayout: the theme "document" with the colours and fonts of the sheet;
 *                                   theme.own = design (how tasks, title, headings and the name line look)
 *   describe(design) -> text for the AI ('' without an own design)
 *   fingerprint(text, media)        recognises a header or footer that the assistant wrote itself (numbers do not count)
 *   merge(design, earlier)          what the document no longer shows: its old content was deleted to make room for new
 *   taskPattern(text)               "Aufgabe 1: Lies …" -> { before, number, after, gap, rest, word } or null
 *   outline(sample)                 { tasks: [{ paragraph, index, number, after, rest, label }], headings: [paragraph] } as they were typed
 *
 * sample (made by cmdSample in apps/plugin/src/js/blocks.js for Euro-Office and by worksheet-docx-read.js for Word):
 *   { header, footer: text or null, headerMedia, footerMedia: pictures or shapes in them, border: { color, size } or null (page
 *     border), textWidthMm, widestMm? (several sections: the widest one), mine: stored fingerprints "header footer" or null, unread? (header or footer could not be read), defaults: { font, size, line?, after? } of the document's normal text,
 *     headings: [format of "Heading 1", 2, 3 or null when the document has no such style],
 *     frame?: { head: text of the line above the frame, border: { color, size } or null } (sheets with a frame for the content),
 *     paragraphs: [{ index, frame? (number of the frame it is in, index then counts in there), inTable?, text, style, level (heading level or null), auto? (numbered by the editor: true or its
 *         pattern, "Aufgabe %1:"), task? (header with our badge), media?, widthMm?, floating?, jc?, before?, after?, line?, indLeft?, indFirst?, shd?, borders?, tabs?,
 *         mark? (format of an empty paragraph), runs: [{ text, b, i, u, color, size, font, math? }] }],
 *     tables: [{ index, frame?, block, widthMm, border: { color, size } or null, head: { shd, b, color } or null }] }
 * Lengths and spacing as in the layout elements (worksheet-layout.js), formats as they are shown (styles included).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./worksheet-themes.js'));
  else root.WorksheetOwnDesign = factory(root.WorksheetThemes);
})(typeof self !== 'undefined' ? self : this, function (Themes) {
  'use strict';

  var TASK_WORDS = 'Aufgabe|Aufg\\.|Übung|Nr\\.|Nummer|Station|Task|Exercise|Exercice|Ejercicio|Esercizio|Opdracht|Zadanie';
  var WORD_TASK = new RegExp('^\\s*((?:' + TASK_WORDS + ')\\s*)(\\d{1,2}[a-z]?)(?![0-9A-Za-zÄÖÜäöüß])(\\s?[:.)\\-–|]*)(\\s*)([\\s\\S]*)$', 'i');
  var NUMBER_TASK = /^\s*(\d{1,2}[a-z]?)([.):]|\.\))(\s+)(\S[\s\S]*)$/;
  var NAME_FIELD = /(?:^|[^A-Za-zÄÖÜäöüß])(?:Name|Vorname|Nachname|Nom|Nombre|Nome|Naam|Imię(?: i nazwisko)?)\s*(?::|_{2,}|\.{3,}|…|\t|\||$)/im;
  var FORMAT = ['b', 'i', 'u', 'color', 'size', 'font'];
  var PROPS = ['jc', 'before', 'after', 'line', 'indLeft', 'indFirst', 'shd', 'borders', 'tabs'];
  var MAX_SENTENCE = 80;
  /** Tables whose longest text is shorter hold values (points, a timetable), not the tasks of a sheet. */
  var MIN_TASK_TABLE = 25;
  var POINTS = /\d\s*(?:P\.?|Pkt\.?|Punkte?|points?|pts?\.?|BE)(?![A-Za-zÄÖÜäöüß])/i;
  var INSTRUCTION = new RegExp('(?:^|[^A-Za-zÄÖÜäöüß])(?:' + [
    '(?:lies|lest|gib|sprich|schau|hör|schreib|mal)[et]?', '[a-zäöü]+en Sie',
    '(?:(?:be|er|auf|ab|unter|ver|um)?(?:schreib|rechn|antwort|stimm|gründ|gänz|klär|trag|such|find|zeichn|gleich|streich|kreis|bind|setz|füll|vollständig)|' +
      'nenn|kreuz|ordn|mark|markier|lös|bild|übersetz|notier|betracht|spiel|kleb|schneid|form|formulier|überleg|diskutier|sortier|zähl|mess|vermut)(?:e|t|et)',
    'read', 'write', 'complete', 'draw', 'match', 'fill', 'find', 'answer', 'explain', 'describe', 'listen', 'look', 'circle', 'underline',
    'translate', 'calculate', 'solve', 'compare', 'tick', 'choose', 'label', 'discuss'
  ].join('|') + ')(?![A-Za-zÄÖÜäöüß])', 'i');

  // ---------------------------------------------------------------------------
  // Colours
  // ---------------------------------------------------------------------------
  function rgb(hex) { return Themes.hexToRgb(hex); }
  function toHex(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function isColourful(hex) {
    var c = hex && rgb(hex);
    return !!c && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) >= 24;
  }
  /** The colour itself, darkened until text in it can be read on white. */
  function ink(hex) {
    var c = rgb(hex);
    function luminance() { return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
    for (var i = 0; i < 12 && luminance() > 0.55; i++) c = c.map(function (v) { return v * 0.88; });
    return toHex(c);
  }
  function tint(hex) { return toHex(rgb(hex).map(function (v) { return 255 - (255 - v) * 0.1; })); }

  // ---------------------------------------------------------------------------
  // Text and formats
  // ---------------------------------------------------------------------------
  function str(v) { return v == null ? '' : String(v); }
  function hasLetters(s) { return /[A-Za-zÄÖÜäöüßÀ-ž]/.test(s); }
  function format(r) { var f = {}; FORMAT.forEach(function (k) { f[k] = r && r[k] !== undefined ? r[k] : null; }); return f; }
  function key(o) { return JSON.stringify(o); }

  /** Format of the character at `at`. */
  function formatAt(p, at) {
    var pos = 0;
    for (var i = 0; i < (p.runs || []).length; i++) {
      pos += str(p.runs[i].text).length;
      if (at < pos) return format(p.runs[i]);
    }
    return null;
  }

  /** The value with the most weight: list of { value, weight }. The first one wins a tie. */
  function mostCommon(list) {
    var sums = {};
    var best = null;
    list.forEach(function (x) {
      var k = key(x.value);
      if (!sums[k]) sums[k] = { value: x.value, weight: 0 };
      sums[k].weight += x.weight;
    });
    Object.keys(sums).forEach(function (k) { if (!best || sums[k].weight > best.weight) best = sums[k]; });
    return best ? best.value : null;
  }

  function look(p, runFormat) {
    var props = {};
    PROPS.forEach(function (k) { if (p[k] !== undefined && p[k] !== null) props[k] = p[k]; });
    return { style: p.level ? 'Heading ' + Math.min(p.level, 3) : null, run: runFormat, props: props };
  }

  function taskPattern(text) {
    var m = WORD_TASK.exec(str(text));
    if (m) return { before: m[1], number: m[2], after: m[3], gap: m[4], rest: m[5].replace(/\s+$/, ''), word: true };
    m = NUMBER_TASK.exec(str(text));
    return m ? { before: '', number: m[1], after: m[2], gap: m[3], rest: m[4].replace(/\s+$/, ''), word: false } : null;
  }

  /** Without numbers (pages, dates) and spaces (tabs, lines): both editors deliver them differently. */
  function fingerprint(text, media) {
    var t = str(text).replace(/[\d\s]+/g, '');
    var h = 5381;
    if (!t && !media && str(text).trim()) return '#'; // only a page number
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return (t || media ? h.toString(36) + '-' + t.length : '-') + (media ? '+' : '');
  }

  /**
   * Colours of the headings that Word and Euro-Office bring along (2007–today): nobody chose them for this sheet. The
   * programs round the shades of the theme colour differently (#365f91, #376092).
   */
  var STOCK_BLUES = ['#0f4761', '#2f5496', '#1f3763', '#2e74b5', '#1f4d78', '#1f4e79', '#365f91', '#4f81bd', '#243f60', '#345a8a'];
  function isStyled(heading) {
    if (!heading) return false;
    var c = heading.color && rgb(heading.color);
    return !c || !STOCK_BLUES.some(function (blue) { return rgb(blue).every(function (v, i) { return Math.abs(v - c[i]) <= 3; }); });
  }

  // ---------------------------------------------------------------------------
  // What makes up the look
  // ---------------------------------------------------------------------------
  /** Does this format stand out from the text? */
  function standsOut(f, body, level) {
    if (!f) return false;
    if (level) return true;
    return (!!f.b && !body.b) || (!!f.u && !body.u) || (!!f.i && !body.i) || (isColourful(f.color) && f.color !== body.color) ||
      (f.size && body.size ? f.size >= body.size + 1 : false);
  }

  /** Does a line that only starts with a number ask for something ("1. Lies den Text")? "1. Weltkrieg" and "1. Stunde" do not. */
  function asks(header) {
    return (!!header.text && key(header.text) !== key(header.label)) || /[.!?:]$/.test(header.m.rest) || POINTS.test(header.m.rest) || INSTRUCTION.test(header.m.rest);
  }

  /** What the editor numbers: "Aufgabe %1:" as if it was typed, null for chapters (1.1) and others. */
  function autoPattern(p) {
    var a = p.auto === true ? [null, '', '.'] : /^([^%]*)%1([^%]*)$/.exec(p.auto);
    var rest = str(p.text).trim();
    if (!a || !rest) return null;
    var word = WORD_TASK.test(a[1] + '1');
    if (!word && hasLetters(a[1])) return null;
    return { before: a[1], number: null, after: a[2], gap: p.indFirst < 0 ? '\t' : ' ', rest: rest, word: word };
  }

  function findTasks(paragraphs, body) {
    var words = [];
    var numbers = [];
    var longest = {};
    function table(p) { return (p.frame || 0) + ':' + p.index; }
    paragraphs.forEach(function (p) { if (p.inTable) longest[table(p)] = Math.max(longest[table(p)] || 0, str(p.text).trim().length); });
    paragraphs.forEach(function (p) {
      if (p.task || (p.inTable && longest[table(p)] < MIN_TASK_TABLE)) return;
      var m = taskPattern(p.text) || (p.auto ? autoPattern(p) : null);
      if (!m) return;
      var start = str(p.text).length - str(p.text).replace(/^\s+/, '').length;
      var restAt = m.rest ? str(p.text).indexOf(m.rest, m.number === null ? 0 : start + m.before.length + m.number.length) : -1;
      var label = formatAt(p, start);
      if (!label) return;
      var header = { p: p, m: m, label: label, text: restAt >= 0 ? formatAt(p, restAt) : null };
      if (m.word) {
        // "Aufgabe 3 fand ich schwer." is a sentence, "Aufgabe 3 Lies den Text" and "Aufgabe 3 (4 P.)" are not.
        var title = /^[A-ZÄÖÜ(\[\d]/.test(m.rest) && (standsOut(label, body, p.level) || str(p.text).length <= MAX_SENTENCE);
        if (m.after.trim() || !m.rest || title || (header.text && key(header.text) !== key(label))) words.push(header);
      } else if (standsOut(label, body, p.level)) numbers.push(header);
    });
    // Numbers alone are a list, unless they look like headers, count up from 1 and ask for something. Next to tasks with our badge
    // they are the questions of a multiple choice.
    if (paragraphs.some(function (p) { return p.task; })) numbers = [];
    function counted(list) {
      var expected = 1;
      var found = list.filter(function (h) {
        if (h.m.number === null || parseInt(h.m.number, 10) === expected) { expected++; return true; }
        return false;
      });
      return found.length >= 2 && found.filter(asks).length * 2 >= found.length ? found : [];
    }
    function outside(h) { return !h.p.inTable; }
    function inside(h) { return !!h.p.inTable; }
    // Tasks in tables only count when there are no others: "Aufgabe 1 | Aufgabe 2 | Summe" lists the tasks of the sheet.
    return [words.filter(outside), counted(numbers.filter(outside)), words.filter(inside), counted(numbers.filter(inside))]
      .filter(function (list) { return list.length; })[0] || [];
  }

  function taskLook(headers) {
    if (!headers.length) return null;
    function id(h) { return key([h.m.before.trim().toLowerCase(), h.m.after.trim(), !!h.m.rest, h.label]); }
    var common = mostCommon(headers.map(function (h) { return { value: id(h), weight: 1 }; }));
    var h = headers.filter(function (x) { return id(x) === common; })[0];
    var l = look(h.p, h.label);
    return { before: h.m.before, after: h.m.after, gap: h.m.gap || ' ', sameLine: !!h.m.rest, style: l.style, label: h.label, text: h.text, props: l.props };
  }

  function wholeFormat(p) {
    var runs = (p.runs || []).filter(function (r) { return hasLetters(str(r.text)); });
    if (!runs.length) return null;
    var first = key(format(runs[0]));
    return runs.every(function (r) { return key(format(r)) === first; }) ? format(runs[0]) : null;
  }

  /** The format of the text: { format, written (false: nothing is written yet, it is the one of an empty paragraph) }. */
  function bodyOf(paragraphs, defaults) {
    var letters = [];
    paragraphs.forEach(function (p) {
      if (p.level) return;
      var weight = p.auto || taskPattern(p.text) ? 0.5 : 1; // may be a header: a short sheet must not take its bold for the text
      (p.runs || []).forEach(function (r) { if (hasLetters(str(r.text))) letters.push({ value: format(r), weight: r.text.length * weight }); });
    });
    var blank = paragraphs.filter(function (p) { return p.mark && !str(p.text).trim() && !p.media; })[0];
    var written = mostCommon(letters);
    var body = written || format(blank ? blank.mark : null);
    if (body.size === null) body.size = defaults.size || null;
    return { format: body, written: !!written };
  }

  /** The format of a short paragraph that stands out as a whole, else null. */
  function headingFormat(p, headers, body) {
    var text = str(p.text).trim();
    if (p.inTable || p.task || !hasLetters(text) || text.length > 100 || headers.indexOf(p) >= 0 || NAME_FIELD.test(text)) return null;
    var f = wholeFormat(p);
    return f && standsOut(f, body, p.level) ? f : null;
  }

  function outline(sample) {
    var paragraphs = ((sample && sample.paragraphs) || []).filter(function (p) { return p && typeof p === 'object'; });
    var body = bodyOf(paragraphs, (sample && sample.defaults) || {}).format;
    var found = findTasks(paragraphs, body);
    var headers = found.map(function (h) { return h.p; });
    var count = 0;
    return {
      tasks: found.map(function (h) {
        count = h.m.number === null ? count + 1 : parseInt(h.m.number, 10);
        return { paragraph: h.p, index: h.p.index, number: h.m.number === null ? String(count) : h.m.number, after: h.m.after.trim(), rest: h.m.rest, label: h.label };
      }),
      headings: paragraphs.filter(function (p) { return headingFormat(p, headers, body); })
    };
  }

  function derive(sample) {
    var s = sample || {};
    var paragraphs = (s.paragraphs || []).filter(Boolean);
    // The line above a frame is not part of the text of the sheet.
    var above = s.frame ? paragraphs.filter(function (p) { return !p.frame; }) : [];
    if (above.length < paragraphs.length) paragraphs = paragraphs.filter(function (p) { return above.indexOf(p) < 0; });
    var defaults = s.defaults || {};
    var header = str(s.header).trim();
    var footer = str(s.footer).trim();
    var mine = str(s.mine).split(' ');
    function foreignPart(text, media, i) { return !!(text || media) && fingerprint(text, media) !== mine[i]; }
    var letterhead = foreignPart(header, s.headerMedia, 0) || foreignPart(footer, s.footerMedia, 1);

    var text = bodyOf(paragraphs, defaults);
    var body = text.format;
    if (!text.written && (!body.font || body.font === defaults.font)) {
      // Nothing is written in the frame yet, and no font was chosen for it: the one of the line above. A larger size is for young children.
      var top = bodyOf(above, defaults);
      if (top.written && top.format.font) body.font = top.format.font;
      if (top.written && top.format.size > (body.size || 0) && top.format.size <= 18) body.size = top.format.size;
    }
    var tasks = findTasks(paragraphs, body);
    var headers = tasks.map(function (t) { return t.p; });
    var firstTask = headers.length ? paragraphs.indexOf(headers[0]) : -1;

    // Title: what stands out most at the beginning. Headings: the other short paragraphs that stand out as a whole.
    var title = null;
    var headings = [];
    paragraphs.forEach(function (p, i) {
      var f = headingFormat(p, headers, body);
      if (!f) return;
      var h = { p: p, f: f };
      if (i < 8 && (firstTask < 0 || i < firstTask) && (!title || (f.size || 0) > (title.f.size || 0))) {
        if (title) headings.push(title);
        title = h;
      } else if (str(p.text).trim().length <= MAX_SENTENCE) headings.push(h);
    });
    function common(list) {
      var f = mostCommon(list.map(function (h) { return { value: h.f, weight: 1 }; }));
      var first = f && list.filter(function (h) { return key(h.f) === key(f); })[0];
      return first ? look(first.p, first.f) : null;
    }
    // Every level has a look of its own when the sheet uses heading styles; headings formatted by hand have one for all.
    var withStyle = headings.concat(title || []).filter(function (h) { return h.p.level && !/^tite?l/i.test(str(h.p.style)); });
    var levels = [1, 2, 3].map(function (n) { return common(withStyle.filter(function (h) { return Math.min(h.p.level, 3) === n; })); });
    var heading = headings.some(function (h) { return h.p.level; }) ? null : common(headings);

    var colours = [];
    if (title) colours.push({ value: title.f.color, weight: 2 });
    headings.forEach(function (h) { colours.push({ value: h.f.color, weight: 1 }); });
    tasks.forEach(function (t) { colours.push({ value: t.label.color, weight: 1 }); });
    var accent = mostCommon(colours.filter(function (c) { return isColourful(c.value); }));
    var frame = s.frame || null;
    [s.border, frame && frame.border].forEach(function (b) { if (!accent && b && isColourful(b.color)) accent = b.color; });
    // a template with heading styles of its own
    var styled = [0, 1, 2].map(function (i) { return !s.headings || isStyled(s.headings[i]); });
    if (!accent && s.headings) accent = s.headings.filter(function (h) { return isStyled(h) && isColourful(h.color); }).map(function (h) { return h.color; })[0] || null;

    var nameParagraph = paragraphs.filter(function (p, i) { return !p.inTable && (firstTask < 0 || i < firstTask) && NAME_FIELD.test(str(p.text)); })[0];
    // Spacing of the text, when it was set on the paragraphs themselves (teachers rarely change styles).
    var plain = paragraphs.filter(function (p) { return !p.inTable && !p.level && !p.auto && !p.task && headers.indexOf(p) < 0 && hasLetters(str(p.text)); });
    function spacing(k) {
      var v = mostCommon(plain.map(function (p) { return { value: p[k] === undefined ? null : p[k], weight: 1 }; }));
      return v === null || key(v) === key(defaults[k] === undefined ? null : defaults[k]) ? null : v;
    }
    var line = spacing('line');

    var foreign = (s.tables || []).filter(function (t) { return !t.block && t.border; });
    var task = taskLook(tasks);

    return {
      own: !!(letterhead || s.border || task || frame),
      letterhead: letterhead, unread: !!s.unread, frame: frame ? { head: str(frame.head).trim() } : null,
      header: header, footer: footer, headerMedia: !!s.headerMedia, footerMedia: !!s.footerMedia, border: s.border || null,
      nameIn: NAME_FIELD.test(header) || NAME_FIELD.test(footer) || (frame && NAME_FIELD.test(str(frame.head))) ? 'header' : nameParagraph ? 'body' : null,
      nameLine: nameParagraph && /_{3,}|\.{4,}|…/.test(nameParagraph.text)
        ? { text: nameParagraph.text, run: formatAt(nameParagraph, 0), props: look(nameParagraph).props } : null,
      font: body.font && body.font !== defaults.font ? body.font : null,
      size: body.size && body.size !== defaults.size ? body.size : null,
      line: line && line.rule === 'auto' ? line.value : null,
      after: spacing('after'),
      body: body, written: text.written,
      accent: accent || null,
      title: title ? look(title.p, title.f) : null,
      heading: heading, headings: levels,
      styled: styled,
      task: task,
      table: foreign.length ? { border: foreign[0].border, head: foreign[0].head || null } : null
    };
  }

  /** The assistant often deletes the old content before it inserts the new one: the look of it is still wanted. */
  function merge(design, earlier) {
    // Header and border are still there when they are wanted: only the tasks go with the content.
    if (!earlier || !earlier.own || !(design.own || earlier.task)) return design;
    var out = {};
    Object.keys(design).forEach(function (k) { out[k] = design[k]; });
    ['task', 'title', 'heading', 'nameLine', 'table', 'accent'].forEach(function (k) { if (!out[k]) out[k] = earlier[k]; });
    out.headings = design.headings.map(function (h, i) { return h || earlier.headings[i]; });
    if (!design.written) ['font', 'size', 'line', 'after', 'body', 'written'].forEach(function (k) { out[k] = earlier[k]; });
    out.own = true;
    return out;
  }

  // ---------------------------------------------------------------------------
  // For the layout and for the AI
  // ---------------------------------------------------------------------------
  function theme(design) {
    var base = Themes.getTheme('document');
    var t = {};
    Object.keys(base).forEach(function (k) { t[k] = base[k]; });
    var dark = design.accent ? ink(design.accent) : '#000000';
    var light = design.accent ? tint(design.accent) : null;
    var table = design.table;
    var head = table && table.head;
    t.font = t.headingFont = design.font;
    t.size = design.size;
    t.lineSpacing = design.line;
    t.spaceAfter = design.after === null ? null : design.after / 20;
    if (table && table.border) t.borderSize = table.border.size || null;
    t.sizes = { h1: null, h2: null, h3: null, small: design.size ? Math.max(8, design.size - 2) : null, title: null };
    t.colors = {
      text: design.body && design.body.color ? design.body.color : null, heading: null, accent: dark, accentLight: light || '#f2f2f2', muted: '#555555',
      tableHeader: table ? (head && head.shd) || null : light || '#f2f2f2', tableHeaderText: (head && head.color) || null,
      border: (table && table.border && table.border.color) || '#000000', line: '#000000', titleRule: dark,
      badgeFill: dark, badgeText: '#ffffff', icon: dark, syllable1: base.colors.syllable1, syllable2: base.colors.syllable2
    };
    t.boxes = {};
    Object.keys(base.boxes).forEach(function (k) {
      t.boxes[k] = { border: design.accent || '#000000', fill: light, title: dark, icon: base.boxes[k].icon };
    });
    t.own = design;
    return t;
  }

  function quote(text) { var t = str(text).replace(/\s*[\r\n]+\s*/g, ' / ').replace(/\t+/g, ' ').trim(); return '"' + (t.length > 160 ? t.slice(0, 160) + '…' : t) + '"'; }

  function describeFormat(f) {
    if (!f) return '';
    return [f.b ? 'bold' : '', f.i ? 'italic' : '', f.u ? 'underlined' : '', isColourful(f.color) ? f.color : ''].filter(Boolean).join(', ');
  }

  function describe(design) {
    if (!design || !design.own) return '';
    var there = [];
    if (design.letterhead) {
      there.push('header ' + (design.header ? quote(design.header) : design.headerMedia ? '(picture only)' : '(empty)') +
        ', footer ' + (design.footer ? quote(design.footer) : design.footerMedia ? '(picture only)' : '(empty)'));
    }
    if (design.border) there.push('a page border' + (design.border.color ? ' (' + design.border.color + ')' : ''));
    if (design.frame) there.push('a frame for the content of each sheet' + (design.frame.head ? ', above it the line ' + quote(design.frame.head) : ''));
    if (design.body && design.body.font) there.push('text in ' + design.body.font + (design.body.size ? ' ' + design.body.size + ' pt' : ''));
    var t = design.task;
    if (t) {
      var f = describeFormat(t.label);
      there.push('tasks as ' + quote(t.before + '1' + t.after + (t.sameLine ? t.gap + '…' : '')) + (f ? ' (' + f + ')' : '') + (t.sameLine ? '' : ' with the instruction on the next line'));
    }
    var omit = ['no theme', 'no icons or level (unless the user asks for them)'];
    if (design.nameIn) omit.push('no name_line (' + (design.nameIn === 'header' ? 'the ' + (design.frame ? 'top of the sheet' : 'header') + ' has the field' : 'there is one; only when you replace it') + ')');
    if (design.letterhead) omit.push('no setup_page header, footer, logo or page_numbers');
    if (t && !t.sameLine) omit.push('no task title');
    return 'OWN DESIGN: this document has the look of the teacher\'s own sheets: ' + there.join('; ') + '. Blocks you insert follow it by themselves. ' +
      'Leave out: ' + omit.join('; ') + '. Do not change header, footer, border, margins or design unless the user asks for exactly that.';
  }

  return { derive: derive, merge: merge, theme: theme, describe: describe, fingerprint: fingerprint, taskPattern: taskPattern, outline: outline };
});
