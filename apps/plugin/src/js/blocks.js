/*
 * Worksheet content in the editor: build, replace and delete document content from
 * layout elements (packages/shared/worksheet-layout.js), read elements back, page setup and
 * the data for the worksheet check.
 *
 *   blocks (from the AI) --WorksheetLayout.compose--> layout elements --rasterise images-->
 *   cmdBuild (runs inside the editor, builder API) --> paragraphs, tables, images, equations
 *
 * All functions passed to callCommand are self-contained (they run inside the editor and
 * only see Asc.scope and `Frames`, the frames of a template, see frames.js). Microsoft Word has no such commands:
 * word-editor.js answers the same requests (MusicEditor.run) with Word's own document format.
 */
(function (window) {
  'use strict';

  var EMU_PER_MM = 36000;

  /* eslint-disable no-undef */
  /**
   * The one editor command for document content:
   *   { op: 'insert',  position, elements, theme?, lang?, token }
   *   { op: 'replace', from, to, elements, theme?, lang?, token }
   *   { op: 'delete',  from, to }
   *   { op: 'setup_page', page: { width, height, portrait, margins, columns }, header?, footer?, theme?, lang?, mark? }
   * insert, replace and delete can have frame: the number of a frame, then positions and indexes count inside of it; for
   * insert also 'new' (another sheet, after the one of after_frame or the last one) and 0 (outside of the frames).
   * mark: how to recognise the header and footer of the assistant later (WorksheetOwnDesign.fingerprint).
   * Images in the elements arrive rasterised: run.image = { dataUrl, wEmu, hEmu, alt }.
   */
  function cmdBuild() {
    // Runs inside the editor (callCommand serialises this function): no access to variables outside it.
    var req = Asc.scope.req;
    var doc = Api.GetDocument();
    var frame = null; // the content goes into this frame …
    var box = doc;    // … or into the document
    var count = 0;    // elements in there
    var token = String(req.token || '0').replace(/[^0-9a-z]/gi, '').slice(0, 12);
    var numberings = {};
    var maths = [];
    var warnings = [];

    function fail(msg) { return { ok: false, fatal: true, error: msg }; }
    function rgb(hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
      if (!m) return null;
      var n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function textOf(el) {
      try { return String(el.GetText ? el.GetText() : '').replace(/[\r\n\t]+$/, ''); } catch (e) { return ''; }
    }
    function isEmptyParagraph(el) {
      try {
        return el.GetClassType() === 'paragraph' && !textOf(el).replace(/\s+/g, '') &&
          !(el.GetAllDrawingObjects && el.GetAllDrawingObjects().length);
      } catch (e) { return false; }
    }
    function style(name) {
      try { return doc.GetStyle(name); } catch (e) { return null; }
    }
    function setAlt(drawing, alt, title) {
      try { if (drawing.SetDescription && drawing.SetDescription(alt)) { try { if (title) drawing.SetTitle(title); } catch (e) {} return true; } } catch (e) {}
      try {
        var pd = drawing.getParaDrawing ? drawing.getParaDrawing() : (drawing.Drawing && drawing.Drawing.parent);
        if (pd && pd.docPr && pd.docPr.setDescr) { pd.docPr.setDescr(alt); try { if (title) pd.docPr.setTitle(title); } catch (e) {} return true; }
      } catch (e) {}
      return false;
    }

    // --- runs ----------------------------------------------------------------
    function format(run, r, bold) {
      if (!run) return; // editors before 7.x return nothing for page numbers
      // exact: a copied format, also not bold where the style is bold.
      if (r.b || bold || r.exact) run.SetBold(!!(r.b || bold));
      if (r.i || r.exact) run.SetItalic(!!r.i);
      if (r.u || r.exact) run.SetUnderline(!!r.u);
      if (r.font) run.SetFontFamily(r.font);
      if (r.size) run.SetFontSize(Math.round(r.size * 2));
      var c = r.color && rgb(r.color);
      if (c) run.SetColor(c[0], c[1], c[2]);
      else if (r.exact) run.SetColor(0, 0, 0, true); // automatic
    }
    function buildRuns(p, runs, bold) {
      // Every run is created on its own: ApiParagraph.AddText() would copy the formatting of the run before it (the
      // font of a check box would continue in the text). Only set what the run asks for, so that styles still apply.
      for (var i = 0; i < (runs || []).length; i++) {
        var r = runs[i];
        try {
          if (r.br) { p.AddLineBreak(); continue; }
          if (r.tab) { p.AddTabStop(); continue; }
          if (r.pageNum) { format(p.AddPageNumber(), r, bold); continue; }
          if (r.pagesCount) { format(p.AddPagesCount(), r, bold); continue; }
          if (r.image) {
            var im = r.image;
            if (!im.dataUrl) continue;
            var img = Api.CreateImage(im.dataUrl, im.wEmu, im.hEmu);
            try { img.SetWrappingStyle('inline'); } catch (e) {}
            if (im.alt) setAlt(img, im.alt, im.title || (im.kind === 'staff' || im.kind === 'empty_staves' ? 'ABC-Notation' : null));
            p.AddDrawing(img);
            continue;
          }
          var text = r.text;
          if (r.math) {
            text = '\u27e6M' + token + '_' + maths.length + '\u27e7';
            maths.push({ ph: text, latex: r.math });
          }
          if (!text) continue;
          var run = Api.CreateRun();
          run.AddText(text);
          p.AddElement(run);
          format(run, r, bold);
        } catch (e) {
          warnings.push('run: ' + String((e && e.message) || e));
        }
      }
    }

    // --- paragraphs ------------------------------------------------------------
    function numberingFor(n) {
      if (numberings[n.ref]) return numberings[n.ref];
      var num = null;
      try {
        num = doc.CreateNumbering(n.type === 'numbered' || n.type === 'letters' ? 'numbered' : 'bullet');
        if (n.type === 'letters') num.GetLevel(0).SetTemplateType('a)');
        if (n.type === 'checkbox') num.GetLevel(0).SetTemplateType('bullet', '\u2610');
      } catch (e) {}
      numberings[n.ref] = num;
      return num;
    }
    function buildParagraph(e) {
      var p = Api.CreateParagraph();
      var bold = false;
      if (e.style) {
        var st = style(e.style);
        if (st) { try { p.SetStyle(st); } catch (x) {} }
        else if (/^Heading (\d)/.test(e.style)) {
          // Documents without heading styles: bold text instead.
          bold = true;
        }
      }
      try {
        if (e.jc) p.SetJc(e.jc);
        if (e.indLeft != null) p.SetIndLeft(e.indLeft);
        if (e.indRight != null) p.SetIndRight(e.indRight);
        if (e.indFirst != null) p.SetIndFirstLine(e.indFirst);
        if (e.before != null) p.SetSpacingBefore(e.before);
        if (e.after != null) p.SetSpacingAfter(e.after);
        if (e.line) p.SetSpacingLine(e.line.rule === 'auto' ? Math.round(e.line.value * 240) : Math.round(e.line.value), e.line.rule);
        if (e.keepNext) p.SetKeepNext(true);
        if (e.keepLines) p.SetKeepLines(true);
        if (e.tabs && e.tabs.length) p.SetTabs(e.tabs.map(function (t) { return t.pos; }), e.tabs.map(function (t) { return t.type; }));
        if (e.shd) { var s = rgb(e.shd); if (s) p.SetShd('clear', s[0], s[1], s[2], false); }
        if (e.borders) {
          ['Top', 'Bottom', 'Left', 'Right', 'Between'].forEach(function (side) {
            var b = e.borders[side.toLowerCase()];
            if (!b) return;
            var c = rgb(b.color) || [0, 0, 0];
            p['Set' + side + 'Border']('single', b.size, b.space || 0, c[0], c[1], c[2]);
          });
        }
        if (e.numbering) {
          var num = numberingFor(e.numbering);
          if (num) p.SetNumbering(num.GetLevel(0));
        }
      } catch (x) {
        warnings.push('paragraph: ' + String((x && x.message) || x));
      }
      buildRuns(p, e.runs, bold);
      if (e.pageBreak) p.AddPageBreak();
      return p;
    }

    // --- tables ----------------------------------------------------------------
    var SIDES = { top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right', insideH: 'InsideH', insideV: 'InsideV' };
    function cellBorder(cellObj, side, b) {
      var c = b ? rgb(b.color) || [0, 0, 0] : [0, 0, 0];
      // ApiTableCellPr.SetCellBorder*(type, size, space, r, g, b) – ApiTableCell overrides it with an
      // ApiFill variant that does not draw in this editor version, so call the parent prototype.
      try {
        var proto = Object.getPrototypeOf(Object.getPrototypeOf(cellObj));
        if (proto && proto['SetCellBorder' + side]) {
          proto['SetCellBorder' + side].call(cellObj, b ? 'single' : 'none', b ? b.size : 0, 0, c[0], c[1], c[2]);
          return;
        }
      } catch (e) {}
      try { if (b) cellObj['SetCellBorder' + side](b.size / 8 * 0.3528, Api.CreateSolidFill(Api.CreateRGBColor(c[0], c[1], c[2]))); } catch (e) {}
    }
    // A table with only a percentage width (tblW type="pct") and automatic cell widths is stretched by Word, but
    // Google Docs and Apple Pages follow the grid (w:gridCol) and cell widths (w:tcW) and shrink the table to its
    // content. So every table gets an absolute width in twips, a fixed layout and explicit cell and grid widths.
    var TEXT_WIDTH_FALLBACK = 9070; // 16 cm: A4 with common margins
    var DEFAULT_CELL_MARGIN = 108; // 0.19 cm, left and right, when the table sets none
    var textWidthCache = null; // set for a frame: its width
    function textWidth() {
      if (textWidthCache) return textWidthCache;
      var w = 0;
      var sec = null;
      try {
        sec = doc.GetFinalSection();
        // Public getters (twips) in newer editor versions ...
        if (sec.GetPageWidth && sec.GetPageMarginLeft && sec.GetPageMarginRight) {
          w = sec.GetPageWidth() - sec.GetPageMarginLeft() - sec.GetPageMarginRight();
        }
        // ... otherwise the internal section properties (millimetres).
        if (!(w > 0) && sec.Section && sec.Section.GetPageWidth) {
          var s = sec.Section;
          w = (s.GetPageWidth() - s.GetPageMarginLeft() - s.GetPageMarginRight()) * 1440 / 25.4;
        }
      } catch (x) { w = 0; }
      // Page columns: one column (as in cmdDocInfo).
      try {
        var colsPr = sec && sec.Section && sec.Section.Columns;
        if (w > 0 && colsPr && colsPr.Num > 1) w = (w - (colsPr.Num - 1) * (colsPr.Space || 10) * 1440 / 25.4) / colsPr.Num;
      } catch (x) {}
      textWidthCache = w > 1440 && w < 31680 ? Math.round(w) : TEXT_WIDTH_FALLBACK; // 1 in .. 22 in
      return textWidthCache;
    }
    /** Column widths in twips: the layout's percentages (e.widths) of the total, else equal columns. */
    function columnWidths(e, cols, total) {
      var out = [];
      var pct = e.widths && e.widths.length >= cols ? e.widths : null;
      var sum = 0;
      for (var i = 0; i < cols; i++) sum += pct ? Number(pct[i]) || 0 : 0;
      for (var j = 0; j < cols; j++) out.push(pct && sum > 0 ? Math.floor(total * (Number(pct[j]) || 0) / sum) : Math.floor(total / cols));
      return out;
    }
    function setTableWidths(t, rowCount, cols, colW, total) {
      try { t.SetWidth('twips', total); } catch (x) {}
      try { t.SetTableLayout('fixed'); } catch (x) {}
      for (var r = 0; r < rowCount; r++) {
        for (var c = 0; c < cols; c++) {
          try { t.GetRow(r).GetCell(c).SetWidth('twips', colW[c]); } catch (x) {}
        }
      }
      // The grid (w:tblGrid) is not derived from the cell widths: Api.CreateTable starts with a default grid
      // (2 cm per column). Set it on the underlying table so the exported w:gridCol values match the cells.
      try {
        if (t.Table && t.Table.SetTableGrid) t.Table.SetTableGrid(colW.map(function (v) { return v * 25.4 / 1440; }));
      } catch (x) {}
    }

    /** availTwips: width available for the table (the text width, or the inner width of the parent cell). */
    function buildTable(e, availTwips) {
      var rows = e.rows || [];
      var cols = rows.reduce(function (m, r) { return Math.max(m, (r.cells || []).length); }, 1);
      var t = Api.CreateTable(cols, Math.max(1, rows.length));
      var total = availTwips > 0 ? Math.round(availTwips) : textWidth();
      var colW = columnWidths(e, cols, total);
      setTableWidths(t, Math.max(1, rows.length), cols, colW, total);
      var cm = e.cellMargins || {};
      var padding = (cm.left != null ? cm.left : DEFAULT_CELL_MARGIN) + (cm.right != null ? cm.right : DEFAULT_CELL_MARGIN);
      if (e.borders) {
        Object.keys(SIDES).forEach(function (k) {
          if (!(k in e.borders)) return;
          var b = e.borders[k];
          var c = b ? rgb(b.color) || [0, 0, 0] : [0, 0, 0];
          try { t['SetTableBorder' + SIDES[k]](b ? 'single' : 'none', b ? b.size : 0, 0, c[0], c[1], c[2]); } catch (x) {}
        });
      } else {
        var grid = style('Table Grid');
        if (grid) { try { t.SetStyle(grid); } catch (x) {} }
      }
      if (e.cellMargins) {
        var cm = e.cellMargins;
        try { if (cm.left != null) t.SetTableCellMarginLeft(cm.left); } catch (x) {}
        try { if (cm.right != null) t.SetTableCellMarginRight(cm.right); } catch (x) {}
        try { if (cm.top != null) t.SetTableCellMarginTop(cm.top); } catch (x) {}
        try { if (cm.bottom != null) t.SetTableCellMarginBottom(cm.bottom); } catch (x) {}
      }
      try { if (e.description) t.SetTableDescription(e.description); } catch (x) {}
      try { if (e.jc) t.SetJc(e.jc); } catch (x) {}
      for (var r = 0; r < rows.length; r++) {
        var row = t.GetRow(r);
        try { if (rows[r].height) row.SetHeight('atLeast', rows[r].height); } catch (x) {}
        for (var ci = 0; ci < cols; ci++) {
          var spec = (rows[r].cells || [])[ci] || { content: [] };
          var cl = row.GetCell(ci);
          try { if (spec.shd) { var s = rgb(spec.shd); if (s) cl.SetShd('clear', s[0], s[1], s[2], false); } } catch (x) {}
          try { if (spec.valign) cl.SetVerticalAlign(spec.valign); } catch (x) {}
          if (spec.borders) {
            ['top', 'bottom', 'left', 'right'].forEach(function (side) {
              if (side in spec.borders) cellBorder(cl, SIDES[side], spec.borders[side]);
            });
          }
          var content = cl.GetContent();
          var inner = Math.max(144, colW[ci] - padding); // nested tables: the inner width of this cell
          var built = (spec.content || []).map(function (x) { return buildElement(x, inner); });
          if (built.length) {
            for (var b2 = 0; b2 < built.length; b2++) content.Push(built[b2]);
            try { content.RemoveElement(0); } catch (x) {}
          }
        }
      }
      return t;
    }

    function buildElement(e, availTwips) {
      return e.t === 'table' ? buildTable(e, availTwips) : buildParagraph(e);
    }

    function buildAll(elements) {
      var all = [];
      for (var i = 0; i < elements.length; i++) {
        var el = buildElement(elements[i]);
        // Two tables directly after each other would merge into one (Word): separate them.
        var last = all[all.length - 1];
        if (last && last.GetClassType() === 'table' && el.GetClassType() === 'table') all.push(Api.CreateParagraph());
        all.push(el);
      }
      return all;
    }

    /** Placeholders -> native equations (LaTeX). Last first, so earlier positions stay valid. */
    function convertMath() {
      if (!maths.length) return null;
      var found = [];
      maths.forEach(function (m) {
        try {
          var res = doc.Search(m.ph, true);
          if (res && res.length) found.push({ m: m, range: res[0] });
        } catch (e) { warnings.push('math search: ' + String((e && e.message) || e)); }
      });
      var ok = 0;
      var inner = doc.Document;
      for (var i = found.length - 1; i >= 0; i--) {
        try {
          found[i].range.Select();
          // The editor drops the selection before it adds the equation. In a text box that also leaves the box, and
          // the equation would end up in the paragraph that holds it.
          var inBox = inner && inner.GetDocPosType && inner.GetDocPosType() === 3;
          if (inBox) inner.RemoveSelection = function () {};
          if (doc.AddMathEquation(found[i].m.latex, 'latex')) ok++;
          else warnings.push('math: could not convert "' + found[i].m.latex + '"');
        } catch (e) {
          warnings.push('math: ' + String((e && e.message) || e));
        } finally {
          if (inBox) delete inner.RemoveSelection; // back to the method of the class
        }
      }
      try { doc.RemoveSelection(); } catch (e) {}
      return { equations: maths.length, converted: ok };
    }

    function rememberTheme() {
      try {
        var props = doc.GetCustomProperties();
        if (req.theme) props.Add('WorksheetTheme', String(req.theme));
        if (req.lang) props.Add('WorksheetLanguage', String(req.lang));
        if (req.mark) props.Add('WorksheetPage', String(req.mark));
      } catch (e) {}
    }

    function cursorIndex() {
      try {
        var sel = doc.GetSelectedDrawings ? doc.GetSelectedDrawings() : [];
        var spp = sel && sel.length && sel[0].GetParentParagraph ? sel[0].GetParentParagraph() : null;
        if (spp && spp.Paragraph && spp.Paragraph.GetParent && spp.Paragraph.GetParent() === doc.Document) return spp.GetPosInParent();
      } catch (e) {}
      try {
        var cp2 = doc.GetCurrentParagraph ? doc.GetCurrentParagraph() : null;
        if (cp2 && cp2.Paragraph && cp2.Paragraph.GetParent && cp2.Paragraph.GetParent() === doc.Document) return cp2.GetPosInParent();
      } catch (e) {}
      try { var ld = doc.Document; if (ld && ld.CurPos && typeof ld.CurPos.ContentPos === 'number') return ld.CurPos.ContentPos; } catch (e) {}
      return count - 1;
    }

    /** After writing into a frame: what the AI needs to know about it. */
    function done(res, isNew) {
      if (!frame) return res;
      res.frame = Frames.finish(frame);
      var empty = isNew ? Frames.list().filter(Frames.isBlank).map(function (f) { return f.number; }) : [];
      if (empty.length) warnings.push('Still empty: frame ' + empty.join(', ') + '. Fill it with replace or insert (frame: ' + empty[0] + ') or delete its sheet.');
      return res;
    }
    /** Refused: the template of the teacher would be replaced, or nothing of it would be left to copy. */
    function guard(from, to) {
      var frames = Frames.list();
      var hit = frames.filter(function (f) { return f.index >= from && f.index <= to; });
      if (!hit.length || (req.op === 'delete' && hit[hit.length - 1].number - hit[0].number + 1 < frames.length)) return null;
      var n = hit[0].number;
      return 'Nothing was changed: element ' + hit[0].index + ' holds frame ' + n + ' of the teacher. To change what is in it, pass frame: ' + n +
        ' (from and to then count inside of the frame).' + (req.op === 'delete' ? ' The last sheet of the template cannot be deleted.' : '');
    }

    function setupPage() {
      var sections = [];
      try { sections = doc.GetSections ? doc.GetSections() : []; } catch (e) {}
      if (!sections || !sections.length) sections = [doc.GetFinalSection()];
      var pg = req.page || {};
      var done = [];
      sections.forEach(function (s) {
        try {
          if (pg.width && pg.height) { s.SetPageSize(pg.width, pg.height, pg.portrait !== false); done.push('size'); }
          if (pg.margins) { s.SetPageMargins(pg.margins.left, pg.margins.top, pg.margins.right, pg.margins.bottom); done.push('margins'); }
          if (pg.columns) { s.SetEqualColumns(pg.columns, pg.columnSpace || 567); done.push('columns'); }
        } catch (e) { warnings.push('section: ' + String((e && e.message) || e)); }
      });
      [['header', 'GetHeader'], ['footer', 'GetFooter']].forEach(function (hf) {
        var spec = req[hf[0]];
        if (spec === undefined) return;
        try {
          var s0 = doc.GetFinalSection();
          var content = s0[hf[1]]('default', true);
          if (!content) return;
          var els = (spec || []).map(function (x) { return buildElement(x); });
          if (content.RemoveAllElements) content.RemoveAllElements();
          for (var k = 0; k < els.length; k++) content.Push(els[k]);
          if (els.length && content.GetElementsCount() > els.length) content.RemoveElement(0);
          done.push(hf[0]);
        } catch (e) { warnings.push(hf[0] + ': ' + String((e && e.message) || e)); }
      });
      rememberTheme();
      return { ok: true, op: 'setup_page', changed: done, warnings: warnings };
    }

    try {
      if (req.op === 'setup_page') return setupPage();

      var where = Frames.target(req);
      if (where.error) return fail(where.error);
      frame = where.frame;
      if (frame) {
        box = frame.content; // null for a shape without text
        textWidthCache = Math.round(Frames.width(frame, where.isNew) * 1440 / 25.4);
      }
      count = !frame ? doc.GetElementsCount() : where.isNew ? 0 : Frames.end(frame);

      if (req.op === 'delete' || req.op === 'replace') {
        var from = Number(req.from);
        var to = req.to == null ? from : Number(req.to);
        if (frame && !count) return fail('Frame ' + frame.number + ' is empty.');
        if (frame && to < box.GetElementsCount()) to = Math.min(to, count - 1); // only empty paragraphs come after the content
        if (!(from >= 0 && to >= from && to < count)) return fail('range ' + from + '..' + to + ' is out of range (0..' + (count - 1) + ')' + (frame ? ' in frame ' + frame.number : ''));
        var sheets = frame ? [] : Frames.list();
        var wholeSheet = req.op === 'delete' && sheets.some(function (f) { return f.index >= from && f.index <= to; });
        if (wholeSheet) {
          // Without its frame, the line above it would be left on a page of its own.
          sheets.filter(function (f) { return f.index >= from && f.index <= to; }).map(Frames.sheetOf).forEach(function (s) { from = Math.min(from, s.from); to = Math.max(to, s.to); });
        }
        var refused = frame ? null : guard(from, to);
        if (refused) return fail(refused);
        var removed = [];
        for (var x = from; x <= to; x++) {
          var content = sheets.filter(function (f) { return f.index === x; }).map(function (f) { return 'sheet with frame ' + f.number + ': ' + Frames.text(f); });
          removed.push((content.join(' ') || textOf(box.GetElement(x))).slice(0, 80));
        }
        var els = req.op === 'replace' ? buildAll(req.elements || []) : [];
        if (req.op === 'delete' && from === 0 && to === count - 1) els = [Api.CreateParagraph()]; // a document needs one element
        if (frame) box = Frames.open(frame);
        for (var a = 0; a < els.length; a++) box.AddElement(to + 1 + a, els[a]);
        for (var d = to; d >= from; d--) box.RemoveElement(d);
        if (wholeSheet) Frames.closeGap(from);
        var mathInfo = convertMath();
        if (req.op === 'replace') rememberTheme();
        return done({ ok: true, op: req.op, first_index: els.length ? from : null, last_index: els.length ? from + els.length - 1 : null, count: els.length, removed: removed, math: mathInfo, warnings: warnings });
      }

      // insert
      var elements = buildAll(req.elements || []);
      if (!elements.length) return fail('no blocks');
      var pos = req.position;
      var insertAt;
      var dropEmpty = -1;
      if (frame && !count && pos && typeof pos === 'object') return fail((where.isNew ? 'A new sheet' : 'Frame ' + frame.number) + ' is empty: use position "end".');
      if (pos && typeof pos === 'object' && pos.after_paragraph_index != null) {
        var target = Number(pos.after_paragraph_index);
        if (!(target >= 0 && target < count)) return fail('after_paragraph_index ' + target + ' is out of range (0..' + (count - 1) + ')');
        insertAt = target + 1;
      } else if (pos && typeof pos === 'object' && pos.after_heading) {
        var best = Frames.find(box, pos.after_heading);
        if (!best) return fail('No paragraph matching "' + pos.after_heading + '" found' + (frame ? ' in frame ' + frame.number : ''));
        insertAt = best.index + 1;
      } else if (pos === 'start') {
        insertAt = 0;
      } else if (frame) {
        // at the cursor, or at the end: the empty paragraphs there are gone when the frame is open
        var here = pos === 'end' || where.isNew ? null : Frames.cursor();
        insertAt = here && here.frame.number === frame.number && here.index < count ? here.index : count;
        if (insertAt < count) { if (isEmptyParagraph(box.GetElement(insertAt))) dropEmpty = insertAt; else insertAt++; }
      } else if (pos === 'end') {
        // before a trailing empty paragraph, if there is one
        insertAt = count > 0 && isEmptyParagraph(doc.GetElement(count - 1)) ? count - 1 : count;
        if (count === 1 && isEmptyParagraph(doc.GetElement(0))) { insertAt = 0; dropEmpty = 0; }
      } else {
        // cursor: after the paragraph with the cursor; an empty paragraph there is replaced
        var cur = cursorIndex();
        if (cur >= 0 && cur < count && isEmptyParagraph(doc.GetElement(cur))) { insertAt = cur; dropEmpty = cur; }
        else insertAt = Math.min(count, cur + 1);
      }
      if (frame) {
        if (where.isNew) frame = Frames.newSheet(frame);
        box = Frames.open(frame, insertAt === count);
        if (!count) dropEmpty = 0; // an empty frame has one empty paragraph
      }
      // Next to a table that is already there, see buildAll.
      if (insertAt > 0 && box.GetElement(insertAt - 1).GetClassType() === 'table' && elements[0].GetClassType() === 'table') elements.unshift(Api.CreateParagraph());
      for (var k2 = 0; k2 < elements.length; k2++) box.AddElement(insertAt + k2, elements[k2]);
      if (dropEmpty >= 0) { try { box.RemoveElement(dropEmpty + elements.length); } catch (e) {} }
      var mi = convertMath();
      rememberTheme();
      return done({ ok: true, op: 'insert', first_index: insertAt, last_index: insertAt + elements.length - 1, count: elements.length, math: mi, warnings: warnings }, where.isNew);
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e), warnings: warnings };
    }
  }

  /**
   * Full content of the elements from..to of the document or of the frame Asc.scope.req.frame (for editing), or – with
   * Asc.scope.req.check – all elements with the information the worksheet check needs (pages, writing lines, tasks) and
   * frames: [{ number, width_mm, height_mm, free_mm, elements }]. An element that holds frames has their numbers in `frames`.
   */
  function cmdGetElements() {
    var req = Asc.scope.req || {};
    var doc = Api.GetDocument();
    var layout = null;
    var pageInfo = null;
    if (req.check) {
      try {
        var pages = doc.GetPageCount(); // recalculates the layout
        var sect = doc.GetFinalSection();
        var pm = sect.Section && sect.Section.PageMargins;
        pageInfo = { pages: pages, h: sect.GetPageHeight() / 1440 * 25.4, top: pm ? pm.Top : 20, bottom: pm ? pm.Bottom : 20 };
        layout = { pages: pages, last_page_fill: null };
      } catch (e) {}
    }
    var frames = [];
    try { frames = Frames.list(); } catch (e) {}
    var frame = req.frame ? frames[Number(req.frame) - 1] : null;
    if (req.frame && !frame) return { error: 'There is no frame ' + req.frame + ', ' + (frames.length ? 'the last one is ' + frames.length + '.' : 'this document has none.') };
    var count = frame ? Frames.end(frame) : doc.GetElementsCount();
    var from = req.check ? 0 : Math.max(0, Number(req.from) || 0);
    var to = req.check ? count - 1 : Math.min(count - 1, req.to == null ? from : Number(req.to));
    var limit = req.check ? 600 : 60;
    var out = [];
    var lastBottom = 0;
    function textOf(el) {
      // Paragraphs end with "\r\n", paragraphs in table cells additionally with "\t".
      try { return String(el.GetText ? el.GetText() : '').replace(/[\r\n\t]+$/, ''); } catch (e) { return ''; }
    }
    function describe(d0) {
      var desc = null;
      try { desc = d0.GetDescription ? d0.GetDescription() : null; } catch (e) {}
      if (!desc) {
        try { var pd = d0.getParaDrawing ? d0.getParaDrawing() : (d0.Drawing && d0.Drawing.parent); desc = pd && pd.docPr ? pd.docPr.descr : null; } catch (e) {}
      }
      return desc ? String(desc) : null;
    }
    function marker(text, m) {
      var k = text ? text.indexOf(m) : -1;
      if (k === -1) return null;
      try { return JSON.parse(text.slice(k + m.length)); } catch (e) { return null; }
    }
    function format(el) {
      try {
        var r0 = el.GetElement ? el.GetElement(0) : null;
        if (!r0 || !r0.GetTextPr) return null;
        var tp = r0.GetTextPr();
        var f = {};
        try { f.font = tp.GetFontFamily ? tp.GetFontFamily() : undefined; } catch (e) {}
        try { var sz = tp.GetFontSize ? tp.GetFontSize() : null; if (sz) f.size = sz / 2; } catch (e) {}
        try { f.bold = tp.GetBold ? !!tp.GetBold() : undefined; } catch (e) {}
        return f;
      } catch (e) { return null; }
    }
    /** inside: the element is in a frame. */
    function read(el, i, inside) {
      var type = el.GetClassType ? el.GetClassType() : 'unknown';
      var item = { index: i, type: type };
      var held = inside ? [] : frames.filter(function (f) { return f.index === i; });
      if (held.length) item.frames = held.map(function (f) { return f.number; });
      if (type === 'paragraph') {
        item.text = held.length ? '' : textOf(el).slice(0, req.check ? 2000 : 4000);
        try { var st = el.GetStyle(); item.style = st ? st.GetName() : ''; } catch (e) {}
        var m = /^(heading|überschrift|title|titel)\s*(\d*)/i.exec(item.style || '');
        if (m) { item.is_heading = true; item.heading_level = m[2] ? parseInt(m[2], 10) : 1; }
        try { item.list_item = !!(el.GetNumbering && el.GetNumbering()); } catch (e) {}
        try {
          var ds = el.GetAllDrawingObjects && !held.length ? el.GetAllDrawingObjects() : []; // with the pictures in a text box
          if (ds.length) {
            item.has_image = true;
            for (var d = 0; d < ds.length; d++) {
              var desc = describe(ds[d]);
              if (!desc) continue;
              if (/^\s*X:\s*\d+/.test(desc)) { item.abc = desc; break; }
              var task = marker(desc, 'WSTASK ');
              if (task) { item.task = task; continue; }
              var g = marker(desc, 'WSGRAPHIC ');
              if (g) { item.graphic = g; if (!req.check && g.svg && g.svg.length > 3000) g.svg = g.svg.slice(0, 3000) + '…'; }
            }
          }
        } catch (e) {}
        if (!item.text && !item.has_image) {
          item.empty = true;
          if (item.frames) delete item.empty;
          try { var brd = el.Paragraph && el.Paragraph.Pr && el.Paragraph.Pr.Brd; if (brd && brd.Bottom && brd.Bottom.Value === 1) item.line = true; } catch (e) {}
        }
        if (!req.check) { var fmt = format(el); if (fmt) item.format = fmt; }
      } else if (type === 'table') {
        var rows = [];
        var maxRows = req.check ? 30 : 40;
        try {
          var rc = el.GetRowsCount();
          for (var r = 0; r < rc && r < maxRows; r++) {
            var row = el.GetRow(r);
            var cells = [];
            var cc = row.GetCellsCount();
            for (var c = 0; c < cc && c < 12; c++) {
              if (held.some(function (f) { return f.row === r && f.cell === c; })) continue; // read on its own
              var content = row.GetCell(c).GetContent();
              var parts = [];
              for (var e2 = 0; e2 < content.GetElementsCount(); e2++) {
                var ce = content.GetElement(e2);
                parts.push(textOf(ce));
                if (req.check && !item.task) {
                  try {
                    var cds = ce.GetAllDrawingObjects ? ce.GetAllDrawingObjects() : [];
                    for (var q = 0; q < cds.length; q++) { var g2 = marker(describe(cds[q]), 'WSGRAPHIC '); if (g2 && !item.graphic) item.graphic = g2; }
                  } catch (e) {}
                }
              }
              cells.push(parts.join('\n').slice(0, 500));
            }
            rows.push(cells);
          }
        } catch (e) {}
        item.rows = rows;
        if (req.check) item.text = rows.map(function (rw) { return rw.join(' | '); }).join(' | ').slice(0, 3000);
        try { var bl = marker(el.GetTableDescription ? el.GetTableDescription() : '', 'WSBLOCK '); if (bl) item.block = bl.type; if (bl && !req.check) item.block_info = bl; } catch (e) {}
      } else {
        item.text = textOf(el).slice(0, 4000);
      }
      if (pageInfo && !inside) {
        try {
          var o = el.Paragraph || el.Table;
          var n = o.Pages ? o.Pages.length : 1;
          // A paragraph moved to the next page ("keep with next") keeps an empty segment on the
          // previous page (EndLine < FirstLine) – only segments with lines count.
          var firstSeg = 0;
          var lastSeg = n - 1;
          if (el.Paragraph && o.Pages) {
            while (firstSeg < n - 1 && o.Pages[firstSeg].EndLine < o.Pages[firstSeg].FirstLine) firstSeg++;
            while (lastSeg > firstSeg && o.Pages[lastSeg].EndLine < o.Pages[lastSeg].FirstLine) lastSeg--;
          }
          item.page_start = o.GetAbsolutePage(firstSeg) + 1;
          item.page_end = o.GetAbsolutePage(lastSeg) + 1;
          if (item.page_end === pageInfo.pages) {
            var bnd = o.GetPageBounds(lastSeg);
            if (bnd && bnd.Bottom > lastBottom) lastBottom = bnd.Bottom;
          }
        } catch (e) {}
      }
      return item;
    }
    var box = frame ? frame.content : doc;
    for (var i = from; i <= to && out.length < limit; i++) {
      var one = box.GetElement(i);
      if (one) out.push(read(one, i, !!frame));
    }
    if (layout && pageInfo) {
      var area = pageInfo.h - pageInfo.top - pageInfo.bottom;
      if (lastBottom && area > 0) layout.last_page_fill = Math.max(0, Math.min(1, Math.round((lastBottom - pageInfo.top) / area * 100) / 100));
    }
    var res = { total_elements: count, elements: out };
    if (layout) res.layout = layout;
    if (req.check && frames.length) {
      res.frames = frames.map(function (f) {
        var space = Frames.space(f);
        var inner = [];
        for (var k = 0; k < Frames.end(f) && k < limit; k++) inner.push(read(f.content.GetElement(k), k, true));
        return { number: f.number, width_mm: space.widthMm, height_mm: space.heightMm, free_mm: space.freeMm, elements: inner };
      });
    }
    return res;
  }

  /**
   * Theme, language and text width of the document (for laying out new content). With Asc.scope.req (as for cmdBuild) the
   * width of the frame that the content goes into, or { error } when it is not clear where it goes.
   */
  function cmdDocInfo() {
    var doc = Api.GetDocument();
    var res = { theme: null, lang: null, textWidthMm: 170, pageHeightMm: 297, empty: false, count: 0 };
    try {
      var props = doc.GetCustomProperties();
      res.theme = props.Get('WorksheetTheme') || null;
      res.lang = props.Get('WorksheetLanguage') || null;
    } catch (e) {}
    try {
      var s = doc.GetFinalSection();
      var w = s.GetPageWidth() / 1440 * 25.4;
      var pm = s.Section && s.Section.PageMargins;
      res.pageWidthMm = Math.round(w * 10) / 10;
      res.pageHeightMm = Math.round(s.GetPageHeight() / 1440 * 254) / 10;
      if (pm) res.textWidthMm = Math.round((w - pm.Left - pm.Right) * 10) / 10;
      try { if (s.Section.Columns && s.Section.Columns.Num > 1) res.textWidthMm = Math.round((res.textWidthMm - (s.Section.Columns.Num - 1) * (s.Section.Columns.Space || 10)) / s.Section.Columns.Num * 10) / 10; } catch (e) {}
    } catch (e) {}
    try {
      var count = doc.GetElementsCount();
      res.count = count;
      var empty = true;
      for (var i = 0; i < count && empty; i++) {
        var el = doc.GetElement(i);
        if (el.GetClassType() !== 'paragraph') { empty = false; break; }
        if (String(el.GetText() || '').replace(/\s+/g, '')) empty = false;
        else if (el.GetAllDrawingObjects && el.GetAllDrawingObjects().length) empty = false;
      }
      res.empty = empty;
    } catch (e) {}
    if (Asc.scope.req) {
      var where = Frames.target(Asc.scope.req);
      if (where.error) res.error = where.error;
      if (where.frame) {
        res.frame = where.frame.number;
        res.textWidthMm = Math.round(Frames.width(where.frame, where.isNew) * 10) / 10;
      }
    }
    return res;
  }

  /**
   * What makes up the look of the document, for WorksheetOwnDesign (the shape is described there): header, footer, page
   * border, the paragraphs with their formats as they are shown (styles included), tables. The builder API only knows the
   * formats that were set directly, so this reads the editor's own objects; what a version does not have is left out.
   */
  function cmdSample() {
    var doc = Api.GetDocument();
    var ld = doc.Document;
    var frames = [];
    try { frames = Frames.list(); } catch (e) {}
    var MAX = frames.length ? 1500 : 400;
    var res = { theme: null, mine: null, header: null, footer: null, headerMedia: false, footerMedia: false, border: null, textWidthMm: 170, defaults: {}, paragraphs: [], tables: [] };
    function attempt(fn, otherwise) { try { var v = fn(); return v === undefined ? otherwise : v; } catch (e) { return otherwise; } }
    function twips(mm) { return Math.round(mm * 1440 / 25.4); }
    function round(v, n) { return Math.round(v * n) / n; }
    function hex(c) {
      if (!c || typeof c.r !== 'number' || c.Auto === true) return null;
      return '#' + [c.r, c.g, c.b].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
    }
    function simple(o) { return attempt(function () { return hex(o.GetSimpleColor(ld.GetTheme(), ld.GetColorMap())); }, null); }
    function lineOf(b) {
      if (!b || !(b.Value > 0)) return null;
      var colour = attempt(function () { return b.Unifill ? simple(b) : null; }, null) || hex(b.Color) || '#000000';
      return { size: Math.max(2, Math.round(b.Size * 72 / 25.4 * 8)), color: colour, space: Math.round((b.Space || 0) * 72 / 25.4) };
    }
    function textFormat(pr) {
      if (!pr) return null;
      return {
        b: !!pr.Bold, i: !!pr.Italic, u: !!pr.Underline, size: pr.FontSize || null,
        color: attempt(function () { return hex(pr.GetSimpleTextColor(ld.GetTheme(), ld.GetColorMap())); }, hex(pr.Color)),
        font: attempt(function () { return pr.RFonts.Ascii.Name; }, null) || themeFont(pr) || attempt(function () { return pr.FontFamily.Name; }, null)
      };
    }
    /** The font of the document's theme ("minorHAnsi"): the editor only fills in its name where there is text. */
    function themeFont(pr) {
      return attempt(function () {
        var kind = /^(major|minor)/.exec(pr.RFonts.AsciiTheme);
        return (kind && ld.GetTheme().themeElements.fontScheme[kind[1] + 'Font'].latin) || null;
      }, null);
    }
    function runsOf(parent, out) {
      var n = attempt(function () { return parent.GetElementsCount(); }, 0);
      for (var i = 0; i < n; i++) {
        var r = parent.GetElement(i);
        if (!r) continue;
        if (!r.Run) { if (r.GetElementsCount) runsOf(r, out); continue; }
        var text = attempt(function () { return String(r.GetText() || ''); }, '').replace(/\r\n?/g, '\n');
        var f = text ? textFormat(attempt(function () { return r.Run.Get_CompiledPr(false); }, null)) : null;
        if (!f) continue;
        var last = out[out.length - 1];
        f.text = '';
        if (last && ['b', 'i', 'u', 'size', 'color', 'font'].every(function (k) { return last[k] === f[k]; })) last.text += text;
        else { f.text = text; out.push(f); }
      }
      return out;
    }
    function spacing(pr, item) {
      var sp = pr.Spacing || {};
      item.before = twips(sp.Before || 0);
      item.after = twips(sp.After || 0);
      if (sp.Line > 0) item.line = sp.LineRule === 1 ? { value: round(sp.Line, 10000), rule: 'auto' } : { value: twips(sp.Line), rule: sp.LineRule === 2 ? 'exact' : 'atLeast' };
      return item;
    }
    function drawingsOf(el) { return attempt(function () { return el.GetAllDrawingObjects() || []; }, []); }
    function description(d) {
      return attempt(function () { return d.GetDescription(); }, null) ||
        attempt(function () { return (d.getParaDrawing ? d.getParaDrawing() : d.Drawing.parent).docPr.descr; }, null) || '';
    }
    /** "Aufgabe %1:" of a paragraph that the editor numbers, null for bullets and others. */
    function numberingOf(p) {
      return attempt(function () {
        var n = p.GetNumPr();
        if (!n) return null;
        var lvl = ld.GetNumbering().GetNum(n.NumId).GetLvl(n.Lvl);
        if (lvl.IsNumbered && !lvl.IsNumbered()) return null;
        return lvl.GetLvlText().map(function (x) { return typeof x.Value === 'number' ? '%' + (x.Value + 1) : String(x.Value); }).join('') || null;
      }, null);
    }
    function paragraph(el, index, inTable) {
      var p = el.Paragraph;
      var compiled = attempt(function () { return p.Get_CompiledPr2(false); }, null);
      if (!compiled || !compiled.ParaPr) return null;
      var pr = compiled.ParaPr;
      var item = spacing(pr, { index: index });
      if (inTable) item.inTable = true;
      item.runs = runsOf(el, []);
      item.text = item.runs.map(function (r) { return r.text; }).join('');
      item.style = attempt(function () { return el.GetStyle().GetName(); }, '');
      var m = /^(heading|überschrift|title|titel)\s*(\d*)/i.exec(item.style);
      item.level = m ? (m[2] ? parseInt(m[2], 10) : 1) : attempt(function () { return typeof pr.OutlineLvl === 'number' && pr.OutlineLvl < 9 ? pr.OutlineLvl + 1 : null; }, null);
      item.jc = { 0: 'right', 1: 'left', 2: 'center', 3: 'both' }[pr.Jc];
      if (pr.Ind && pr.Ind.Left) item.indLeft = twips(pr.Ind.Left);
      if (pr.Ind && pr.Ind.FirstLine) item.indFirst = twips(pr.Ind.FirstLine);
      if (pr.Shd && pr.Shd.Value === 0) { var shd = simple(pr.Shd) || hex(pr.Shd.Fill) || hex(pr.Shd.Color); if (shd && shd !== '#ffffff') item.shd = shd; }
      ['Top', 'Left', 'Bottom', 'Right', 'Between'].forEach(function (side) {
        var b = lineOf(pr.Brd && pr.Brd[side]);
        if (b) (item.borders = item.borders || {})[side.toLowerCase()] = b;
      });
      var tabs = attempt(function () { return pr.Tabs.Tabs; }, []).filter(function (t) { return t.Value !== 2; });
      if (tabs.length) item.tabs = tabs.map(function (t) { return { pos: twips(t.Pos), type: t.Value === 1 ? 'center' : t.Value === 7 ? 'right' : 'left' }; });
      var auto = numberingOf(p);
      if (auto) item.auto = auto;
      var ds = drawingsOf(el);
      if (ds.length) {
        item.media = true;
        item.widthMm = round(Math.max.apply(null, ds.map(function (d) { return attempt(function () { return d.GetWidth() / 36000; }, 0); })), 10);
        if (ds.some(function (d) { return description(d).indexOf('WSTASK ') !== -1; })) item.task = true;
        if (!ds.some(function (d) { return attempt(function () { return (d.getParaDrawing ? d.getParaDrawing() : d.Drawing.parent).Is_Inline(); }, true); })) item.floating = true;
      }
      if (!item.text) item.mark = textFormat(attempt(function () { return p.TextPr.Value && p.Get_CompiledPr2(false).TextPr; }, compiled.TextPr));
      return item;
    }
    function eachCell(table, fn) {
      var rows = attempt(function () { return table.GetRowsCount(); }, 0);
      for (var r = 0; r < rows; r++) {
        var row = table.GetRow(r);
        for (var c = 0; c < row.GetCellsCount(); c++) fn(row.GetCell(c), r, c);
      }
    }
    function tableLook(el, index) {
      var t = el.Table;
      var block = attempt(function () { return JSON.parse(String(el.GetTableDescription()).split('WSBLOCK ')[1]).type; }, null);
      var borders = attempt(function () { return t.Get_CompiledPr(false).TablePr.TableBorders; }, null) || {};
      var cell = attempt(function () { return el.GetRow(0).GetCell(0); }, null);
      var b = lineOf(borders.InsideH) || lineOf(borders.Top) || lineOf(borders.Left) || attempt(function () { return lineOf(cell.Cell.Get_Borders().Top); }, null);
      var first = attempt(function () { return runsOf(cell.GetContent().GetElement(0), [])[0]; }, null);
      var grid = attempt(function () { return t.TableGridCalc || t.TableGrid; }, null) || [];
      var shd = attempt(function () { return cell.Cell.Get_Shd(); }, null);
      return {
        index: index, block: block, widthMm: round(grid.reduce(function (a, w) { return a + w; }, 0), 10), border: b ? { color: b.color, size: b.size } : null,
        head: el.GetRowsCount() > 1 && cell ? { shd: shd && shd.Value === 0 ? simple(shd) || hex(shd.Fill) || hex(shd.Color) : null, b: !!(first && first.b), color: first ? first.color : null } : null
      };
    }
    function textOf(content) {
      var out = [];
      for (var i = 0; i < content.GetElementsCount(); i++) {
        var el = content.GetElement(i);
        if (el.GetClassType() === 'table') eachCell(el, function (cell) { out.push(textOf(cell.GetContent())); });
        else out.push(attempt(function () { return String(el.GetText() || ''); }, '').replace(/[\r\n]+/g, ' ').replace(/\s+$/, ''));
      }
      return out.join('\n');
    }
    /** Is there a paragraph in the header or footer (tables included) that passes the test? */
    function some(content, test) {
      for (var i = 0; i < content.GetElementsCount(); i++) {
        var el = content.GetElement(i);
        var found = el.GetClassType() === 'paragraph' && test(el);
        if (el.GetClassType() === 'table') eachCell(el, function (cell) { found = found || some(cell.GetContent(), test); });
        if (found) return true;
      }
      return false;
    }
    /** Page numbers and other fields: the editor shows them, but they are often missing in its text. */
    function hasField(el) {
      var found = false;
      attempt(function () {
        el.Paragraph.CheckRunContent(function (run) {
          // everything but text (1), space (2), end of the paragraph (4), new line (16), tab (21) and picture (22)
          run.Content.forEach(function (item) { if ([1, 2, 4, 16, 21, 22].indexOf(item.Type) === -1) found = true; });
        });
      });
      return found;
    }
    /** frame: the number of the frame that parent is the content of. What is in a frame counts like text of the document. */
    function walk(parent, index, inTable, frame) {
      var n = parent.GetElementsCount();
      for (var i = 0; i < n && res.paragraphs.length < MAX; i++) visit(parent.GetElement(i), index === null ? i : index, inTable, frame);
    }
    function visit(el, at, inTable, frame) {
      var type = el && el.GetClassType ? el.GetClassType() : '';
      var held = frame || inTable ? [] : frames.filter(function (f) { return f.index === at; });
      function add(list, item) { if (item) { if (frame) item.frame = frame; list.push(item); } }
      if (type === 'paragraph' && !held.length) add(res.paragraphs, paragraph(el, at, inTable));
      else if (type === 'table') {
        var t = attempt(function () { return tableLook(el, at); }, null);
        if (!inTable && !held.length) add(res.tables, t);
        if (!t || !t.block) eachCell(el, function (cell, r, c) {
          if (!held.some(function (f) { return f.row === r && f.cell === c; })) attempt(function () { walk(cell.GetContent(), at, true, frame); });
        });
      } else if (type === 'blockLvlSdt') attempt(function () { walk(el.GetContent(), at, inTable, frame); });
      held.forEach(function (f) { if (f.content) attempt(function () { walk(f.content, null, false, f.number); }); });
    }

    attempt(function () { res.theme = doc.GetCustomProperties().Get('WorksheetTheme') || null; });
    attempt(function () { res.mine = doc.GetCustomProperties().Get('WorksheetPage') || null; });
    var sections = attempt(function () { return doc.GetSections(); }, null);
    if (!sections || !sections.length) sections = [doc.GetFinalSection()];
    sections.forEach(function (sec) {
      [['header', 'GetHeader'], ['footer', 'GetFooter']].forEach(function (hf) {
        ['default', 'title'].forEach(function (kind) {
          if (kind === 'title' && !attempt(function () { return sec.Section.Get_TitlePage(); }, false)) return;
          // What cannot be read may be the letterhead of the teacher: it is not the same as nothing.
          try {
            var content = sec[hf[1]](kind, false); // false: do not create one
            if (!content) return;
            var text = textOf(content);
            if (!text.trim() && some(content, hasField)) text = '1';
            if (text.trim() && (res[hf[0]] || '').indexOf(text) === -1) res[hf[0]] = (res[hf[0]] ? res[hf[0]] + '\n' : '') + text;
            if (drawingsOf(content).length || some(content, function (el) { return drawingsOf(el).length > 0; })) res[hf[0] + 'Media'] = true;
          } catch (e) { res.unread = true; }
        });
      });
      var borders = attempt(function () { return sec.Section.Borders; }, null) || {};
      ['Top', 'Left', 'Bottom', 'Right'].forEach(function (side) {
        var b = lineOf(borders[side]);
        if (b && !res.border) res.border = { color: b.color, size: b.size };
      });
      if (sections.length > 1) attempt(function () {
        var m = sec.Section.PageMargins;
        res.widestMm = Math.max(res.widestMm || 0, round(sec.GetPageWidth() / 1440 * 25.4 - m.Left - m.Right, 10));
      });
    });
    attempt(function () {
      var s = doc.GetFinalSection();
      var pm = s.Section.PageMargins;
      var cols = s.Section.Columns;
      var w = s.GetPageWidth() / 1440 * 25.4 - pm.Left - pm.Right;
      if (cols && cols.Num > 1) w = (w - (cols.Num - 1) * (cols.Space || 10)) / cols.Num;
      res.textWidthMm = round(w, 10);
    });
    attempt(function () {
      var normal = ld.GetStyles().Get_Pr(ld.GetStyles().GetDefaultParagraph(), 1); // styletype_Paragraph
      var f = textFormat(normal.TextPr);
      res.defaults = spacing(normal.ParaPr, { font: f.font, size: f.size });
    });
    attempt(function () {
      var styles = ld.GetStyles();
      res.headings = [0, 1, 2].map(function (level) { return textFormat(styles.Get_Pr(styles.Get_Default_Heading(level), 1).TextPr); });
    });
    if (frames.length) {
      var line = attempt(function () { return Frames.borders(frames[0]).map(lineOf).filter(Boolean)[0]; }, null);
      res.frame = { head: attempt(function () { return Frames.aside(frames[0]); }, ''), border: line ? { color: line.color, size: line.size } : null };
    }
    walk(doc, null, false);
    return res;
  }

  /**
   * How full the frame Asc.scope.frame is. A command of its own after the one that writes: the editor loads new fonts
   * (equations, school fonts) only when a command has ended, and until then it lays out with other ones.
   */
  function cmdFrameSpace() {
    Api.GetDocument().GetPageCount(); // lays out the document
    var frame = Frames.list()[Asc.scope.frame - 1];
    return frame ? Frames.space(frame) : null;
  }
  /* eslint-enable no-undef */

  // ---------------------------------------------------------------------------
  // Plugin-side helpers
  // ---------------------------------------------------------------------------

  /** One of the commands above in the editor that is open: in Euro-Office the function itself, in Word its counterpart. */
  function command(name, fn, scope, recalc) {
    var editor = window.MusicEditor;
    return editor.run ? editor.run(name, scope) : editor.callCommand(window.WorksheetFrames.inside(fn), scope, recalc);
  }

  /** target (optional): the edit that new content is laid out for, { op, frame, after_frame, position }. */
  function docInfo(target) {
    return command('docInfo', cmdDocInfo, { req: target || null }, false).then(function (r) {
      return r || { theme: null, lang: null, textWidthMm: 170, empty: false };
    }, function () {
      return { theme: null, lang: null, textWidthMm: 170, empty: false };
    });
  }

  /** Is this one of the designs of the assistant ("document" means: no design of its own)? */
  function isOurs(theme) { return !!theme && theme !== 'document' && window.WorksheetThemes.isThemeId(theme); }

  var remembered = null; // the look before the old content was deleted
  /**
   * The look of the open document (WorksheetOwnDesign.derive), or null when it cannot be read. own = the document has the
   * design of the teacher; a document in one of our designs has none, but may have a header that is not ours.
   */
  function design() {
    var D = window.WorksheetOwnDesign;
    return command('sample', cmdSample, {}, false).then(function (s) {
      if (!s) return null;
      var d = D.derive(s);
      if (isOurs(s.theme)) { remembered = null; d.own = false; } else d = D.merge(d, remembered);
      if (d.own) remembered = d;
      d.mine = s.mine;
      return d;
    }).catch(function () { return null; });
  }

  /** For the AI: what the design of the document consists of and what to leave alone ('' without an own design). */
  function describeDesign() {
    return design().then(function (d) { return d && d.own ? window.WorksheetOwnDesign.describe(d) : ''; });
  }

  /**
   * Theme for new content: "document" when the document has a design of its own, else the requested one, else the
   * document's, else the user's default for empty documents and "document" for documents with content.
   */
  function resolveTheme(requested, info, settings, look) {
    var T = window.WorksheetThemes;
    if (look && look.own) return 'document';
    if (requested && T.isThemeId(requested)) return requested;
    if (info && info.theme && T.isThemeId(info.theme)) return info.theme;
    if (info && info.empty) return settings.theme && T.isThemeId(settings.theme) ? settings.theme : 'modern';
    return 'document';
  }

  function rasterSvg(img, dpi) {
    return window.MusicRenderer.rasterizeSvg(img.svg, img.widthMm, img.heightMm, dpi).then(function (dataUrl) {
      img.dataUrl = dataUrl;
      img.wEmu = Math.round(img.widthMm * EMU_PER_MM);
      img.hEmu = Math.round(img.heightMm * EMU_PER_MM);
    });
  }

  function rasterStaff(img, settings) {
    var abc;
    if (img.kind === 'staff') {
      var v = window.MusicAbc.validateAbc(img.abc, { requireClef: true });
      if (!v.valid) return Promise.reject(new Error('Invalid ABC: ' + window.MusicAbc.formatValidationErrors(v)));
      abc = v.normalized;
    } else {
      abc = window.MusicAbc.emptyStavesAbc({ clef: img.clef, count: img.count, measures: img.measures });
    }
    return window.MusicRenderer.renderPng(abc, { widthCm: img.widthCm || settings.widthCm, dpi: settings.dpi }).then(function (r) {
      img.abc = abc;
      img.alt = abc;
      img.dataUrl = r.dataUrl;
      img.wEmu = Math.round(r.widthMm * EMU_PER_MM);
      img.hEmu = Math.round(r.heightMm * EMU_PER_MM);
      img.widthMm = r.widthMm;
      img.heightMm = r.heightMm;
    });
  }

  var SCENE_FALLBACK = 'scene_3d: the coloured version could not be drawn – inserted the line drawing instead.';

  /**
   * A coloured 3D scene: the filled bodies (scene3d.js) under the vector lines, rasterised as one SVG.
   * When that fails (out of memory, …) the line drawing is inserted and a warning is added.
   */
  function rasterScene(img, settings, warnings) {
    var fill = null;
    try {
      fill = window.Scene3dRenderer.renderColored(img.scene3d, settings.dpi);
    } catch (e) {
      fill = null;
    }
    if (!fill) {
      if (warnings) warnings.push(SCENE_FALLBACK);
      return rasterSvg(img, settings.dpi);
    }
    var lines = img.svg;
    var withFill = { svg: lines.replace(/^(<svg[^>]*>)/, '$1<image href="' + fill + '" x="0" y="0" width="' + img.widthMm + '" height="' + img.heightMm +
      '" preserveAspectRatio="none"/>'), widthMm: img.widthMm, heightMm: img.heightMm };
    return rasterSvg(withFill, settings.dpi).then(function () {
      img.dataUrl = withFill.dataUrl;
      img.wEmu = withFill.wEmu;
      img.hEmu = withFill.hEmu;
    }, function () {
      if (warnings) warnings.push(SCENE_FALLBACK);
      return rasterSvg(img, settings.dpi);
    });
  }

  /** Rasterise all images of the layout elements (SVG graphics, coloured 3D scenes and music staves). */
  function rasterize(elements, settings, warnings) {
    var imgs = window.WorksheetLayout.collectImages(elements);
    // Sequential: abcjs renders into one shared sandbox element.
    return imgs.reduce(function (p, img) {
      return p.then(function () {
        if (img.dataUrl) return null;
        if (img.kind === 'staff' || img.kind === 'empty_staves') return rasterStaff(img, settings);
        if (img.kind === 'scene_3d' && img.scene3d) return rasterScene(img, settings, warnings);
        if (img.svg) return rasterSvg(img, settings.dpi);
        return null;
      });
    }, Promise.resolve()).then(function () { return elements; });
  }

  /** Picture blocks (top level and inside columns), in document order. */
  function pictureBlocks(blocks, out) {
    out = out || [];
    (blocks || []).forEach(function (b) {
      if (!b || typeof b !== 'object') return;
      if (b.type === 'picture') out.push(b);
      else if (b.type === 'columns' && Array.isArray(b.columns)) b.columns.forEach(function (col) { pictureBlocks(col, out); });
    });
    return out;
  }

  /** Copy of the blocks (the originals belong to the chat history and must not receive image data). */
  function copyBlocks(blocks) {
    return (blocks || []).map(function (b) {
      if (!b || typeof b !== 'object') return b;
      var o = {};
      Object.keys(b).forEach(function (k) { o[k] = b[k]; });
      if (b.type === 'columns' && Array.isArray(b.columns)) o.columns = b.columns.map(copyBlocks);
      return o;
    });
  }

  /** [width, height] from the viewBox of an SVG data URL, or null. */
  function svgViewBox(dataUrl) {
    try {
      var i = dataUrl.indexOf(',');
      var head = dataUrl.slice(0, i);
      var body = /;base64/.test(head) ? atob(dataUrl.slice(i + 1)) : decodeURIComponent(dataUrl.slice(i + 1));
      var m = /viewBox\s*=\s*["']\s*[-\d.eE]+[\s,]+[-\d.eE]+[\s,]+([\d.eE]+)[\s,]+([\d.eE]+)/.exec(body);
      var w = m ? Number(m[1]) : 0;
      var h = m ? Number(m[2]) : 0;
      return w > 0 && h > 0 && isFinite(w) && isFinite(h) ? [w, h] : null;
    } catch (e) {
      return null;
    }
  }

  /** Decode a data URL; formats the editor cannot show (WebP, SVG, BMP) become PNG. Resolves { dataUrl, width, height }. */
  function normalizePicture(dataUrl, mime) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || 0;
        var h = img.naturalHeight || 0;
        if (/^image\/(png|jpeg|gif)$/.test(mime) && w && h) return resolve({ dataUrl: dataUrl, width: w, height: h });
        var svg = /^image\/svg/.test(mime);
        if (!w || !h) {
          // SVG without a size: aspect ratio from the viewBox
          var vb = svg ? svgViewBox(dataUrl) : null;
          w = vb ? vb[0] : 1000;
          h = vb ? vb[1] : 1000;
        }
        // vector graphics are drawn sharp (long side 2000 px), bitmaps only scaled down
        var scale = svg ? 2000 / Math.max(w, h) : Math.min(1, 2000 / Math.max(w, h));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        try {
          resolve({ dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height });
        } catch (e) {
          reject(e);
        }
      };
      img.onerror = function () { reject(new Error('the picture could not be decoded')); };
      img.src = dataUrl;
    });
  }

  /**
   * Load the pictures of picture blocks through the proxy (POST /v1/images/fetch) and attach them as picture_data.
   * Sequential and cached per id, so the same pictogram used twice is loaded once.
   */
  function loadPictures(blocks, settings) {
    var pics = pictureBlocks(blocks);
    if (!pics.length) return Promise.resolve(blocks);
    if (!settings || !settings.proxyUrl || !window.MusicAgent) {
      return Promise.reject(new Error('Pictures need the connection to the proxy (settings).'));
    }
    var cache = {};
    return pics.reduce(function (p, b) {
      return p.then(function () {
        var id = String(b.image_id || '');
        if (!cache[id]) {
          cache[id] = window.MusicAgent.request(settings, '/v1/images/fetch', { image_id: id }, null).then(function (r) {
            if (!r || !r.ok || !r.data_url) throw new Error('picture ' + id + ' could not be loaded');
            return normalizePicture(r.data_url, String(r.mime || '')).then(function (n) {
              return { dataUrl: n.dataUrl, width: n.width, height: n.height, title: r.title, credit: r.credit || '' };
            });
          }).catch(function (err) {
            var msg = err && err.detail ? err.detail : err && err.message ? err.message : String(err);
            throw new Error('picture "' + id + '": ' + msg);
          });
        }
        return cache[id].then(function (d) { b.picture_data = d; });
      });
    }, Promise.resolve()).then(function () { return blocks; });
  }

  /**
   * Blocks from the AI -> layout elements with rasterised images.
   * opts: { theme, lang } (requested by the AI, optional), target (see docInfo). Resolves { elements, theme, lang, warnings }
   * or { error } when it is not clear which frame the content goes into.
   */
  function prepare(blocks, settings, opts) {
    opts = opts || {};
    blocks = copyBlocks(blocks);
    var info;
    return docInfo(opts.target).then(function (i) {
      info = i;
      if (info.error) return { error: info.error };
      if (info.frame && blocks.some(function (b) { return b && b.type === 'page_break'; })) {
        return { error: 'Nothing was changed: a page_break would tear the frame apart. Put what comes after it on another sheet: insert_blocks with frame: "new".' };
      }
      return loadPictures(blocks, settings).then(function () { return isOurs(info.theme) ? null : design(); }).then(layOut);
    });
    function layOut(look) {
      var theme = resolveTheme(opts.theme, info, settings, look);
      var own = !!(look && look.own);
      var lang = opts.lang || info.lang || 'de';
      var themeSpec = theme === 'document' && look ? window.WorksheetOwnDesign.theme(look) : theme;
      if (settings.font && theme !== 'document') {
        // the user's own font (house style) instead of the theme's
        themeSpec = {};
        var base = window.WorksheetThemes.getTheme(theme);
        Object.keys(base).forEach(function (k) { themeSpec[k] = base[k]; });
        themeSpec.font = settings.font;
        themeSpec.headingFont = settings.font;
      }
      var composed = window.WorksheetLayout.compose(blocks, {
        theme: themeSpec, lang: lang, textWidthMm: info.textWidthMm, staffWidthCm: settings.widthCm,
        taskStart: opts.taskStart
      });
      if (own && isOurs(opts.theme)) {
        composed.warnings.unshift('theme "' + opts.theme + '" ignored: the new content looks like the rest of this document. Only when the user asks for another design: setup_page with theme and overwrite_own: true.');
      }
      return rasterize(composed.elements, settings, composed.warnings).then(function (els) {
        return {
          elements: els, theme: theme, lang: lang, warnings: composed.warnings, textWidthMm: info.textWidthMm,
          // remember the theme in the document when it was chosen now (new worksheet or explicit request)
          storeTheme: !own && (opts.theme || !info.theme) ? theme : null,
          storeLang: opts.lang || (!info.lang && info.empty) ? lang : null
        };
      });
    }
  }

  function token() {
    return (Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36)).slice(-10);
  }

  /** Run an insert/replace/delete with prepared layout elements. */
  function editBlocks(req) {
    var copy = {};
    Object.keys(req).forEach(function (k) { copy[k] = req[k]; });
    copy.token = token();
    return command('build', cmdBuild, { req: copy }, true).then(function (r) {
      if (!r) return { ok: false, error: 'no answer from the editor' };
      if (!r.ok || !r.frame) return r;
      return command('frameSpace', cmdFrameSpace, { frame: r.frame.number }, false).catch(function () { return null; }).then(function (space) {
        r.frame.free_mm = space ? space.freeMm : null;
        r.frame.too_much_from = space ? space.tooMuchFrom : null;
        return r;
      });
    });
  }

  /** Elements of the document or of a frame; { error } when there is no such frame. */
  function getElements(from, to, frame) {
    return command('getElements', cmdGetElements, { req: { from: from, to: to, frame: frame || null } }, false);
  }

  /** All elements with page information and the formats of the text, for WorksheetCheck. */
  function checkData() {
    return command('getElements', cmdGetElements, { req: { check: true } }, false).then(function (data) {
      return command('sample', cmdSample, {}, false).catch(function () { return null; }).then(function (sample) {
        data.sample = sample || null; // without it, everything but the formatting is checked
        return data;
      });
    });
  }

  // --- page setup ------------------------------------------------------------
  var PAPER = { A4: [210, 297], A5: [148, 210], letter: [215.9, 279.4] };
  function twips(mm) { return Math.round(mm * 1440 / 25.4); }

  function loadImageSize(dataUrl) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
      img.onerror = function () { resolve(null); };
      img.src = dataUrl;
    });
  }

  /** Split "Seite {page} von {pages}" into text and page-number runs. */
  function fieldRuns(text, base) {
    var out = [];
    String(text || '').split(/(\{page\}|\{pages\})/).forEach(function (part) {
      if (!part) return;
      if (part === '{page}') out.push(Object.assign({}, base, { pageNum: true }));
      else if (part === '{pages}') out.push(Object.assign({}, base, { pagesCount: true }));
      else window.WorksheetLayout.textRuns(part, base).forEach(function (r) { out.push(r); });
    });
    return out;
  }

  /**
   * setup_page: paper, orientation, margins, columns, header/footer (with the school name and logo
   * from the settings), theme. args are validated by the proxy. The letterhead and design of the teacher only change with
   * overwrite_own: true (the user asked for it).
   */
  function setupPage(args, settings) {
    var info;
    return docInfo().then(function (i) { info = i; return design(); }).then(function (look) {
      var refused = args.overwrite_own ? '' : ownParts(args, look);
      if (refused) return { ok: false, error: refused };
      if (isOurs(args.theme)) remembered = null; // a new design was asked for
      return changePage(args, settings, info, look && isOurs(args.theme) ? Object.assign({}, look, { own: false }) : look);
    });
  }

  /** Error text when args would change what belongs to the teacher, else ''. */
  function ownParts(args, look) {
    var unread = !look || look.unread; // then nobody knows whether there is a letterhead
    if (!unread && !look.own && !look.letterhead) return '';
    var names = ['header', 'footer', 'logo', 'page_numbers'].concat(look && look.own ? ['margins_cm', 'theme'] : []);
    var asked = names.filter(function (k) { return args[k] && !(k === 'theme' && args.theme === 'document'); });
    if (!asked.length) return '';
    var why = look && look.letterhead ? 'this document already has a header or footer that is not from this assistant'
      : look && look.own ? 'this document has its own design' : 'the header and footer of this document could not be read, there may be some of the teacher\'s own';
    return 'Nothing was changed: ' + why + ' (' + asked.join(', ') + ' would change it). ' +
      'Leave it as it is and go on without setup_page. Only when the user asked for exactly this change: call setup_page again with overwrite_own: true.';
  }

  function changePage(args, settings, info, look) {
    var T = window.WorksheetThemes;
    var own = !!(look && look.own);
    return Promise.resolve().then(function () {
      var id = resolveTheme(args.theme, info, settings, look);
      var theme = id === 'document' && look ? window.WorksheetOwnDesign.theme(look) : T.getTheme(id);
      var L = T.labels(args.lang || info.lang || 'de');
      var paper = PAPER[args.paper] || null;
      var landscape = args.orientation === 'landscape';
      var page = {};
      var pageW = info.pageWidthMm || 210;
      if (paper || args.orientation) {
        var size = paper || [Math.min(info.pageWidthMm || 210, info.pageHeightMm || 297), Math.max(info.pageWidthMm || 210, info.pageHeightMm || 297)];
        var w = landscape ? size[1] : size[0];
        var h = landscape ? size[0] : size[1];
        page.width = twips(w);
        page.height = twips(h);
        page.portrait = !landscape;
        pageW = w;
      }
      var marginMm = null;
      if (args.margins_cm != null) {
        marginMm = Math.min(40, Math.max(5, Number(args.margins_cm) * 10));
        var m = twips(marginMm);
        page.margins = { left: m, right: m, top: m, bottom: m };
      }
      if (args.columns) page.columns = Math.min(3, Math.max(1, Math.round(args.columns)));
      var textW = pageW - (marginMm != null ? 2 * marginMm : (info.pageWidthMm ? info.pageWidthMm - info.textWidthMm : 40));
      var small = { font: (theme.id !== 'document' && settings.font) || theme.font, size: theme.sizes.small || 9, color: theme.colors.muted };
      var tabs = [{ pos: twips(textW / 2), type: 'center' }, { pos: twips(textW), type: 'right' }];
      var req = { op: 'setup_page', page: page, theme: own ? null : args.theme || (info.theme ? null : theme.id), lang: args.lang || null };
      var logoPromise = args.logo && settings.logo ? loadImageSize(settings.logo) : Promise.resolve(null);
      return logoPromise.then(function (logoSize) {
        function threeParts(spec, withLogo) {
          var runs = [];
          if (withLogo && logoSize) {
            var hMm = 11;
            var wMm = Math.min(45, hMm * logoSize.w / logoSize.h);
            runs.push({ image: { dataUrl: settings.logo, wEmu: Math.round(wMm * EMU_PER_MM), hEmu: Math.round(hMm * EMU_PER_MM), alt: 'Logo' } });
            runs.push({ text: '  ' });
          }
          fieldRuns(spec.left, small).forEach(function (r) { runs.push(r); });
          if (spec.center || spec.right) { runs.push({ tab: true }); fieldRuns(spec.center, small).forEach(function (r) { runs.push(r); }); }
          if (spec.right) { runs.push({ tab: true }); fieldRuns(spec.right, small).forEach(function (r) { runs.push(r); }); }
          return runs;
        }
        if (args.header) {
          var hs = { left: args.header.left, center: args.header.center, right: args.header.right };
          if (args.header.school !== false && settings.school && !hs.left) hs.left = settings.school;
          req.header = [{ t: 'p', runs: threeParts(hs, args.logo), tabs: tabs, after: 0, borders: args.header.line === false ? undefined : { bottom: { size: 4, color: theme.colors.border || '#999999', space: 3 } } }];
        }
        if (args.footer || args.page_numbers) {
          var fs = args.footer ? { left: args.footer.left, center: args.footer.center, right: args.footer.right } : {};
          if (args.page_numbers && !/\{page\}/.test([fs.left, fs.center, fs.right].join(' '))) {
            var pn = L.page + ' {page} ' + L.of + ' {pages}';
            if (!fs.right) fs.right = pn; else if (!fs.center) fs.center = pn; else fs.left = pn;
          }
          req.footer = [{ t: 'p', runs: threeParts(fs, false), tabs: tabs, after: 0 }];
        }
        var mark = pageMark(req, look && look.mine);
        if (mark) req.mark = mark;
        return command('build', cmdBuild, { req: req }, true).then(function (r) {
          return r || { ok: false, error: 'no answer from the editor' };
        });
      });
    });
  }

  /** Fingerprints of the header and footer that are written now; what is not written keeps its old one. */
  function pageMark(req, mine) {
    if (!req.header && !req.footer) return null;
    var parts = String(mine || '- -').split(' ');
    ['header', 'footer'].forEach(function (k, i) {
      if (!req[k]) return;
      var runs = [].concat.apply([], req[k].map(function (p) { return p.runs; }));
      parts[i] = window.WorksheetOwnDesign.fingerprint(runs.map(function (r) { return r.pageNum || r.pagesCount ? '1' : r.text || ''; }).join(''), runs.some(function (r) { return !!r.image; }));
    });
    return parts.join(' ');
  }

  // --- preview -----------------------------------------------------------------
  function css(el, styles) { Object.keys(styles).forEach(function (k) { if (styles[k] != null) el.style[k] = styles[k]; }); }

  function borderCss(b) { return b ? Math.max(0.5, b.size / 8) + 'pt solid ' + (b.color || '#000') : 'none'; }

  function previewRuns(target, runs) {
    (runs || []).forEach(function (r) {
      if (r.br) { target.appendChild(document.createElement('br')); return; }
      if (r.tab) { var sp = document.createElement('span'); sp.style.display = 'inline-block'; sp.style.minWidth = '2em'; target.appendChild(sp); return; }
      if (r.pageNum || r.pagesCount) { target.appendChild(document.createTextNode('1')); return; }
      if (r.image) {
        if (!r.image.dataUrl) return;
        var img = document.createElement('img');
        img.src = r.image.dataUrl;
        img.alt = '';
        css(img, { width: (r.image.widthMm || r.image.wEmu / EMU_PER_MM) + 'mm', height: 'auto', verticalAlign: 'middle', display: 'inline' });
        target.appendChild(img);
        return;
      }
      var node = document.createElement('span');
      node.textContent = r.math ? r.math : r.text;
      css(node, {
        fontWeight: r.b ? 'bold' : null, fontStyle: r.i ? 'italic' : null, textDecoration: r.u ? 'underline' : null,
        color: r.color || null, fontSize: r.size ? r.size + 'pt' : null, fontFamily: r.font ? "'" + r.font + "', sans-serif" : null
      });
      if (r.math) { node.style.fontFamily = 'serif'; node.style.fontStyle = 'italic'; }
      target.appendChild(node);
    });
  }

  function previewElement(e, lists) {
    if (e.t === 'table') {
      var table = document.createElement('table');
      css(table, { width: '100%', borderCollapse: 'collapse', tableLayout: e.widths ? 'fixed' : null, margin: '0' });
      var b = e.borders || {};
      (e.rows || []).forEach(function (row) {
        var tr = document.createElement('tr');
        if (row.height) tr.style.height = (row.height / 1440 * 25.4) + 'mm';
        (row.cells || []).forEach(function (cl, ci) {
          var td = document.createElement('td');
          var cb = cl.borders || {};
          css(td, {
            background: cl.shd || null, verticalAlign: cl.valign === 'center' ? 'middle' : cl.valign || 'top',
            borderTop: borderCss('top' in cb ? cb.top : b.insideH !== undefined ? (b.insideH || b.top) : b.top),
            borderBottom: borderCss('bottom' in cb ? cb.bottom : b.insideH || b.bottom),
            borderLeft: borderCss('left' in cb ? cb.left : ci === 0 ? b.left : b.insideV),
            borderRight: borderCss('right' in cb ? cb.right : ci === row.cells.length - 1 ? b.right : b.insideV),
            padding: e.cellMargins ? ((e.cellMargins.top || 0) / 20) + 'pt ' + ((e.cellMargins.right || 0) / 20) + 'pt ' + ((e.cellMargins.bottom || 0) / 20) + 'pt ' + ((e.cellMargins.left || 0) / 20) + 'pt' : '2pt 4pt',
            width: e.widths && e.widths[ci] != null ? e.widths[ci] + '%' : null
          });
          (cl.content || []).forEach(function (sub) { td.appendChild(previewElement(sub, lists)); });
          tr.appendChild(td);
        });
        table.appendChild(tr);
      });
      return table;
    }
    var p = document.createElement('p');
    css(p, {
      margin: '0', textAlign: e.jc === 'both' ? 'justify' : e.jc || null,
      paddingTop: e.before ? (e.before / 20) + 'pt' : null, paddingBottom: e.after ? (e.after / 20) + 'pt' : null,
      paddingLeft: e.indLeft ? (e.indLeft / 1440 * 25.4) + 'mm' : null, background: e.shd || null,
      borderBottom: e.borders && e.borders.bottom ? borderCss(e.borders.bottom) : null,
      lineHeight: e.line && e.line.rule === 'auto' ? String(e.line.value * 1.2) : null,
      minHeight: e.line && e.line.rule === 'exact' ? (e.line.value / 1440 * 25.4) + 'mm' : '1em'
    });
    if (e.line && e.line.rule === 'exact') p.style.height = (e.line.value / 1440 * 25.4) + 'mm';
    if (e.numbering) {
      lists[e.numbering.ref] = (lists[e.numbering.ref] || 0) + 1;
      var n = lists[e.numbering.ref];
      var bullet = e.numbering.type === 'numbered' ? n + '.' : e.numbering.type === 'letters' ? String.fromCharCode(96 + n) + ')' : e.numbering.type === 'checkbox' ? '\u2610' : '\u2022';
      var bs = document.createElement('span');
      bs.textContent = bullet;
      css(bs, { display: 'inline-block', width: '1.6em', marginLeft: '0.6em' });
      p.appendChild(bs);
    }
    previewRuns(p, e.runs);
    if (e.pageBreak) {
      var pb = document.createElement('div');
      pb.className = 'page-break';
      pb.textContent = '— Seitenumbruch —';
      return pb;
    }
    return p;
  }

  /**
   * HTML preview of layout elements, scaled to the panel: the page text width is drawn at its real
   * size in mm and zoomed down (DOM built with textContent, no HTML from the model).
   */
  function renderPreview(elements, opts) {
    opts = opts || {};
    var root = document.createElement('div');
    root.className = 'blocks-preview';
    var page = document.createElement('div');
    page.className = 'page';
    var widthMm = opts.textWidthMm || 170;
    css(page, { width: widthMm + 'mm', fontFamily: "'Open Sans', 'DejaVu Sans', Arial, sans-serif", fontSize: '11pt', color: '#111' });
    var lists = {};
    (elements || []).forEach(function (e) { page.appendChild(previewElement(e, lists)); });
    root.appendChild(page);
    // zoom the page to the available width once it is in the DOM
    setTimeout(function () {
      var avail = root.clientWidth || 260;
      var px = widthMm / 25.4 * 96;
      page.style.zoom = String(Math.min(1, avail / px));
    }, 0);
    return root;
  }

  window.WorksheetDoc = {
    prepare: prepare,
    rasterize: rasterize,
    resolveTheme: resolveTheme,
    docInfo: docInfo,
    design: design,
    describeDesign: describeDesign,
    editBlocks: editBlocks,
    getElements: getElements,
    checkData: checkData,
    setupPage: setupPage,
    renderPreview: renderPreview,
    _commands: { build: cmdBuild, getElements: cmdGetElements, docInfo: cmdDocInfo, sample: cmdSample, frameSpace: cmdFrameSpace }
  };
})(window);
