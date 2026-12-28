/*
 * latex-omml.js – LaTeX formulas as native Word equations (OMML), MIT License.
 *
 * convert(latex) -> { xml, warnings }     xml = <m:oMath>…</m:oMath> (prefixes m: and w: must be declared around it)
 *
 * Euro-Office converts LaTeX itself; Word's programming interface does not, so the Word panel inserts the finished
 * equation. Covers what school mathematics, physics and chemistry need: fractions, roots, sub/superscripts, sums,
 * integrals, limits, brackets, matrices, cases, aligned lines, accents, text and symbols. An unknown command is
 * written as text and reported, never dropped silently.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LatexOmml = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_DEPTH = 60;
  var EMPTY = '\u200b'; // Word draws a dotted box for an empty argument

  var SYMBOLS = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ',
    iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς',
    tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', omicron: 'ο',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    cdot: '⋅', times: '×', div: '÷', pm: '±', mp: '∓', ast: '∗', star: '⋆', circ: '∘', bullet: '∙', oplus: '⊕', ominus: '⊖', otimes: '⊗', odot: '⊙',
    leq: '≤', le: '≤', geq: '≥', ge: '≥', leqslant: '⩽', geqslant: '⩾', neq: '≠', ne: '≠', equiv: '≡', approx: '≈', sim: '∼', simeq: '≃', cong: '≅',
    propto: '∝', ll: '≪', gg: '≫', triangleq: '≜', mid: '∣', nmid: '∤', parallel: '∥', nparallel: '∦', perp: '⊥', bot: '⊥', top: '⊤',
    infty: '∞', partial: '∂', nabla: '∇', forall: '∀', exists: '∃', nexists: '∄', emptyset: '∅', varnothing: '∅', 'in': '∈', notin: '∉', ni: '∋',
    subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', nsubseteq: '⊈', subsetneq: '⊊', cup: '∪', cap: '∩', setminus: '∖', wedge: '∧', land: '∧',
    vee: '∨', lor: '∨', neg: '¬', lnot: '¬', vdash: '⊢', models: '⊨', therefore: '∴', because: '∵',
    to: '→', rightarrow: '→', leftarrow: '←', gets: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⇔', implies: '⇒',
    impliedby: '⇐', longrightarrow: '⟶', longleftarrow: '⟵', Longrightarrow: '⟹', Longleftrightarrow: '⟺', mapsto: '↦', uparrow: '↑', downarrow: '↓',
    updownarrow: '↕', Uparrow: '⇑', Downarrow: '⇓', rightleftharpoons: '⇌', rightharpoonup: '⇀', nearrow: '↗', searrow: '↘', hookrightarrow: '↪',
    ldots: '…', dots: '…', dotsc: '…', dotsb: '⋯', cdots: '⋯', vdots: '⋮', ddots: '⋱', prime: '′', angle: '∠', measuredangle: '∡', triangle: '△',
    square: '□', Box: '□', blacksquare: '■', diamond: '⋄', degree: '°', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ', wp: '℘', imath: 'ı', jmath: 'ȷ',
    checkmark: '✓', dagger: '†', S: '§', P: '¶', euro: '€', pounds: '£', copyright: '©', colon: ':', lbrace: '{', rbrace: '}', lbrack: '[', rbrack: ']',
    langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', vert: '|', Vert: '‖', lvert: '|', rvert: '|', lVert: '‖', rVert: '‖',
    backslash: '\\', R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', textdegree: '°', upmu: 'μ', slash: '/', lt: '<', gt: '>'
  };
  var SPACES = { ',': '\u2009', ':': '\u2005', ';': '\u2004', '!': '', ' ': ' ', '>': '\u2005', quad: '\u2003', qquad: '\u2003\u2003', enspace: '\u2002', thinspace: '\u2009', medspace: '\u2005', thickspace: '\u2004', space: ' ', nobreakspace: '\u00a0' };
  var FUNCTIONS = ' sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg exp arg deg dim ker hom ggT kgV gcd ';
  var LIMIT_FUNCTIONS = { lim: 'lim', max: 'max', min: 'min', sup: 'sup', inf: 'inf', limsup: 'lim\u2009sup', liminf: 'lim\u2009inf', det: 'det', Pr: 'Pr' };
  var NARY = { sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮', bigcup: '⋃', bigcap: '⋂', bigvee: '⋁', bigwedge: '⋀', bigoplus: '⨁', bigotimes: '⨂' };
  var ACCENTS = { hat: '\u0302', widehat: '\u0302', tilde: '\u0303', widetilde: '\u0303', vec: '\u20d7', overrightarrow: '\u20d7', overleftarrow: '\u20d6', dot: '\u0307', ddot: '\u0308', dddot: '\u20db', acute: '\u0301', grave: '\u0300', check: '\u030c', breve: '\u0306', mathring: '\u030a' };
  var STYLES = { mathrm: 'p', mathbf: 'b', mathit: 'i', boldsymbol: 'bi', bm: 'bi', mathnormal: 'i', operatorname: 'p', mathsf: 'p', mathtt: 'p', rm: 'p', bf: 'b' };
  var SCRIPTS = { mathbb: 'double-struck', mathcal: 'script', mathscr: 'script', mathfrak: 'fraktur' };
  var TEXT = { text: 0, textrm: 0, textnormal: 0, textsf: 0, texttt: 0, mbox: 0, hbox: 0, textbf: 'b', textit: 'i', emph: 'i' };
  var IGNORED = ' displaystyle textstyle scriptstyle scriptscriptstyle limits nolimits nonumber notag hline allowbreak big Big bigg Bigg bigl bigr Bigl Bigr biggl biggr Biggl Biggr bigm Bigm middle ';
  var DELIMS = { matrix: null, smallmatrix: null, pmatrix: ['(', ')'], bmatrix: ['[', ']'], Bmatrix: ['{', '}'], vmatrix: ['|', '|'], Vmatrix: ['‖', '‖'], array: null, cases: ['{', ''], rcases: ['', '}'], dcases: ['{', ''] };
  var ALIGNED = ' aligned align align* split gathered gather gather* equation equation* eqnarray eqnarray* alignedat ';
  var RELATIONS = '=<>≤≥⩽⩾≠≡≈∼≃≅∝≪≫→←↔⇒⇐⇔⟶⟹⟺↦⇌+-−±∓,;';

  /** Own entries only: \constructor must not find Object.prototype. */
  function own(map, name) { return Object.prototype.hasOwnProperty.call(map, name) ? map[name] : undefined; }
  function esc(s) {
    return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  var FONT = '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr>';

  // --- tokens ----------------------------------------------------------------
  function tokenize(src) {
    var out = [];
    var i = 0;
    while (i < src.length) {
      var ch = src.charAt(i);
      if (ch === '\\') {
        var m = /^\\([a-zA-Z]+)/.exec(src.slice(i, i + 40));
        if (m) {
          i += m[0].length;
          var name = m[1];
          if (name === 'begin' || name === 'end') {
            var env = /^\s*\{([a-zA-Z]+\*?)\}/.exec(src.slice(i, i + 40));
            if (env) { i += env[0].length; out.push({ t: name, v: env[1] }); continue; }
          }
          if (TEXT.hasOwnProperty(name) || name === 'operatorname') {
            // raw text: spaces count
            while (src.charAt(i) === ' ' || (name === 'operatorname' && src.charAt(i) === '*')) i++;
            if (src.charAt(i) === '{') {
              var depth = 0;
              var j = i;
              for (; j < src.length; j++) {
                if (src.charAt(j) === '\\') { j++; continue; }
                if (src.charAt(j) === '{') depth++;
                else if (src.charAt(j) === '}' && --depth === 0) break;
              }
              out.push({ t: 'text', v: src.slice(i + 1, j), style: name === 'operatorname' ? 'op' : TEXT[name] });
              i = j + 1;
              continue;
            }
          }
          out.push({ t: 'cmd', v: name });
          continue;
        }
        var sym = src.charAt(i + 1);
        i += 2;
        if (sym === '\\') {
          var gap = /^\s*\[[^\]]*(?:pt|em|ex|cm|mm)\]/.exec(src.slice(i, i + 30));
          if (gap) i += gap[0].length;
          out.push({ t: 'newline' });
        } else if (SPACES.hasOwnProperty(sym)) { if (SPACES[sym]) out.push({ t: 'char', v: SPACES[sym] }); }
        else if (sym === '|') out.push({ t: 'char', v: '‖' });
        else if (sym) out.push({ t: 'char', v: sym, literal: true });
        continue;
      }
      i++;
      if (/\s/.test(ch)) continue;
      if (ch === '%') { while (i < src.length && src.charAt(i) !== '\n') i++; continue; }
      if (ch === '{' || ch === '}' || ch === '^' || ch === '_' || ch === '&') { out.push({ t: ch }); continue; }
      if (ch === '~') { out.push({ t: 'char', v: '\u00a0' }); continue; }
      if (ch === '$') continue;
      var code = ch.charCodeAt(0);
      if (code >= 0xd800 && code <= 0xdbff && i < src.length) { ch += src.charAt(i); i++; }
      out.push({ t: 'char', v: ch });
    }
    return out;
  }

  // --- nodes -------------------------------------------------------------------
  // { k: 'run', text, sty?, scr?, nor? } or { k: 'xml', xml }; op = big operator without its body yet
  function run(text, o) { o = o || {}; return { k: 'run', text: text, sty: o.sty || null, scr: o.scr || null, nor: !!o.nor, rel: !!o.rel }; }
  function runXml(n) {
    var pr = '';
    if (n.nor) pr = '<m:rPr><m:nor/></m:rPr>';
    else if (n.scr || n.sty) pr = '<m:rPr>' + (n.scr ? '<m:scr m:val="' + n.scr + '"/>' : '') + (n.sty ? '<m:sty m:val="' + n.sty + '"/>' : '') + '</m:rPr>';
    var w = n.nor && n.bold ? FONT.replace('</w:rPr>', '<w:b/></w:rPr>') : n.nor && n.italic ? FONT.replace('</w:rPr>', '<w:i/></w:rPr>') : FONT;
    return '<m:r>' + pr + w + '<m:t xml:space="preserve">' + esc(n.text) + '</m:t></m:r>';
  }
  function sameStyle(a, b) { return a.k === 'run' && b.k === 'run' && a.sty === b.sty && a.scr === b.scr && a.nor === b.nor && !a.bold === !b.bold && !a.italic === !b.italic; }
  function serialize(nodes) {
    var out = '';
    var cur = null;
    (nodes || []).forEach(function (n) {
      if (cur && sameStyle(cur, n)) { cur = { k: 'run', text: cur.text + n.text, sty: cur.sty, scr: cur.scr, nor: cur.nor, bold: cur.bold, italic: cur.italic }; return; }
      if (cur) out += runXml(cur);
      cur = null;
      if (n.k === 'run') cur = n;
      else out += n.xml;
    });
    if (cur) out += runXml(cur);
    return out;
  }
  function arg(nodes) { return serialize(nodes && nodes.length ? nodes : [run(EMPTY)]); }
  function el(tag, nodes) { return '<m:' + tag + '>' + arg(nodes) + '</m:' + tag + '>'; }
  function xml(s) { return { k: 'xml', xml: s }; }
  function val(tag, v) { return '<m:' + tag + ' m:val="' + esc(v) + '"/>'; }

  function fraction(a, b, type) { return xml('<m:f>' + (type ? '<m:fPr>' + val('type', type) + '</m:fPr>' : '') + el('num', a) + el('den', b) + '</m:f>'); }
  function delimiters(open, close, args) {
    return xml('<m:d><m:dPr>' + val('begChr', open) + val('endChr', close) + '</m:dPr>' + args.map(function (a) { return el('e', a); }).join('') + '</m:d>');
  }
  function scripts(base, sub, sup) {
    if (sub && sup) return xml('<m:sSubSup>' + el('e', base) + el('sub', sub) + el('sup', sup) + '</m:sSubSup>');
    if (sup) return xml('<m:sSup>' + el('e', base) + el('sup', sup) + '</m:sSup>');
    return xml('<m:sSub>' + el('e', base) + el('sub', sub) + '</m:sSub>');
  }
  function limits(base, low, upp) {
    var n = base;
    if (low) n = [xml('<m:limLow>' + el('e', n) + el('lim', low) + '</m:limLow>')];
    if (upp) n = [xml('<m:limUpp>' + el('e', n) + el('lim', upp) + '</m:limUpp>')];
    return n[0];
  }
  function nary(op, sub, sup, body) {
    var integral = /[∫∬∭∮]/.test(op);
    return xml('<m:nary><m:naryPr>' + val('chr', op) + val('limLoc', integral ? 'subSup' : 'undOvr') + (sub ? '' : val('subHide', '1')) + (sup ? '' : val('supHide', '1')) + '</m:naryPr>' +
      '<m:sub>' + (sub ? arg(sub) : '') + '</m:sub><m:sup>' + (sup ? arg(sup) : '') + '</m:sup>' + el('e', body) + '</m:nary>');
  }
  function matrix(rows, align) {
    var cols = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
    var pr = '<m:mPr><m:mcs>';
    if (align && align.length) for (var a = 0; a < cols; a++) pr += '<m:mc><m:mcPr>' + val('count', '1') + val('mcJc', align[a] || align[align.length - 1]) + '</m:mcPr></m:mc>';
    else pr += '<m:mc><m:mcPr>' + val('count', String(cols)) + val('mcJc', 'center') + '</m:mcPr></m:mc>';
    pr += '</m:mcs></m:mPr>';
    return xml('<m:m>' + pr + rows.map(function (r) {
      var cells = '';
      for (var c = 0; c < cols; c++) cells += el('e', r[c]);
      return '<m:mr>' + cells + '</m:mr>';
    }).join('') + '</m:m>');
  }

  // --- parser --------------------------------------------------------------------
  function Parser(tokens, warnings) { this.k = tokens; this.i = 0; this.w = warnings; this.depth = 0; }
  Parser.prototype.peek = function () { return this.k[this.i] || null; };
  Parser.prototype.isCmd = function (name) { var t = this.peek(); return !!t && t.t === 'cmd' && t.v === name; };

  /** Items until `stop(token)` or the end; the stopping token stays. */
  Parser.prototype.list = function (stop, style) {
    var out = [];
    if (++this.depth > MAX_DEPTH) throw new Error('the formula is nested too deeply');
    while (this.i < this.k.length) {
      var t = this.peek();
      if (stop && stop(t)) break;
      if (t.t === '}' || t.t === '&' || t.t === 'newline' || t.t === 'end') {
        // no partner: skip the token instead of losing the rest of the formula
        this.i++;
        if (t.t === 'newline') out.push(run(' '));
        continue;
      }
      if (t.t === 'cmd' && (t.v === 'over' || t.v === 'choose')) { // {a \over b}
        this.i++;
        var rest = this.list(stop, style);
        this.depth--;
        return t.v === 'over' ? [fraction(out, rest)] : [delimiters('(', ')', [[fraction(out, rest, 'noBar')]])];
      }
      var part = this.scripted(style);
      for (var i = 0; i < part.length; i++) out.push(part[i]);
    }
    this.depth--;
    return out;
  };

  /** One group {…} or one single token, as the argument of a command. */
  Parser.prototype.argument = function (style) {
    var t = this.peek();
    if (!t) return [];
    if (t.t === '{') {
      this.i++;
      var body = this.list(function (x) { return x.t === '}'; }, style);
      if (this.peek()) this.i++;
      return body;
    }
    if (t.t === '}' || t.t === '&' || t.t === 'newline' || t.t === 'end') return [];
    return this.atom(style).nodes;
  };
  Parser.prototype.optional = function () {
    var t = this.peek();
    if (!t || t.t !== 'char' || t.v !== '[' || t.literal) return null;
    this.i++;
    var body = this.list(function (x) { return x.t === 'char' && x.v === ']' && !x.literal; });
    if (this.peek()) this.i++;
    return body;
  };
  /** The delimiter after \left or \right ('.' = none). */
  Parser.prototype.delimiter = function () {
    var t = this.peek();
    if (!t) return '';
    this.i++;
    if (t.t === 'char') return t.v === '.' ? '' : t.v === '<' ? '⟨' : t.v === '>' ? '⟩' : t.v;
    if (t.t === 'cmd' && own(SYMBOLS, t.v)) return own(SYMBOLS, t.v);
    return '';
  };

  /** An atom with its sub- and superscripts, primes, and for big operators the body. */
  Parser.prototype.scripted = function (style) {
    var a = this.peek().t === '^' || this.peek().t === '_' ? { nodes: [] } : this.atom(style);
    var sub = null;
    var sup = null;
    for (;;) {
      var t = this.peek();
      if (!t) break;
      if (t.t === 'cmd' && (t.v === 'limits' || t.v === 'nolimits')) { this.i++; continue; }
      if (t.t === 'char' && t.v === "'") {
        var primes = '';
        while (this.peek() && this.peek().t === 'char' && this.peek().v === "'") { primes += '′'; this.i++; }
        sup = [run(primes)].concat(sup || []);
        continue;
      }
      if (t.t === '^' || t.t === '_') {
        this.i++;
        var x = this.argument(style);
        // 90^\circ is the degree sign
        if (t.t === '^' && x.length === 1 && x[0].k === 'run' && (x[0].text === '∘' || x[0].text === '°') && !sub && !sup && a.nodes.length) {
          return a.nodes.concat([run('°', { sty: 'p' })]);
        }
        if (t.t === '^') sup = (sup || []).concat(x);
        else sub = (sub || []).concat(x);
        continue;
      }
      break;
    }
    if (a.nary) return [nary(a.nary, sub, sup, this.operand(style))];
    if (a.limits) return sub || sup ? [limits(a.nodes, sub, sup)] : a.nodes;
    if (!sub && !sup) return a.nodes;
    return [scripts(a.nodes, sub, sup)];
  };

  /** What a sum or integral applies to: everything up to the next relation, plus or minus. */
  Parser.prototype.operand = function (style) {
    var out = [];
    while (this.i < this.k.length) {
      var t = this.peek();
      if (t.t === '}' || t.t === '&' || t.t === 'newline' || t.t === 'end') break;
      if (t.t === 'cmd' && (t.v === 'right' || t.v === 'over' || t.v === 'choose')) break;
      var text = t.t === 'char' ? t.v : t.t === 'cmd' ? own(SYMBOLS, t.v) : null;
      if (out.length && text && RELATIONS.indexOf(text) !== -1) break;
      if (t.t === 'char' && (t.v === ')' || t.v === ']')) break;
      if (t.t === 'char' && (t.v === '(' || t.v === '[')) {
        var close = t.v === '(' ? ')' : ']';
        this.i++;
        var inner = this.list(function (x) { return (x.t === 'char' && x.v === close) || x.t === '}' || x.t === '&' || x.t === 'newline' || x.t === 'end' || (x.t === 'cmd' && x.v === 'right'); }, style);
        out.push(run(t.v));
        out = out.concat(inner);
        if (this.peek() && this.peek().t === 'char' && this.peek().v === close) {
          this.k[this.i] = { t: 'closed', v: close };
          out = out.concat(this.scripted(style));
        }
        continue;
      }
      out = out.concat(this.scripted(style));
    }
    return out;
  };

  Parser.prototype.atom = function (style) {
    var t = this.k[this.i++];
    var o = style || {};
    if (t.t === 'closed') return { nodes: [run(t.v, o)] };
    if (t.t === 'char') return { nodes: [run(t.v === '-' ? '−' : t.v === '*' ? '∗' : t.v, o)] };
    if (t.t === '{') {
      var body = this.list(function (x) { return x.t === '}'; }, style);
      if (this.peek()) this.i++;
      return { nodes: body };
    }
    if (t.t === 'text') return { nodes: this.text(t) };
    if (t.t === 'begin') return { nodes: this.environment(t.v, style) };
    var name = t.v;
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac' || name === 'cfrac') { var n = this.argument(style); return { nodes: [fraction(n, this.argument(style))] }; }
    if (name === 'nicefrac' || name === 'sfrac') { var n2 = this.argument(style); return { nodes: [fraction(n2, this.argument(style), 'skw')] }; }
    if (name === 'binom' || name === 'dbinom' || name === 'tbinom') { var b1 = this.argument(style); return { nodes: [delimiters('(', ')', [[fraction(b1, this.argument(style), 'noBar')]])] }; }
    if (name === 'sqrt') {
      var deg = this.optional();
      var rad = this.argument(style);
      return { nodes: [xml('<m:rad>' + (deg ? '' : '<m:radPr>' + val('degHide', '1') + '</m:radPr>') + '<m:deg>' + (deg ? arg(deg) : '') + '</m:deg>' + el('e', rad) + '</m:rad>')] };
    }
    if (name === 'left') {
      var open = this.delimiter();
      var parts = [[]];
      for (;;) {
        parts[parts.length - 1] = parts[parts.length - 1].concat(this.list(function (x) { return x.t === 'cmd' && (x.v === 'right' || x.v === 'middle'); }, style));
        if (this.isCmd('middle')) { this.i++; var mid = this.delimiter(); if (mid) parts[parts.length - 1].push(run(mid)); continue; }
        break;
      }
      var close = '';
      if (this.isCmd('right')) { this.i++; close = this.delimiter(); }
      return { nodes: [delimiters(open, close, parts)] };
    }
    if (name === 'right') { var stray = this.delimiter(); return { nodes: stray ? [run(stray, o)] : [] }; }
    if (own(NARY, name)) return { nodes: [], nary: NARY[name] };
    if (own(LIMIT_FUNCTIONS, name)) return { nodes: [run(LIMIT_FUNCTIONS[name], { sty: 'p' })].concat(this.functionGap()), limits: true };
    if (FUNCTIONS.indexOf(' ' + name + ' ') !== -1) return { nodes: [run(name, { sty: 'p' })].concat(this.functionGap()) };
    if (own(ACCENTS, name)) return { nodes: [xml('<m:acc><m:accPr>' + val('chr', ACCENTS[name]) + '</m:accPr>' + el('e', this.argument(style)) + '</m:acc>')] };
    if (name === 'overline' || name === 'bar') return { nodes: [xml('<m:bar><m:barPr>' + val('pos', 'top') + '</m:barPr>' + el('e', this.argument(style)) + '</m:bar>')] };
    if (name === 'underline') return { nodes: [xml('<m:bar><m:barPr>' + val('pos', 'bot') + '</m:barPr>' + el('e', this.argument(style)) + '</m:bar>')] };
    if (name === 'overbrace' || name === 'underbrace') {
      var top = name === 'overbrace';
      return { nodes: [xml('<m:groupChr><m:groupChrPr>' + val('chr', top ? '⏞' : '⏟') + val('pos', top ? 'top' : 'bot') + val('vertJc', top ? 'bot' : 'top') + '</m:groupChrPr>' + el('e', this.argument(style)) + '</m:groupChr>')], limits: true };
    }
    if (name === 'overset' || name === 'stackrel') { var over = this.argument(style); return { nodes: [limits(this.argument(style), null, over)] }; }
    if (name === 'underset') { var under = this.argument(style); return { nodes: [limits(this.argument(style), under, null)] }; }
    if (name === 'xrightarrow' || name === 'xleftarrow') {
      var below = this.optional();
      return { nodes: [limits([run(name === 'xrightarrow' ? '⟶' : '⟵')], below, this.argument(style))] };
    }
    if (name === 'boxed' || name === 'fbox') return { nodes: [xml('<m:borderBox>' + el('e', this.argument(style)) + '</m:borderBox>')] };
    if (name === 'cancel' || name === 'bcancel' || name === 'xcancel') {
      return { nodes: [xml('<m:borderBox><m:borderBoxPr>' + val('hideTop', '1') + val('hideBot', '1') + val('hideLeft', '1') + val('hideRight', '1') +
        (name !== 'bcancel' ? val('strikeBLTR', '1') : '') + (name !== 'cancel' ? val('strikeTLBR', '1') : '') + '</m:borderBoxPr>' + el('e', this.argument(style)) + '</m:borderBox>')] };
    }
    if (name === 'phantom' || name === 'hphantom' || name === 'vphantom') return { nodes: [xml('<m:phant><m:phantPr>' + val('show', '0') + '</m:phantPr>' + el('e', this.argument(style)) + '</m:phant>')] };
    if (name === 'not') {
      var next = this.peek() ? this.atom(style).nodes : [];
      if (next.length === 1 && next[0].k === 'run') return { nodes: [run(({ '=': '≠', '∈': '∉', '∣': '∤', '∥': '∦', '⊂': '⊄', '⊆': '⊈', '≡': '≢', '<': '≮', '>': '≯', '≤': '≰', '≥': '≱', '⇒': '⇏' })[next[0].text] || next[0].text + '\u0338')] };
      return { nodes: next };
    }
    if (own(STYLES, name)) return { nodes: this.argument({ sty: STYLES[name] }) };
    if (own(SCRIPTS, name)) return { nodes: this.argument({ scr: SCRIPTS[name], sty: 'p' }) };
    if (name === 'color' || name === 'textcolor') { this.argument(); return { nodes: name === 'textcolor' ? this.argument(style) : [] }; }
    if (name === 'hspace' || name === 'mspace' || name === 'vspace') { this.argument(); return { nodes: name === 'vspace' ? [] : [run('\u2009')] }; }
    if (name === 'label' || name === 'tag') { this.argument(); return { nodes: [] }; }
    if (SPACES.hasOwnProperty(name)) return { nodes: [run(SPACES[name])] };
    if (SYMBOLS.hasOwnProperty(name)) return { nodes: [run(SYMBOLS[name], o)] };
    if (IGNORED.indexOf(' ' + name + ' ') !== -1) return { nodes: [] };
    this.w.push('formula: the command \\' + name + ' is not supported in Word and was written as text');
    return { nodes: [run(name, { sty: 'p' })] };
  };

  /** A thin space between a function name and a letter or number ("sin x"), none before brackets and scripts. */
  Parser.prototype.functionGap = function () {
    var t = this.peek();
    if (!t || t.t === '^' || t.t === '_' || t.t === '}' || t.t === '&' || t.t === 'newline' || t.t === 'end') return [];
    if (t.t === 'char' && !/[0-9A-Za-z]/.test(t.v)) return [];
    if (t.t === 'cmd' && (t.v === 'left' || t.v === 'right' || t.v === 'limits' || SPACES.hasOwnProperty(t.v))) return [];
    return [run('\u2009', { sty: 'p' })];
  };

  /** \text{…}: plain text, which may contain $math$. */
  Parser.prototype.text = function (t) {
    var self = this;
    var out = [];
    String(t.v).split(/(\$[^$]*\$)/).forEach(function (part) {
      if (!part) return;
      if (/^\$[^$]*\$$/.test(part)) { out = out.concat(new Parser(tokenize(part.slice(1, -1)), self.w).list(null)); return; }
      var s = part.replace(/\\([{}%$&#_ ])/g, '$1').replace(/~/g, '\u00a0');
      var n = t.style === 'op' ? run(s, { sty: 'p' }) : run(s, { nor: true });
      if (t.style === 'b') n.bold = true;
      if (t.style === 'i') n.italic = true;
      out.push(n);
    });
    return out;
  };

  Parser.prototype.environment = function (name, style) {
    var columns = null;
    if (name === 'array' || name === 'alignedat') {
      if (name === 'array') this.optional();
      var spec = this.argument();
      if (name === 'array') {
        columns = [];
        spec.forEach(function (n) { if (n.k === 'run') n.text.replace(/[lcr]/g, function (ch) { columns.push({ l: 'left', c: 'center', r: 'right' }[ch]); return ch; }); });
      }
    }
    var rows = [[]];
    for (;;) {
      var cell = this.list(function (x) { return x.t === '&' || x.t === 'newline' || x.t === 'end'; }, style);
      rows[rows.length - 1].push(cell);
      var t = this.peek();
      if (!t) break;
      this.i++;
      if (t.t === 'end') break;
      if (t.t === 'newline') rows.push([]);
    }
    if (rows.length > 1 && rows[rows.length - 1].every(function (c) { return !c.length; })) rows.pop();
    if (ALIGNED.indexOf(' ' + name + ' ') !== -1) {
      // equation array: "&" marks where the lines are aligned
      return [xml('<m:eqArr>' + rows.map(function (r) {
        var line = [];
        r.forEach(function (c, i) { if (i) line.push(run('&')); line = line.concat(c); });
        return el('e', line);
      }).join('') + '</m:eqArr>')];
    }
    if (!DELIMS.hasOwnProperty(name)) this.w.push('formula: the environment ' + name + ' is not supported in Word and was written as a table');
    if (/cases$/.test(name)) columns = ['left'];
    var m = matrix(rows, columns);
    var d = DELIMS[name];
    return d ? [delimiters(d[0], d[1], [[m]])] : [m];
  };

  function convert(latex) {
    var warnings = [];
    var src = String(latex == null ? '' : latex).trim().replace(/^\\\[([\s\S]*)\\\]$/, '$1').replace(/^\\\(([\s\S]*)\\\)$/, '$1').replace(/^\$\$?([\s\S]*?)\$\$?$/, '$1');
    var nodes;
    try {
      nodes = new Parser(tokenize(src), warnings).list(null);
    } catch (e) {
      warnings.push('formula: ' + ((e && e.message) || e) + ' – written as text');
      nodes = [run(src, { nor: true })];
    }
    return { xml: '<m:oMath>' + arg(nodes) + '</m:oMath>', warnings: warnings };
  }

  return { convert: convert };
});
