/*
 * The frames of a teacher's template: a large cell or text box that is meant to hold the content of a sheet, often with a
 * line for name, date and subject above it.
 *
 *   WorksheetFrames.inside(command) -> a function for callCommand: the command, which can use `Frames` (see library)
 *
 * callCommand hands the source of a function to the editor, where nothing of the plugin exists. So the source of the library
 * goes in front of the command. Microsoft Word has no such commands: there frames are only recognised (worksheet-docx-read.js).
 */
(function (window) {
  'use strict';

  /* eslint-disable no-undef */
  /**
   * Runs inside the editor. A frame:
   *   { number (1, 2, … in document order), index (element of the document that holds it), el (that element), kind: 'cell' | 'shape',
   *     content (ApiDocumentContent, null for a shape without text), row, cell (positions in the table), api (ApiTableCell or ApiShape) }
   * Lengths in millimetres. What a version of the editor does not tell is null.
   */
  function library() {
    var doc = Api.GetDocument();
    var ld = doc.Document;
    var TWIPS = 1440 / 25.4;
    var EMU = 36000;
    var DISTANCE = { cell: 510 / TWIPS, shape: 5 }; // between border and content, when there are less than …
    var ENOUGH = 4;

    function attempt(fn, otherwise) { try { var v = fn(); return v === undefined ? otherwise : v; } catch (e) { return otherwise; } }
    function round(v) { return v === null ? null : Math.round(v * 10) / 10; }
    function typeOf(el) { return el && el.GetClassType ? el.GetClassType() : ''; }
    function textOf(el) { return attempt(function () { return String(el.GetText ? el.GetText() : ''); }, '').replace(/[\r\n\t]+$/, ''); }
    function drawingsOf(el) { return attempt(function () { return el.GetAllDrawingObjects() || []; }, []); }
    function inner(el) { return el.Paragraph || el.Table; }

    // --- what is in the document ---------------------------------------------------
    function page() {
      var s = doc.GetFinalSection();
      var m = attempt(function () { return s.Section.PageMargins; }, null) || { Left: 20, Right: 20, Top: 20, Bottom: 20 };
      var height = attempt(function () { return s.GetPageHeight() / TWIPS; }, 297);
      return { height: height, bottom: height - m.Bottom, textWidth: attempt(function () { return s.GetPageWidth() / TWIPS; }, 210) - m.Left - m.Right };
    }
    /** An empty paragraph (a line to write on is not empty). */
    function isBlankParagraph(el) {
      return typeOf(el) === 'paragraph' && !textOf(el).replace(/\s+/g, '') && !drawingsOf(el).length &&
        !attempt(function () { return el.Paragraph.Pr.Brd.Bottom.Value === 1; }, false);
    }
    function startsPage(el) { return !!attempt(function () { return el.Paragraph.Get_CompiledPr2(false).ParaPr.PageBreakBefore; }, false); }
    /** Page of the beginning and of the end of an element (counted from 0), null when unknown. */
    function firstPage(el) { return attempt(function () { return inner(el).GetAbsolutePage(0); }, null); }
    function lastPage(el) { return attempt(function () { return inner(el).GetAbsolutePage(inner(el).Pages.length - 1); }, null); }

    /** Height that was set for a row, 0 when there is none. */
    function fixedHeight(table, r) { return attempt(function () { var h = table.GetRow(r).Row.Get_Height(); return h.HRule === 1 ? 0 : h.Value; }, 0) || 0; }
    /** A row that is meant to stay large: by its height, or by empty paragraphs in the cell. A cell that is only large because of its text is not a frame. */
    function staysLarge(table, r, content) {
      return fixedHeight(table, r) >= page().height / 3 || elementsOf(content).filter(isBlankParagraph).length >= 5;
    }
    function rowHeight(table, r) {
      var shown = attempt(function () { var h = table.Table.RowsInfo[r].H; return Object.keys(h).reduce(function (sum, k) { return sum + h[k]; }, 0); }, 0);
      return Math.max(shown || 0, fixedHeight(table, r));
    }
    function setRowHeight(table, r, mm) {
      var row = table.GetRow(r);
      var h = Math.round(mm * TWIPS);
      attempt(function () {
        if (row.SetHeight.length !== 1) return row.SetHeight('atLeast', h);
        // Newer versions have a variant with one length in EMU before the one with a rule.
        return Object.getPrototypeOf(Object.getPrototypeOf(row)).SetHeight.call(row, 'atLeast', h);
      });
    }
    function bordersOf(cell) {
      var b = attempt(function () { return cell.Cell.Get_Borders(); }, null) || {};
      return ['Top', 'Left', 'Bottom', 'Right'].map(function (side) { return b[side]; }).filter(function (x) { return x && x.Value > 0; });
    }
    function cellWidth(cell) { return attempt(function () { return cell.Cell.Metrics.X_cell_end - cell.Cell.Metrics.X_cell_start; }, 0) || 0; }
    function isOurs(table) { return attempt(function () { return String(table.GetTableDescription() || ''); }, '').indexOf('WSBLOCK ') !== -1; }

    function isLarge(width, height) { var size = page(); return height >= size.height / 3 && width >= size.textWidth / 2; }
    function shapesOf(el) { return drawingsOf(el).filter(function (d) { return typeOf(d) === 'shape' && isLarge(d.GetWidth() / EMU, d.GetHeight() / EMU); }); }
    function list() {
      var found = [];
      function add(f) { f.number = found.length + 1; found.push(f); }
      for (var i = 0; i < doc.GetElementsCount(); i++) {
        var el = doc.GetElement(i);
        if (typeOf(el) === 'table' && !isOurs(el)) {
          for (var r = 0; r < el.GetRowsCount(); r++) {
            if (rowHeight(el, r) < page().height / 3) continue;
            for (var c = 0; c < el.GetRow(r).GetCellsCount(); c++) {
              var cell = el.GetRow(r).GetCell(c);
              if (isLarge(cellWidth(cell), rowHeight(el, r)) && bordersOf(cell).length >= 3 && staysLarge(el, r, cell.GetContent())) {
                add({ index: i, el: el, kind: 'cell', row: r, cell: c, api: cell, content: cell.GetContent() });
              }
            }
          }
        } else if (typeOf(el) === 'paragraph') {
          shapesOf(el).forEach(function (d, k) {
            var hasText = !!attempt(function () { return (d.Shape || d.Drawing).getDocContent(); }, null);
            var f = { index: i, el: el, kind: 'shape', drawing: k, api: d, content: hasText ? d.GetDocContent() : null };
            // Drawn behind the text of the document: that is where the content is.
            if (isBlank(f) && attempt(function () { return d.getParaDrawing().behindDoc; }, false)) return;
            add(f);
          });
        }
      }
      return found;
    }
    function elementsOf(content) {
      var out = [];
      for (var i = 0; content && i < content.GetElementsCount(); i++) out.push(content.GetElement(i));
      return out;
    }
    function isBlank(frame) { return elementsOf(frame.content).every(isBlankParagraph); }
    function textIn(frame) { return elementsOf(frame.content).map(textOf).join(' ').replace(/\s+/g, ' ').trim(); }
    /** A frame that only the empty paragraphs in it keep open. */
    function heldOpen(frame) { return frame.kind === 'cell' && fixedHeight(frame.el, frame.row) < page().height / 3; }
    /**
     * Number of elements up to the end of the content. Empty paragraphs after it are not content: they keep the frame open, or
     * somebody pressed Enter. Room that the assistant left (to draw in, below a table) is: its paragraphs have no distance after them.
     */
    function endOf(frame) {
      if (isBlank(frame)) return 0;
      var held = heldOpen(frame);
      var els = elementsOf(frame.content);
      while (isBlankParagraph(els[els.length - 1]) && (held || !leftFree(els[els.length - 1]))) els.pop();
      return els.length;
    }
    function leftFree(p) { return attempt(function () { return p.Paragraph.Pr.Spacing.After === 0; }, false); }
    /** Text of an element beside its frames. */
    function head(el) {
      if (typeOf(el) !== 'table') return textOf(el);
      var frames = list().filter(function (f) { return f.el.Table === el.Table; });
      var out = [];
      for (var r = 0; r < el.GetRowsCount(); r++) {
        for (var c = 0; c < el.GetRow(r).GetCellsCount(); c++) {
          if (frames.some(function (f) { return f.row === r && f.cell === c; })) continue;
          var text = elementsOf(el.GetRow(r).GetCell(c).GetContent()).map(textOf).join(' ').replace(/\s+/g, ' ').trim();
          if (text) out.push(text);
        }
      }
      return out.join(' | ');
    }

    /**
     * Room on the page below a table with frames, as it is while nothing is too much in them. null: nothing is, the pages
     * of the elements below tell what belongs to the sheet.
     */
    function roomBelow(el) {
      if (typeOf(el) !== 'table') return null;
      var tooMuch = false;
      var height = 0;
      for (var r = 0; r < el.GetRowsCount(); r++) {
        var fixed = fixedHeight(el, r);
        var shown = rowHeight(el, r);
        if (fixed >= page().height / 3 && shown > fixed + 1) { tooMuch = true; shown = fixed; }
        height += shown;
      }
      return tooMuch ? page().bottom - topOfRow(el, 0) - height : null;
    }
    function heightOf(el) {
      return attempt(function () { return inner(el).Pages.reduce(function (sum, _, n) { var b = inner(el).GetPageBounds(n); return sum + b.Bottom - b.Top; }, 0); }, Infinity);
    }
    /**
     * The elements of the sheet that a frame is on: { from, to, frames }. From the beginning of its page, with what the
     * teacher wrote below the frame on this page.
     */
    function sheetOf(frame) {
      var on = firstPage(frame.el);
      function here(n) { var el = doc.GetElement(n); return !!el && on !== null && firstPage(el) === on; }
      var room = roomBelow(frame.el);
      function below(n) {
        if (room === null) return here(n);
        if (doc.GetElement(n)) room -= heightOf(doc.GetElement(n));
        return !!doc.GetElement(n) && room > -1;
      }
      var from = frame.index;
      var to = frame.index;
      while (from > 0 && here(from - 1) && !startsPage(doc.GetElement(from)) && !startsPage(doc.GetElement(from - 1))) from--;
      for (var n = to + 1; below(n) && !startsPage(doc.GetElement(n)); n++) if (!isBlankParagraph(doc.GetElement(n))) to = n;
      return { from: from, to: to, frames: list().filter(function (f) { return f.index >= from && f.index <= to; }) };
    }
    /** Text of the sheet beside its frames: the line for name, date and subject. */
    function aside(frame) {
      var s = sheetOf(frame);
      var out = [];
      for (var i = s.from; i <= s.to; i++) out.push(head(doc.GetElement(i)));
      return out.filter(Boolean).join(' | ');
    }

    // --- space -------------------------------------------------------------------
    /** Distance between border and content; planned: as it will be when an empty frame is filled. */
    function distances(frame, planned) {
      var m = attempt(function () {
        if (frame.kind === 'shape') { var b = (frame.api.Shape || frame.api.Drawing).getBodyPr(); return [b.lIns, b.tIns, b.rIns, b.bIns]; }
        var c = frame.api.Cell.GetMargins();
        return [c.Left.W, c.Top.W, c.Right.W, c.Bottom.W];
      }, null) || [2, 0, 2, 0];
      m = m.map(function (v) { return typeof v === 'number' ? v : 0; });
      if (planned) {
        if (m[0] < ENOUGH) m[0] = DISTANCE[frame.kind];
        if (m[2] < ENOUGH) m[2] = DISTANCE[frame.kind];
        if (frame.kind === 'shape') { if (m[1] < ENOUGH) m[1] = DISTANCE.shape; if (m[3] < ENOUGH) m[3] = DISTANCE.shape; }
      }
      return m;
    }
    function shapeArea(frame) {
      var r = attempt(function () { return (frame.api.Shape || frame.api.Drawing).getTextRect(); }, null);
      return r && r.r > r.l && r.b > r.t ? { width: r.r - r.l, height: r.b - r.t } : { width: frame.api.GetWidth() / EMU, height: frame.api.GetHeight() / EMU };
    }
    /** Width for the content. empty: as in a copy of the sheet, where the frame is empty. */
    function widthOf(frame, empty) {
      var m = distances(frame, empty || isBlank(frame));
      return (frame.kind === 'shape' ? shapeArea(frame).width : cellWidth(frame.api)) - m[0] - m[2];
    }
    function heightFor(frame) {
      var m = distances(frame, isBlank(frame));
      return (frame.kind === 'shape' ? shapeArea(frame).height : heightToKeep(frame.el, frame.row)) - m[1] - m[3];
    }
    function top(frame) { return attempt(function () { return frame.content.Document.Y; }, 0) || 0; }
    /** Lower edge of an element in the frame, from the top of the content; Infinity on another page than the first one. */
    function bottomOf(frame, el) {
      return attempt(function () {
        var o = inner(el);
        var last = o.Pages.length - 1;
        if (o.GetAbsolutePage(last) !== frame.content.Document.GetAbsolutePage(0)) return Infinity;
        return o.GetPageBounds(last).Bottom - top(frame);
      }, null);
    }
    /** { widthMm, heightMm, usedMm, freeMm, tooMuchFrom (first element that does not fit, or null) }; freeMm < 0: too much. */
    function space(frame) {
      var res = { widthMm: round(widthOf(frame)), heightMm: round(heightFor(frame)), usedMm: 0, freeMm: null, tooMuchFrom: null };
      var end = endOf(frame);
      if (end) {
        var used = bottomOf(frame, frame.content.GetElement(end - 1));
        if (used === Infinity) used = attempt(function () { return frame.content.Document.GetSummaryHeight(); }, null);
        res.usedMm = round(used);
      }
      if (res.usedMm === null || !(res.heightMm > 0)) return res;
      res.freeMm = round(res.heightMm - res.usedMm);
      if (res.freeMm < -1) {
        for (var i = 0; i < end && res.tooMuchFrom === null; i++) if (bottomOf(frame, frame.content.GetElement(i)) > res.heightMm + 1) res.tooMuchFrom = i;
      }
      return res;
    }

    // --- where the user is, where to write -----------------------------------------
    /** { frame, index (element in the frame) } or null */
    function cursor(frames) {
      var found = null;
      (frames || list()).forEach(function (f) {
        if (found || !f.content) return;
        var content = f.content.Document;
        var here = f.kind === 'cell'
          ? attempt(function () { return ld.CurPos.ContentPos === f.index && f.el.Table.CurCell === f.api.Cell; }, false)
          : attempt(function () { return ld.DrawingObjects.getTargetDocContent() === content; }, false);
        if (here) found = { frame: f, index: attempt(function () { return content.CurPos.ContentPos; }, null) };
      });
      return found;
    }

    function norm(s) { return String(s || '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').replace(/[\s:.\-–—)]+$/, '').trim(); }
    function taskNumber(el) {
      var number = null;
      drawingsOf(el).forEach(function (d) {
        var text = attempt(function () { return d.GetDescription(); }, null) ||
          attempt(function () { return (d.getParaDrawing ? d.getParaDrawing() : d.Drawing.parent).docPr.descr; }, null) || '';
        var k = String(text).indexOf('WSTASK ');
        if (k !== -1 && number === null) number = attempt(function () { return String(JSON.parse(String(text).slice(k + 7)).number); }, null);
      });
      return number;
    }
    function isHeading(p) {
      return attempt(function () { return /^(heading|überschrift|title|titel)/i.test(p.GetStyle().GetName()); }, false) ||
        attempt(function () { var o = p.GetOutlineLvl(); return typeof o === 'number' && o >= 0 && o < 9; }, false);
    }
    /** The paragraph that fits a heading or "Aufgabe 2" best: { index, score } or null. */
    function find(content, heading) {
      var needle = norm(heading);
      var task = /^(?:aufgabe|task|übung|exercise|nr\.?)\s*(\S+)$/i.exec(needle);
      var best = null;
      elementsOf(content).forEach(function (el, i) {
        if (typeOf(el) !== 'paragraph') return;
        var text = norm(textOf(el));
        var number = task ? taskNumber(el) : null;
        var score = number !== null && norm(number) === norm(task[1]) ? 7
          : text && needle ? (text === needle ? 3 : text.indexOf(needle) === 0 ? 2 : text.indexOf(needle) !== -1 ? 1 : 0) : 0;
        if (score && score < 7 && isHeading(el)) score += 3;
        if (score && (!best || score > best.score)) best = { index: i, score: score };
      });
      return best;
    }

    function numbers(frames) { return frames.map(function (f) { return f.number; }).join(', '); }
    /**
     * Where to write: { frame (null: outside of frames), isNew (a sheet like that of `frame`, after it) } or { error }.
     * req: { op, frame: number | 'new' | undefined, after_frame, position }
     */
    function target(req) {
      var frames = list();
      var all = frames.length === 1 ? 'there is only frame 1' : 'there are frames 1 to ' + frames.length;
      var position = req.position;
      if (req.frame != null && req.frame !== 0) {
        if (!frames.length) return { error: 'This document has no frame. Call again without "frame".' };
        var number = req.frame === 'new' ? (req.after_frame == null ? frames.length : Number(req.after_frame)) : Number(req.frame);
        if (!frames[number - 1]) return { error: 'There is no frame ' + number + ', ' + all + '.' };
        return { frame: frames[number - 1], isNew: req.frame === 'new' };
      }
      if (req.frame === 0 || !frames.length) return { frame: null };
      if (req.op !== 'insert' || (position && position.after_paragraph_index != null)) {
        return { error: 'Nothing was changed: ' + all + ', and the elements in each of them are counted from 0. Pass frame: <number> for elements in a frame, or ' +
          'frame: 0 for the elements of the document that are outside of the frames.' };
      }
      if (position && position.after_heading) {
        if (find(doc, position.after_heading)) return { frame: null };
        var hits = frames.filter(function (f) { return find(f.content, position.after_heading); });
        if (hits.length === 1) return { frame: hits[0] };
        return { error: hits.length ? '"' + position.after_heading + '" is in the frames ' + numbers(hits) + '. Pass frame with the right one.' : 'No paragraph matching "' + position.after_heading + '" found' };
      }
      var here = position === 'cursor' || !position ? cursor(frames) : null;
      if (here) return { frame: here.frame };
      var blank = frames.filter(isBlank);
      if (frames.length === 1 && blank.length) return { frame: frames[0] };
      return { error: 'Nothing was inserted: the content of this document belongs into the frames of the teacher (' + all +
        (blank.length ? '; empty: ' + numbers(blank) : '') + '). Pass frame: <number> to write into one of them, or frame: "new" for another sheet with the ' +
        'same top line and an empty frame. frame: 0 writes outside of the frames, only when the user wants that.' };
    }

    // --- writing -------------------------------------------------------------------
    /** An empty paragraph that takes no room. */
    function makeTiny(p) {
      attempt(function () { p.SetSpacingBefore(0); p.SetSpacingAfter(0); p.SetSpacingLine(20, 'exact'); });
      attempt(function () { p.SetFontSize(2); });
      return p;
    }
    function removeAfter(content, count) {
      if (!count) { content.AddElement(0, Api.CreateParagraph()); count = 1; }
      for (var i = content.GetElementsCount() - 1; i >= count; i--) content.RemoveElement(i);
    }
    /** The height of a frame without the empty paragraphs that keep it open: its own, or what is seen, a little less so that it still fits on the page. */
    function heightToKeep(table, r) {
      var fixed = fixedHeight(table, r);
      if (fixed >= page().height / 3) return fixed;
      var top = topOfRow(table, r);
      return Math.min(rowHeight(table, r), top === null ? Infinity : page().bottom - top) - 1;
    }
    function topOfRow(table, r) { return attempt(function () { var y = table.Table.RowsInfo[r].Y; return y[Object.keys(y)[0]]; }, null); }
    function keepHeight(table, r, height) { if (fixedHeight(table, r) !== height) setRowHeight(table, r, height); }

    /**
     * Prepares a frame for writing and returns its content. Empty paragraphs at the end go when they have kept the frame open,
     * or when something is written in their place (atEnd).
     */
    function open(frame, atEnd) {
      var blank = isBlank(frame);
      var end = endOf(frame);
      var held = heldOpen(frame);
      var m = distances(frame, blank);
      if (frame.kind === 'shape') {
        frame.content = frame.api.GetDocContent();
        if (blank) {
          attempt(function () { frame.api.SetVerticalTextAlign('top'); });
          attempt(function () { frame.api.SetPaddings(m[0] * EMU, m[1] * EMU, m[2] * EMU, m[3] * EMU); });
        }
      } else {
        keepHeight(frame.el, frame.row, heightToKeep(frame.el, frame.row));
        if (blank) attempt(function () { frame.api.SetCellMarginLeft(Math.round(m[0] * TWIPS)); frame.api.SetCellMarginRight(Math.round(m[2] * TWIPS)); });
      }
      if (blank || held || atEnd) removeAfter(frame.content, end);
      return frame.content;
    }

    /** Another sheet after the one of the frame: a copy of it with empty frames. Returns its first frame. */
    function newSheet(like) {
      var sheet = sheetOf(like);
      var at = sheet.to + 1;
      var copies = [];
      for (var i = sheet.from; i <= sheet.to; i++) copies.push(doc.GetElement(i).Copy());
      sheet.frames.forEach(function (f) {
        var el = copies[f.index - sheet.from];
        if (f.kind === 'cell') {
          keepHeight(el, f.row, heightToKeep(f.el, f.row));
          empty(el.GetRow(f.row).GetCell(f.cell).GetContent());
        } else if (f.content) empty(shapesOf(el)[f.drawing].GetDocContent());
      });
      function empty(content) {
        var blanks = elementsOf(content).filter(isBlankParagraph);
        var kept = blanks.filter(function (p) { return !leftFree(p); })[0] || blanks[0];
        if (kept) { for (var k = content.GetElementsCount() - 1; k >= 0; k--) if (content.GetElement(k).Paragraph !== kept.Paragraph) content.RemoveElement(k); }
        else removeAfter(content, 0);
      }
      function pageBreak() { var p = makeTiny(Api.CreateParagraph()); p.SetPageBreakBefore(true); return p; }
      var next = doc.GetElement(at);
      if (next && !isBlankParagraph(next) && !startsPage(next)) copies.push(pageBreak());
      copies.unshift(pageBreak());
      copies.forEach(function (el, k) { doc.AddElement(at + k, el); });
      doc.GetPageCount(); // the layout of the new sheet
      return list().filter(function (f) { return f.index === at + 1 + sheet.frames[0].index - sheet.from; })[0];
    }

    /**
     * After writing: no empty page because of an empty paragraph below a frame that fills its page. Returns where the
     * content is now: { number, frames }. The space is measured later, see cmdFrameSpace in blocks.js.
     */
    function finish(frame) {
      var count = frame.content.GetElementsCount();
      if (typeOf(frame.content.GetElement(count - 1)) === 'table') frame.content.AddElement(count, makeTiny(Api.CreateParagraph())); // the file format asks for it
      doc.GetPageCount();
      var frames = list();
      frames.forEach(function (f) {
        var below = doc.GetElement(f.index + 1);
        if (below && isBlankParagraph(below) && !startsPage(below) && lastPage(below) > lastPage(f.el)) makeTiny(below);
      });
      doc.GetPageCount();
      var now = list().filter(function (f) { return f.index === frame.index && f.row === frame.row && f.cell === frame.cell && f.drawing === frame.drawing; })[0];
      return { number: now ? now.number : frame.number, frames: frames.length };
    }

    /** After deleting a sheet: the page break before it is not needed any more. at = where it was. */
    function closeGap(at) {
      function isBreak(el) { return !!el && isBlankParagraph(el) && startsPage(el); }
      var next = doc.GetElement(at);
      if (at === 0) { if (isBreak(next) && doc.GetElementsCount() > 1) doc.RemoveElement(0); return; }
      if (isBreak(doc.GetElement(at - 1)) && (!next || isBlankParagraph(next))) doc.RemoveElement(at - 1);
    }

    return {
      list: list, cursor: cursor, target: target, find: find, space: space, width: widthOf, isBlank: isBlank, end: endOf, text: textIn, head: head,
      sheetOf: sheetOf, aside: aside, open: open, newSheet: newSheet, finish: finish, closeGap: closeGap, borders: function (f) { return f.kind === 'cell' ? bordersOf(f.api) : []; }
    };
  }
  /* eslint-enable no-undef */

  function inside(command) {
    function run() { throw new Error('only runs inside the editor'); }
    run.toString = function () { return 'function () {\nvar Frames = (' + library + ')();\nreturn (' + command + ')();\n}'; };
    return run;
  }

  window.WorksheetFrames = { inside: inside };
})(window);
