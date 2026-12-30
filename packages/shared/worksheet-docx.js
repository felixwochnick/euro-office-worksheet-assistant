/*
 * worksheet-docx.js – layout elements (worksheet-layout.js) as Word content (WordprocessingML), MIT License.
 *
 *   build(elements, opts) -> { body, images, lists, warnings }
 *       opts: { textWidth (twips), token (unique per insertion), fontFor(name) }
 *   flatPackage(built, opts)      -> XML text for Word's insertOoxml (one "flat" package with pictures, lists, styles)
 *       opts: { trailing }: an empty paragraph at the end (Word drops the formatting of the last one it inserts)
 *   files(built, opts)            -> { path: text or { base64 } } – the parts of a .docx file
 *       opts: { page: { width, height, margins: { top, right, bottom, left }, columns }, header, footer (built), properties }
 *
 * The same rules as the builder for Euro-Office (apps/plugin/src/js/blocks.js): absolute table widths with a fixed
 * layout, a paragraph between two tables, alt texts with the source of generated graphics, only the formatting an
 * element asks for. Pictures must be rasterised: run.image = { dataUrl, wEmu, hEmu, alt }.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./latex-omml.js'));
  else root.WorksheetDocx = factory(root.LatexOmml);
})(typeof self !== 'undefined' ? self : this, function (LatexOmml) {
  'use strict';

  var NS = {
    w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    m: 'http://schemas.openxmlformats.org/officeDocument/2006/math',
    wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
    a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
    pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture'
  };
  var REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  var TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  var DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var TEXT_WIDTH_FALLBACK = 9070; // 16 cm: A4 with common margins
  var DEFAULT_CELL_MARGIN = 108;
  // Fonts Euro-Office ships and Office does not, with the closest one every Office installation has.
  var FONTS = { 'Open Sans': 'Segoe UI', 'Liberation Sans': 'Arial', 'Liberation Serif': 'Times New Roman', 'Liberation Mono': 'Courier New', 'DejaVu Sans': 'Segoe UI Symbol' };

  function nsAttrs() { return Object.keys(NS).map(function (k) { return ' xmlns:' + k + '="' + NS[k] + '"'; }).join(''); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replace(/[\ud800-\udbff](?![\udc00-\udfff])/g, '').replace(/(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /** Attribute text: line breaks must be references, or they are read back as spaces (alt texts hold ABC notation). */
  function escAttr(s) { return esc(s).replace(/\r\n?|\n/g, '&#10;').replace(/\t/g, '&#9;'); }
  function int(v) { var n = Math.round(Number(v)); return isFinite(n) ? n : 0; }
  function hex(c) { var m = /^#?([0-9a-f]{6})$/i.exec(String(c || '')); return m ? m[1].toUpperCase() : null; }
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619) | 0; }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8).toUpperCase();
  }
  function line(tag, b) {
    if (!b) return '<w:' + tag + ' w:val="nil"/>';
    return '<w:' + tag + ' w:val="single" w:sz="' + Math.max(2, int(b.size)) + '" w:space="' + int(b.space || 0) + '" w:color="' + (hex(b.color) || '000000') + '"/>';
  }

  function build(elements, opts) {
    opts = opts || {};
    var token = String(opts.token || '0');
    var textWidth = opts.textWidth > 1440 && opts.textWidth < 31680 ? int(opts.textWidth) : TEXT_WIDTH_FALLBACK;
    var fontFor = opts.fontFor || function (name) { return Object.prototype.hasOwnProperty.call(FONTS, name) ? FONTS[name] : name; };
    var images = [];
    var lists = [];
    var warnings = [];
    var pictureId = parseInt(hash(token).slice(0, 5), 16) * 1000; // unique ids, also next to pictures inserted earlier

    // --- runs ---
    function runProps(r) {
      var x = '';
      if (r.font) { var f = escAttr(r.exact ? r.font : fontFor(r.font)); x += '<w:rFonts w:ascii="' + f + '" w:eastAsia="' + f + '" w:hAnsi="' + f + '" w:cs="' + f + '"/>'; }
      // exact: a copied format, also not bold where the style is bold.
      if (r.b) x += '<w:b/><w:bCs/>'; else if (r.exact) x += '<w:b w:val="0"/><w:bCs w:val="0"/>';
      if (r.i) x += '<w:i/><w:iCs/>'; else if (r.exact) x += '<w:i w:val="0"/><w:iCs w:val="0"/>';
      var c = hex(r.color) || (r.exact ? 'auto' : null);
      if (c) x += '<w:color w:val="' + c + '"/>';
      if (r.size) x += '<w:sz w:val="' + int(r.size * 2) + '"/><w:szCs w:val="' + int(r.size * 2) + '"/>';
      if (r.u) x += '<w:u w:val="single"/>'; else if (r.exact) x += '<w:u w:val="none"/>';
      return x ? '<w:rPr>' + x + '</w:rPr>' : '';
    }
    function textXml(text) {
      return String(text).replace(/\r\n?/g, '\n').split(/(\n|\t)/).map(function (part) {
        if (!part) return '';
        if (part === '\n') return '<w:br/>';
        if (part === '\t') return '<w:tab/>';
        return '<w:t xml:space="preserve">' + esc(part) + '</w:t>';
      }).join('');
    }
    function imageRun(im) {
      var m = /^data:image\/(png|jpeg|gif);base64,([A-Za-z0-9+/=\s]+)$/.exec(im.dataUrl || '');
      if (!m) {
        if (im.dataUrl) warnings.push('picture: unknown format, left out');
        return '';
      }
      var n = 0;
      var data = m[2].replace(/\s+/g, '');
      for (var i = 0; i < images.length && !n; i++) if (images[i].base64 === data) n = images[i].n;
      if (!n) { n = images.length + 1; images.push({ n: n, ext: m[1], base64: data }); }
      var id = ++pictureId;
      var staff = im.kind === 'staff' || im.kind === 'empty_staves';
      var title = im.title || (staff ? 'ABC-Notation' : '');
      var w = Math.max(1, int(im.wEmu));
      var h = Math.max(1, int(im.hEmu));
      return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + w + '" cy="' + h + '"/>' +
        '<wp:docPr id="' + id + '" name="' + (staff ? 'Noten ' : 'Bild ') + id + '"' + (im.alt ? ' descr="' + escAttr(im.alt) + '"' : '') + (title ? ' title="' + escAttr(title) + '"' : '') + '/>' +
        '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
        '<a:graphic><a:graphicData uri="' + NS.pic + '"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + id + '" name="image' + n + '.' + m[1] + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
        '<pic:blipFill><a:blip r:embed="rIdImg' + n + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
        '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
        '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
    }
    function field(name, r) { return '<w:fldSimple w:instr=" ' + name + ' "><w:r>' + runProps(r) + '<w:t>1</w:t></w:r></w:fldSimple>'; }
    function runsXml(runs) {
      return (runs || []).map(function (r) {
        if (r.br) return '<w:r><w:br/></w:r>';
        if (r.tab) return '<w:r><w:tab/></w:r>';
        if (r.pageNum) return field('PAGE', r);
        if (r.pagesCount) return field('NUMPAGES', r);
        if (r.image) return imageRun(r.image);
        if (r.math) {
          var eq = LatexOmml.convert(r.math);
          eq.warnings.forEach(function (w) { warnings.push(w); });
          return eq.xml;
        }
        return r.text ? '<w:r>' + runProps(r) + textXml(r.text) + '</w:r>' : '';
      }).join('');
    }

    // --- paragraphs ---
    function listId(n) {
      for (var i = 0; i < lists.length; i++) if (lists[i].ref === n.ref) return lists[i].id;
      lists.push({ ref: n.ref, type: n.type, id: lists.length + 1, nsid: hash(token + '/' + n.ref) });
      return lists.length;
    }
    function paragraph(e, inCell) {
      var x = '';
      if (e.style) x += '<w:pStyle w:val="' + escAttr(String(e.style).replace(/\s+/g, '')) + '"/>';
      if (e.keepNext) x += '<w:keepNext/>';
      if (e.keepLines) x += '<w:keepLines/>';
      if (e.numbering) x += '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="' + listId(e.numbering) + '"/></w:numPr>';
      if (e.borders) {
        var b = '';
        ['top', 'left', 'bottom', 'right', 'between'].forEach(function (side) { if (e.borders[side]) b += line(side, e.borders[side]); });
        if (b) x += '<w:pBdr>' + b + '</w:pBdr>';
      }
      if (hex(e.shd)) x += '<w:shd w:val="clear" w:color="auto" w:fill="' + hex(e.shd) + '"/>';
      if (e.tabs && e.tabs.length) {
        x += '<w:tabs>' + e.tabs.map(function (t) { return '<w:tab w:val="' + (t.type === 'center' || t.type === 'right' ? t.type : 'left') + '" w:pos="' + int(t.pos) + '"/>'; }).join('') + '</w:tabs>';
      }
      // Word's normal text has 8 pt after every paragraph; table cells must stay compact.
      var before = e.before != null ? e.before : inCell ? 0 : null;
      var after = e.after != null ? e.after : inCell ? 0 : null;
      var ln = e.line || (inCell ? { value: 1, rule: 'auto' } : null);
      if (before != null || after != null || ln) {
        x += '<w:spacing' + (before != null ? ' w:before="' + int(before) + '"' : '') + (after != null ? ' w:after="' + int(after) + '"' : '') +
          (ln ? ' w:line="' + int(ln.rule === 'auto' ? ln.value * 240 : ln.value) + '" w:lineRule="' + (ln.rule === 'exact' || ln.rule === 'atLeast' ? ln.rule : 'auto') + '"' : '') + '/>';
      }
      if (e.indLeft != null || e.indRight != null || e.indFirst != null) {
        x += '<w:ind' + (e.indLeft != null ? ' w:left="' + int(e.indLeft) + '"' : '') + (e.indRight != null ? ' w:right="' + int(e.indRight) + '"' : '') +
          (e.indFirst != null ? (e.indFirst < 0 ? ' w:hanging="' + int(-e.indFirst) + '"' : ' w:firstLine="' + int(e.indFirst) + '"') : '') + '/>';
      }
      if (e.jc) x += '<w:jc w:val="' + (/^(left|right|center|both)$/.test(e.jc) ? e.jc : 'left') + '"/>';
      var runs = e.runs || [];
      var content;
      if (runs.length === 1 && runs[0].math && !e.numbering) {
        // a formula on its own line: display style
        content = '<m:oMathPara><m:oMathParaPr><m:jc m:val="' + (e.jc === 'left' || e.jc === 'right' ? e.jc : 'center') + '"/></m:oMathParaPr>' + runsXml(runs) + '</m:oMathPara>';
      } else content = runsXml(runs);
      if (e.pageBreak) content += '<w:r><w:br w:type="page"/></w:r>';
      return '<w:p>' + (x ? '<w:pPr>' + x + '</w:pPr>' : '') + content + '</w:p>';
    }

    // --- tables ---
    function columnWidths(e, cols, total) {
      var pct = e.widths && e.widths.length >= cols ? e.widths : null;
      var sum = 0;
      var out = [];
      for (var i = 0; i < cols; i++) sum += pct ? Number(pct[i]) || 0 : 0;
      for (var j = 0; j < cols; j++) out.push(pct && sum > 0 ? Math.floor(total * (Number(pct[j]) || 0) / sum) : Math.floor(total / cols));
      return out;
    }
    function table(e, avail) {
      var rows = e.rows && e.rows.length ? e.rows : [{ cells: [] }];
      var cols = rows.reduce(function (m, r) { return Math.max(m, (r.cells || []).length); }, 1);
      var total = avail > 0 ? int(avail) : textWidth;
      var widths = columnWidths(e, cols, total);
      var cm = e.cellMargins || {};
      var ml = cm.left != null ? cm.left : DEFAULT_CELL_MARGIN;
      var mr = cm.right != null ? cm.right : DEFAULT_CELL_MARGIN;
      var all = { size: 4, color: '#000000' };
      var borders = e.borders || { top: all, left: all, bottom: all, right: all, insideH: all, insideV: all };
      var x = '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>';
      if (e.jc) x += '<w:jc w:val="' + (/^(left|right|center)$/.test(e.jc) ? e.jc : 'left') + '"/>';
      x += '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) { return s in borders ? line(s, borders[s]) : ''; }).join('') + '</w:tblBorders>';
      x += '<w:tblLayout w:type="fixed"/><w:tblCellMar>' + (cm.top != null ? '<w:top w:w="' + int(cm.top) + '" w:type="dxa"/>' : '') + '<w:left w:w="' + int(ml) + '" w:type="dxa"/>' +
        (cm.bottom != null ? '<w:bottom w:w="' + int(cm.bottom) + '" w:type="dxa"/>' : '') + '<w:right w:w="' + int(mr) + '" w:type="dxa"/></w:tblCellMar>';
      if (e.description) x += '<w:tblDescription w:val="' + escAttr(e.description) + '"/>';
      x += '</w:tblPr><w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>';
      rows.forEach(function (row) {
        // A row stays on one page (a box is a row as well), and the header is repeated on the next page.
        var trPr = (row.split ? '' : '<w:cantSplit/>') + (row.height ? '<w:trHeight w:val="' + int(row.height) + '" w:hRule="atLeast"/>' : '') + (row.header ? '<w:tblHeader/>' : '');
        x += '<w:tr>' + (trPr ? '<w:trPr>' + trPr + '</w:trPr>' : '');
        for (var c = 0; c < cols; c++) {
          var cl = (row.cells || [])[c] || { content: [] };
          x += '<w:tc><w:tcPr><w:tcW w:w="' + widths[c] + '" w:type="dxa"/>';
          if (cl.borders) {
            var cb = ['top', 'left', 'bottom', 'right'].map(function (s) { return s in cl.borders ? line(s, cl.borders[s]) : ''; }).join('');
            if (cb) x += '<w:tcBorders>' + cb + '</w:tcBorders>';
          }
          if (hex(cl.shd)) x += '<w:shd w:val="clear" w:color="auto" w:fill="' + hex(cl.shd) + '"/>';
          if (cl.valign) x += '<w:vAlign w:val="' + (/^(top|center|bottom)$/.test(cl.valign) ? cl.valign : 'top') + '"/>';
          x += '</w:tcPr>' + sequence(cl.content && cl.content.length ? cl.content : [{ t: 'p', runs: [] }], Math.max(144, widths[c] - ml - mr), true).join('') + '</w:tc>';
        }
        x += '</w:tr>';
      });
      return x + '</w:tbl>';
    }
    var SPACER = { t: 'p', runs: [], before: 0, after: 0, line: { value: 20, rule: 'exact' } };

    /** Elements one after another: a paragraph between two tables (Word would join them) and one at the end of a cell. */
    function sequence(list, avail, inCell) {
      var out = [];
      var lastTable = false;
      (list || []).forEach(function (e) {
        if (e.t === 'table') {
          if (lastTable) out.push(paragraph(inCell ? SPACER : { t: 'p', runs: [] }, inCell));
          out.push(table(e, avail));
        } else out.push(paragraph(e, inCell));
        lastTable = e.t === 'table';
      });
      if (inCell && lastTable) out.push(paragraph(SPACER, true));
      return out;
    }

    var parts = sequence(elements, 0, false);
    return { body: parts.join(''), parts: parts, images: images, lists: lists, warnings: warnings };
  }

  // --- parts --------------------------------------------------------------------
  function stylesXml() {
    function heading(n, size, color) {
      return '<w:style w:type="paragraph" w:styleId="Heading' + n + '"><w:name w:val="heading ' + n + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/>' +
        '<w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="' + (n === 1 ? 240 : 160) + '" w:after="60"/><w:outlineLvl w:val="' + (n - 1) + '"/></w:pPr>' +
        '<w:rPr><w:rFonts w:ascii="Calibri Light" w:hAnsi="Calibri Light" w:cs="Calibri Light"/><w:color w:val="' + color + '"/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/></w:rPr></w:style>';
    }
    return '<w:styles xmlns:w="' + NS.w + '"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="de-DE" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      heading(1, 32, '2F5496') + heading(2, 26, '2F5496') + heading(3, 24, '1F3763') +
      '<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="34"/><w:qFormat/><w:pPr><w:ind w:left="720"/><w:contextualSpacing/></w:pPr></w:style></w:styles>';
  }
  function numberingXml(lists) {
    var x = '<w:numbering xmlns:w="' + NS.w + '">';
    lists.forEach(function (l) {
      var kind = l.type === 'numbered' ? ['decimal', '%1.'] : l.type === 'letters' ? ['lowerLetter', '%1)'] : l.type === 'checkbox' ? ['bullet', '\u2610'] : ['bullet', '\u2022'];
      x += '<w:abstractNum w:abstractNumId="' + l.id + '"><w:nsid w:val="' + l.nsid + '"/><w:multiLevelType w:val="singleLevel"/><w:tmpl w:val="' + hash(l.nsid) + '"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="' + kind[0] + '"/>' +
        '<w:lvlText w:val="' + kind[1] + '"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr>' +
        (kind[0] === 'bullet' ? '<w:rPr><w:rFonts w:ascii="Segoe UI Symbol" w:eastAsia="Segoe UI Symbol" w:hAnsi="Segoe UI Symbol" w:cs="Segoe UI Symbol" w:hint="default"/></w:rPr>' : '') + '</w:lvl></w:abstractNum>';
    });
    lists.forEach(function (l) { x += '<w:num w:numId="' + l.id + '"><w:abstractNumId w:val="' + l.id + '"/></w:num>'; });
    return x + '</w:numbering>';
  }
  function rels(items) {
    return '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + items.map(function (i) {
      return '<Relationship Id="' + i[0] + '" Type="' + i[1] + '" Target="' + i[2] + '"/>';
    }).join('') + '</Relationships>';
  }
  function imageRels(built, prefix) {
    return built.images.map(function (im) { return ['rIdImg' + im.n, REL + 'image', 'media/' + prefix + im.n + '.' + im.ext]; });
  }
  function documentXml(built, end) { return '<w:document' + nsAttrs() + '><w:body>' + built.body + (end || '') + '</w:body></w:document>'; }

  // What can follow the content: an empty paragraph, or one that takes no room (headers and footers keep their last one).
  var TRAILING = { small: '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>' };

  /** opts.trailing: true or 'small' – Word can lose the formatting of the last paragraph unless another one follows. */
  function flatPackage(built, opts) {
    function part(name, type, xml) { return '<pkg:part pkg:name="' + name + '" pkg:contentType="' + type + '"><pkg:xmlData>' + xml + '</pkg:xmlData></pkg:part>'; }
    var relType = 'application/vnd.openxmlformats-package.relationships+xml';
    var x = '<?xml version="1.0" standalone="yes"?><pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">' +
      part('/_rels/.rels', relType, rels([['rId1', REL + 'officeDocument', 'word/document.xml']])) +
      part('/word/document.xml', TYPE + 'document.main+xml', documentXml(built, opts && opts.trailing ? TRAILING[opts.trailing] || '<w:p/>' : '')) +
      part('/word/_rels/document.xml.rels', relType, rels([['rIdStyles', REL + 'styles', 'styles.xml']].concat(built.lists.length ? [['rIdNum', REL + 'numbering', 'numbering.xml']] : [], imageRels(built, 'image')))) +
      part('/word/styles.xml', TYPE + 'styles+xml', stylesXml());
    if (built.lists.length) x += part('/word/numbering.xml', TYPE + 'numbering+xml', numberingXml(built.lists));
    built.images.forEach(function (im) {
      x += '<pkg:part pkg:name="/word/media/image' + im.n + '.' + im.ext + '" pkg:contentType="image/' + im.ext + '" pkg:compression="store"><pkg:binaryData>' + im.base64 + '</pkg:binaryData></pkg:part>';
    });
    return x + '</pkg:package>';
  }

  function files(built, opts) {
    opts = opts || {};
    var page = opts.page || {};
    var mg = page.margins || {};
    var out = {};
    var docRels = [['rIdStyles', REL + 'styles', 'styles.xml']];
    var overrides = [['/word/document.xml', TYPE + 'document.main+xml'], ['/word/styles.xml', TYPE + 'styles+xml'], ['/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml']];
    var refs = '';
    function images(b, prefix) { b.images.forEach(function (im) { out['word/media/' + prefix + im.n + '.' + im.ext] = { base64: im.base64 }; }); }
    [['header', 'hdr'], ['footer', 'ftr']].forEach(function (hf) {
      var b = opts[hf[0]];
      if (!b) return;
      out['word/' + hf[0] + '1.xml'] = DECL + '<w:' + hf[1] + nsAttrs() + '>' + b.body + '</w:' + hf[1] + '>';
      if (b.images.length) out['word/_rels/' + hf[0] + '1.xml.rels'] = DECL + rels(imageRels(b, hf[0]));
      images(b, hf[0]);
      docRels.push(['rId' + hf[0], REL + hf[0], hf[0] + '1.xml']);
      overrides.push(['/word/' + hf[0] + '1.xml', TYPE + hf[0] + '+xml']);
      refs += '<w:' + hf[0] + 'Reference w:type="default" r:id="rId' + hf[0] + '"/>';
    });
    if (built.lists.length) {
      out['word/numbering.xml'] = DECL + numberingXml(built.lists);
      docRels.push(['rIdNum', REL + 'numbering', 'numbering.xml']);
      overrides.push(['/word/numbering.xml', TYPE + 'numbering+xml']);
    }
    images(built, 'image');
    var w = int(page.width || 11906);
    var h = int(page.height || 16838);
    function margin(k) { return int(mg[k] != null ? mg[k] : 1134); }
    var last = built.parts[built.parts.length - 1] || '';
    var sect = (/^<w:p[ >]/.test(last) ? '' : '<w:p/>') + '<w:sectPr>' + refs + '<w:pgSz w:w="' + w + '" w:h="' + h + '"' + (w > h ? ' w:orient="landscape"' : '') + '/>' +
      '<w:pgMar w:top="' + margin('top') + '" w:right="' + margin('right') + '" w:bottom="' + margin('bottom') + '" w:left="' + margin('left') + '" w:header="567" w:footer="567" w:gutter="0"/>' +
      (page.columns > 1 ? '<w:cols w:num="' + int(page.columns) + '" w:space="567"/>' : '') + '</w:sectPr>';
    out['word/document.xml'] = DECL + documentXml(built, sect);
    out['word/styles.xml'] = DECL + stylesXml();
    out['word/_rels/document.xml.rels'] = DECL + rels(docRels.concat(imageRels(built, 'image')));
    out['docProps/core.xml'] = DECL + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + esc(opts.title || '') + '</dc:title></cp:coreProperties>';
    var rootRels = [['rId1', REL + 'officeDocument', 'word/document.xml'], ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml']];
    var props = opts.properties || {};
    if (Object.keys(props).length) {
      out['docProps/custom.xml'] = DECL + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
        Object.keys(props).map(function (k, i) { return '<property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="' + (i + 2) + '" name="' + escAttr(k) + '"><vt:lpwstr>' + esc(props[k]) + '</vt:lpwstr></property>'; }).join('') + '</Properties>';
      rootRels.push(['rId3', REL + 'custom-properties', 'docProps/custom.xml']);
      overrides.push(['/docProps/custom.xml', 'application/vnd.openxmlformats-officedocument.custom-properties+xml']);
    }
    out['_rels/.rels'] = DECL + rels(rootRels);
    out['[Content_Types].xml'] = DECL + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>' +
      overrides.map(function (o) { return '<Override PartName="' + o[0] + '" ContentType="' + o[1] + '"/>'; }).join('') + '</Types>';
    return out;
  }

  return { build: build, flatPackage: flatPackage, files: files, FONTS: FONTS };
});
