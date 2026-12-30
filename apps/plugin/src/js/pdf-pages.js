/*
 * pdf-pages.js – pages of a PDF as pictures (MIT License). Only part of the panel for Microsoft Word (word.html).
 *
 *   WorksheetPdf.draw(bytes, { pages?: [2, 3], max, longEdge, quality }) -> { ok, pages, images: [{ page, src }] } | { ok: false, error }
 *
 * pdf.js (vendor/pdfjs) is loaded when it is needed for the first time.
 */
(function (window) {
  'use strict';

  var script = window.document.currentScript.src;
  var loading = null;

  function library() {
    if (!loading) {
      loading = import('../vendor/pdf.min.mjs').then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = new window.URL('../vendor/pdf.worker.min.mjs', script).href;
        return lib;
      });
      loading.catch(function () { loading = null; }); // offline for a moment: try again next time
    }
    return loading;
  }

  function drawPage(pdf, number, opts) {
    return pdf.getPage(number).then(function (page) {
      var full = page.getViewport({ scale: 1 });
      var viewport = page.getViewport({ scale: opts.longEdge / Math.max(full.width, full.height) });
      var canvas = window.document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      // "print": the other way waits for the next frame on the screen, which never comes while the panel is hidden
      return page.render({ canvas: canvas, viewport: viewport, intent: 'print', background: '#ffffff' }).promise.then(function () {
        var image = { page: number, src: canvas.toDataURL('image/jpeg', opts.quality) };
        canvas.width = canvas.height = 0; // Safari's engine keeps the memory otherwise
        return image;
      });
    });
  }

  function draw(bytes, opts) {
    return library().then(function (lib) {
      var task = lib.getDocument({ data: bytes, verbosity: 0 });
      function close(result) { return task.destroy().then(function () { return result; }, function () { return result; }); }
      return task.promise.then(function (pdf) {
        var total = pdf.numPages;
        var wanted = opts.pages || [];
        if (!wanted.length) for (var n = 1; n <= Math.min(total, opts.max); n++) wanted.push(n);
        var missing = wanted.filter(function (p) { return p > total; });
        if (missing.length) return { ok: false, error: 'The document has ' + total + (total === 1 ? ' page' : ' pages') + ', there is no page ' + missing[0] + '.' };
        return wanted.reduce(function (done, number) {
          return done.then(function (images) { return drawPage(pdf, number, opts).then(function (image) { return images.concat([image]); }); });
        }, Promise.resolve([])).then(function (images) { return { ok: true, pages: total, images: images }; });
      }).then(close, function (e) { return close(null).then(function () { throw e; }); });
    });
  }

  window.WorksheetPdf = { draw: draw };
})(window);
