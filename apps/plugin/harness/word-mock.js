/*
 * A simulated Microsoft Word for the tests: what the panel gets instead of Office.js (see e2e-word.mjs).
 *
 * It keeps a real document (WordprocessingML) and behaves like the documented Word, also where that is inconvenient:
 *   - nothing happens before context.sync(); reading a property that was not loaded is an error; after an error the rest
 *     of the batch is not done
 *   - insertOoxml leaves empty paragraphs behind (option surplus) and the last paragraph of the inserted content loses its
 *     formatting unless another one follows (office-js #2914)
 *   - the last paragraph of a document cannot be deleted, two tables without a paragraph between them become one
 *   - newer commands are errors unless the option "desktop" is on
 *   - with "Track Changes" on, deleted text stays in the document and is marked
 *   - nothing is answered while a dialog is open (WordMock.dialog)
 *
 * Options, set before the page loads: window.WORD_MOCK = { host, version, desktop, surplus: 'none' | 'one' | 'two' |
 * 'before', exportTail, tracking, language, theme, url, platform, pdf: the exported PDF (base64) }. The tests use
 * window.WordMock.
 */
(function (window) {
  'use strict';

  var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  var R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  var WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  var A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  var PKG = 'http://schemas.microsoft.com/office/2006/xmlPackage';
  var REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  var PREL = 'http://schemas.openxmlformats.org/package/2006/relationships';
  var TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  var EMU = 12700;

  var options = Object.assign({
    host: 'Word', version: 1.3, desktop: true, surplus: 'one', exportTail: false, tracking: 'Off', language: 'de-DE', theme: null,
    url: 'C:\\Users\\Test\\Documents\\Mein%20Arbeitsblatt.docx'
  }, window.WORD_MOCK || {});

  // ---------------------------------------------------------------------------
  // The document
  // ---------------------------------------------------------------------------
  var doc;     // { body, header, footer: XML elements, styles, numbering, rels: [{ id, type, target }], media: { name: base64 }, props }
  var cursor;  // { p: paragraph, picture: drawing or null }
  var added = new Set(); // elements that this page inserted: deleting them leaves no marks

  function parse(xml) {
    var d = new DOMParser().parseFromString(xml, 'text/xml');
    if (d.getElementsByTagName('parsererror').length) throw fail('InvalidArgument', 'XML: ' + d.documentElement.textContent.slice(0, 200));
    return d.documentElement;
  }
  function fail(code, message) { var e = new Error(message || code); e.code = code; e.name = 'RichApi.Error'; return e; }
  function kids(n) { return n ? Array.prototype.slice.call(n.children) : []; }
  function child(n, name) { return kids(n).filter(function (c) { return c.localName === name; })[0] || null; }
  function all(n, ns, name) { return Array.prototype.slice.call(n.getElementsByTagNameNS(ns, name)); }
  function make(name) { return doc.body.ownerDocument.createElementNS(W, 'w:' + name); }
  function up(n, name) { for (var p = n.parentNode; p && p.nodeType === 1; p = p.parentNode) if (p.localName === name) return p; return null; }
  function ensure(n, name) { var c = child(n, name); if (!c) { c = make(name); n.insertBefore(c, n.firstChild); } return c; }
  function set(n, name, value) { var c = child(n, name) || n.appendChild(make(name)); c.setAttributeNS(W, 'w:val', value); }

  function paragraphs(root) { return all(root, W, 'p').filter(function (p) { return !up(p, 'txbxContent'); }); }
  function depth(p) { var n = 0; for (var t = up(p, 'tbl'); t; t = up(t, 'tbl')) n++; return n; }
  function textOf(p) { return all(p, W, 't').map(function (t) { return t.textContent; }).join(''); }
  function rootOf(p) { return [doc.body, doc.header, doc.footer].filter(function (r) { return r.contains(p); })[0]; }
  function alive(p) { if (!p || !rootOf(p)) throw fail('ItemNotFound', 'The object no longer exists.'); return p; }

  /** parts: { header, footer (content), sect (in the section properties), styles }, all optional. */
  function open(paragraphsXml, parts) {
    parts = parts || {};
    var names = ' xmlns:w="' + W + '" xmlns:r="' + R + '"';
    var sect = '<w:sectPr>' + (parts.sect || '') + '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1134" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="708"/></w:sectPr>';
    doc = {
      body: child(parse('<w:document' + names + '><w:body>' + paragraphsXml + sect + '</w:body></w:document>'), 'body'),
      header: parse('<w:hdr' + names + '>' + (parts.header || '<w:p/>') + '</w:hdr>'), footer: parse('<w:ftr' + names + '>' + (parts.footer || '<w:p/>') + '</w:ftr>'),
      styles: parse('<w:styles xmlns:w="' + W + '"><w:style w:type="paragraph" w:default="1" w:styleId="Standard"><w:name w:val="Normal"/></w:style>' +
        '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Standard"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style>' + (parts.styles || '') + '</w:styles>'),
      numbering: parse('<w:numbering xmlns:w="' + W + '"/>'), rels: [], media: {}, props: {}
    };
    cursor = { p: paragraphs(doc.body)[0], picture: null };
  }

  /** What Word does by itself after every change. */
  function tidy() {
    all(doc.body, W, 'tbl').forEach(function (t) {
      while (t.parentNode && t.nextElementSibling && t.nextElementSibling.localName === 'tbl') {
        kids(t.nextElementSibling).filter(function (r) { return r.localName === 'tr'; }).forEach(function (r) { t.appendChild(r); });
        t.nextElementSibling.remove();
      }
    });
    var last = child(doc.body, 'sectPr').previousElementSibling;
    if (!last || last.localName !== 'p') doc.body.insertBefore(make('p'), child(doc.body, 'sectPr'));
    all(doc.body, W, 'tc').forEach(function (c) { var l = c.lastElementChild; if (!l || l.localName !== 'p') c.appendChild(make('p')); });
    if (!rootOf(cursor.p)) cursor = { p: paragraphs(doc.body).pop(), picture: null };
  }

  function serialize(node) { return new XMLSerializer().serializeToString(node); }
  function relsXml(list) {
    return '<Relationships xmlns="' + PREL + '">' + list.map(function (r) { return '<Relationship Id="' + r.id + '" Type="' + REL + r.type + '" Target="' + r.target + '"/>'; }).join('') + '</Relationships>';
  }
  function documentXml(tail) {
    var d = doc.body.parentNode.cloneNode(true);
    var sect = child(child(d, 'body'), 'sectPr');
    ['footer', 'header'].forEach(function (k) {
      var ref = d.ownerDocument.createElementNS(W, 'w:' + k + 'Reference');
      ref.setAttributeNS(W, 'w:type', 'default');
      ref.setAttributeNS(R, 'r:id', 'rId_' + k);
      sect.insertBefore(ref, sect.firstChild);
    });
    if (tail) sect.parentNode.insertBefore(d.ownerDocument.createElementNS(W, 'w:p'), sect);
    return serialize(d);
  }
  function documentRels() {
    return doc.rels.concat(['styles', 'numbering', 'header', 'footer'].map(function (k) { return { id: 'rId_' + k, type: k, target: k + (k === 'header' || k === 'footer' ? '1' : '') + '.xml' }; }));
  }

  /** margin: the header or footer, whose content Word delivers as the body of a document. */
  function getOoxml(margin) {
    function content() {
      if (margin && options.unreadable) throw fail('GeneralException');
      return margin ? '<w:document xmlns:w="' + W + '"><w:body>' + kids(margin).map(serialize).join('') + '</w:body></w:document>' : documentXml(options.exportTail);
    }
    function part(name, type, xml) { return '<pkg:part pkg:name="' + name + '" pkg:contentType="' + type + '"><pkg:xmlData>' + xml + '</pkg:xmlData></pkg:part>'; }
    var rel = 'application/vnd.openxmlformats-package.relationships+xml';
    return '<?xml version="1.0" standalone="yes"?><?mso-application progid="Word.Document"?><pkg:package xmlns:pkg="' + PKG + '">' +
      part('/_rels/.rels', rel, relsXml([{ id: 'rId1', type: 'officeDocument', target: 'word/document.xml' }])) +
      part('/word/_rels/document.xml.rels', rel, relsXml(documentRels())) + part('/word/document.xml', TYPE + 'document.main+xml', content()) +
      Object.keys(doc.media).map(function (n) { return '<pkg:part pkg:name="/word/' + n + '" pkg:contentType="image/png" pkg:compression="store"><pkg:binaryData>' + doc.media[n] + '</pkg:binaryData></pkg:part>'; }).join('') +
      part('/word/styles.xml', TYPE + 'styles+xml', serialize(doc.styles)) + part('/word/numbering.xml', TYPE + 'numbering+xml', serialize(doc.numbering)) + '</pkg:package>';
  }

  /** The document as the files of a .docx: { path: text or { base64 } }. */
  function files() {
    var decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    var out = {
      '[Content_Types].xml': decl + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>' +
        '<Override PartName="/word/document.xml" ContentType="' + TYPE + 'document.main+xml"/>' + ['styles', 'numbering', 'header', 'footer'].map(function (k) { return '<Override PartName="/word/' + (k === 'header' || k === 'footer' ? k + '1' : k) + '.xml" ContentType="' + TYPE + k + '+xml"/>'; }).join('') + '</Types>',
      '_rels/.rels': decl + relsXml([{ id: 'rId1', type: 'officeDocument', target: 'word/document.xml' }]),
      'word/document.xml': decl + documentXml(false), 'word/_rels/document.xml.rels': decl + relsXml(documentRels()),
      'word/styles.xml': decl + serialize(doc.styles), 'word/numbering.xml': decl + serialize(doc.numbering),
      'word/header1.xml': decl + serialize(doc.header), 'word/footer1.xml': decl + serialize(doc.footer)
    };
    ['header', 'footer'].forEach(function (k) { out['word/_rels/' + k + '1.xml.rels'] = decl + relsXml(doc.rels); });
    Object.keys(doc.media).forEach(function (n) { out['word/' + n] = { base64: doc.media[n] }; });
    return out;
  }

  /** Content of a package with its pictures, lists and styles taken over into this document. */
  function take(xml) {
    var parts = {};
    kids(parse(xml)).forEach(function (p) {
      var bin = child(p, 'binaryData');
      parts[p.getAttributeNS(PKG, 'name')] = bin ? bin.textContent : child(p, 'xmlData').firstElementChild;
    });
    var body = child(parts['/word/document.xml'], 'body');
    var ids = {};
    kids(parts['/word/_rels/document.xml.rels']).forEach(function (r) {
      if (!/\/image$/.test(r.getAttribute('Type'))) return;
      var data = parts['/word/' + r.getAttribute('Target')];
      if (!data) throw fail('InvalidArgument', 'picture missing: ' + r.getAttribute('Target'));
      var n = doc.rels.length + 1;
      var target = 'media/picture' + n + r.getAttribute('Target').replace(/^.*(\.\w+)$/, '$1');
      doc.media[target] = data;
      doc.rels.push({ id: 'rIdPic' + n, type: 'image', target: target });
      ids[r.getAttribute('Id')] = 'rIdPic' + n;
    });
    all(body, A, 'blip').forEach(function (b) {
      var id = ids[b.getAttributeNS(R, 'embed')];
      if (!id) throw fail('InvalidArgument', 'unknown picture ' + b.getAttributeNS(R, 'embed'));
      b.setAttributeNS(R, 'r:embed', id);
    });
    var known = {};
    kids(doc.styles).forEach(function (s) { known[child(s, 'name') ? child(s, 'name').getAttributeNS(W, 'val').toLowerCase() : ''] = 1; });
    kids(parts['/word/styles.xml']).forEach(function (s) {
      if (s.localName === 'style' && !known[child(s, 'name').getAttributeNS(W, 'val').toLowerCase()]) doc.styles.appendChild(doc.styles.ownerDocument.importNode(s, true));
    });
    takeLists(parts['/word/numbering.xml'], body);
    return kids(body).filter(function (n) { return n.localName !== 'sectPr'; }).map(function (n) { return doc.body.ownerDocument.importNode(n, true); });
  }
  /** Lists get new numbers; a list with the same nsid is the same list (it goes on counting). */
  function takeLists(numbering, body) {
    if (!numbering) return;
    function val(n, name) { return child(n, name).getAttributeNS(W, 'val'); }
    var own = kids(doc.numbering).filter(function (a) { return a.localName === 'abstractNum'; });
    var map = {};
    var next = own.length + 1;
    kids(numbering).forEach(function (n) {
      if (n.localName !== 'abstractNum') return;
      var same = own.filter(function (o) { return val(o, 'nsid') === val(n, 'nsid'); })[0];
      var id = same ? same.getAttributeNS(W, 'abstractNumId') : String(next++);
      map[n.getAttributeNS(W, 'abstractNumId')] = id;
      if (same) return;
      var copy = doc.numbering.ownerDocument.importNode(n, true);
      copy.setAttributeNS(W, 'w:abstractNumId', id);
      doc.numbering.insertBefore(copy, child(doc.numbering, 'num'));
      var num = doc.numbering.ownerDocument.createElementNS(W, 'w:num');
      num.setAttributeNS(W, 'w:numId', id);
      var ref = doc.numbering.ownerDocument.createElementNS(W, 'w:abstractNumId');
      ref.setAttributeNS(W, 'w:val', id);
      num.appendChild(ref);
      doc.numbering.appendChild(num);
    });
    var nums = {};
    kids(numbering).forEach(function (n) { if (n.localName === 'num') nums[n.getAttributeNS(W, 'numId')] = map[val(n, 'abstractNumId')]; });
    all(body, W, 'numId').forEach(function (n) { n.setAttributeNS(W, 'w:val', nums[n.getAttributeNS(W, 'val')]); });
  }

  function insertNodes(xml, target, surplus) {
    var nodes = take(xml);
    var last = nodes[nodes.length - 1];
    var trailing = last && last.localName === 'p' && nodes.length > 1 && !textOf(last) && !all(last, W, 'drawing').length;
    if (last && !trailing && last.localName === 'p' && child(last, 'pPr')) child(last, 'pPr').remove(); // office-js #2914
    if (trailing && surplus !== 'two') nodes.pop();
    kids(target).forEach(function (n) { if (n.localName !== 'pPr') n.remove(); }); // "Replace"
    nodes.forEach(function (n) { added.add(n); });
    nodes.forEach(function (n) { target.parentNode.insertBefore(n, surplus === 'before' ? child(doc.body, 'sectPr') : target); });
    if (surplus === 'before') { var at = target; nodes.forEach(function (n) { at.after(n); at = n; }); }
    if (surplus === 'none') removeParagraph(target);
  }

  /** "Track Changes": the paragraph stays, marked as deleted. */
  function strike(p) {
    kids(p).forEach(function (n) {
      if (n.localName === 'pPr') return;
      var d = make('del');
      p.replaceChild(d, n);
      d.appendChild(n);
    });
    ensure(ensure(ensure(p, 'pPr'), 'rPr'), 'del');
  }
  function removeTable(t) {
    if (options.tracking === 'Off' || added.has(t)) { t.remove(); return; }
    all(t, W, 'tr').forEach(function (r) { ensure(ensure(r, 'trPr'), 'del'); });
    paragraphs(t).forEach(strike);
  }
  function removeParagraph(p) {
    alive(p);
    if (options.tracking !== 'Off' && !added.has(p)) { strike(p); return; }
    var root = rootOf(p);
    var cell = up(p, 'tc');
    var own = p.parentNode === root || p.parentNode.localName === 'sdtContent' ? root : p.parentNode;
    var siblings = kids(own).filter(function (n) { return n.localName !== 'sectPr'; });
    var last = siblings[siblings.length - 1] === p;
    // The end of a document, a cell or a header stays.
    if (last && (cell || root === doc.body || siblings.length === 1)) { kids(p).forEach(function (n) { if (n.localName !== 'pPr') n.remove(); }); return; }
    if (cursor.p === p) { var list = paragraphs(root); cursor = { p: list[list.indexOf(p) + 1] || list[list.indexOf(p) - 1], picture: null }; }
    p.remove();
  }
  function insertNear(n, where) { var p = make('p'); added.add(p); if (where === 'Before') n.before(p); else n.after(p); return p; }

  // ---------------------------------------------------------------------------
  // The objects of Office.js
  // ---------------------------------------------------------------------------
  /** type: { props: { name: { get, set } }, methods: { name: fn(value, args…) -> undefined | [type, resolve] } } */
  function Item(ctx, type, resolve, orNull) {
    var self = this;
    var loaded = {};
    var state = { value: undefined, missing: false };
    self._value = function () { if (state.missing) throw fail('ItemNotFound', 'The object does not exist.'); return state.value; };
    ctx._ops.push(function () {
      state.value = resolve();
      if (state.value === null || state.value === undefined) {
        if (!orNull) throw fail('ItemNotFound', 'The requested item does not exist.');
        state.missing = true;
      }
    });
    Object.defineProperty(self, 'isNullObject', { get: function () { if (!loaded._any) throw fail('PropertyNotLoaded', 'isNullObject was read before sync'); return state.missing; } });
    self.load = function (names) {
      String(names).split(/\s*,\s*/).forEach(function (n) { if (!type.props[n]) throw fail('InvalidArgument', 'unknown property ' + n); });
      ctx._ops.push(function () {
        loaded._any = true;
        if (!state.missing) String(names).split(/\s*,\s*/).forEach(function (n) { loaded[n] = { value: type.props[n].get(state.value) }; });
      });
      return self;
    };
    Object.keys(type.props).forEach(function (n) {
      Object.defineProperty(self, n, {
        get: function () { if (!loaded[n]) throw fail('PropertyNotLoaded', 'The property "' + n + '" is not available: load it and sync first.'); return loaded[n].value; },
        set: function (v) {
          if (!type.props[n].set) throw fail('GeneralException', n + ' is read-only');
          ctx._ops.push(function () { type.props[n].set(self._value(), v); });
        }
      });
    });
    addMethods(ctx, self, type, self._value);
  }
  function addMethods(ctx, self, type, value) {
    Object.keys(type.links || {}).forEach(function (n) {
      Object.defineProperty(self, n, { get: function () {
        var l = type.links[n];
        if (l.newer && !options.desktop) throw fail('ApiNotFound', n + ' is not available in this version');
        return l.list ? new List(ctx, l.type(), function () { return l.get(value()); }) : new Item(ctx, l.type(), function () { return l.get(value()); }, false);
      } });
    });
    Object.keys(type.methods || {}).forEach(function (n) {
      self[n] = function () {
        var args = arguments;
        var m = type.methods[n];
        function call() { return m.run.apply(null, [value()].concat(Array.prototype.slice.call(args).map(function (a) { return a instanceof Item ? a._value() : a; }))); }
        if (!m.type) { ctx._ops.push(call); return undefined; }
        if (m.result) { var r = {}; ctx._ops.push(function () { r.value = call(); }); return r; }
        return new Item(ctx, m.type(), call, !!m.orNull);
      };
    });
  }
  function List(ctx, type, get) {
    var self = this;
    var items = null;
    Object.defineProperty(self, 'items', { get: function () { if (!items) throw fail('PropertyNotLoaded', 'items: load it and sync first.'); return items; } });
    self.load = function (names) {
      ctx._ops.push(function () {
        var made = get().map(function (v) {
          var before = ctx._ops;
          ctx._ops = [];
          var item = new Item(ctx, type, function () { return v; }, false);
          if (names !== 'items') item.load(names);
          ctx._ops.forEach(function (op) { op(); });
          ctx._ops = before;
          return item;
        });
        items = made;
      });
      return self;
    };
    self.getFirst = function () { return new Item(ctx, type, function () { return get()[0]; }, false); };
    self.getLast = function () { return new Item(ctx, type, function () { return get().slice(-1)[0]; }, false); };
    self.getFirstOrNullObject = function () { return new Item(ctx, type, function () { return get()[0]; }, true); };
  }

  function drawings(p) { return all(p, WP, 'inline'); }
  function docPr(i) { return all(i, WP, 'docPr')[0]; }
  function size(name) {
    return {
      get: function (i) { return Number(all(i, WP, 'extent')[0].getAttribute(name)) / EMU; },
      set: function (i, v) {
        var lock = all(i, A, 'graphicFrameLocks')[0];
        var ext = all(i, WP, 'extent')[0];
        var other = name === 'cx' ? 'cy' : 'cx';
        if (lock && lock.getAttribute('noChangeAspect') === '1') ext.setAttribute(other, Math.round(Number(ext.getAttribute(other)) * v * EMU / Number(ext.getAttribute(name))));
        ext.setAttribute(name, Math.round(v * EMU));
      }
    };
  }
  function text(attr) { return { get: function (i) { return docPr(i).getAttribute(attr) || ''; }, set: function (i, v) { docPr(i).setAttribute(attr, v); } }; }

  // A range = { from, to }: whole paragraphs are enough for the panel.
  function between(r) {
    var root = rootOf(alive(r.from));
    if (root !== rootOf(alive(r.to))) throw fail('InvalidArgument', 'The ranges are in different parts of the document.');
    var list = paragraphs(root);
    return list.slice(list.indexOf(r.from), list.indexOf(r.to) + 1);
  }
  function range(list) { return { from: list[0], to: list[list.length - 1] }; }
  function pages() {
    var out = [[]];
    paragraphs(doc.body).forEach(function (p) {
      out[out.length - 1].push(p);
      if (all(p, W, 'br').some(function (b) { return b.getAttributeNS(W, 'type') === 'page'; })) out.push([]);
    });
    return out.filter(function (p) { return p.length; }).map(function (list, i) { return { index: i + 1, list: list }; });
  }

  var T = {};
  function t(name) { return function () { return T[name]; }; }
  T.picture = {
    props: {
      width: size('cx'), height: size('cy'), altTextDescription: text('descr'), altTextTitle: text('title'),
      lockAspectRatio: { get: function () { return true; }, set: function (i, v) { all(i, A, 'graphicFrameLocks')[0].setAttribute('noChangeAspect', v ? '1' : '0'); } }
    },
    methods: {
      insertInlinePictureFromBase64: { type: t('picture'), run: function (i, data, where) {
        if (where !== 'Replace' || /^data:/.test(data)) throw fail('InvalidArgument');
        var copy = i.cloneNode(true); // the size comes from the picture, the texts are gone
        docPr(copy).removeAttribute('descr');
        docPr(copy).removeAttribute('title');
        var n = doc.rels.length + 1;
        doc.media['media/picture' + n + '.png'] = data;
        doc.rels.push({ id: 'rIdPic' + n, type: 'image', target: 'media/picture' + n + '.png' });
        all(copy, A, 'blip')[0].setAttributeNS(R, 'r:embed', 'rIdPic' + n);
        i.replaceWith(copy);
        if (cursor.picture === i) cursor.picture = copy;
        return copy;
      } }
    }
  };
  T.table = {
    props: {},
    methods: {
      delete: { run: removeTable },
      insertParagraph: { type: t('paragraph'), run: function (n, s, where) { return insertNear(n, where); } }
    }
  };
  T.contentControl = {
    props: {},
    methods: { insertParagraph: { type: t('paragraph'), run: function (n, s, where) { if (where !== 'Before' && where !== 'After') throw fail('NotImplemented'); return insertNear(n, where); } } }
  };
  T.paragraph = {
    props: {
      text: { get: textOf }, tableNestingLevel: { get: depth },
      styleBuiltIn: { get: function () { return ''; }, set: function (p, v) { if (v !== 'Normal') throw fail('InvalidArgument'); var pr = child(alive(p), 'pPr'); var s = pr && child(pr, 'pStyle'); if (s) s.remove(); } }
    },
    links: {
      parentTable: { type: t('table'), get: function (p) { return up(alive(p), 'tbl'); } },
      parentContentControl: { type: t('contentControl'), get: function (p) { return up(alive(p), 'sdt'); } },
      inlinePictures: { type: t('picture'), list: true, get: function (p) { return drawings(alive(p)); } }
    },
    methods: {
      delete: { run: removeParagraph },
      select: { run: function (p, mode) { if (mode !== 'End') throw fail('NotImplemented'); cursor = { p: alive(p), picture: null }; } },
      getRange: { type: t('range'), run: function (p) { return { from: p, to: p }; } },
      insertParagraph: { type: t('paragraph'), run: function (p, s, where) {
        var n = insertNear(alive(p), where);
        if (child(p, 'pPr')) { n.appendChild(child(p, 'pPr').cloneNode(true)); ['sectPr', 'rPr'].forEach(function (k) { var c = child(n.firstChild, k); if (c) c.remove(); }); }
        return n;
      } },
      insertOoxml: { type: t('range'), run: function (p, xml, where) {
        if (where !== 'Replace') throw fail('InvalidArgument');
        var before = alive(p).previousElementSibling;
        insertNodes(xml, p, options.surplus);
        var first = before ? before.nextElementSibling : paragraphs(doc.body)[0];
        return range(first.localName === 'p' ? [first] : paragraphs(first));
      } }
    }
  };
  T.page = { props: { index: { get: function (p) { return p.index; } } }, methods: { getRange: { type: t('range'), run: function (p) { return range(p.list); } } } };
  T.range = {
    props: {},
    links: {
      paragraphs: { type: t('paragraph'), list: true, get: between }, pages: { type: t('page'), list: true, newer: true, get: pages },
      inlinePictures: { type: t('picture'), list: true, get: function (r) { return r.picture ? [r.picture] : r.selection ? [] : [].concat.apply([], between(r).map(drawings)); } }
    },
    methods: {
      getRange: { type: t('range'), run: function (r, where) { return where === 'Start' ? { from: r.from, to: r.from } : where === 'End' ? { from: r.to, to: r.to } : r; } },
      expandTo: { type: t('range'), run: function (r, other) { return range(between({ from: r.from, to: other.to })); } }
    }
  };
  T.body = {
    props: {},
    links: { paragraphs: { type: t('paragraph'), list: true, get: paragraphs } },
    methods: {
      getOoxml: { type: t('range'), result: true, run: function (b) { return getOoxml(b === doc.body ? null : b); } },
      getRange: { type: t('range'), run: function (b, where) { var l = paragraphs(b); return range(where === 'Start' ? [l[0]] : where === 'End' ? l.slice(-1) : l); } },
      insertParagraph: { type: t('paragraph'), run: function (b, s, where) { var p = make('p'); added.add(p); if (where === 'Start') b.insertBefore(p, b.firstChild); else b.insertBefore(p, child(b, 'sectPr')); return p; } },
      clear: { run: function (b) { kids(b).forEach(function (n) { if (n.localName !== 'sectPr') n.remove(); }); b.insertBefore(make('p'), b.firstChild); } },
      insertOoxml: { type: t('range'), run: function (b, xml, where) {
        if (where !== 'Replace') throw fail('InvalidArgument');
        T.body.methods.clear.run(b);
        insertNodes(xml, paragraphs(b)[0], 'one');
        return range(paragraphs(b));
      } }
    }
  };
  function sectionSize(name) { return { get: function (s) { return Number(child(s, 'pgSz').getAttributeNS(W, name)) / 20; }, set: function (s, v) { child(s, 'pgSz').setAttributeNS(W, 'w:' + name, Math.round(v * 20)); } }; }
  function sectionMargin(name) { return { get: function (s) { return Number(child(s, 'pgMar').getAttributeNS(W, name)) / 20; }, set: function (s, v) { child(s, 'pgMar').setAttributeNS(W, 'w:' + name, Math.round(v * 20)); } }; }
  T.columns = { props: {}, methods: { setCount: { run: function (s, n) { child(s, 'cols').setAttributeNS(W, 'w:num', n); } } } };
  T.pageSetup = {
    props: {
      orientation: { get: function (s) { return child(s, 'pgSz').getAttributeNS(W, 'orient') === 'landscape' ? 'Landscape' : 'Portrait'; }, set: function (s, v) {
        if (v !== 'Landscape' && v !== 'Portrait') throw fail('InvalidArgument');
        var z = child(s, 'pgSz');
        var w = z.getAttributeNS(W, 'w');
        var h = z.getAttributeNS(W, 'h');
        if ((v === 'Landscape') !== (Number(w) > Number(h))) { z.setAttributeNS(W, 'w:w', h); z.setAttributeNS(W, 'w:h', w); } // as in Word: width and height swap
        z.setAttributeNS(W, 'w:orient', v.toLowerCase());
      } },
      pageWidth: sectionSize('w'), pageHeight: sectionSize('h'),
      leftMargin: sectionMargin('left'), rightMargin: sectionMargin('right'), topMargin: sectionMargin('top'), bottomMargin: sectionMargin('bottom')
    },
    links: { textColumns: { type: t('columns'), get: function (s) { return s; } } }
  };
  T.section = {
    props: {},
    links: { pageSetup: { type: t('pageSetup'), newer: true, get: function (s) { return s; } } },
    methods: {
      getHeader: { type: t('body'), run: function (s, type) { if (type !== 'Primary') throw fail('InvalidArgument'); return doc.header; } },
      getFooter: { type: t('body'), run: function (s, type) { if (type !== 'Primary') throw fail('InvalidArgument'); return doc.footer; } }
    }
  };
  T.property = { props: { value: { get: function (k) { return doc.props[k]; } } } };
  T.properties = {
    props: {},
    methods: {
      getItemOrNullObject: { type: t('property'), orNull: true, run: function (d, k) { return k in doc.props ? k : null; } },
      add: { type: t('property'), run: function (d, k, v) { doc.props[k] = String(v).slice(0, 255); return k; } }
    }
  };
  T.documentProperties = { props: {}, links: { customProperties: { type: t('properties'), get: function () { return doc; } } } };
  T.document = {
    props: { changeTrackingMode: { get: function () { return options.tracking; } } },
    links: {
      body: { type: t('body'), get: function () { return doc.body; } }, properties: { type: t('documentProperties'), get: function () { return doc; } },
      sections: { type: t('section'), list: true, get: function () { return [child(doc.body, 'sectPr')]; } }
    },
    methods: { getSelection: { type: t('range'), run: function () { return { from: cursor.p, to: cursor.p, picture: cursor.picture, selection: true }; } } }
  };

  var syncs = 0;
  var beforeSync = null; // the tests change the document here, as a person who types while the assistant works
  var dialog = null; // what waits until the dialog is closed
  function Context() {
    var ctx = this;
    ctx._ops = [];
    ctx.document = new Item(ctx, T.document, function () { return doc; }, false);
    ctx.sync = function () {
      return new Promise(function (resolve, reject) {
        setTimeout(function work() {
          if (dialog) { dialog.push(work); return; }
          var ops = ctx._ops;
          ctx._ops = [];
          syncs++;
          try {
            if (beforeSync) beforeSync();
            // An operation can add others (items of a list); they belong to the next batch.
            ops.forEach(function (op) { op(); tidy(); });
            resolve();
          } catch (e) { tidy(); reject(e.code ? e : fail('GeneralException', e.message)); }
        }, 0);
      });
    };
  }

  /** The document as PDF in slices. Only two files can be open at the same time. */
  var openFiles = 0;
  function getFile(type, opts, done) {
    function answer(callback, value, error) { setTimeout(function () { callback(error ? { status: 'failed', error: error } : { status: 'succeeded', value: value }); }, 0); }
    if (type !== 'pdf' || !options.pdf) { answer(done, null, { code: 5001, message: 'The file type is not supported.' }); return; }
    if (openFiles >= 2) { answer(done, null, { code: 5012, message: 'Too many files are open.' }); return; }
    openFiles++;
    var bytes = Array.prototype.map.call(atob(options.pdf), function (c) { return c.charCodeAt(0); });
    var size = Math.min(opts.sliceSize, 65536);
    answer(done, {
      size: bytes.length, sliceCount: Math.ceil(bytes.length / size),
      getSliceAsync: function (n, cb) { var data = bytes.slice(n * size, (n + 1) * size); answer(cb, { index: n, size: data.length, data: data }); },
      closeAsync: function (cb) { openFiles--; answer(cb, null); }
    });
  }

  window.Word = { run: function (task) { var ctx = new Context(); return Promise.resolve().then(function () { return task(ctx); }).then(function (r) { return ctx.sync().then(function () { return r; }); }); } };
  window.Office = {
    onReady: function (done) { setTimeout(function () { done({ host: options.host, platform: options.platform || 'PC' }); }, 20); },
    context: {
      displayLanguage: options.language, officeTheme: options.theme, document: { url: options.url, getFileAsync: getFile }, platform: options.platform || 'PC',
      requirements: { isSetSupported: function (name, version) { return name === 'WordApi' ? Number(version) <= options.version : name === 'WordApiDesktop' ? options.desktop : false; } }
    }
  };
  // Office pages have no dialogs of the browser.
  window.alert = window.confirm = window.prompt = function () { throw new Error('dialogs are not available in Office'); };

  function first(n) { return n.localName === 'p' ? n : paragraphs(n)[0]; }
  function elements() { return kids(doc.body).filter(function (n) { return n.localName !== 'sectPr'; }); }
  window.WordMock = {
    options: options, open: function (xml, parts) { open(xml, parts); tidy(); }, files: files,
    /** The elements as short texts: "p:Text", "tbl:first cell". */
    list: function () { return elements().map(function (n) { return n.localName + ':' + textOf(first(n)); }); },
    setCursor: function (i) { cursor = { p: first(elements()[i]), picture: null }; },
    /** Types where the cursor is. */
    typeAtCursor: function (value) { WordMock.type(elements().indexOf(cursor.p), value); },
    dialog: function (open) { var waiting = dialog || []; dialog = open ? waiting : null; if (!open) waiting.forEach(function (work) { work(); }); },
    setCursorInHeader: function () { cursor = { p: paragraphs(doc.header)[0], picture: null }; },
    selectPicture: function (i) { var n = elements()[i]; cursor = { p: n, picture: drawings(n)[0] }; },
    type: function (i, value) { var r = make('r'); var x = make('t'); x.textContent = value; r.appendChild(x); elements()[i].appendChild(r); },
    addParagraph: function (i, value) { var p = make('p'); elements()[i].before(p); WordMock.type(elements().indexOf(p), value); },
    beforeSync: function (fn) { beforeSync = fn; }, syncs: function () { return syncs; }, openFiles: function () { return openFiles; },
    xml: function (part) { return serialize(doc[part || 'body']); }, props: function () { return doc.props; }
  };
  var WordMock = window.WordMock;
  WordMock.open('<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Aufgabe 1</w:t></w:r></w:p><w:p><w:r><w:t>Rechne aus.</w:t></w:r></w:p><w:p/>');
})(window);
