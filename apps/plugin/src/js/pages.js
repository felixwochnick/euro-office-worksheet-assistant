/*
 * pages.js – pictures of the pages for AI programs (tool view_pages, MIT License).
 *
 *   WorksheetPages.view({ pages?: [2, 3] }) -> { ok, pages (of the document), shown, images: [{ page, mime, data }], note? }
 *
 * Euro-Office draws the pages with what its print preview uses (cmdPages runs in the editor and only sees Asc.scope);
 * these are internal functions, so a version without them gives an error instead of pictures. Word has nothing like it:
 * word-editor.js answers the same request with the PDF that Word exports, drawn by pdf-pages.js.
 */
(function (window) {
  'use strict';

  var MAX_PAGES = 3;
  var LONG_EDGE = 1414;     // pixels: an A4 page is 1000 wide, small print is still readable
  var QUALITY = 0.85;
  var MAX_CHARS = 700000;   // of all pictures together: AI programs refuse answers of more than about 1 MB
  /** [scale, quality] to try when the pictures are too large (many photos). */
  var SMALLER = [[1, 0.7], [1, 0.5], [0.8, 0.5], [0.65, 0.45], [0.5, 0.4]];

  /* eslint-disable no-undef */
  function cmdPages() {
    var req = Asc.scope.req;
    var doc = Api.GetDocument();
    var ld = doc.Document;
    var total = doc.GetPageCount(); // also finishes the layout
    var wanted = req.pages || [];
    if (!wanted.length) for (var n = 1; n <= Math.min(total, req.max); n++) wanted.push(n);
    var missing = wanted.filter(function (p) { return p > total; });
    if (missing.length) return { ok: false, error: 'The document has ' + total + (total === 1 ? ' page' : ' pages') + ', there is no page ' + missing[0] + '.' };
    var sheets = null;
    var draw = null;
    try {
      sheets = ld.GetDrawingDocument().m_arrPages;
      draw = AscCommon.CPrintPreview.prototype.checkGraphics;
    } catch (e) { /* another version of the editor */ }
    if (!sheets || !draw || !ld.SetupBeforeNativePrint || !ld.DrawPage || !ld.RestoreAfterNativePrint) {
      return { ok: false, error: 'This version of the editor cannot make pictures of the pages. Go on without them.' };
    }
    // Like on paper: without the dotted lines of tables and without paragraph marks.
    var api = (ld.GetApi && ld.GetApi()) || {};
    var view = api.isViewMode;
    var marks = api.ShowParaMarks;
    var images = [];
    try {
      api.isViewMode = true;
      api.ShowParaMarks = false;
      wanted.forEach(function (page) {
        var size = sheets[page - 1];
        var scale = req.longEdge / Math.max(size.width_mm, size.height_mm);
        var holder = { pageImage: null };
        var graphics = draw.call(holder, Math.round(size.width_mm * scale), Math.round(size.height_mm * scale), size.width_mm, size.height_mm);
        ld.SetupBeforeNativePrint({ drawPlaceHolders: false, drawFormHighlight: false, isPrint: true }, graphics);
        try { ld.DrawPage(page - 1, graphics); } finally { ld.RestoreAfterNativePrint(); }
        images.push({ page: page, src: holder.pageImage.toDataURL('image/jpeg', req.quality) });
      });
    } catch (e) {
      return { ok: false, error: 'The editor could not draw the pages (' + (e && e.message) + '). Go on without pictures.' };
    } finally {
      api.isViewMode = view;
      api.ShowParaMarks = marks;
    }
    return { ok: true, pages: total, images: images };
  }
  /* eslint-enable no-undef */

  function size(images) { return images.reduce(function (sum, im) { return sum + im.src.length; }, 0); }

  function load(src) {
    return new Promise(function (resolve, reject) {
      var img = new window.Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('A picture of a page could not be read.')); };
      img.src = src;
    });
  }

  /** The pictures, smaller if they are too large for one answer. */
  function fit(images) {
    if (size(images) <= MAX_CHARS) return Promise.resolve(images);
    return Promise.all(images.map(function (im) { return load(im.src); })).then(function (loaded) {
      var result = images;
      SMALLER.some(function (step) {
        result = loaded.map(function (img, i) {
          var canvas = window.document.createElement('canvas');
          canvas.width = Math.round(img.naturalWidth * step[0]);
          canvas.height = Math.round(img.naturalHeight * step[0]);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          return { page: images[i].page, src: canvas.toDataURL('image/jpeg', step[1]) };
        });
        return size(result) <= MAX_CHARS;
      });
      return result;
    });
  }

  function view(args) {
    var editor = window.MusicEditor;
    var req = { pages: args && args.pages ? args.pages : null, max: MAX_PAGES, longEdge: LONG_EDGE, quality: QUALITY };
    return (editor.run ? editor.run('pages', { req: req }) : editor.callCommand(cmdPages, { req: req }, false)).then(function (r) {
      if (!r) return { ok: false, error: 'The editor could not make pictures of the pages. Go on without them.' };
      if (!r.ok) return { ok: false, error: r.error };
      return fit(r.images).then(function (images) {
        var shown = images.map(function (im) { return im.page; });
        var last = shown[shown.length - 1];
        var result = {
          ok: true, pages: r.pages, shown: shown,
          images: images.map(function (im) {
            var parts = /^data:([^;,]+);base64,(.*)$/.exec(im.src);
            return { page: im.page, mime: parts[1], data: parts[2] };
          })
        };
        if (!req.pages && last < r.pages) result.note = 'These are the first ' + shown.length + ' of ' + r.pages + ' pages. Call view_pages with "pages" for the others.';
        return result;
      });
    });
  }

  window.WorksheetPages = { view: view };
})(window);
