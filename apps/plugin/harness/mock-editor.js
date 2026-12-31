/*
 * Mock of the Euro-Office/ONLYOFFICE editor side of the plugin API, used by
 * apps/plugin/harness/index.html. It answers the plugin's "initialize" handshake with a
 * plugin_init message whose code installs mocked window.Asc.plugin methods
 * (callCommand, executeMethod) and a small fake builder API (Api.*) backed by
 * an in-memory document that is rendered in the harness page.
 *
 * callCommand functions are re-created from their source text and run with a
 * JSON copy of Asc.scope – like the real editor – so closures over plugin
 * variables fail here as well.
 *
 * openDocument({ …, layout: true }) also gives the document pages: heights, page numbers and the editor's own objects that
 * tell them (see "Layout"). Without it there is no layout, as in a version of the editor that does not tell.
 */
(function (window) {
  'use strict';

  var EMU_PER_MM = 36000;
  var TWIPS = 1440 / 25.4; // per mm

  var state = {
    elements: [],
    cursor: 0,
    inner: null,           // the cursor is in a cell or text box: { of (the cell or drawing), index }
    selectedDrawing: null, // {el, idx}
    options: { failCreateImage: false, legacyApi: false },
    props: {},             // document custom properties
    header: [],            // header paragraphs (element objects)
    footer: [],
    page: { w: 11906, h: 16838, portrait: true, margins: null, columns: 1 }, // border: { color: [r, g, b], size (mm) }
    sheets: 1,             // number of printed pages, without a layout
    layout: false,
    noise: false,          // the pages are full of photos: large pictures
    selection: null,       // { el, text } for Search(...).Select()
    log: []
  };

  function resetDocument() {
    state.elements = [
      para('Arbeitsblatt: Tonnamen', 'Heading 1'),
      para('Name: ____________   Klasse: ____', 'Normal'),
      para('Aufgabe 1', 'Heading 2'),
      para('Schreibe die Tonnamen unter die Noten.', 'Normal'),
      para('Aufgabe 2', 'Heading 2'),
      para('Spiele die Töne auf dem Glockenspiel und schreibe sie ab.', 'Normal'),
      para('Aufgabe 3', 'Heading 2'),
      para('Male die Notenschlüssel nach.', 'Normal'),
      para('', 'Normal')
    ];
    state.cursor = 3;
    state.inner = null;
    state.selectedDrawing = null;
    state.props = {};
    state.header = [];
    state.footer = [];
    state.layout = false;
    state.page = { w: 11906, h: 16838, portrait: true, margins: null, columns: 1 };
    render();
  }

  /**
   * Another document: elements and header are paragraphs from HarnessMock.para or tables from HarnessMock.table. margins:
   * [left, top, right, bottom] in twips. A cell can have width (twips) and paras, a row height (twips), a drawing
   * { shape: true, wMm, hMm, wrap, behindDoc, outline (false: none), paras (its text, null: none) }.
   */
  function openDocument(d) {
    resetDocument();
    state.elements = d.elements;
    state.cursor = d.elements.length - 1;
    state.header = d.header || [];
    state.footer = d.footer || [];
    state.page.border = d.border || null;
    state.page.margins = d.margins || null;
    state.layout = !!d.layout;
    render();
  }

  /** runs: [[text, { b, i, u, size, font, color: 'rgb(r,g,b)' }], …]; pr: what the setters of ApiParagraph were given. */
  function formatted(runs, pr) {
    var p = para('', 'Normal');
    p.runs = runs.map(function (r) { return Object.assign(newRun(), r[1], { text: r[0] }); });
    p.text = runs.map(function (r) { return r[0]; }).join('');
    p.pr = pr || {};
    return p;
  }
  function table(rows) {
    return { type: 'table', drawings: [], box: true, id: Math.random().toString(36).slice(2), rows: rows.map(function (r) { return r.map(function (p) { return { paras: [p] }; }); }) };
  }

  function para(text, style) {
    return { type: 'paragraph', text: text, style: style, drawings: [], id: Math.random().toString(36).slice(2) };
  }

  /** A copy with everything that belongs to it, also the height of a row (rows are arrays). */
  function clone(v) {
    if (!v || typeof v !== 'object') return v;
    var out = Array.isArray(v) ? [] : {};
    Object.keys(v).forEach(function (k) { out[k] = clone(v[k]); });
    return out;
  }
  function copyOf(el) { var c = clone(el); c.id = Math.random().toString(36).slice(2); return c; }

  /** Calls fn with every paragraph, also with those in tables and text boxes. */
  function eachParagraph(list, fn) {
    list.forEach(function (el) {
      if (el.type === 'table') { el.rows.forEach(function (r) { r.forEach(function (c) { eachParagraph(c.paras, fn); }); }); return; }
      fn(el);
      el.drawings.forEach(function (d) { eachParagraph(d.paras || [], fn); });
    });
  }
  /** The drawings of a paragraph. Like in the editor, those in a text box follow after the text box. */
  function drawingsOf(el) {
    var all = [];
    eachParagraph([el], function (p) { if (p !== el) all = all.concat(p.drawings); });
    return el.drawings.concat(all);
  }

  /** The paragraph with the text box that a paragraph is in, or null. */
  function holderOf(el) {
    var holder = null;
    eachParagraph(state.elements, function (p) {
      p.drawings.forEach(function (d) { eachParagraph(d.paras || [], function (inside) { if (inside === el) holder = p; }); });
    });
    return holder;
  }

  // ---------------------------------------------------------------------------
  // Layout: every line of 12 pt has the same height and every character the same width. Good enough for heights and pages.
  // Lengths in mm, pages from 0. As in the editor, it only changes at the beginning of a command and with GetPageCount.
  // ---------------------------------------------------------------------------
  var LINE = 4.73;
  var CHARACTER = 2;
  var laid = new WeakMap(); // paragraph or table -> [{ page, top, bottom, empty }]; row -> { H, Y }; cell or shape -> { page, top, height … }

  function pageMargins() {
    var m = state.page.margins;
    return m ? { Left: m[0] / 56.7, Top: m[1] / 56.7, Right: m[2] / 56.7, Bottom: m[3] / 56.7 } : { Left: 20, Top: 20, Right: 20, Bottom: 20 };
  }
  /** Distance between the border and the content; defaults of the editor. */
  function paddings(of) {
    return Object.assign(of.shape ? { left: 2.54, top: 1.27, right: 2.54, bottom: 1.27 } : { left: 1.9, top: 0, right: 1.9, bottom: 0 }, of.paddings);
  }
  function paragraphHeight(el, width) {
    var pr = el.pr || {};
    var size = (el.runs || []).reduce(function (m, r) { return Math.max(m, r.size || 0); }, 0) || (pr.SetFontSize ? pr.SetFontSize / 2 : 12);
    var exact = pr.lineRule === 'exact';
    var given = pr.lineRule === 'atLeast' || exact ? pr.SetSpacingLine / TWIPS : 0;
    var line = exact ? given : Math.max(given, LINE * size / 12 * (pr.SetSpacingLine && !given ? pr.SetSpacingLine / 240 : 1));
    var lines = String(el.text).split('\n').reduce(function (n, t) { return n + Math.max(1, Math.ceil(t.length * CHARACTER * size / 12 / width)); }, 0);
    var picture = el.drawings.reduce(function (m, d) { return isInline(d) ? Math.max(m, d.hMm) : m; }, 0);
    return ((pr.SetSpacingBefore || 0) + (pr.SetSpacingAfter || 0)) / TWIPS + (lines - 1) * line + (exact ? line : Math.max(line, picture));
  }
  function isInline(d) { return !d.wrap || d.wrap === 'inline'; }
  function nextPage(at) { at.page++; at.y = at.top; }
  /** As in the editor: what does not fit below the element before it begins there with a page that is empty. */
  function leftEmpty(at) { var page = { page: at.page, top: at.y, bottom: at.y, empty: true }; nextPage(at); return page; }

  /** Puts the elements below each other; at: { page, y, top, bottom (of the page) } moves on. Returns their height. */
  function flow(list, at, width) {
    return list.reduce(function (sum, el) {
      if (el.type === 'table') return sum + flowTable(el, at, width);
      var h = paragraphHeight(el, width);
      var before = at.y > at.top && ((el.pr || {}).SetPageBreakBefore || at.y + h > at.bottom) ? [leftEmpty(at)] : [];
      laid.set(el, before.concat({ page: at.page, top: at.y, bottom: at.y + h }));
      el.drawings.forEach(function (d) {
        if (!d.shape) return;
        var p = paddings(d);
        var y = at.y + p.top;
        laid.set(d, { page: at.page, top: y, height: flow(d.paras || [], { page: at.page, y: y, top: y, bottom: Infinity }, d.wMm - p.left - p.right) });
      });
      at.y += h;
      if (el.pageBreak) nextPage(at);
      return sum + h;
    }, 0);
  }
  function flowTable(table, at, width) {
    var pages = [];
    var first = null;
    var sum = 0;
    table.rows.forEach(function (row) {
      var least = (row.height || 0) / TWIPS;
      if (at.y > at.top && at.y + Math.max(least, LINE) > at.bottom) {
        if (first === null) { first = at.page; pages.push(leftEmpty(at)); } else nextPage(at);
      }
      if (first === null) first = at.page;
      var start = { page: at.page, y: at.y };
      var x = 0;
      var end = { page: at.page, y: at.y + least };
      row.forEach(function (cell) {
        var p = paddings(cell);
        var w = cell.width ? cell.width / TWIPS : width / row.length;
        var inside = { page: at.page, y: at.y + p.top, top: at.top, bottom: at.bottom };
        var height = flow(cell.paras, inside, w - p.left - p.right);
        laid.set(cell, { table: table, page: start.page, top: start.y + p.top, left: x, right: x + w, height: height });
        x += w;
        inside.y += p.bottom;
        if (inside.page > end.page || (inside.page === end.page && inside.y > end.y)) end = inside;
      });
      var info = { H: [], Y: [] }; // key: page of the table
      for (var n = start.page; n <= end.page; n++) {
        var top = n === start.page ? start.y : at.top;
        var bottom = n === end.page ? end.y : at.bottom;
        info.Y[n - first] = top;
        info.H[n - first] = bottom - top;
        sum += bottom - top;
        if (pages[n - first]) pages[n - first].bottom = bottom; else pages[n - first] = { page: n, top: top, bottom: bottom };
      }
      laid.set(row, info);
      at.page = end.page;
      at.y = end.y;
    });
    laid.set(table, pages);
    return sum;
  }
  function layout() {
    laid = new WeakMap();
    if (!state.layout) return;
    var m = pageMargins();
    var at = { page: 0, y: m.Top, top: m.Top, bottom: state.page.h / TWIPS - m.Bottom };
    flow(state.elements, at, state.page.w / TWIPS - m.Left - m.Right);
    state.pages = at.page + 1;
  }
  function pageCount() { return state.layout ? state.pages : state.sheets; }

  function log(msg) {
    state.log.push(new Date().toLocaleTimeString() + '  ' + msg);
    if (state.log.length > 200) state.log.shift();
    var el = document.getElementById('mock-log');
    if (el) { el.textContent = state.log.slice(-30).join('\n'); el.scrollTop = el.scrollHeight; }
  }

  // ---------------------------------------------------------------------------
  // Fake builder API (subset used by the plugin)
  // ---------------------------------------------------------------------------
  var LOGIC_DOC = { name: 'CDocument' };

  // The editor's own objects behind those of the builder API: always the same one for the same part, commands compare them.
  function once(make) {
    var known = new WeakMap();
    return function (part) { if (!known.has(part)) known.set(part, make(part)); return known.get(part); };
  }
  /** Pages of a paragraph or table; nothing is known about one that is not in the document (or not since the last layout). */
  function onPages(o, el) {
    Object.defineProperty(o, 'Pages', { get: function () { return (laid.get(el) || []).map(function () { return { FirstLine: 0, EndLine: 0 }; }); } });
    o.GetAbsolutePage = function (i) { return laid.get(el)[i].page; };
    o.IsEmptyPage = function (i) { return !!laid.get(el)[i].empty; };
    o.GetPageBounds = function (i) { var p = laid.get(el)[i]; return { Top: p.top, Bottom: p.bottom }; };
    return o;
  }
  /** of: cell or shape */
  var innerContent = once(function (of) {
    return {
      get Y() { return laid.get(of).top; },
      GetAbsolutePage: function (i) { return laid.get(of).page + i; },
      GetSummaryHeight: function () { return laid.get(of).height; },
      CurPos: { get ContentPos() { return state.inner && state.inner.of === of ? Math.min(state.inner.index, of.paras.length - 1) : 0; } }
    };
  });
  var innerCell = once(function (cell) {
    return {
      Content: innerContent(cell),
      get Metrics() { var at = laid.get(cell) || { left: 0, right: 0 }; return { X_cell_start: at.left, X_cell_end: at.right }; },
      Get_Borders: function () {
        var set = (laid.get(cell) || {}).table;
        set = (set && set.borders) || {};
        return ['Top', 'Left', 'Bottom', 'Right'].reduce(function (out, side) {
          out[side] = { Value: set[side] === 'none' ? 0 : 1, Size: 0.18, Space: 0, Color: { r: 0, g: 0, b: 0, Auto: false } };
          return out;
        }, {});
      },
      GetMargins: function () { var p = paddings(cell); return { Left: { W: p.left }, Top: { W: p.top }, Right: { W: p.right }, Bottom: { W: p.bottom } }; }
    };
  });
  var innerTable = once(function (el) {
    return onPages({
      get RowsInfo() { return el.rows.map(function (row) { return laid.get(row) || { H: [], Y: [] }; }); },
      get TableGridCalc() { return el.rows[0].map(function (cell) { return (cell.width || 0) / TWIPS; }); },
      get CurCell() { return innerCell(holds(el, state.inner && state.inner.of) ? state.inner.of : el.rows[0][0]); }
    }, el);
  });
  var innerShape = once(function (d) {
    return {
      pen: d.outline === false ? null : { Fill: { fill: { type: 3 } } }, // solid
      getDocContent: function () { return d.paras ? innerContent(d) : null; },
      getBodyPr: function () { var p = paddings(d); return { lIns: p.left, tIns: p.top, rIns: p.right, bIns: p.bottom }; },
      getTextRect: function () { return { l: 0, t: 0, r: d.wMm, b: d.hMm }; }
    };
  });
  /** Is the cell or shape in this element (not in a table or text box of its own)? */
  function holds(el, of) { return el.type === 'table' ? el.rows.some(function (r) { return r.indexOf(of) !== -1; }) : el.drawings.indexOf(of) !== -1; }

  /** Images and, with d.shape, text boxes and shapes. */
  function ApiDrawing(d) {
    this._d = d;
    if (d.shape) this.Shape = this.Drawing = innerShape(d);
  }
  ApiDrawing.prototype.GetClassType = function () { return this._d.shape ? 'shape' : 'image'; };
  ApiDrawing.prototype.GetDocContent = function () {
    if (!this._d.shape) return null;
    if (!this._d.paras) this._d.paras = [para('', 'Normal')];
    return ApiContent(this._d.paras, this._d);
  };
  ApiDrawing.prototype.SetPaddings = function (l, t, r, b) { this._d.paddings = { left: l / EMU_PER_MM, top: t / EMU_PER_MM, right: r / EMU_PER_MM, bottom: b / EMU_PER_MM }; return true; };
  ApiDrawing.prototype.SetVerticalTextAlign = function (v) { this._d.valign = v; return true; };
  ApiDrawing.prototype.SetWrappingStyle = function (s) { this._d.wrap = s; return true; };
  ApiDrawing.prototype.GetWidth = function () { return Math.round(this._d.wMm * EMU_PER_MM); };
  ApiDrawing.prototype.GetHeight = function () { return Math.round(this._d.hMm * EMU_PER_MM); };
  ApiDrawing.prototype.SetDescription = function (s) { if (!s) return false; this._d.descr = s; return true; };
  ApiDrawing.prototype.GetDescription = function () { return this._d.descr || null; };
  ApiDrawing.prototype.SetTitle = function (s) { this._d.title = s; return true; };
  ApiDrawing.prototype.getParaDrawing = function () {
    var d = this._d;
    return { behindDoc: !!d.behindDoc, Is_Inline: function () { return isInline(d); }, docPr: { get descr() { return d.descr; }, setDescr: function (s) { d.descr = s; }, setTitle: function (s) { d.title = s; } } };
  };
  ApiDrawing.prototype.Delete = function () {
    var owner = findDrawing(this._d);
    if (!owner) return false;
    owner.el.drawings.splice(owner.idx, 1);
    if (state.selectedDrawing && state.selectedDrawing.d === this._d) state.selectedDrawing = null;
    return true;
  };
  ApiDrawing.prototype.GetParentParagraph = function () {
    var owner = findDrawing(this._d);
    return owner ? new ApiParagraph(owner.el) : null;
  };

  function findDrawing(d) {
    var owner = null;
    eachParagraph(state.elements, function (el) { var idx = el.drawings.indexOf(d); if (idx !== -1) owner = { el: el, idx: idx }; });
    return owner;
  }

  var innerParagraph = once(function (el) {
    return onPages({
      // Only the formats that were set directly.
      get Pr() { return { Brd: { Bottom: el.line ? { Value: 1 } : undefined }, Spacing: { After: el.pr && el.pr.SetSpacingAfter !== undefined ? el.pr.SetSpacingAfter / TWIPS : undefined } }; },
      GetParent: function () { return state.elements.indexOf(el) !== -1 ? LOGIC_DOC : null; },
      GetNumPr: function () { return undefined; },
      // The formats as they are shown, in the editor's own units (mm).
      Get_CompiledPr2: function () {
        var pr = el.pr || {};
        var mm = function (name) { return (pr[name] || 0) / 1440 * 25.4; };
        var line = pr.SetSpacingLine;
        var rule = { atLeast: 0, exact: 2 }[pr.lineRule]; // else a multiple of the normal height
        return {
          TextPr: compiled({ size: pr.SetFontSize ? pr.SetFontSize / 2 : undefined }),
          ParaPr: {
            Jc: { right: 0, left: 1, center: 2, both: 3 }[pr.SetJc || 'left'], Ind: { Left: mm('SetIndLeft'), FirstLine: mm('SetIndFirstLine') },
            Spacing: { Before: mm('SetSpacingBefore'), After: mm('SetSpacingAfter'), Line: rule !== undefined ? line / TWIPS : line ? line / 240 : 1, LineRule: rule !== undefined ? rule : 1 },
            PageBreakBefore: !!pr.SetPageBreakBefore, Brd: {}, Tabs: { Tabs: [] }
          }
        };
      }
    }, el);
  });
  function ApiParagraph(el) {
    this._el = el;
    this.Paragraph = innerParagraph(el);
  }
  /** Text format with the defaults of the document: Liberation Serif, 12 pt. */
  function compiled(run) {
    var c = /(\d+),\s*(\d+),\s*(\d+)/.exec(run.color || '');
    return {
      Bold: !!run.b, Italic: !!run.i, Underline: !!run.u, FontSize: run.size || 12, RFonts: { Ascii: { Name: run.font || 'Liberation Serif' } },
      Color: c ? { r: Number(c[1]), g: Number(c[2]), b: Number(c[3]), Auto: false } : { r: 0, g: 0, b: 0, Auto: true }
    };
  }
  ApiParagraph.prototype.GetClassType = function () { return 'paragraph'; };
  ApiParagraph.prototype.GetText = function () { return this._el.text; };
  ApiParagraph.prototype.Copy = function () { return new ApiParagraph(copyOf(this._el)); };
  ApiParagraph.prototype.GetStyle = function () { var n = this._el.style; return { GetName: function () { return n; } }; };
  ApiParagraph.prototype.GetPosInParent = function () { return state.elements.indexOf(this._el); };
  function ApiRun(run) {
    return {
      _run: run,
      AddText: function (t) { run.text += t; },
      SetBold: function (v) { run.b = !!v; },
      SetItalic: function (v) { run.i = !!v; },
      SetUnderline: function (v) { run.u = !!v; },
      SetFontSize: function (v) { run.size = v / 2; },
      SetFontFamily: function (v) { run.font = v; },
      SetColor: function (r, g, b, auto) { if (auto) delete run.color; else run.color = 'rgb(' + r + ',' + g + ',' + b + ')'; },
      GetTextPr: function () { return { GetFontFamily: function () { return run.font; }, GetFontSize: function () { return run.size ? run.size * 2 : null; }, GetBold: function () { return run.b; } }; }
    };
  }
  function newRun() { return { text: '', b: false, i: false, u: false }; }
  ApiParagraph.prototype.AddText = function (t) {
    var run = newRun();
    // Like the real editor: a new run inherits the previous run's formatting.
    var prevRun = this._el.runs && this._el.runs[this._el.runs.length - 1];
    if (prevRun) { run.b = prevRun.b; run.i = prevRun.i; run.u = prevRun.u; run.color = prevRun.color; run.size = prevRun.size; run.font = prevRun.font; }
    var api = ApiRun(run);
    api.AddText(t);
    this.AddElement(api);
    return api;
  };
  ApiParagraph.prototype.AddElement = function (api) { this._el.text += api._run.text; (this._el.runs = this._el.runs || []).push(api._run); return true; };
  ApiParagraph.prototype.AddLineBreak = function () { this._el.text += '\n'; (this._el.runs = this._el.runs || []).push({ text: '\n' }); };
  ApiParagraph.prototype.AddTabStop = function () { this._el.text += '\t'; (this._el.runs = this._el.runs || []).push({ text: '\t', tab: true }); };
  ApiParagraph.prototype.AddPageNumber = function () { this._el.text += '1'; (this._el.runs = this._el.runs || []).push({ text: '1' }); };
  ApiParagraph.prototype.AddPagesCount = function () { this._el.text += '1'; (this._el.runs = this._el.runs || []).push({ text: '1' }); };
  ApiParagraph.prototype.GetElementsCount = function () { return this._el.runs ? this._el.runs.length : this._el.text ? 1 : 0; };
  ApiParagraph.prototype.GetElement = function (i) { var r = (this._el.runs || (this._el.text ? [{ text: this._el.text }] : []))[i]; return r ? { GetText: function () { return r.text; }, Run: { Get_CompiledPr: function () { return compiled(r); } }, GetTextPr: function () { return { GetFontFamily: function () { return r.font; }, GetFontSize: function () { return r.size ? r.size * 2 : null; }, GetBold: function () { return r.b; } }; } } : null; };
  ['SetIndLeft', 'SetIndRight', 'SetIndFirstLine', 'SetSpacingBefore', 'SetSpacingAfter', 'SetJc', 'SetTabs', 'SetBold', 'SetFontSize', 'SetPageBreakBefore'].forEach(function (m) {
    ApiParagraph.prototype[m] = function (v) { (this._el.pr = this._el.pr || {})[m] = v; return true; };
  });
  ApiParagraph.prototype.SetSpacingLine = function (v, rule) { var pr = this._el.pr = this._el.pr || {}; pr.SetSpacingLine = v; pr.lineRule = rule; return true; };
  ApiParagraph.prototype.SetKeepNext = function (v) { this._el.keepNext = !!v; return true; };
  ApiParagraph.prototype.SetKeepLines = function (v) { this._el.keepLines = !!v; return true; };
  ApiParagraph.prototype.SetShd = function (t, r, g, b) { this._el.shd = 'rgb(' + r + ',' + g + ',' + b + ')'; return true; };
  ['Top', 'Left', 'Right', 'Between'].forEach(function (side) {
    ApiParagraph.prototype['Set' + side + 'Border'] = function () { (this._el.borders = this._el.borders || {})[side] = true; return true; };
  });
  ApiParagraph.prototype.SetStyle = function (st) { if (st) this._el.style = st.GetName(); };
  ApiParagraph.prototype.SetNumbering = function (lvl) { this._el.list = lvl && lvl._type; };
  ApiParagraph.prototype.GetNumbering = function () { return this._el.list ? { type: this._el.list } : null; };
  ApiParagraph.prototype.SetBottomBorder = function () { this._el.line = true; (this._el.borders = this._el.borders || {}).Bottom = true; };
  ApiParagraph.prototype.AddPageBreak = function () { this._el.pageBreak = true; };
  ApiParagraph.prototype.AddDrawing = function (img) { this._el.drawings.push(img._d); return true; };
  ApiParagraph.prototype.GetAllDrawingObjects = function () { return drawingsOf(this._el).map(function (d) { return new ApiDrawing(d); }); };
  ApiParagraph.prototype.GetRange = function () {
    var el = this._el;
    return {
      GetText: function () { return el.text; },
      Select: function () { state.cursor = state.elements.indexOf(el); return true; }
    };
  };

  // Tables: element { type: 'table', rows: [[cell]] }, cell = { paras: [paragraph element], shd }
  function ApiTable(el) {
    this._el = el;
    if (state.layout) this.Table = innerTable(el);
  }
  ApiTable.prototype.GetClassType = function () { return 'table'; };
  ApiTable.prototype.Copy = function () { return new ApiTable(copyOf(this._el)); };
  ApiTable.prototype.GetRowsCount = function () { return this._el.rows.length; };
  ApiTable.prototype.GetRow = function (r) {
    var row = this._el.rows[r];
    return {
      Row: state.layout ? { Get_Height: function () { return row.height ? { Value: row.height / TWIPS, HRule: 0 } : { Value: 0, HRule: 1 }; } } : undefined,
      GetCellsCount: function () { return row.length; },
      SetHeight: function (rule, h) { row.height = h; return true; },
      GetCell: function (c) {
        var cell = row[c];
        function margin(side) { return function (twips) { (cell.paddings = cell.paddings || {})[side] = twips / TWIPS; return true; }; }
        return {
          Cell: state.layout ? innerCell(cell) : undefined,
          SetCellMarginLeft: margin('left'),
          SetCellMarginRight: margin('right'),
          SetShd: function (t, r, g, b) { cell.shd = r != null ? 'rgb(' + r + ',' + g + ',' + b + ')' : true; },
          SetWidth: function (t, w) { cell.width = w; return true; },
          SetVerticalAlign: function () { return true; },
          GetContent: function () { return ApiContent(cell.paras, cell); }
        };
      }
    };
  };
  ApiTable.prototype.GetText = function () {
    return this._el.rows.map(function (r) { return r.map(function (c) { return c.paras.map(function (p) { return p.text; }).join(' '); }).join('\t'); }).join(' ');
  };
  ['SetWidth', 'SetStyle', 'SetTableBorderTop', 'SetTableBorderBottom', 'SetTableBorderLeft', 'SetTableBorderRight', 'SetTableBorderInsideH',
    'SetTableBorderInsideV', 'SetTableLayout', 'SetTableCellMarginLeft', 'SetTableCellMarginRight', 'SetTableCellMarginTop',
    'SetTableCellMarginBottom', 'SetJc'].forEach(function (m) {
    ApiTable.prototype[m] = function (type) {
      if (/^SetTableBorder(Top|Left)$/.test(m) && type === 'single') this._el.box = true;
      if (/^SetTableBorder/.test(m)) (this._el.borders = this._el.borders || {})[m.slice(14)] = type;
      return true;
    };
  });
  ApiTable.prototype.SetTableDescription = function (d) { this._el.description = d; return true; };
  ApiTable.prototype.GetTableDescription = function () { return this._el.description || ''; };

  function wrap(el) { return el.type === 'table' ? new ApiTable(el) : new ApiParagraph(el); }

  function findText(text) {
    var out = [];
    eachParagraph(state.elements, function (el) {
      if ((el.text || '').indexOf(text) !== -1) out.push({ Select: function () { state.selection = { el: el, text: text }; return true; } });
    });
    return out;
  }

  /** Content of a cell or text box (`of`), a header or footer: list of elements. */
  function ApiContent(list, of) {
    return {
      Document: of && innerContent(of),
      GetElementsCount: function () { return list.length; },
      GetElement: function (i) { return list[i] ? wrap(list[i]) : null; },
      Push: function (p) { list.push(p._el); },
      AddElement: function (i, p) { list.splice(i, 0, p._el); return true; },
      RemoveElement: function (i) { list.splice(i, 1); return true; },
      RemoveAllElements: function () { list.splice(0, list.length, para('', 'Normal')); return true; }
    };
  }

  function ApiSection() {
    var line = function () { var b = state.page.border; return b ? { Value: 1, Size: b.size, Space: 0, Color: { r: b.color[0], g: b.color[1], b: b.color[2] } } : { Value: -1 }; };
    this.Section = { Get_TitlePage: function () { return false; }, get Borders() { return { Top: line(), Left: line(), Bottom: line(), Right: line() }; }, get PageMargins() { return pageMargins(); } };
  }
  ApiSection.prototype.GetPageWidth = function () { return state.page.w; };
  ApiSection.prototype.GetPageHeight = function () { return state.page.h; };
  ApiSection.prototype.SetPageSize = function (w, h, portrait) { state.page.w = w; state.page.h = h; state.page.portrait = portrait; return true; };
  ApiSection.prototype.SetPageMargins = function (l, t, r, b) { state.page.margins = [l, t, r, b]; return true; };
  ApiSection.prototype.SetEqualColumns = function (n) { state.page.columns = n; return true; };
  // Without a header the editor answers null, unless it may create one.
  ApiSection.prototype.GetHeader = function (type, create) { if (state.unreadable) throw new Error('unreadable'); return create || state.header.length ? ApiContent(state.header) : null; };
  ApiSection.prototype.GetFooter = function (type, create) { return create || state.footer.length ? ApiContent(state.footer) : null; };

  /** The editor's own document. */
  function LogicDocument() {
    this.CurPos = { ContentPos: state.cursor };
    this.DrawingObjects = { getTargetDocContent: function () { return state.inner && state.inner.of.shape ? innerContent(state.inner.of) : null; } };
  }
  LogicDocument.prototype.IsSelectionUse = function () { return false; };
  /** 3: in a text box */
  LogicDocument.prototype.GetDocPosType = function () { return (state.selection ? holderOf(state.selection.el) : state.inner && state.inner.of.shape) ? 3 : 0; };
  LogicDocument.prototype.RemoveSelection = function () { state.selection = null; };

  function ApiDocument() { this.Document = LOGIC_DOC; }
  ApiDocument.prototype.GetCustomProperties = function () {
    return { Add: function (k, v) { state.props[k] = v; return true; }, Get: function (k) { return state.props[k]; } };
  };
  ApiDocument.prototype.Search = function (text) { return findText(text); };
  ApiDocument.prototype.AddMathEquation = function (latex) {
    var sel = state.selection;
    if (!sel) return false;
    // The editor drops the selection first. In a text box that leaves the box, and the equation goes into the paragraph that holds it.
    var holder = holderOf(sel.el);
    this.Document.RemoveSelection();
    if (holder && !state.selection) { holder.text += '⟨' + latex + '⟩'; return true; }
    sel.el.text = sel.el.text.replace(sel.text, '⟨' + latex + '⟩');
    (sel.el.runs || []).forEach(function (r) { if (r.text && r.text.indexOf(sel.text) !== -1) { r.text = r.text.replace(sel.text, '⟨' + latex + '⟩'); r.math = true; } });
    state.selection = null;
    return true;
  };
  ApiDocument.prototype.RemoveSelection = function () { state.selection = null; return true; };
  ApiDocument.prototype.GetFinalSection = function () { return new ApiSection(); };
  ApiDocument.prototype.GetSections = function () { return [new ApiSection()]; };
  ApiDocument.prototype.GetPageCount = function () { layout(); return pageCount(); };
  ApiDocument.prototype.GetElementsCount = function () { return state.elements.length; };
  ApiDocument.prototype.GetElement = function (i) { var el = state.elements[i]; return el ? wrap(el) : null; };
  ApiDocument.prototype.RemoveElement = function (i) { state.elements.splice(i, 1); return true; };
  ApiDocument.prototype.GetStyle = function (name) { return { GetName: function () { return name; } }; };
  ApiDocument.prototype.CreateNumbering = function (type) {
    var lvl = { _type: type, SetTemplateType: function (t, sym) { lvl._type = t === 'a)' ? 'letters' : sym === '☐' ? 'checkbox' : type; return true; } };
    return { GetLevel: function () { return lvl; } };
  };
  ApiDocument.prototype.AddElement = function (pos, p) {
    state.elements.splice(Math.max(0, Math.min(pos, state.elements.length)), 0, p._el);
    return true;
  };
  ApiDocument.prototype.InsertContent = function (arr) {
    // Simplification: inserts the paragraphs after the cursor paragraph.
    var at = state.cursor + 1;
    arr.forEach(function (p, k) { state.elements.splice(at + k, 0, p._el); });
    state.cursor = at + arr.length - 1;
    return true;
  };
  ApiDocument.prototype.GetCurrentParagraph = function () {
    var at = state.inner;
    var el = at ? at.of.paras[Math.min(at.index, at.of.paras.length - 1)] : state.elements[state.cursor];
    while (el.type === 'table') el = el.rows[0][0].paras[0];
    return new ApiParagraph(el);
  };
  ApiDocument.prototype.GetSelectedDrawings = function () {
    return state.selectedDrawing ? [new ApiDrawing(state.selectedDrawing.d)] : [];
  };

  // The internal functions of the print preview (see cmdPages in apps/plugin/src/js/pages.js).
  window.AscCommon = { CPrintPreview: function () {} };
  window.AscCommon.CPrintPreview.prototype.checkGraphics = function (w, h) {
    this.pageImage = document.createElement('canvas');
    this.pageImage.width = w;
    this.pageImage.height = h;
    return this.pageImage.getContext('2d');
  };
  function printing(logicDoc) {
    var page = { width_mm: state.page.w / 1440 * 25.4, height_mm: state.page.h / 1440 * 25.4 };
    logicDoc.GetDrawingDocument = function () { return { m_arrPages: Array.apply(null, Array(pageCount())).map(function () { return page; }) }; };
    logicDoc.SetupBeforeNativePrint = function () { state.printing = true; };
    logicDoc.RestoreAfterNativePrint = function () { state.printing = false; };
    logicDoc.DrawPage = function (n, g) {
      var c = g.canvas;
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, c.width, c.height);
      if (state.noise) {
        var data = g.createImageData(c.width, c.height);
        for (var i = 0; i < data.data.length; i++) data.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
        g.putImageData(data, 0, 0);
      }
      g.fillStyle = '#000000';
      g.font = '24px sans-serif';
      g.fillText('Seite ' + (n + 1), 100, 60);
      state.elements.forEach(function (e, k) { g.fillText(e.text || '', 100, 120 + k * 40); });
    };
  }

  function makeApi() {
    var legacy = state.options.legacyApi;
    var api = {
      GetDocument: function () {
        var doc = new ApiDocument();
        if (legacy) doc.GetCurrentParagraph = undefined; // < 9.0
        // Legacy builds have no CurPos-independent API; emulate the internal fallback.
        doc.Document = new LogicDocument();
        if (!legacy) printing(doc.Document);
        LOGIC_DOC = doc.Document;
        return doc;
      },
      CreateParagraph: function () { return new ApiParagraph(para('', 'Normal')); },
      CreateRun: function () { return ApiRun(newRun()); },
      CreateTable: function (cols, rows) {
        var r = [];
        for (var i = 0; i < rows; i++) { var row = []; for (var j = 0; j < cols; j++) row.push({ paras: [para('', 'Normal')] }); r.push(row); }
        return new ApiTable({ type: 'table', rows: r, drawings: [], id: Math.random().toString(36).slice(2) });
      },
      CreateImage: function (src, w, h) {
        if (state.options.failCreateImage) throw new Error('CreateImage: data URLs not supported (simulated)');
        var img = new ApiDrawing({ src: src, wMm: w / EMU_PER_MM, hMm: h / EMU_PER_MM, descr: null, title: null });
        if (legacy) { img.SetDescription = undefined; img.GetDescription = undefined; img.SetTitle = undefined; }
        return img;
      }
    };
    return api;
  }

  // ---------------------------------------------------------------------------
  // Plugin API mock (installed into the plugin iframe via plugin_init)
  // ---------------------------------------------------------------------------
  function install(win) {
    var plugin = win.Asc.plugin;
    win.Asc.scope = win.Asc.scope || {};
    plugin.info = { lang: new URLSearchParams(window.location.search).get('lang') || 'de-DE', editorType: 'word', guid: plugin.guid };
    plugin.theme = { type: 'light' };

    plugin.callCommand = function (fn, isClose, isCalc, callback) {
      var src = fn.toString();
      var scope = JSON.parse(JSON.stringify(win.Asc.scope || {}));
      setTimeout(function () {
        var result;
        layout();
        try {
          // eslint-disable-next-line no-new-func
          var run = new Function('Asc', 'Api', 'return (' + src + ')();');
          result = run({ scope: scope }, makeApi());
        } catch (e) {
          log('callCommand threw: ' + e.message);
          result = undefined;
        }
        log('callCommand ' + (fn.name || 'anonymous') + ' -> ' + JSON.stringify(result, function (k, v) {
          return typeof v === 'string' && v.length > 120 ? v.slice(0, 60) + '…' : v;
        }));
        render();
        if (callback) callback(result === undefined ? undefined : JSON.parse(JSON.stringify(result)));
      }, 30);
    };

    plugin.executeMethod = function (name, params, callback) {
      setTimeout(function () {
        var result;
        if (name === 'PutImageDataToSelection') {
          var d = params[0];
          var target = state.selectedDrawing;
          if (target) {
            target.d.src = d.src;
            target.d.wMm = d.width / 96 * 25.4;
            target.d.hMm = d.height / 96 * 25.4;
          } else {
            var p = para('', 'Normal');
            var drawing = { src: d.src, wMm: d.width / 96 * 25.4, hMm: d.height / 96 * 25.4, descr: null };
            p.drawings.push(drawing);
            state.elements.splice(state.cursor + 1, 0, p);
            state.cursor += 1;
            state.selectedDrawing = { d: drawing };
          }
        } else if (name === 'PasteHtml') {
          var m = /src="([^"]+)"[^>]*alt="([^"]*)"/.exec(params[0]);
          var p2 = para('', 'Normal');
          if (m) p2.drawings.push({ src: m[1], wMm: 160, hMm: 30, descr: m[2].replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') });
          state.elements.splice(state.cursor + 1, 0, p2);
          state.cursor += 1;
        } else if (name === 'GetVersion') {
          result = 'harness';
        }
        log('executeMethod ' + name);
        render();
        if (callback) callback(result);
      }, 30);
    };

    plugin.executeCommand = function (type) { log('executeCommand ' + type); };
    plugin.resizeWindow = function () {};
    plugin.onThemeChangedBase = function () {};
    log('plugin_init: mock API installed');
    // Like the real editor: without a translation file for its language it says so before it starts the plugin.
    if (!/^de/.test(plugin.info.lang) && plugin.onTranslate) plugin.onTranslate();
    if (typeof plugin.init === 'function') plugin.init('');
  }

  // ---------------------------------------------------------------------------
  // Rendering of the mock document
  // ---------------------------------------------------------------------------
  function renderRuns(target, p) {
    (p.runs || [{ text: p.text }]).forEach(function (r) {
      if (r.text === '\n') { target.appendChild(document.createElement('br')); return; }
      var node = document.createElement(r.b ? 'strong' : r.i ? 'em' : r.u ? 'u' : 'span');
      node.textContent = r.tab ? '    ' : r.text;
      if (r.color) node.style.color = r.color;
      if (r.size) node.style.fontSize = Math.round(r.size * 1.2) + 'px';
      if (r.math) node.className = 'math';
      target.appendChild(node);
    });
    (p.drawings || []).forEach(function (d) {
      if (target.closest && target.closest('td, .shape')) {
        var img = document.createElement('img');
        img.src = d.src;
        img.style.width = d.wMm + 'mm';
        img.style.verticalAlign = 'middle';
        target.insertBefore(img, target.firstChild);
      }
    });
  }

  function renderHeaderFooter(list, cls) {
    if (!list.length || !list.some(function (p) { return p.text || p.rows || (p.drawings && p.drawings.length); })) return null;
    var div = document.createElement('div');
    div.className = cls;
    list.forEach(function (p) {
      var line = document.createElement('div');
      if (p.type === 'table') { line.textContent = new ApiTable(p).GetText(); div.appendChild(line); return; }
      (p.drawings || []).forEach(function (d) { var img = document.createElement('img'); img.src = d.src; img.style.height = '24px'; line.appendChild(img); });
      renderRuns(line, { runs: p.runs, text: p.text });
      div.appendChild(line);
    });
    return div;
  }

  function renderInside(target, list) {
    list.forEach(function (p, k) {
      if (k) target.appendChild(document.createElement('br'));
      if (p.type === 'table') { target.appendChild(renderTable(p)); return; }
      renderRuns(target.appendChild(document.createElement('span')), p);
    });
  }
  function renderTable(el) {
    var table = document.createElement('table');
    table.className = el.box ? 'box' : '';
    el.rows.forEach(function (row) {
      var tr = document.createElement('tr');
      row.forEach(function (cell) {
        var td = document.createElement('td');
        if (cell.shd) { td.className = 'shd'; if (typeof cell.shd === 'string') td.style.background = cell.shd; }
        renderInside(td, cell.paras);
        tr.appendChild(td);
      });
      table.appendChild(tr);
    });
    return table;
  }

  function render() {
    var root = document.getElementById('mock-doc');
    if (!root) return;
    root.innerHTML = '';
    var hdr = renderHeaderFooter(state.header, 'mock-header');
    if (hdr) root.appendChild(hdr);
    state.elements.forEach(function (el, i) {
      var div = document.createElement('div');
      div.className = 'el' + (i === state.cursor ? ' cursor' : '') + (/^Heading/.test(el.style) ? ' heading' : '');
      var idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = i;
      div.appendChild(idx);
      if (el.type === 'table') {
        div.appendChild(renderTable(el));
      } else {
        var text = document.createElement('span');
        if (el.list) text.className = 'list ' + el.list;
        if (el.line) div.className += ' line';
        if (el.pageBreak || (el.pr || {}).SetPageBreakBefore) div.className += ' page-break';
        if (el.shd) div.style.background = el.shd;
        if (el.runs && el.runs.length) renderRuns(text, el);
        else text.textContent = el.text || (el.drawings.length || el.line ? '' : '¶');
        div.appendChild(text);
      }
      el.drawings.forEach(function (d) {
        if (d.shape) {
          var box = document.createElement('div');
          box.className = 'shape';
          box.style.border = '1px solid #888';
          renderInside(box, d.paras || []);
          div.appendChild(box);
          return;
        }
        var img = document.createElement('img');
        img.src = d.src;
        img.style.width = d.wMm + 'mm';
        img.title = d.descr || '(no alt text)';
        img.className = state.selectedDrawing && state.selectedDrawing.d === d ? 'selected' : '';
        img.addEventListener('click', function (e) {
          e.stopPropagation();
          state.selectedDrawing = { d: d };
          state.cursor = i;
          state.inner = null;
          render();
        });
        div.appendChild(img);
      });
      div.addEventListener('click', function () {
        state.cursor = i;
        state.inner = null;
        state.selectedDrawing = null;
        render();
      });
      root.appendChild(div);
    });
    var ftr = renderHeaderFooter(state.footer, 'mock-footer');
    if (ftr) root.appendChild(ftr);
  }

  function onMessage(e) {
    var data;
    try { data = JSON.parse(e.data); } catch (err) { return; }
    if (data && data.type === 'initialize') {
      log('initialize from plugin ' + data.guid);
      e.source.postMessage(JSON.stringify({ type: 'plugin_init', data: 'parent.HarnessMock.install(window);' }), '*');
    }
  }

  window.addEventListener('message', onMessage);

  /** The user clicks into a cell or a text box: `of` is the cell or the drawing in the state. */
  function cursorIn(of, index) {
    state.cursor = state.elements.findIndex(function (el) { return holds(el, of); });
    state.inner = { of: of, index: index };
    state.selectedDrawing = null;
    render();
  }

  window.HarnessMock = {
    state: state,
    install: install,
    render: render,
    resetDocument: resetDocument,
    openDocument: openDocument, para: para, formatted: formatted, table: table, cursorIn: cursorIn,
    /** Number of pages of a document with a layout. */
    pages: function () { layout(); return pageCount(); },
    log: log
  };
})(window);
