/*
 * The panel in Microsoft Word: the same interface to the document as editor.js has for Euro-Office, on top of Office.js.
 *
 * Reading: Word hands out the document as XML (body.getOoxml), worksheet-docx-read.js turns it into the answers that the
 * agent, the MCP tools and the worksheet check expect. Writing: worksheet-docx.js writes the layout elements as Word's own
 * XML, which goes into an empty paragraph (insertOoxml). Word's commands work with paragraphs, the assistant with elements
 * (paragraph or table): WorksheetDocxRead.locate connects both and refuses when they do not fit together.
 *
 * Needs WordApi 1.3 (Word 2019 and later). Page setup and page numbers need newer versions; without them the assistant is
 * told what the user has to do by hand.
 */
(function (window) {
  'use strict';

  var Read = window.WorksheetDocxRead;
  var Docx = window.WorksheetDocx;

  var TIMEOUT_MS = 60000;
  var START_TIMEOUT_MS = 20000;
  var EMU_PER_POINT = 12700;
  var EMU_PER_MM = 36000;
  var MM_PER_POINT = 25.4 / 72;
  var MAX_PAGES = 30;
  var PROPERTIES = { theme: 'WorksheetTheme', lang: 'WorksheetLanguage' };

  // One action after another: they count paragraphs.
  var queue = Promise.resolve();

  function errorText(e) {
    if (!e) return 'unknown error';
    return (e.message || String(e)) + (e.code && String(e.message || '').indexOf(e.code) === -1 ? ' (' + e.code + ')' : '');
  }

  function word(task) {
    var result = queue.then(function () {
      return new Promise(function (resolve, reject) {
        var timer = setTimeout(function () { reject(new Error('Word did not answer in time – is a dialog open?')); }, TIMEOUT_MS);
        window.Word.run(task).then(function (r) { clearTimeout(timer); resolve(r); }, function (e) { clearTimeout(timer); reject(new Error(errorText(e))); });
      });
    });
    queue = result.then(function () {}, function () {});
    return result;
  }

  function supports(set, version) {
    try { return window.Office.context.requirements.isSetSupported(set, version); } catch (e) { return false; }
  }

  function base64(dataUrl) { return String(dataUrl || '').replace(/^data:[^,]*,/, ''); }

  // ---------------------------------------------------------------------------
  // Reading
  // ---------------------------------------------------------------------------
  /** { model, items (Word's paragraphs), places (first and last paragraph of every element, or null) } */
  function readDocument(ctx) {
    var body = ctx.document.body;
    var xml = body.getOoxml();
    var paragraphs = body.paragraphs;
    paragraphs.load('tableNestingLevel');
    return ctx.sync().then(function () {
      var model = Read.read(xml.value);
      var levels = paragraphs.items.map(function (p) { return p.tableNestingLevel; });
      var places = Read.locate(model, levels);
      if (!places && Read.isEmpty(model.elements[model.elements.length - 1])) {
        // The exported document may end with a paragraph that the real one does not have.
        var last = model.elements.pop();
        places = Read.locate(model, levels);
        if (!places) model.elements.push(last);
      }
      return { model: model, items: paragraphs.items, places: places };
    });
  }

  function readProperties(ctx) {
    var props = ctx.document.properties.customProperties;
    var found = {};
    Object.keys(PROPERTIES).forEach(function (k) { found[k] = props.getItemOrNullObject(PROPERTIES[k]); found[k].load('value'); });
    return ctx.sync().then(function () {
      var out = {};
      Object.keys(found).forEach(function (k) { out[k] = found[k].isNullObject ? null : String(found[k].value || '') || null; });
      return out;
    });
  }

  function saveProperties(ctx, req) {
    var props = ctx.document.properties.customProperties;
    Object.keys(PROPERTIES).forEach(function (k) { if (req[k]) props.add(PROPERTIES[k], String(req[k])); });
  }

  /**
   * Position of the cursor in Word's list of paragraphs (null in a header or text box), and whether a picture is selected.
   * A run of its own, because an error would also stop everything after it.
   */
  function readCursor() {
    return word(function (ctx) {
      var selection = ctx.document.getSelection();
      var before = ctx.document.body.getRange('Start').expandTo(selection.paragraphs.getLast().getRange('Whole')).paragraphs;
      before.load('tableNestingLevel');
      var picture = selection.inlinePictures.getFirstOrNullObject();
      picture.load('width');
      return ctx.sync().then(function () { return { paragraph: before.items.length - 1, picture: !picture.isNullObject }; });
    }).catch(function () { return { paragraph: null, picture: false }; });
  }

  function elementAt(doc, paragraph) {
    if (paragraph === null || !doc.places) return null;
    for (var i = 0; i < doc.places.length; i++) if (paragraph >= doc.places[i][0] && paragraph <= doc.places[i][1]) return i;
    return null;
  }

  function getOutline() {
    return readCursor().then(function (cursor) {
      return word(function (ctx) {
        return readDocument(ctx).then(function (doc) {
          return readProperties(ctx).then(function (props) {
            var at = elementAt(doc, cursor.paragraph);
            return Read.outline(doc.model, { cursor: at, selected: cursor.picture ? at : null, props: props });
          });
        });
      });
    });
  }

  function docInfo() {
    return word(function (ctx) {
      return readDocument(ctx).then(function (doc) {
        return readProperties(ctx).then(function (props) { return Read.docInfo(doc.model, props); });
      });
    });
  }

  /** Pages of the document, where this version of Word tells them: { pages, page(element) -> [first, last] }, else null. */
  function readPages() {
    if (!supports('WordApiDesktop', '1.2')) return Promise.resolve(null);
    return word(function (ctx) {
      var body = ctx.document.body;
      var pages = body.getRange('Whole').pages;
      pages.load('index');
      return ctx.sync().then(function () {
        var count = pages.items.length;
        if (!count) return null;
        if (count > MAX_PAGES) return { pages: count };
        var start = body.getRange('Start');
        var ends = pages.items.map(function (p) {
          var range = p.getRange();
          var until = start.expandTo(range.getRange('End')).paragraphs;
          var on = range.paragraphs;
          until.load('tableNestingLevel');
          on.load('tableNestingLevel');
          return { until: until, on: on };
        });
        return ctx.sync().then(function () {
          var last = ends.map(function (e) { return e.until.items.length - 1; });
          var first = ends.map(function (e, i) { return last[i] - e.on.items.length + 1; });
          return {
            pages: count,
            of: function (paragraph) {
              var from = 0;
              while (from < count - 1 && paragraph > last[from]) from++;
              var to = count - 1;
              while (to > from && paragraph < first[to]) to--;
              return [from + 1, to + 1];
            }
          };
        });
      });
    }).catch(function () { return null; });
  }

  function getElements(req) {
    return (req.check ? readPages() : Promise.resolve(null)).then(function (pages) {
      return word(function (ctx) {
        return readDocument(ctx).then(function (doc) {
          var layout = pages && {
            pages: pages.pages, last_page_fill: null,
            page: pages.of && doc.places && function (i) { return [pages.of(doc.places[i][0])[0], pages.of(doc.places[i][1])[1]]; }
          };
          return Read.elements(doc.model, req, layout);
        });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Writing
  // ---------------------------------------------------------------------------
  function tableOf(doc, element) {
    var place = doc.places[element];
    for (var i = place[0]; i <= place[1]; i++) if (doc.items[i].tableNestingLevel === 1) return doc.items[i].parentTable;
    return null;
  }

  function removeElement(doc, element) {
    var table = doc.model.elements[element].type === 'table' ? tableOf(doc, element) : null;
    if (table) table.delete();
    else for (var i = doc.places[element][1]; i >= doc.places[element][0]; i--) doc.items[i].delete();
  }

  /** An empty paragraph that becomes element number `at`. */
  function newParagraph(ctx, doc, at) {
    var els = doc.model.elements;
    var p;
    if (at > 0 && els[at - 1].type === 'paragraph') p = doc.items[doc.places[at - 1][0]].insertParagraph('', 'After');
    else if (at < els.length) p = (els[at].type === 'table' ? tableOf(doc, at) : doc.items[doc.places[at][0]]).insertParagraph('', 'Before');
    else p = ctx.document.body.insertParagraph('', 'End');
    p.styleBuiltIn = 'Normal'; // not the heading or list next to it
    return p;
  }

  /**
   * Write `built` as elements number at, at+1, … (drop: into the empty paragraph with that number). Resolves the document as
   * it is afterwards. Word may leave empty paragraphs next to what it inserted: they are found by counting and removed.
   */
  function insertAt(ctx, doc, built, at, drop, warnings) {
    var target = drop >= 0 ? doc.items[doc.places[drop][0]] : newParagraph(ctx, doc, at);
    var expected = doc.model.elements.length + built.parts.length - (drop >= 0 ? 1 : 0);
    target.insertOoxml(Docx.flatPackage(built, { trailing: true }), 'Replace');
    return ctx.sync().then(function () { return readDocument(ctx); }).then(function (now) {
      if (!now.places) { warnings.push('Word shows the document differently than expected: read it again before the next change.'); return now; }
      var surplus = now.model.elements.length - expected;
      if (surplus < 0) { now.joined = true; warnings.push('Word joined new paragraphs with existing ones: read the document again before the next change.'); return now; }
      if (!surplus) return now;
      var els = now.model.elements;
      var same = function (a, b) { return a === undefined || b === undefined ? a === b : Read.plain(a) === Read.plain(b); };
      if (!same(els[at - 1], doc.model.elements[at - 1]) || !same(els[at + built.parts.length + surplus], doc.model.elements[drop >= 0 ? at + 1 : at])) {
        warnings.push('The document was changed at the same time: read it again before the next change.');
        return now;
      }
      var remove = [];
      var i = at;
      while (els[i] && Read.isEmpty(els[i])) i++;
      for (var n = i - at - built.emptyStart; n > 0 && remove.length < surplus; n--) remove.push(at + remove.length);
      i = at + remove.length + built.parts.length;
      while (remove.length < surplus && els[i] && Read.isEmpty(els[i])) remove.push(i++);
      // Word keeps the last paragraph of a document.
      remove = remove.filter(function (n) { return n < els.length - 1; });
      if (!remove.length) return now;
      remove.reverse().forEach(function (n) { removeElement(now, n); });
      return ctx.sync().then(function () { return readDocument(ctx); });
    });
  }

  function isTable(e) { return !!e && e.type === 'table'; }

  /** before, after: the elements next to the new ones. Word joins two tables without a paragraph between them. */
  function writeElements(req, model, before, after) {
    var textWidth = Math.round(model.section.textWidthMm * 1440 / 25.4);
    var built = Docx.build(req.elements || [], { token: req.token, textWidth: textWidth });
    var parts = built.parts;
    if (parts.length) {
      if (before && /^<w:tbl>/.test(parts[0])) parts.unshift('<w:p/>');
      if (after && /^<w:tbl>/.test(parts[parts.length - 1])) parts.push('<w:p/>');
      built.body = parts.join('');
      built.emptyStart = 0;
      while (built.emptyStart < parts.length && !/<w:(t|tab|br|drawing|tbl)[ >\/]|<m:t[ >]/.test(parts[built.emptyStart])) built.emptyStart++;
    }
    return built;
  }

  function mathInfo(built) {
    var n = (built.body.match(/<m:oMath>/g) || []).length;
    return n ? { equations: n, converted: n } : null;
  }

  function needPlaces(doc) {
    if (!doc.places) throw new Error('the structure of this document could not be read reliably, nothing was changed');
  }

  function insertBlocks(req, cursor) {
    return word(function (ctx) {
      return readDocument(ctx).then(function (doc) {
        needPlaces(doc);
        var place = Read.place(doc.model, req.position, elementAt(doc, cursor.paragraph));
        if (place.error) return { ok: false, fatal: true, error: place.error };
        var els = doc.model.elements;
        var built = writeElements(req, doc.model, isTable(els[place.at - 1]), isTable(els[place.drop >= 0 ? place.at + 1 : place.at]));
        if (!built.parts.length) return { ok: false, fatal: true, error: 'no blocks' };
        var warnings = built.warnings;
        return insertAt(ctx, doc, built, place.at, place.drop, warnings).then(function () {
          saveProperties(ctx, req);
          return ctx.sync();
        }).then(function () {
          var n = built.parts.length;
          return { ok: true, op: 'insert', first_index: place.at, last_index: place.at + n - 1, count: n, math: mathInfo(built), warnings: warnings };
        });
      });
    });
  }

  function replaceBlocks(req) {
    return word(function (ctx) {
      return readDocument(ctx).then(function (doc) {
        needPlaces(doc);
        var count = doc.model.elements.length;
        var from = Number(req.from);
        var to = req.to == null ? from : Number(req.to);
        if (!(from >= 0 && to >= from && to < count)) return { ok: false, fatal: true, error: 'range ' + from + '..' + to + ' is out of range (0..' + (count - 1) + ')' };
        var els = doc.model.elements;
        var removed = [];
        for (var i = from; i <= to; i++) removed.push(Read.plain(els[i]).slice(0, 80));
        var built = null;
        if (req.op === 'replace') {
          // The new content comes after the old one first, so nothing is lost when Word refuses it.
          built = writeElements(req, doc.model, isTable(els[to]) || isTable(els[from - 1]), isTable(els[to + 1]));
          if (!built.parts.length) built = null;
        }
        var warnings = built ? built.warnings : [];
        // An empty paragraph that only kept the new table apart from the old one goes as well.
        var extra = built && built.parts[0] === '<w:p/>' && !isTable(els[from - 1]) ? 1 : 0;
        var n = built ? built.parts.length - extra : 0;
        return (built ? insertAt(ctx, doc, built, to + 1, -1, warnings) : Promise.resolve(doc)).then(function (now) {
          if (!now.places || now.joined) throw new Error('Word inserted the new content differently than expected, so the old content was not deleted. Read the document again and delete what is there twice');
          if (!built && isTable(els[from - 1]) && isTable(els[to + 1])) tableOf(doc, to + 1).insertParagraph('', 'Before').styleBuiltIn = 'Normal';
          // Not by their numbers in `now`: somebody may be typing further up. Word knows the paragraphs read at first.
          // Tables first: when the paragraph next to one goes before it, Word joins it with the table behind.
          var old = [];
          for (var d = from; d <= to; d++) old.push(d);
          old.filter(function (n) { return isTable(els[n]); }).forEach(function (n) { removeElement(doc, n); });
          old.filter(function (n) { return !isTable(els[n]); }).reverse().forEach(function (n) { removeElement(doc, n); });
          if (extra && Read.isEmpty(now.model.elements[to + 1])) removeElement(now, to + 1);
          if (built) saveProperties(ctx, req);
          return ctx.sync();
        }).then(function () {
          return { ok: true, op: req.op, first_index: n ? from : null, last_index: n ? from + n - 1 : null, count: n, removed: removed, math: built ? mathInfo(built) : null, warnings: warnings };
        });
      });
    });
  }

  // --- page, header and footer -------------------------------------------------
  function points(twips) { return twips / 20; }

  function setUpPages(sections, page) {
    sections.forEach(function (section) {
      var s = section.pageSetup;
      if (page.width && page.height) {
        s.orientation = page.portrait === false ? 'Landscape' : 'Portrait';
        s.pageWidth = points(page.width);
        s.pageHeight = points(page.height);
      }
      if (page.margins) ['left', 'right', 'top', 'bottom'].forEach(function (k) { s[k + 'Margin'] = points(page.margins[k]); });
      if (page.columns) s.textColumns.setCount(page.columns);
    });
  }

  function setupPage(req) {
    var page = req.page || {};
    var changed = [];
    var warnings = [];
    var wanted = [page.width ? 'size' : '', page.margins ? 'margins' : '', page.columns ? 'columns' : ''].filter(Boolean);

    function pages() {
      if (!wanted.length) return Promise.resolve();
      var note = 'This version of Word does not let the assistant change the page (' + wanted.join(', ') + '). Ask the user to set it in Word under "Layout" (German: "Layout" → "Seite einrichten").';
      if (!supports('WordApiDesktop', '1.3')) { warnings.push(note); return Promise.resolve(); }
      return word(function (ctx) {
        var sections = ctx.document.sections;
        sections.load('items');
        return ctx.sync().then(function () { setUpPages(sections.items, page); return ctx.sync(); });
      }).then(function () { changed = changed.concat(wanted); }, function (e) { warnings.push(note + ' [' + e.message + ']'); });
    }

    /** Header or footer of the first section; later sections take it over unless they have their own. */
    function margin(name, elements) {
      if (elements === undefined) return Promise.resolve();
      return word(function (ctx) {
        var section = ctx.document.sections.getFirst();
        var body = name === 'header' ? section.getHeader('Primary') : section.getFooter('Primary');
        if (!elements.length) { body.clear(); return ctx.sync(); }
        var built = Docx.build(elements, { token: name + Date.now().toString(36) });
        warnings = warnings.concat(built.warnings);
        body.insertOoxml(Docx.flatPackage(built, { trailing: 'small' }), 'Replace');
        var paragraphs = body.paragraphs;
        return ctx.sync().then(function () {
          paragraphs.load('text');
          return ctx.sync();
        }).then(function () {
          var items = paragraphs.items;
          for (var i = items.length - 1; i >= built.parts.length && !items[i].text; i--) items[i].delete();
          return ctx.sync();
        });
      }).then(function () { changed.push(name); }, function (e) { warnings.push(name + ': ' + e.message); });
    }

    return pages()
      .then(function () { return margin('header', req.header); })
      .then(function () { return margin('footer', req.footer); })
      .then(function () { return word(function (ctx) { saveProperties(ctx, req); return ctx.sync(); }); })
      .then(function () { return { ok: true, op: 'setup_page', changed: changed, warnings: warnings }; });
  }

  function build(req) {
    if (req.op === 'setup_page') return setupPage(req);
    if (req.op === 'insert') return readCursor().then(function (cursor) { return insertBlocks(req, cursor); });
    return replaceBlocks(req);
  }

  /** The commands of blocks.js. Errors come back as an answer, as from Euro-Office. */
  function run(name, scope) {
    var req = (scope && scope.req) || {};
    if (name === 'docInfo') return docInfo();
    if (name === 'getElements') return getElements(req);
    if (name === 'build') return build(req).catch(function (e) { return { ok: false, error: e.message, warnings: [] }; });
    return Promise.reject(new Error('unknown command ' + name));
  }

  // ---------------------------------------------------------------------------
  // Music staves
  // ---------------------------------------------------------------------------
  function insertImage(img) {
    var image = {
      dataUrl: img.dataUrl, kind: 'staff', alt: img.abc,
      wEmu: Math.round(img.widthMm * EMU_PER_MM), hEmu: Math.round(img.heightMm * EMU_PER_MM)
    };
    var position = img.position && typeof img.position === 'object' && img.position.type === 'cursor' ? 'cursor' : img.position;
    return build({ op: 'insert', position: position, token: 'staff' + Date.now().toString(36), elements: [{ t: 'p', runs: [{ image: image }] }] }).then(function (r) {
      if (!r.ok) return { ok: false, fatal: r.fatal, method: 'api', error: r.error, warnings: [] };
      return { ok: true, method: 'api', alt_text: 'api', index: r.first_index, warnings: [] };
    }, function (e) { return { ok: false, method: 'api', error: e.message, warnings: [] }; });
  }

  /** Put the new staff in place of an existing picture. */
  function swapPicture(old, img) {
    var pic = old.insertInlinePictureFromBase64(base64(img.dataUrl), 'Replace');
    pic.lockAspectRatio = false;
    pic.width = img.widthMm / MM_PER_POINT;
    pic.height = img.heightMm / MM_PER_POINT;
    pic.altTextTitle = 'ABC-Notation';
    pic.altTextDescription = img.abc;
  }

  function getSelectedStaff() {
    return word(function (ctx) {
      var picture = ctx.document.getSelection().inlinePictures.getFirstOrNullObject();
      picture.load('altTextDescription,width');
      return ctx.sync().then(function () {
        return picture.isNullObject ? { found: false } : { found: true, abc: picture.altTextDescription || null, width_mm: picture.width * MM_PER_POINT };
      });
    }).catch(function (e) { return { found: false, error: e.message }; });
  }

  function replaceSelected(img) {
    return word(function (ctx) {
      var picture = ctx.document.getSelection().inlinePictures.getFirstOrNullObject();
      picture.load('width');
      return ctx.sync().then(function () {
        if (picture.isNullObject) return { ok: false, fatal: true, error: 'no drawing selected' };
        swapPicture(picture, img);
        return ctx.sync().then(function () { return { ok: true, method: 'api', alt_text: 'api' }; });
      });
    }).catch(function (e) { return { ok: false, error: e.message }; });
  }

  function staffAt(doc, index) {
    var count = doc.model.elements.length;
    if (!(index >= 0 && index < count)) return { error: 'index ' + index + ' is out of range (0..' + (count - 1) + ')' };
    return Read.staffIn(doc.model.elements[index]) || { error: 'element ' + index + ' contains no staff (image with ABC alt text)' };
  }

  function getStaffAt(index) {
    return word(function (ctx) {
      return readDocument(ctx).then(function (doc) {
        var staff = staffAt(doc, index);
        if (staff.error) return { found: false, error: staff.error };
        return { found: true, drawing: staff.index, abc: staff.drawing.descr, width_mm: staff.drawing.wEmu ? staff.drawing.wEmu / EMU_PER_MM : null };
      });
    }).catch(function (e) { return { found: false, error: e.message }; });
  }

  function replaceStaffAt(index, drawing, img) {
    return word(function (ctx) {
      return readDocument(ctx).then(function (doc) {
        needPlaces(doc);
        var staff = staffAt(doc, index);
        if (staff.error) return { ok: false, fatal: true, error: staff.error };
        // Word lists the pictures that stand in the text, without floating ones.
        if (!staff.drawing.inline) return { ok: false, fatal: true, error: 'the staff floats over the text: ask the user to set its layout to "in line with text"' };
        var n = doc.model.elements[index].drawings.slice(0, staff.index).filter(function (d) { return d.inline; }).length;
        var pictures = doc.items[doc.places[index][0]].inlinePictures;
        pictures.load('width');
        return ctx.sync().then(function () {
          if (!pictures.items[n]) return { ok: false, error: 'the picture was not found' };
          swapPicture(pictures.items[n], img);
          return ctx.sync().then(function () { return { ok: true, method: 'api', index: index, alt_text: 'api' }; });
        });
      });
    }).catch(function (e) { return { ok: false, error: e.message }; });
  }

  window.MusicEditor = {
    run: run,
    getOutline: getOutline,
    insertImage: insertImage,
    getSelectedStaff: getSelectedStaff,
    replaceSelected: replaceSelected,
    getStaffAt: getStaffAt,
    replaceStaffAt: replaceStaffAt
  };

  // ---------------------------------------------------------------------------
  // Start: what the panel expects from the Euro-Office plugin interface
  // ---------------------------------------------------------------------------
  function documentTitle() {
    var url = '';
    try { url = String(window.Office.context.document.url || ''); } catch (e) {}
    var name = url.split(/[\\/]/).pop().split('?')[0];
    try { name = decodeURIComponent(name); } catch (e) {}
    return name || 'Word-Dokument';
  }

  var plugin = { info: {}, theme: null, executeCommand: function () {} };
  Object.defineProperty(plugin.info, 'documentTitle', { get: documentTitle });
  window.Asc = { plugin: plugin, scope: {} };

  /** Word's dark designs; the light ones differ too much between versions, there the panel keeps its own colours. */
  function darkTheme() {
    var o = null;
    try { o = window.Office.context.officeTheme; } catch (e) {}
    var m = o && /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(o.bodyBackgroundColor || '');
    if (!m || 0.3 * parseInt(m[1], 16) + 0.59 * parseInt(m[2], 16) + 0.11 * parseInt(m[3], 16) >= 110) return null;
    return {
      'background-normal': '#' + m[1] + m[2] + m[3], 'background-toolbar': o.controlBackgroundColor || '#404040',
      'text-normal': o.bodyForegroundColor || '#e8e8e8', 'text-secondary': '#b8b8b8', 'border-regular-control': '#6b6b6b', 'background-accent-button': '#4a7ab0'
    };
  }

  /** Instead of the panel: why it does not work here. */
  function refuse(reason) {
    var I18n = window.MusicI18n;
    I18n.setLanguage('auto');
    var box = document.createElement('div');
    box.className = 'view active';
    box.id = 'word-problem';
    box.setAttribute('data-reason', reason);
    var text = document.createElement('p');
    text.textContent = I18n.t('word.' + reason);
    box.appendChild(text);
    if (reason === 'offline') {
      var again = document.createElement('button');
      again.className = 'primary';
      again.textContent = I18n.t('signin.retry');
      again.addEventListener('click', function () { window.location.reload(); });
      box.appendChild(again);
    }
    Array.prototype.forEach.call(document.body.children, function (el) { el.classList.add('hidden'); });
    document.body.appendChild(box);
  }

  window.addEventListener('load', function () {
    if (!window.Office || !window.Office.onReady) { refuse('offline'); return; }
    var timer = setTimeout(function () { timer = null; refuse('offline'); }, START_TIMEOUT_MS);
    window.Office.onReady(function (info) {
      if (!timer) return;
      clearTimeout(timer);
      try { plugin.info.lang = window.Office.context.displayLanguage; } catch (e) {}
      if (!info || info.host !== 'Word') { refuse('outside'); return; }
      if (!supports('WordApi', '1.3')) { refuse('old'); return; }
      plugin.theme = darkTheme();
      document.documentElement.classList.add('word'); // panel.css hides what only Euro-Office has
      plugin.init();
    });
  });
})(window);
