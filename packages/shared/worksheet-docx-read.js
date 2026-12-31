/*
 * worksheet-docx-read.js – reads a Word document for the assistant (MIT License).
 *
 *   read(ooxml, DOMParser?)  -> model      ooxml = the "flat" package from Word's getOoxml()
 *   outline(model, opts), elements(model, req), docInfo(model, props)
 *       -> the same answers as the commands for Euro-Office (cmdOutline in editor.js, cmdGetElements and cmdDocInfo in
 *          blocks.js), so that the agent, the MCP tools and the worksheet check do not know which editor is open.
 *   sample(model, { header, footer, headerMedia, footerMedia, mine }) -> what worksheet-own-design.js needs to see the look of the document
 *   place(model, position, cursor) -> { at, drop } or { error }     where new content goes (the rules of cmdBuild)
 *   locate(model, levels) -> [[first, last], …] or null             the elements in Word's list of paragraphs
 *   frames(model) -> the frames of a teacher's template; the assistant cannot write into them in Word
 *   refusal(model, req) -> why an edit or a request (as for cmdBuild) that concerns a frame is refused, or null
 *
 * model.elements[i] = { type: 'paragraph' | 'table' | 'blockLvlSdt', …, firstParagraph, lastParagraph }: the numbers count
 * the paragraphs as Word's body.paragraphs does (with those in tables, without text boxes).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WorksheetDocxRead = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HEADING = /^(heading|überschrift|title|titel)\s*(\d*)/i;
  // Content that is not part of the paragraph's own text.
  var SKIP = { txbxContent: 1, Fallback: 1, del: 1, moveFrom: 1, instrText: 1, delText: 1, pPr: 1, rPr: 1, tblPr: 1, trPr: 1, tcPr: 1, sectPr: 1 };

  function kids(node) {
    var out = [];
    for (var n = node && node.firstChild; n; n = n.nextSibling) if (n.nodeType === 1) out.push(n);
    return out;
  }
  function child(node, name) {
    for (var n = node && node.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 && n.localName === name) return n;
    return null;
  }
  function attr(node, name) {
    if (!node) return null;
    var list = node.attributes;
    for (var i = 0; i < list.length; i++) if (list[i].localName === name || list[i].name === name) return list[i].value;
    return null;
  }
  function val(node, name) { var c = child(node, name); return c ? attr(c, 'val') : null; }
  function on(node, name) { var c = child(node, name); if (!c) return null; var v = attr(c, 'val'); return !(v === '0' || v === 'false' || v === 'off' || v === 'none'); }
  function mm(twips) { return Number(twips) / 1440 * 25.4; }
  function round1(v) { return Math.round(v * 10) / 10; }
  function marker(text, m) {
    var k = text ? String(text).indexOf(m) : -1;
    if (k === -1) return null;
    try { return JSON.parse(String(text).slice(k + m.length)); } catch (e) { return null; }
  }
  function isStaff(text) { return /^\s*X:\s*\d+/.test(text || ''); }

  // --- styles --------------------------------------------------------------
  function readStyles(node) {
    var map = {};
    kids(node).forEach(function (s) {
      if (s.localName !== 'style' || attr(s, 'type') !== 'paragraph') return;
      var pPr = child(s, 'pPr');
      map[attr(s, 'styleId')] = {
        name: val(s, 'name') || '', basedOn: val(s, 'basedOn'), outline: pPr ? val(pPr, 'outlineLvl') : null,
        list: !!(pPr && child(pPr, 'numPr')), format: runFormat(child(s, 'rPr'))
      };
      if (attr(s, 'default') === '1') map[''] = map[attr(s, 'styleId')];
    });
    return map;
  }
  function inherit(styles, id, get) {
    var seen = 0;
    for (var s = styles[id || '']; s && seen < 20; s = styles[s.basedOn], seen++) { var v = get(s); if (v !== null && v !== undefined && v !== false) return v; }
    return null;
  }
  function runFormat(rPr) {
    if (!rPr) return {};
    var f = {};
    var fonts = child(rPr, 'rFonts');
    if (fonts && attr(fonts, 'ascii')) f.font = attr(fonts, 'ascii');
    var size = Number(val(rPr, 'sz'));
    if (size) f.size = size / 2;
    if (on(rPr, 'b') !== null) f.bold = on(rPr, 'b');
    return f;
  }

  // --- content ---------------------------------------------------------------
  /** An equation as one line of text: (1)/(2), x^(2), √(x). */
  function mathText(node) {
    var out = '';
    kids(node).forEach(function (c) {
      var n = c.localName;
      function part(name) { var t = mathText(child(c, name)).replace(/\u200b/g, ''); return t.length > 1 ? '(' + t + ')' : t; }
      if (n === 't') out += c.textContent;
      else if (n === 'f') out += part('num') + '/' + part('den');
      else if (n === 'sSup') out += mathText(child(c, 'e')) + '^' + part('sup');
      else if (n === 'sSub') out += mathText(child(c, 'e')) + '_' + part('sub');
      else if (n === 'sSubSup') out += mathText(child(c, 'e')) + '_' + part('sub') + '^' + part('sup');
      else if (n === 'rad') out += (part('deg') || '') + '√' + part('e');
      else if (n === 'nary') out += (attr(child(child(c, 'naryPr'), 'chr'), 'val') || '∫') + (part('sub') && '_' + part('sub')) + (part('sup') && '^' + part('sup')) + ' ' + mathText(child(c, 'e'));
      else if (n === 'd') {
        var pr = child(c, 'dPr');
        var open = child(pr, 'begChr');
        var close = child(pr, 'endChr');
        out += (open ? attr(open, 'val') : '(') + mathText(c) + (close ? attr(close, 'val') : ')');
      } else out += mathText(c);
    });
    return out;
  }
  function collect(node, info) {
    kids(node).forEach(function (c) {
      var n = c.localName;
      if (n === 't') info.text += c.textContent;
      else if (n === 'tab') info.text += '\t';
      else if (n === 'br' || n === 'cr') { if (attr(c, 'type') === 'page') info.pageBreak = true; else info.text += '\n'; }
      else if (n === 'noBreakHyphen') info.text += '\u2011';
      else if (n === 'sym') info.text += ({ '\uf0a8': '☐', '\uf0fe': '☒' })[String.fromCharCode(parseInt(attr(c, 'char') || '0', 16))] || '•';
      else if (n === 'oMath') { info.text += mathText(c); info.math = true; }
      else if (n === 'drawing') collectDrawing(c, info);
      else if (n === 'pict' || n === 'object') info.drawings.push({ node: c, descr: null, title: null, wEmu: 0, hEmu: 0 });
      else if (!SKIP[n]) {
        if (n === 'r' && !info.first && child(c, 't')) info.first = c;
        collect(c, info);
      }
    });
    return info;
  }
  function collectDrawing(node, info) {
    kids(node).forEach(function (box) { // wp:inline or wp:anchor
      var pr = child(box, 'docPr');
      var ext = child(box, 'extent');
      info.drawings.push({ node: box, descr: pr ? attr(pr, 'descr') : null, title: pr ? attr(pr, 'title') : null, wEmu: Number(attr(ext, 'cx')) || 0, hEmu: Number(attr(ext, 'cy')) || 0, inline: box.localName === 'inline' });
    });
  }
  function paragraph(p, ctx) {
    var pPr = child(p, 'pPr');
    var info = collect(p, { text: '', drawings: [], first: null });
    var styleId = pPr ? val(pPr, 'pStyle') : null;
    var outline = pPr ? val(pPr, 'outlineLvl') : null;
    if (outline === null) outline = inherit(ctx.styles, styleId, function (s) { return s.outline; });
    var numPr = pPr ? child(pPr, 'numPr') : null;
    var style = ctx.styles[styleId || ''] || ctx.styles[''] || { name: styleId || '' };
    var lvl = outline !== null && Number(outline) >= 0 && Number(outline) < 9 ? Number(outline) + 1 : null;
    var m = HEADING.exec(style.name);
    if (m && lvl === null) lvl = m[2] ? parseInt(m[2], 10) : 1;
    var brd = pPr ? child(child(pPr, 'pBdr'), 'bottom') : null;
    var direct = info.first ? runFormat(child(info.first, 'rPr')) : {};
    ctx.paragraphs++;
    return {
      type: 'paragraph', node: p, text: info.text, style: style.name, headingLevel: lvl,
      list: numPr ? val(numPr, 'numId') !== '0' : !!inherit(ctx.styles, styleId, function (s) { return s.list; }),
      drawings: info.drawings, math: !!info.math, pageBreak: !!info.pageBreak, sectionBreak: !!(pPr && child(pPr, 'sectPr')),
      deleted: !!(pPr && child(child(pPr, 'rPr'), 'del')),
      line: !!(brd && attr(brd, 'val') && !/^(nil|none)$/.test(attr(brd, 'val'))) || (!info.text.trim() && drawnLine(p, pPr)),
      format: {
        font: direct.font || inherit(ctx.styles, styleId, function (s) { return s.format.font; }) || undefined,
        size: direct.size || inherit(ctx.styles, styleId, function (s) { return s.format.size; }) || undefined,
        bold: direct.bold !== undefined ? direct.bold : !!inherit(ctx.styles, styleId, function (s) { return s.format.bold; })
      }
    };
  }
  /** A line to write on that is made of tabs with a leader, or of underlined tabs and spaces. */
  function drawnLine(p, pPr) {
    var leader = kids(child(pPr, 'tabs')).some(function (t) { return !/^(none)?$/.test(attr(t, 'leader') || ''); });
    return (function inside(node) {
      return kids(node).some(function (c) {
        if (c.localName !== 'r') return !SKIP[c.localName] && inside(c);
        var underlined = on(child(c, 'rPr'), 'u');
        return kids(c).some(function (x) { return x.localName === 'tab' ? leader || underlined : underlined && x.localName === 't' && !!x.textContent; });
      });
    })(p);
  }
  function table(t, ctx) {
    var pr = child(t, 'tblPr');
    var rows = [];
    var nodes = []; // of the rows: { node, cells }
    var kept = 0;
    function rowsOf(node) {
      kids(node).forEach(function (r) {
        if (r.localName === 'sdt') return rowsOf(child(r, 'sdtContent'));
        if (r.localName !== 'tr') return;
        var cells = [];
        var own = { node: r, cells: [] };
        (function cellsOf(n) {
          kids(n).forEach(function (c) {
            if (c.localName === 'sdt') cellsOf(child(c, 'sdtContent'));
            else if (c.localName === 'tc') { cells.push(blocks(c, ctx)); own.cells.push(c); }
          });
        })(r);
        rows.push(cells);
        nodes.push(own);
        if (!child(child(r, 'trPr'), 'del')) kept++;
      });
    }
    rowsOf(t);
    return { type: 'table', node: t, rows: rows, rowNodes: nodes, description: pr ? val(pr, 'tblDescription') : null, deleted: rows.length > 0 && !kept };
  }
  function blocks(node, ctx) {
    var out = [];
    kids(node).forEach(function (c) {
      var first = ctx.paragraphs;
      var e = null;
      if (c.localName === 'p') e = paragraph(c, ctx);
      else if (c.localName === 'tbl') e = table(c, ctx);
      else if (c.localName === 'sdt') e = { type: 'blockLvlSdt', content: blocks(child(c, 'sdtContent'), ctx) };
      else if (c.localName === 'ins' || c.localName === 'moveTo' || c.localName === 'customXml') { out = out.concat(blocks(c, ctx)); return; }
      if (!e) return;
      e.firstParagraph = first;
      e.lastParagraph = ctx.paragraphs - 1;
      out.push(e);
    });
    return out;
  }
  function section(body) {
    var s = child(body, 'sectPr');
    var res = { pageWidthMm: 210, pageHeightMm: 297, textWidthMm: 170, topMm: 20, bottomMm: 20, leftMm: 20, rightMm: 20, columns: 1, titlePage: !!on(s, 'titlePg'), known: false };
    var size = child(s, 'pgSz');
    var mar = child(s, 'pgMar');
    if (!size || !mar) return res;
    res.known = true;
    res.pageWidthMm = round1(mm(attr(size, 'w')));
    res.pageHeightMm = round1(mm(attr(size, 'h')));
    ['top', 'bottom', 'left', 'right'].forEach(function (k) { res[k + 'Mm'] = Math.abs(mm(attr(mar, k) || 0)); });
    var width = mm(attr(size, 'w')) - res.leftMm - res.rightMm;
    var cols = child(s, 'cols');
    var n = cols ? Number(attr(cols, 'num')) || 1 : 1;
    if (n > 1) { res.columns = n; width = (width - (n - 1) * mm(attr(cols, 'space') || 720)) / n; }
    res.textWidthMm = round1(width);
    return res;
  }

  function read(ooxml, Parser) {
    var P = Parser || (typeof DOMParser !== 'undefined' ? DOMParser : null);
    var xml = new P().parseFromString(String(ooxml), 'text/xml');
    var parts = {};
    var top = xml.documentElement;
    if (!top || top.localName === 'parsererror' || top.getElementsByTagName('parsererror').length) throw new Error('the document could not be read');
    if (top.localName === 'package') {
      kids(top).forEach(function (p) { var data = child(p, 'xmlData'); if (data) parts[attr(p, 'name')] = kids(data)[0]; });
    } else parts['/word/document.xml'] = top;
    var body = child(parts['/word/document.xml'], 'body');
    if (!body) throw new Error('the document has no body');
    var ctx = { styles: readStyles(parts['/word/styles.xml']), paragraphs: 0 };
    var elements = blocks(body, ctx);
    return { elements: elements, paragraphs: ctx.paragraphs, section: section(body), body: body, parts: parts };
  }

  // --- the look -----------------------------------------------------------------
  // Formats as they are shown: defaults of the document < style (with the ones it is based on) < numbering < the paragraph or
  // run itself. Read only when it is asked for: the outline does not need it.
  var LINES = ['top', 'left', 'bottom', 'right', 'between'];
  function colour(v) { return /^[0-9a-f]{6}$/i.test(v || '') ? '#' + v.toLowerCase() : null; }
  function lineOf(node) {
    var kind = attr(node, 'val');
    return !node || !kind || /^(nil|none)$/.test(kind) ? null : { size: Number(attr(node, 'sz')) || 4, color: colour(attr(node, 'color')) || '#000000', space: Number(attr(node, 'space')) || 0 };
  }
  function lookReader(model) {
    var styleNodes = {};
    var normal = null;
    kids(model.parts['/word/styles.xml']).forEach(function (s) {
      if (s.localName !== 'style') return;
      styleNodes[attr(s, 'styleId')] = s;
      if (attr(s, 'type') === 'paragraph' && attr(s, 'default') === '1') normal = attr(s, 'styleId');
    });
    var defaults = child(model.parts['/word/styles.xml'], 'docDefaults');
    var fonts = {};
    var scheme = child(child(model.parts['/word/theme/theme1.xml'], 'themeElements'), 'fontScheme');
    ['major', 'minor'].forEach(function (k) { fonts[k] = attr(child(child(scheme, k + 'Font'), 'latin'), 'typeface'); });
    var lists = {};
    var numbers = {};
    kids(model.parts['/word/numbering.xml']).forEach(function (n) {
      if (n.localName === 'abstractNum') lists[attr(n, 'abstractNumId')] = n;
      if (n.localName === 'num') numbers[attr(n, 'numId')] = val(n, 'abstractNumId');
    });

    /** The style and those it is based on, the most general first. */
    function chain(id) {
      var out = [];
      for (var s = styleNodes[id]; s && out.length < 20; s = styleNodes[val(s, 'basedOn')]) out.unshift(s);
      return out;
    }
    function applyRun(f, rPr) {
      if (!rPr) return f;
      var font = child(rPr, 'rFonts');
      var themed = /^(major|minor)/.exec(attr(font, 'asciiTheme') || '');
      var name = themed ? fonts[themed[1]] : attr(font, 'ascii');
      if (name) f.font = name;
      if (Number(val(rPr, 'sz'))) f.size = Number(val(rPr, 'sz')) / 2;
      ['b', 'i', 'u'].forEach(function (k) { var v = on(rPr, k); if (v !== null) f[k] = v; });
      if (child(rPr, 'color')) f.color = colour(val(rPr, 'color'));
      return f;
    }
    function applyParagraph(f, pPr) {
      if (!pPr) return f;
      var sp = child(pPr, 'spacing');
      if (attr(sp, 'before') !== null) f.before = Number(attr(sp, 'before'));
      if (attr(sp, 'after') !== null) f.after = Number(attr(sp, 'after'));
      if (Number(attr(sp, 'line'))) {
        var rule = attr(sp, 'lineRule') || 'auto';
        f.line = { value: rule === 'auto' ? Math.round(Number(attr(sp, 'line')) / 240 * 10000) / 10000 : Number(attr(sp, 'line')), rule: rule };
      }
      var ind = child(pPr, 'ind');
      var left = attr(ind, 'left') !== null ? attr(ind, 'left') : attr(ind, 'start');
      if (left !== null) f.indLeft = Number(left);
      if (attr(ind, 'hanging') !== null) f.indFirst = -Number(attr(ind, 'hanging'));
      else if (attr(ind, 'firstLine') !== null) f.indFirst = Number(attr(ind, 'firstLine'));
      var jc = val(pPr, 'jc');
      if (jc) f.jc = { start: 'left', end: 'right', distribute: 'both' }[jc] || jc;
      var shd = child(pPr, 'shd');
      if (shd) f.shd = colour(attr(shd, 'fill')) || undefined;
      var brd = child(pPr, 'pBdr');
      if (brd) {
        f.borders = undefined;
        LINES.forEach(function (side) { var b = lineOf(child(brd, side)); if (b) { f.borders = f.borders || {}; f.borders[side] = b; } });
      }
      var tabs = child(pPr, 'tabs');
      if (tabs) {
        f.tabs = kids(tabs).filter(function (t) { return attr(t, 'val') !== 'clear'; }).map(function (t) {
          return { pos: Number(attr(t, 'pos')), type: /^(center|right)$/.test(attr(t, 'val')) ? attr(t, 'val') : 'left' };
        });
        if (!f.tabs.length) f.tabs = undefined;
      }
      return f;
    }
    function level(numPr) {
      var list = numPr && lists[numbers[val(numPr, 'numId')]];
      var n = val(numPr, 'ilvl') || '0';
      return kids(list).filter(function (l) { return l.localName === 'lvl' && attr(l, 'ilvl') === n; })[0] || null;
    }
    /** { p: paragraph format, r: format of its text without formats of its own, auto: "Aufgabe %1:" of a numbered paragraph } */
    function paragraphLook(pPr) {
      var styles = chain((pPr && val(pPr, 'pStyle')) || normal);
      var p = applyParagraph({ before: 0, after: 0, line: { value: 1, rule: 'auto' } }, child(child(defaults, 'pPrDefault'), 'pPr'));
      var r = applyRun({ b: false, i: false, u: false, color: null, size: 10, font: 'Times New Roman' }, child(child(defaults, 'rPrDefault'), 'rPr'));
      var numPr = pPr ? child(pPr, 'numPr') : null;
      styles.forEach(function (s) { numPr = numPr || child(child(s, 'pPr'), 'numPr'); });
      var lvl = level(numPr);
      styles.forEach(function (s) { applyParagraph(p, child(s, 'pPr')); applyRun(r, child(s, 'rPr')); });
      if (lvl) applyParagraph(p, child(lvl, 'pPr'));
      applyParagraph(p, pPr);
      return { p: p, r: r, auto: lvl && !/^(bullet|none)$/.test(val(lvl, 'numFmt') || 'decimal') ? val(lvl, 'lvlText') || '%1.' : null };
    }
    function copy(o) { var c = {}; Object.keys(o).forEach(function (k) { c[k] = o[k]; }); return c; }
    function runLook(base, rPr) {
      var f = copy(base);
      chain(val(rPr, 'rStyle')).forEach(function (s) { applyRun(f, child(s, 'rPr')); });
      return applyRun(f, rPr);
    }
    function runs(node, base, out) {
      kids(node).forEach(function (c) {
        if (SKIP[c.localName] || c.localName === 'drawing') return;
        if (c.localName !== 'r' && c.localName !== 'oMath') { runs(c, base, out); return; }
        var text = c.localName === 'r' ? collect(c, { text: '', drawings: [], first: null }).text : mathText(c);
        if (!text) return;
        var f = c.localName === 'r' ? runLook(base, child(c, 'rPr')) : copy(base);
        var last = out[out.length - 1];
        if (c.localName === 'oMath') f.math = true;
        f.text = '';
        if (last && JSON.stringify(f) === JSON.stringify(Object.assign({}, last, { text: '' }))) last.text += text;
        else { f.text = text; out.push(f); }
      });
      return out;
    }
    /** Format of the style "heading 1", … or null. */
    function heading(n) {
      var id = Object.keys(styleNodes).filter(function (k) { return new RegExp('^(heading|überschrift) ' + n + '$', 'i').test(val(styleNodes[k], 'name') || ''); })[0];
      if (!id) return null;
      return chain(id).reduce(function (f, s) { return applyRun(f, child(s, 'rPr')); }, paragraphLook(null).r);
    }
    return {
      headings: function () { return [1, 2, 3].map(heading); },
      defaults: function () { var d = paragraphLook(null); return { font: d.r.font, size: d.r.size, line: d.p.line, after: d.p.after }; },
      paragraph: function (e, index, inTable) {
        var pPr = child(e.node, 'pPr');
        var l = paragraphLook(pPr);
        var item = l.p;
        item.index = index;
        if (inTable) item.inTable = true;
        item.runs = runs(e.node, l.r, []);
        item.text = item.runs.map(function (r) { return r.text; }).join('');
        item.style = e.style;
        item.level = e.headingLevel;
        if (l.auto && e.list) item.auto = l.auto;
        if (e.drawings.length) {
          item.media = true;
          item.widthMm = round1(Math.max.apply(null, e.drawings.map(function (d) { return d.wEmu / 36000; })));
          if (!e.drawings.some(function (d) { return d.inline; })) item.floating = true;
          if (info(e, 'WSTASK ')) item.task = true;
        }
        if (!item.text) item.mark = runLook(l.r, child(pPr, 'rPr'));
        return item;
      },
      table: function (e, index) {
        var pr = child(e.node, 'tblPr');
        var borders = null;
        chain(val(pr, 'tblStyle')).map(function (s) { return child(child(s, 'tblPr'), 'tblBorders'); }).concat([child(pr, 'tblBorders')])
          .forEach(function (b) { if (b) borders = lineOf(child(b, 'insideH')) || lineOf(child(b, 'top')) || lineOf(child(b, 'left')); });
        var row = kids(e.node).filter(function (r) { return r.localName === 'tr'; })[0];
        var cell = kids(row).filter(function (c) { return c.localName === 'tc'; })[0];
        var first = e.rows[0] && e.rows[0][0] && e.rows[0][0][0];
        var text = first && first.type === 'paragraph' ? runs(first.node, paragraphLook(child(first.node, 'pPr')).r, [])[0] : null;
        if (!borders) borders = lineOf(child(child(child(cell, 'tcPr'), 'tcBorders'), 'top'));
        var bl = marker(e.description, 'WSBLOCK ');
        var width = kids(child(e.node, 'tblGrid')).reduce(function (sum, g) { return sum + (Number(attr(g, 'w')) || 0); }, 0);
        return {
          index: index, block: bl ? bl.type : null, widthMm: round1(mm(width)), border: borders ? { color: borders.color, size: borders.size } : null,
          head: e.rows.length > 1 && cell ? { shd: colour(attr(child(child(cell, 'tcPr'), 'shd'), 'fill')), b: !!(text && text.b), color: text ? text.color : null } : null
        };
      },
      /** Borders of the cells in a row, as far as they come from the table: { top, left, bottom, right, insideH, insideV }. */
      borders: function (tblPr, tblPrEx) {
        var out = {};
        chain(val(tblPr, 'tblStyle')).map(function (s) { return child(s, 'tblPr'); }).concat([tblPr, tblPrEx]).forEach(function (pr) {
          kids(child(pr, 'tblBorders')).forEach(function (b) { out[{ start: 'left', end: 'right' }[b.localName] || b.localName] = lineOf(b); });
        });
        return out;
      },
      /** Height of a paragraph in a column of this width, estimated: only Word knows the real one. */
      heightMm: function (e, widthMm) {
        var pPr = child(e.node, 'pPr');
        var l = paragraphLook(pPr);
        var size = runLook(l.r, child(pPr, 'rPr')).size;
        var line = l.p.line.rule === 'auto' ? size * 1.2 * l.p.line.value : l.p.line.value / 20;
        if (l.p.line.rule === 'atLeast') line = Math.max(line, size * 1.2);
        var lines = Math.max(1, Math.ceil(e.text.length * size * 0.5 / (widthMm * 72 / 25.4)));
        var picture = Math.max.apply(null, [0].concat(e.drawings.map(function (d) { return d.inline ? d.hEmu / 12700 : 0; })));
        return (Math.max(line * lines, picture) + (l.p.before + l.p.after) / 20) * 25.4 / 72;
      }
    };
  }

  // --- the frames of a template --------------------------------------------------
  // The same rules as in Euro-Office (apps/plugin/src/js/frames.js). There the layout tells the height of a row, here it is
  // the one that was set (w:trHeight) or an estimate from what is in the cell.
  var WAY_OUT = 'Tell the user, and offer two ways: open the document in Nextcloud Office/Euro-Office, where it works, or ';
  var MAX_HEAD = 5;
  function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }

  /** { mm, exact } of a row, null when none was set. Without a rule Word means "at least". */
  function rowHeight(row) {
    var h = child(child(row.node, 'trPr'), 'trHeight');
    var set = mm(attr(h, 'val') || 0);
    return set > 0 && attr(h, 'hRule') !== 'auto' ? { mm: set, exact: attr(h, 'hRule') === 'exact' } : null;
  }
  function cellWidths(t, row) {
    var grid = kids(child(t.node, 'tblGrid')).filter(function (g) { return g.localName === 'gridCol'; }).map(function (g) { return Number(attr(g, 'w')) || 0; });
    var at = Number(val(child(row.node, 'trPr'), 'gridBefore')) || 0;
    return row.cells.map(function (c) {
      var pr = child(c, 'tcPr');
      var span = Number(val(pr, 'gridSpan')) || 1;
      var width = sum(grid.slice(at, at + span));
      at += span;
      var own = child(pr, 'tcW');
      return mm(width || (attr(own, 'type') === 'dxa' ? Number(attr(own, 'w')) : 0) || 0);
    });
  }
  function contentHeight(look, list, widthMm) {
    return sum(list.map(function (e) {
      if (e.type === 'paragraph') return look.heightMm(e, widthMm);
      return e.type === 'table' ? sum(e.rowNodes.map(function (row, r) { return shownHeight(look, e, r); })) : contentHeight(look, e.content, widthMm);
    }));
  }
  function shownHeight(look, t, r) {
    var set = rowHeight(t.rowNodes[r]);
    if (set && set.exact) return set.mm;
    var widths = cellWidths(t, t.rowNodes[r]);
    return Math.max.apply(null, [set ? set.mm : 0].concat(t.rows[r].map(function (cell, c) { return widths[c] ? contentHeight(look, cell, widths[c]) : 0; })));
  }
  /** The visible borders of a cell. */
  function cellBorders(look, t, r, c) {
    var row = t.rowNodes[r];
    var own = child(child(row.cells[c], 'tcPr'), 'tcBorders');
    var all = look.borders(child(t.node, 'tblPr'), child(row.node, 'tblPrEx'));
    return [['top', 'top', r > 0 && 'insideH'], ['left', 'start', c > 0 && 'insideV'], ['bottom', 'bottom', r < t.rows.length - 1 && 'insideH'], ['right', 'end', c < row.cells.length - 1 && 'insideV']]
      .map(function (side) {
        var b = child(own, side[0]) || child(own, side[1]);
        return b ? lineOf(b) : all[side[2] || side[0]];
      }).filter(Boolean);
  }
  /** A visible outline: of its own, or of its style (idx 0: none). */
  function hasOutline(shape) {
    var line = child(child(shape, 'spPr'), 'ln');
    if (child(line, 'noFill')) return false;
    if (kids(line).some(function (n) { return /Fill$/.test(n.localName); })) return true;
    return Number(attr(child(child(shape, 'style'), 'lnRef'), 'idx')) > 0;
  }
  function isOff(v) { return /^(f|false|0)$/i.test(v || ''); }
  /** A text box or shape with an outline: { widthMm, heightMm, behind (the text), empty }; null for pictures, groups and others. */
  function shapeIn(drawing) {
    var node = drawing.node;
    var res = { widthMm: drawing.wEmu / 36000, heightMm: drawing.hEmu / 36000 };
    var box;
    if (node.localName === 'inline' || node.localName === 'anchor') {
      var shape = child(child(child(node, 'graphic'), 'graphicData'), 'wsp');
      if (!shape || !hasOutline(shape)) return null;
      res.behind = /^(1|true)$/.test(attr(node, 'behindDoc') || '');
      box = child(shape, 'txbx');
    } else { // VML: documents of Word 2007 and converted ones
      var old = kids(node).filter(function (n) { return /^(shape|rect|roundrect)$/.test(n.localName); })[0];
      if (!old || child(old, 'imagedata') || isOff(attr(old, 'stroked')) || isOff(attr(child(old, 'stroke'), 'on'))) return null;
      var style = {};
      (attr(old, 'style') || '').split(';').forEach(function (s) { var k = s.indexOf(':'); style[s.slice(0, k).trim()] = s.slice(k + 1).trim(); });
      var length = function (v) { var m = /^([\d.]+)(pt|mm|cm|in)$/.exec(v || ''); return m ? m[1] * { pt: 25.4 / 72, mm: 1, cm: 10, in: 25.4 }[m[2]] : 0; };
      res.widthMm = length(style.width);
      res.heightMm = length(style.height);
      res.behind = Number(style['z-index']) < 0;
      box = child(old, 'textbox');
    }
    res.empty = blocks(child(box, 'txbxContent'), { styles: {}, paragraphs: 0 }).every(isRoom);
    return res;
  }

  /**
   * The frames in document order: { number (from 1), index (of the element), widthMm, heightMm (estimated for a cell without
   * a height of its own), empty, border ({ color, size } or null), row and cell or drawing (where in the element) }
   */
  function frames(model) {
    var s = model.section;
    var found = [];
    var look = null;
    var textWidth = s.pageWidthMm - s.leftMm - s.rightMm;
    var textHeight = s.pageHeightMm - s.topMm - s.bottomMm;
    function isLarge(width, height) { return height >= s.pageHeightMm / 3 && width >= textWidth / 2; }
    function add(f) { found.push(f); }
    model.elements.forEach(function (e, i) {
      if (e.deleted) return;
      if (e.type === 'paragraph') {
        e.drawings.forEach(function (d) {
          var shape = shapeIn(d);
          // Drawn behind the text of the document: that is where the content is.
          if (!shape || !isLarge(shape.widthMm, shape.heightMm) || (shape.behind && shape.empty)) return;
          add({ index: i, drawing: d, widthMm: shape.widthMm, heightMm: shape.heightMm, empty: shape.empty, border: null });
        });
      } else if (e.type === 'table' && String(e.description || '').indexOf('WSBLOCK ') === -1) {
        e.rowNodes.forEach(function (row, r) {
          var set = rowHeight(row);
          var fixed = set && set.mm >= s.pageHeightMm / 3;
          // A cell that is only large because of its text is not a frame.
          function staysLarge(cell) { return fixed || cell.filter(isRoom).length >= 5; }
          if (child(child(row.node, 'trPr'), 'del') || !e.rows[r].some(staysLarge)) return;
          look = look || lookReader(model);
          var widths = cellWidths(e, row);
          var height = shownHeight(look, e, r);
          e.rows[r].forEach(function (cell, c) {
            if (!isLarge(widths[c], height) || !staysLarge(cell)) return;
            var lines = cellBorders(look, e, r, c);
            if (lines.length < 3) return;
            add({
              index: i, row: r, cell: c, widthMm: widths[c], heightMm: fixed ? set.mm : Math.min(height, textHeight),
              empty: cell.every(isRoom), border: { color: lines[0].color, size: lines[0].size }
            });
          });
        });
      }
    });
    /**
     * Large, but part of a worksheet that is written around it: when a task stands beside it on its page, it is the room for
     * the answer. Without the layout, the page is what fits on it, up to a page break or the next large cell or box.
     */
    function isAnswerBox(f) {
      var els = model.elements;
      function hasTask(i) {
        var held = framesAt(found, i);
        return (els[i].type === 'paragraph' && !held.length && els[i].drawings.some(function (d) { return marker(d.descr, 'WSTASK '); })) || textsBeside(els[i], held).some(isTask);
      }
      if (hasTask(f.index)) return true;
      look = look || lookReader(model);
      var height = function (i) { return contentHeight(look, [els[i]], textWidth); };
      var room = textHeight - (f.drawing ? f.heightMm : height(f.index));
      var near = true; // the estimate must not hide what is directly above
      for (var i = f.index - 1; i >= 0 && !breaksPage(els[i + 1]) && !els[i].pageBreak && !els[i].sectionBreak && !framesAt(found, i).length; i--) {
        if (els[i].deleted) continue;
        room -= height(i);
        if (room < 0 && !near) break;
        if (hasTask(i)) return true;
        if (!isEmpty(els[i])) near = false;
      }
      for (var k = f.index + 1; k < els.length && !breaksPage(els[k]) && !els[k - 1].pageBreak && !els[k - 1].sectionBreak && !framesAt(found, k).length; k++) {
        if (els[k].deleted) continue;
        room -= height(k);
        if (room < 0) break;
        if (hasTask(k)) return true;
      }
      return false;
    }
    var all = found.filter(function (f) { return !isAnswerBox(f); });
    all.forEach(function (f, i) { f.number = i + 1; });
    return all;
  }
  /** "Aufgabe 2: …", "3) Rechne …"; not "3. Klasse" in the line for the name. */
  function isTask(text) {
    return /^\s*(aufgabe|übung|exercise|task)\s*(nr\.?\s*)?\d/i.test(text) ||
      (/^\s*\d{1,2}\s*[.):]\s+\S+\s+\S/.test(text) && !/^\s*\d{1,2}\s*\.\s*(klasse|jahrgang|schuljahr|halbjahr|stunde|woche|lern|jan|feb|m[aä]rz|apr|mai|jun|jul|aug|sep|okt|nov|dez)/i.test(text));
  }
  /** An empty paragraph that leaves room: not a line to write on, not an item of a list. */
  function isRoom(e) { return isBlank(e) && !e.list; }
  function breaksPage(e) { return e.type === 'paragraph' && !!on(child(e.node, 'pPr'), 'pageBreakBefore'); }
  function framesAt(list, index) { return list.filter(function (f) { return f.index === index; }); }
  /** The pictures of a paragraph that are not its frames. */
  function picturesOf(e, held) { return e.drawings.filter(function (d) { return !held.some(function (f) { return f.drawing === d; }); }); }
  function oneLine(text) { return text.replace(/\s+/g, ' ').trim(); }
  /** Text of an element beside its frames. */
  function beside(e, held) { return textsBeside(e, held).join(' | '); }
  function textsBeside(e, held) {
    if (e.type !== 'table') return [oneLine(plain(e))];
    var texts = [];
    e.rows.forEach(function (row, r) {
      row.forEach(function (cell, c) { if (!held.some(function (f) { return f.row === r && f.cell === c; })) texts.push(oneLine(cellText(cell))); });
    });
    return texts.filter(Boolean);
  }
  /** The line for name, date and subject: what is beside and close above a frame, at most from the last page break on. */
  function headOf(model, frame, all) {
    var els = model.elements;
    var out = [];
    for (var i = frame.index; i >= 0 && out.length < MAX_HEAD; i--) {
      if (i < frame.index && (els[i].pageBreak || els[i].sectionBreak)) break;
      var text = els[i].deleted ? '' : beside(els[i], framesAt(all, i));
      if (text) out.unshift(text);
      if (breaksPage(els[i])) break;
    }
    return out.join(' | ');
  }

  function refusal(model, req) {
    var list = frames(model);
    var inside = req.frame != null && req.frame !== 0;
    if (!list.length) return inside ? 'This document has no frame. Call again without "frame".' : null;
    if (req.op === 'insert') {
      return req.frame === 0 ? null : 'Nothing was inserted: in Microsoft Word this assistant cannot write into the frame of the teacher\'s template. ' + WAY_OUT +
        'insert below the frame (frame: 0). Only do the second when the user agrees.';
    }
    if (inside) { // also for get_elements, which is asked before something is deleted
      var frame = list[Number(req.frame) - 1] || list[0];
      return 'Nothing was changed: in Microsoft Word this assistant cannot read or edit single elements in the frame of the teacher\'s template. ' + WAY_OUT + 'change it by hand.' +
        (frame.drawing ? '' : ' To read what is in it: get_elements with from: ' + frame.index + ', without "frame", returns the whole table.');
    }
    var to = req.to == null ? req.from : req.to;
    var hit = list.filter(function (f) { return f.index >= Number(req.from) && f.index <= Number(to); })[0];
    return hit ? 'Nothing was changed: element ' + hit.index + ' holds the frame of the teacher\'s template, which cannot be edited in Microsoft Word.' : null;
  }

  var MAX_LOOK = 400;
  var MAX_LOOK_FRAMES = 1500; // empty paragraphs keep the frames open
  /** The document for worksheet-own-design.js. extra: { header, footer (texts), headerMedia, footerMedia, mine } */
  function sample(model, extra) {
    var look = lookReader(model);
    var found = frames(model);
    var res = {
      header: null, footer: null, headerMedia: false, footerMedia: false, mine: null, border: null, textWidthMm: model.section.textWidthMm,
      defaults: look.defaults(), headings: look.headings(), paragraphs: [], tables: []
    };
    Object.keys(extra || {}).forEach(function (k) { res[k] = extra[k]; });
    var sections = Array.prototype.filter.call(model.body.getElementsByTagName('*'), function (n) { return n.localName === 'sectPr'; });
    sections.forEach(function (s) {
      kids(child(s, 'pgBorders')).forEach(function (side) { var b = lineOf(side); if (b && !res.border) res.border = { color: b.color, size: b.size }; });
      var size = child(s, 'pgSz');
      var mar = child(s, 'pgMar');
      if (sections.length > 1 && size && mar) res.widestMm = Math.max(res.widestMm || 0, round1(mm(attr(size, 'w')) - Math.abs(mm(attr(mar, 'left') || 0)) - Math.abs(mm(attr(mar, 'right') || 0))));
    });
    var max = found.length ? MAX_LOOK_FRAMES : MAX_LOOK;
    function walk(list, index, inTable) {
      list.forEach(function (e, n) {
        var at = index === null ? n : index;
        if (res.paragraphs.length >= max || e.deleted) return;
        var held = index === null ? framesAt(found, n) : [];
        if (e.type === 'paragraph') { res.paragraphs.push(look.paragraph(held.length ? Object.assign({}, e, { drawings: picturesOf(e, held) }) : e, at, inTable)); return; }
        if (e.type !== 'table') { walk(e.content, at, inTable); return; }
        var t = look.table(e, at);
        if (!inTable && !held.length) res.tables.push(t);
        if (!t.block) e.rows.forEach(function (r) { r.forEach(function (c) { walk(c, at, true); }); });
      });
    }
    walk(model.elements, null, false);
    if (found.length) res.frame = { head: headOf(model, found[0], found), border: found[0].border };
    return res;
  }

  // --- answers ------------------------------------------------------------------
  function plain(e) {
    if (e.type === 'paragraph') return e.text;
    if (e.type === 'table') return e.rows.map(function (r) { return r.map(cellText).join(' | '); }).join(' | ');
    return e.content.map(plain).join('\n');
  }
  /** A header or footer (read like a document): its text and whether it has pictures. */
  function part(model) {
    var text = model.elements.map(plain).join('\n');
    // a page number that Word has not worked out yet
    if (!text.trim() && Array.prototype.some.call(model.body.getElementsByTagName('*'), function (n) { return /^(instrText|fldSimple|pgNum)$/.test(n.localName); })) text = '1';
    return { text: text, media: model.elements.some(function (e) { return drawingsOf(e).length > 0; }) };
  }
  function cellText(cell) { return cell.map(plain).join('\n'); }
  function drawingsOf(e) {
    if (e.type === 'paragraph') return e.drawings;
    var list = e.type === 'table' ? [].concat.apply([], [].concat.apply([], e.rows)) : e.content;
    return list.reduce(function (all, x) { return all.concat(drawingsOf(x)); }, []);
  }
  function isEmpty(e) { return !!e && e.type === 'paragraph' && !e.text.replace(/\s+/g, '') && !e.drawings.length && !e.math && !e.pageBreak && !e.sectionBreak; }
  /** Nothing is lost when it is removed: not a line to write on, nor a deleted paragraph that the user can still bring back. */
  function isBlank(e) { return isEmpty(e) && !e.line && !e.deleted; }
  function staffIn(e) { for (var i = 0; e.type === 'paragraph' && i < e.drawings.length; i++) if (isStaff(e.drawings[i].descr)) return { index: i, drawing: e.drawings[i] }; return null; }
  function info(e, name) { var found = null; drawingsOf(e).forEach(function (d) { if (!found) found = marker(d.descr, name); }); return found; }
  function shorten(s, max) { return s.length > max ? s.slice(0, max) + '…' : s; }
  function shortGraphic(g) {
    var out = {};
    Object.keys(g).forEach(function (k) {
      var v = JSON.stringify(g[k]);
      out[k] = v && v.length > 300 ? (typeof g[k] === 'string' ? g[k].slice(0, 120) + '…' : '…') : g[k];
    });
    return out;
  }

  /** opts: { maxText, maxElements, cursor (element index or null), selected, props: { theme, lang } } */
  function outline(model, opts) {
    var max = opts.maxElements || 300;
    var count = model.elements.length;
    var cursor = opts.cursor != null && opts.cursor >= 0 && opts.cursor < count ? opts.cursor : null;
    var res = { elements: [], total_elements: count, cursor_index: cursor, cursor_source: cursor === null ? null : 'api', truncated: count > max, worksheet: { theme: (opts.props && opts.props.theme) || null, lang: (opts.props && opts.props.lang) || null } };
    var from = res.truncated ? Math.max(0, Math.min((cursor || 0) - Math.floor(max / 2), count - max)) : 0;
    var staffNo = 0;
    var found = frames(model);
    model.elements.forEach(function (e, i) {
      var staff = staffIn(e);
      if (staff) staffNo++;
      if (i < from || i >= from + max) return;
      var held = framesAt(found, i);
      var item = { index: i, type: e.type, text: shorten(held.length ? beside(e, held) : plain(e).replace(/[\r\n]+/g, ' '), opts.maxText || 300) };
      if (held.length) {
        item.frames = held.map(function (f) {
          return { number: f.number, width_mm: round1(f.widthMm), height_mm: round1(f.heightMm), free_mm: null, empty: f.empty, total_elements: 0, elements: [], unavailable: true };
        });
      }
      if (e.deleted) item.deleted = true;
      if (e.type === 'paragraph') {
        if (e.sectionBreak) item.section_break = true;
        item.style = e.style;
        item.is_heading = e.headingLevel !== null;
        item.heading_level = e.headingLevel;
        if (picturesOf(e, held).length) item.has_image = true;
        if (staff) { item.staff_number = staffNo; item.abc = shorten(staff.drawing.descr, 2000); }
        if (i === opts.selected) item.selected = true;
        if (e.list) item.list_item = true;
        var task = info(e, 'WSTASK ');
        var graphic = info(e, 'WSGRAPHIC ');
        if (task) item.task = task;
        if (graphic) item.graphic = shortGraphic(graphic);
      } else if (e.type === 'table') {
        item.rows = e.rows.length;
        item.cols = e.rows[0] ? e.rows[0].length : 0;
        var bl = marker(e.description, 'WSBLOCK ');
        if (bl) item.block = bl.type + (bl.variant ? ':' + bl.variant : '');
      }
      res.elements.push(item);
    });
    return res;
  }

  /** req: { from, to, frame? (refused) } or { check: true }; layout: { pages, last_page_fill, page(i) -> [start, end] } when Word tells it. */
  function elements(model, req, layout) {
    var refused = req.frame ? refusal(model, { frame: req.frame }) : null;
    if (refused) return { error: refused };
    var count = model.elements.length;
    var check = !!req.check;
    var found = frames(model);
    var from = check ? 0 : Math.max(0, Number(req.from) || 0);
    var to = check ? count - 1 : Math.min(count - 1, req.to == null ? from : Number(req.to));
    var out = [];
    for (var i = from; i <= to && out.length < (check ? 600 : 60); i++) {
      var e = model.elements[i];
      var held = framesAt(found, i);
      var item = { index: i, type: e.type };
      if (held.length) item.frames = held.map(function (f) { return f.number; });
      if (e.deleted) item.deleted = true;
      if (e.type === 'paragraph') {
        if (e.sectionBreak) item.section_break = true;
        item.text = e.text.slice(0, check ? 2000 : 4000);
        item.style = e.style;
        if (HEADING.test(e.style)) { item.is_heading = true; item.heading_level = e.headingLevel || 1; }
        item.list_item = e.list;
        if (picturesOf(e, held).length) {
          item.has_image = true;
          var staff = staffIn(e);
          if (staff) item.abc = staff.drawing.descr;
          var task = info(e, 'WSTASK ');
          var g = info(e, 'WSGRAPHIC ');
          if (task) item.task = task;
          if (g) { item.graphic = g; if (!check && g.svg && g.svg.length > 3000) g.svg = g.svg.slice(0, 3000) + '…'; }
        }
        if (isEmpty(e)) { item.empty = true; if (e.line) item.line = true; }
        if (!check) item.format = e.format;
      } else if (e.type === 'table') {
        item.rows = e.rows.slice(0, check ? 30 : 40).map(function (r) { return r.slice(0, 12).map(function (c) { return cellText(c).slice(0, 500); }); });
        if (check) { item.text = item.rows.map(function (r) { return r.join(' | '); }).join(' | ').slice(0, 3000); var tg = info(e, 'WSGRAPHIC '); if (tg) item.graphic = tg; }
        var bl = marker(e.description, 'WSBLOCK ');
        if (bl) { item.block = bl.type; if (!check) item.block_info = bl; }
      } else item.text = plain(e).slice(0, 4000);
      if (check && layout && layout.page) { var pg = layout.page(i); if (pg) { item.page_start = pg[0]; item.page_end = pg[1]; } }
      out.push(item);
    }
    var res = { total_elements: count, elements: out };
    if (check && layout) res.layout = { pages: layout.pages, last_page_fill: layout.last_page_fill == null ? null : layout.last_page_fill };
    return res;
  }

  function docInfo(model, props) {
    var s = model.section;
    return {
      theme: (props && props.theme) || null, lang: (props && props.lang) || null, textWidthMm: s.textWidthMm, pageWidthMm: s.pageWidthMm, pageHeightMm: s.pageHeightMm,
      count: model.elements.length, empty: model.elements.every(isEmpty)
    };
  }

  function norm(s) { return String(s || '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').replace(/[\s:.\-–—)]+$/, '').trim(); }

  /**
   * position: 'cursor' (default), 'start', 'end', { after_paragraph_index }, { after_heading } (text or "Aufgabe 2").
   * at = index of the first new element; drop = index of an empty paragraph that the new content replaces, else -1.
   */
  function place(model, position, cursor) {
    var els = model.elements;
    var count = els.length;
    var pos = position;
    if (pos && typeof pos === 'object' && pos.after_paragraph_index != null) {
      var target = Number(pos.after_paragraph_index);
      if (!(target >= 0 && target < count)) return { error: 'after_paragraph_index ' + target + ' is out of range (0..' + (count - 1) + ')' };
      return { at: Math.floor(target) + 1, drop: -1 };
    }
    if (pos && typeof pos === 'object' && pos.after_heading) {
      var needle = norm(pos.after_heading);
      var number = /^(?:aufgabe|task|übung|exercise|nr\.?)\s*(\S+)$/i.exec(needle);
      var best = -1;
      var bestScore = 0;
      els.forEach(function (e, i) {
        if (e.type !== 'paragraph') return;
        var text = norm(e.text);
        var score = 0;
        var task = number ? info(e, 'WSTASK ') : null;
        if (task && norm(task.number) === norm(number[1])) score = 7;
        if (!score && text && needle) score = text === needle ? 3 : text.indexOf(needle) === 0 ? 2 : text.indexOf(needle) !== -1 ? 1 : 0;
        if (score && score < 7 && e.headingLevel !== null) score += 3;
        if (score > bestScore) { best = i; bestScore = score; }
      });
      return best < 0 ? { error: 'No paragraph matching "' + pos.after_heading + '" found' } : { at: best + 1, drop: -1 };
    }
    if (pos === 'start') return { at: 0, drop: -1 };
    if (pos === 'end' || cursor == null || cursor < 0 || cursor >= count) {
      // before an empty paragraph at the end, if there is one
      if (count === 1 && isBlank(els[0])) return { at: 0, drop: 0 };
      return { at: count && isBlank(els[count - 1]) ? count - 1 : count, drop: -1 };
    }
    return isBlank(els[cursor]) ? { at: cursor, drop: cursor } : { at: cursor + 1, drop: -1 };
  }

  /**
   * Word lists all paragraphs of the document one after another, those in tables included; levels = how deep each of them
   * is in tables (0 = not in a table). Returns the first and last paragraph of every element, or null when both views of
   * the document do not fit together (then nothing may be deleted).
   */
  function locate(model, levels) {
    var els = model.elements;
    var out = [];
    var at = 0;
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      var own = e.lastParagraph - e.firstParagraph + 1;
      var first = at;
      if (e.type === 'paragraph') {
        if (levels[at] !== 0) return null;
        at++;
      } else if (e.type === 'table' && !(els[i + 1] && els[i + 1].type !== 'paragraph')) {
        // Counted by the level: some versions of Word also list the end of every row.
        while (levels[at] > 0) at++;
        if (at - first < own) return null;
      } else {
        for (; at < first + own; at++) if (e.type === 'table' && !(levels[at] > 0)) return null;
      }
      if (at > levels.length) return null;
      out.push([first, at - 1]);
    }
    return at === levels.length ? out : null;
  }

  return {
    read: read, sample: sample, part: part, outline: outline, elements: elements, docInfo: docInfo, place: place, locate: locate, frames: frames, refusal: refusal,
    isEmpty: isEmpty, isBlank: isBlank, staffIn: staffIn, isStaff: isStaff, plain: plain
  };
});
