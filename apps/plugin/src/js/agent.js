/*
 * Client side of the agent loop.
 *
 * The plugin owns the conversation (provider-neutral message format, see
 * apps/server/src/types.ts). Each step: send history + document outline to the
 * proxy -> receive new messages and pending tool calls -> execute them locally
 * in the editor -> append tool results -> repeat until the proxy says done.
 */
(function (window) {
  'use strict';

  var MAX_CLIENT_ROUNDS = 40; // only a safety net, the server counts the steps (MAX_ITERATIONS)
  // One proxy request can include several model calls (server-side tools); reasoning models are slow.
  var REQUEST_TIMEOUT_MS = 300000;
  // History sent to the proxy is compacted to stay well below its limits
  // (apps/server/src/server.ts: 400 messages, 200 000 chars per message, 1 MB body).
  var MAX_HISTORY_MESSAGES = 80;
  var OLD_TOOL_RESULT_CHARS = 1500;
  var MAX_TOOL_RESULT_CHARS = 30000;

  function ProxyError(kind, detail, status) {
    this.name = 'ProxyError';
    this.kind = kind;
    this.detail = detail;
    this.status = status;
    this.message = kind + ': ' + detail;
  }
  ProxyError.prototype = Object.create(Error.prototype);

  function request(settings, path, body, signal) {
    if (signal && signal.aborted) return Promise.reject(new ProxyError('aborted', ''));
    var url = settings.proxyUrl.replace(/\/+$/, '') + path;
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT_MS);
    if (signal) signal.addEventListener('abort', function () { controller.abort(); });
    var init = {
      method: body ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + settings.token },
      signal: controller.signal,
      mode: 'cors',
      credentials: 'omit'
    };
    if (body) {
      init.headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    function mapError(err) {
      if (err instanceof ProxyError) return err;
      if (signal && signal.aborted) return new ProxyError('aborted', '');
      return new ProxyError('network', err && err.message ? err.message : String(err));
    }
    return fetch(url, init).then(function (res) {
      return res.text().then(function (text) {
        clearTimeout(timer);
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        if (res.status === 401) throw new ProxyError('auth', '', 401);
        if (res.status === 429) throw new ProxyError('rateLimit', '', 429);
        if (data && data.error === 'llm_busy') throw new ProxyError('busy', data.message || '', res.status);
        if (!res.ok) throw new ProxyError('server', (data && (data.message || data.error)) || ('HTTP ' + res.status), res.status);
        return data;
      });
    }).catch(function (err) {
      clearTimeout(timer);
      throw mapError(err);
    });
  }

  /**
   * Compact the history for sending: keep the most recent messages (starting at
   * a user message so no tool result loses its tool call) and shorten tool
   * results of earlier turns.
   */
  function compactHistory(messages) {
    var start = 0;
    if (messages.length > MAX_HISTORY_MESSAGES) {
      start = messages.length - MAX_HISTORY_MESSAGES;
      while (start < messages.length && messages[start].role !== 'user') start++;
      if (start >= messages.length) start = 0;
    }
    var lastUser = -1;
    for (var i = messages.length - 1; i >= 0; i--) if (messages[i].role === 'user') { lastUser = i; break; }
    return messages.slice(start).map(function (m, k) {
      var idx = start + k;
      if (m.role === 'tool' && idx < lastUser && m.content && m.content.length > OLD_TOOL_RESULT_CHARS) {
        return { role: 'tool', tool_call_id: m.tool_call_id, name: m.name, content: m.content.slice(0, OLD_TOOL_RESULT_CHARS) + '…(truncated)' };
      }
      return m;
    });
  }

  /** Keep a tool result JSON small enough for the proxy and the model. */
  function toolContent(result) {
    var json = JSON.stringify(result);
    if (json.length <= MAX_TOOL_RESULT_CHARS) return json;
    if (result && result.outline && result.outline.elements) {
      var o = result.outline;
      function shorten(e) {
        var c = {};
        Object.keys(e).forEach(function (k) { c[k] = e[k]; });
        if (c.text && c.text.length > 80) c.text = c.text.slice(0, 80) + '…';
        if (c.abc && c.abc.length > 200) c.abc = c.abc.slice(0, 200) + '…';
        if (c.frames) c.frames = c.frames.map(function (f) { return Object.assign({}, f, { elements: f.elements.map(shorten) }); });
        return c;
      }
      var els = o.elements.map(shorten);
      // Drop elements farthest from the cursor until it fits.
      var cursor = o.cursor_index == null ? 0 : o.cursor_index;
      var small = { ok: true, outline: { total_elements: o.total_elements, cursor_index: o.cursor_index, cursor_frame: o.cursor_frame, truncated: true, elements: els, design: o.design } };
      json = JSON.stringify(small);
      while (json.length > MAX_TOOL_RESULT_CHARS && els.length > 1) {
        var first = Math.abs(els[0].index - cursor);
        var last = Math.abs(els[els.length - 1].index - cursor);
        if (first > last) els.shift(); else els.pop();
        json = JSON.stringify(small);
      }
      return json;
    }
    return json.slice(0, MAX_TOOL_RESULT_CHARS);
  }

  /** The user's house style (settings) as the AI sees it. */
  function preferences(settings) {
    return { theme: settings.theme || 'modern', school: settings.school || '', has_logo: !!settings.logo };
  }

  /** The document as the AI sees it: elements, house style and – when it has one – the design of its own. */
  function outline(settings) {
    return window.MusicEditor.getOutline().then(function (o) {
      return window.WorksheetDoc.describeDesign().then(function (design) {
        o.preferences = preferences(settings);
        if (design) o.design = design;
        return o;
      });
    });
  }

  /**
   * @param {object} hooks
   *   getSettings(): settings
   *   onMessage(msg): an assistant text message arrived
   *   onToolStart(call) / onToolDone(call, result)
   *   confirmInsert(call, rendered): Promise<boolean> – preview (only if autoInsert is off)
   */
  function ChatAgent(hooks) {
    this.hooks = hooks;
    this.messages = [];
    this.busy = false;
    this.controller = null;
  }

  ChatAgent.prototype.reset = function () {
    this.abort();
    // A running send() keeps writing into its own (old) array, never into the new one.
    this.messages = [];
  };

  ChatAgent.prototype.abort = function () {
    if (this.controller) this.controller.abort();
  };

  /** Make sure every tool call in the history has a result (e.g. after an abort). */
  ChatAgent.prototype._closeOpenCalls = function (reason, messages) {
    var list = messages || this.messages;
    var open = {};
    list.forEach(function (m) {
      if (m.role === 'assistant' && m.tool_calls) m.tool_calls.forEach(function (c) { open[c.id] = c; });
      if (m.role === 'tool') delete open[m.tool_call_id];
    });
    Object.keys(open).forEach(function (id) {
      list.push({ role: 'tool', tool_call_id: id, name: open[id].name, content: JSON.stringify({ ok: false, error: reason }) });
    });
  };

  ChatAgent.prototype.send = function (text) {
    var self = this;
    if (this.busy) return Promise.reject(new Error('busy'));
    this.busy = true;
    this.controller = new AbortController();
    var signal = this.controller.signal;
    // All writes of this send() go to `msgs`. After reset() this.messages is a
    // new array, so late results of an aborted run cannot corrupt the new chat.
    var msgs = this.messages;
    this._closeOpenCalls('aborted by user', msgs);
    var question = { role: 'user', content: text };
    msgs.push(question);
    var rounds = 0;
    function current() { return self.messages === msgs && !signal.aborted; }

    function step() {
      if (signal.aborted) throw new ProxyError('aborted', '');
      if (++rounds > MAX_CLIENT_ROUNDS) throw new ProxyError('maxRounds', '');
      return outline(self.hooks.getSettings()).catch(function () { return null; }).then(function (ctx) {
        return request(self.hooks.getSettings(), '/v1/chat', { messages: compactHistory(msgs), document_context: ctx || undefined }, signal);
      }).then(function (resp) {
        if (!current()) throw new ProxyError('aborted', '');
        (resp.messages || []).forEach(function (m) {
          msgs.push(m);
          if (m.role === 'assistant' && m.content && m.content.trim()) self.hooks.onMessage(m);
          if (m.role === 'tool' && self.hooks.onServerTool) self.hooks.onServerTool(m);
        });
        var calls = resp.pending_tool_calls || [];
        if (resp.done || !calls.length) return null;
        // Execute sequentially – insert positions depend on previous inserts.
        return calls.reduce(function (p, call) {
          return p.then(function () {
            if (!current()) throw new ProxyError('aborted', '');
            self.hooks.onToolStart(call);
            return self.executeTool(call, signal).catch(function (e) {
              return { ok: false, error: e && e.message ? e.message : String(e) };
            }).then(function (result) {
              msgs.push({ role: 'tool', tool_call_id: call.id, name: call.name, content: toolContent(result) });
              if (self.messages === msgs) self.hooks.onToolDone(call, result);
            });
          });
        }, Promise.resolve()).then(step);
      });
    }

    return step().then(function () {
      self.busy = false;
    }, function (err) {
      self.busy = false;
      self._closeOpenCalls(err && err.kind === 'aborted' ? 'aborted by user' : 'client error', msgs);
      // Refused before anything happened: it can be sent again after signing in.
      if (err && err.kind === 'auth' && msgs[msgs.length - 1] === question) { msgs.pop(); err.unsent = true; }
      throw err;
    });
  };

  /** Execute a client tool call in the editor. Returns a JSON-serialisable result for the model. */
  ChatAgent.prototype.executeTool = function (call, signal) {
    var self = this;
    var args = call.arguments || {};
    var settings = this.hooks.getSettings();

    if (call.name === 'get_document_outline') {
      return outline(settings).then(function (o) { return { ok: true, outline: o }; });
    }

    if (call.name === 'replace_staff') return this.replaceStaff(call, signal);
    if (call.name === 'setup_page') return this.setupPage(call, signal);
    if (call.name === 'check_worksheet') {
      return window.WorksheetDoc.checkData().then(function (data) {
        var r = window.WorksheetCheck.check(data, { grade: args.grade, max_pages: args.max_pages });
        return { ok: true, passed: r.ok, summary: r.summary, stats: r.stats, tasks: r.tasks, issues: r.issues.slice(0, 40) };
      });
    }
    if (call.name === 'view_pages') return window.WorksheetPages.view(args); // only for AI programs, see MCP_ONLY_TOOLS on the server
    if (call.name === 'insert_blocks' || call.name === 'replace_elements') return this.editBlocks(call, signal);
    if (call.name === 'delete_elements') return this.deleteElements(call, signal);
    if (call.name === 'get_elements') {
      return window.WorksheetDoc.getElements(Number(args.from), args.to == null ? Number(args.from) : Number(args.to), args.frame)
        .then(function (r) { return r.error ? { ok: false, error: r.error } : { ok: true, frame: args.frame, total_elements: r.total_elements, elements: r.elements }; });
    }

    var abc;
    if (call.name === 'insert_staff') {
      var v = window.MusicAbc.validateAbc(args.abc, { requireClef: true });
      if (!v.valid) return Promise.resolve({ ok: false, error: 'Invalid ABC: ' + window.MusicAbc.formatValidationErrors(v) });
      abc = v.normalized;
    } else if (call.name === 'insert_empty_staves') {
      abc = window.MusicAbc.emptyStavesAbc({ clef: args.clef, count: args.count, measures: args.measures });
    } else {
      return Promise.resolve({ ok: false, error: 'Unknown tool ' + call.name });
    }

    // Into the frame of a template: like the other blocks. (In Word nothing can be written into frames.)
    return window.WorksheetDoc.docInfo(insertTarget(args)).then(function (info) {
      if (info.error) return { ok: false, inserted: false, error: info.error };
      if (!info.frame) return self.insertStaff(call, abc, signal);
      var block = { type: 'staff', abc: abc, width_cm: Number(args.width_cm) || settings.widthCm };
      return self.editBlocks({ id: call.id, name: 'insert_blocks', arguments: { blocks: [block], position: args.position, frame: args.frame, after_frame: args.after_frame } }, signal);
    });
  };

  function insertTarget(args) { return { op: 'insert', position: args.position, frame: args.frame, after_frame: args.after_frame }; }

  /** insert_staff / insert_empty_staves outside of a frame. */
  ChatAgent.prototype.insertStaff = function (call, abc, signal) {
    var self = this;
    var args = call.arguments || {};
    var settings = this.hooks.getSettings();
    var widthCm = Number(args.width_cm) || settings.widthCm;
    return window.MusicRenderer.renderPng(abc, { widthCm: widthCm, dpi: settings.dpi }).then(function (rendered) {
      if (signal && signal.aborted) return { ok: false, inserted: false, error: 'aborted by user' };
      var confirm = settings.autoInsert ? Promise.resolve(true) : self.hooks.confirmInsert(call, rendered, abc, signal);
      return confirm.then(function (accepted) {
        if (signal && signal.aborted) return { ok: false, inserted: false, error: 'aborted by user' };
        if (!accepted) return { ok: true, inserted: false, reason: 'The user discarded the preview.' };
        return window.MusicEditor.insertImage({
          dataUrl: rendered.dataUrl,
          widthMm: rendered.widthMm,
          heightMm: rendered.heightMm,
          abc: abc,
          position: args.position,
          frame: args.frame,
          method: settings.insertMethod
        }).then(function (r) {
          if (!r.ok) return { ok: false, inserted: false, error: r.error };
          var out = { ok: true, inserted: true, index: r.index, method: r.method, alt_text_set: !!r.alt_text };
          if (r.warnings && r.warnings.indexOf('cursor') !== -1) out.note = 'Inserted at the cursor because the requested position could not be reached.';
          if (rendered.warnings && rendered.warnings.length) out.render_warnings = rendered.warnings.slice(0, 5);
          return out;
        });
      });
    });
  };

  /** Layout elements for the editor command: images without their SVG source (only the raster is needed). */
  function forEditor(elements) {
    return (elements || []).map(function (e) {
      if (e.t === 'table') {
        var t = {};
        Object.keys(e).forEach(function (k) { t[k] = e[k]; });
        t.rows = e.rows.map(function (row) {
          return { height: row.height, cells: row.cells.map(function (c) {
            var cc = {};
            Object.keys(c).forEach(function (k) { cc[k] = c[k]; });
            cc.content = forEditor(c.content);
            return cc;
          }) };
        });
        return t;
      }
      var p = {};
      Object.keys(e).forEach(function (k) { p[k] = e[k]; });
      p.runs = (e.runs || []).map(function (r) {
        if (!r.image) return r;
        var im = r.image;
        return { image: { dataUrl: im.dataUrl, wEmu: im.wEmu, hEmu: im.hEmu, alt: im.alt, title: im.title, kind: im.kind } };
      });
      return p;
    });
  }

  /** What the AI is told about the frame it wrote into (Frames.finish). */
  function frameResult(out, frame) {
    if (!frame) return out;
    out.frame = frame.number;
    out.frames = frame.frames;
    if (frame.free_mm == null) return out;
    out.free_mm = frame.free_mm;
    if (frame.free_mm < -1) {
      out.overflow = 'TOO MUCH: the content is ' + Math.ceil(-frame.free_mm) + ' mm higher than frame ' + frame.number +
        (frame.too_much_from == null ? '' : ', element ' + frame.too_much_from + ' of the frame and what follows do not fit') + '. Correct this now. Only a few mm: make ' +
        'pictures, tables or writing lines a little smaller. More: delete the last tasks from this frame and insert them on a new sheet (frame: "new", ' +
        'after_frame: ' + frame.number + '). Never make the font smaller.';
    }
    return out;
  }

  /** insert_blocks / replace_elements: worksheet content (title, tasks, tables, puzzles, graphics, staves …). */
  ChatAgent.prototype.editBlocks = function (call, signal) {
    var self = this;
    var args = call.arguments || {};
    var settings = this.hooks.getSettings();
    var replacing = call.name === 'replace_elements';
    var target = replacing ? { op: 'replace', from: args.from, to: args.to, frame: args.frame } : insertTarget(args);
    return window.WorksheetDoc.prepare(args.blocks, settings, { theme: args.theme, lang: args.lang, target: target }).then(function (prep) {
      if (signal && signal.aborted) return { ok: false, error: 'aborted by user' };
      if (prep.error) return { ok: false, error: prep.error };
      // Everything was left out (a name line below a header that has one): the old content must not go without a replacement.
      if (!prep.elements.length) return { ok: false, error: 'Nothing was changed, there is nothing to insert: ' + (prep.warnings.join(' ') || 'the blocks are empty.') };
      var confirm = settings.autoInsert
        ? Promise.resolve(true)
        : self.hooks.confirmInsert(call, { element: window.WorksheetDoc.renderPreview(prep.elements, { textWidthMm: prep.textWidthMm }) }, null, signal);
      return confirm.then(function (accepted) {
        if (signal && signal.aborted) return { ok: false, error: 'aborted by user' };
        if (!accepted) return replacing ? { ok: true, replaced: false, reason: 'The user discarded the preview.' } : { ok: true, inserted: false, reason: 'The user discarded the preview.' };
        var req = Object.assign({ elements: forEditor(prep.elements) }, target);
        if (prep.storeTheme) req.theme = prep.storeTheme;
        if (prep.storeLang) req.lang = prep.storeLang;
        return window.WorksheetDoc.editBlocks(req).then(function (r) {
          if (!r.ok) return { ok: false, error: r.error };
          var out = frameResult({ ok: true, count: r.count, first_index: r.first_index, last_index: r.last_index, theme: prep.theme }, r.frame);
          if (replacing) { out.replaced = true; out.removed = r.removed; } else { out.inserted = true; }
          var warnings = (r.warnings || []).concat(prep.warnings || []);
          if (warnings.length) out.warnings = warnings.slice(0, 8);
          if (r.math && r.math.converted < r.math.equations) out.math_note = (r.math.equations - r.math.converted) + ' formula(s) could not be converted – check the LaTeX.';
          out.note = 'Indices of later elements have shifted. Call get_document_outline before further edits further down.';
          return out;
        });
      });
    });
  };

  /** setup_page: paper, orientation, margins, columns, header/footer, theme. */
  ChatAgent.prototype.setupPage = function (call, signal) {
    var self = this;
    var args = call.arguments || {};
    var settings = this.hooks.getSettings();
    var list = document.createElement('ul');
    list.className = 'delete-list';
    Object.keys(args).forEach(function (k) {
      var li = document.createElement('li');
      var v = args[k];
      li.textContent = k + ': ' + (typeof v === 'object' ? Object.keys(v).map(function (x) { return x + ' = ' + v[x]; }).join(', ') : String(v));
      list.appendChild(li);
    });
    var confirm = settings.autoInsert ? Promise.resolve(true) : self.hooks.confirmInsert(call, { element: list }, null, signal);
    return confirm.then(function (accepted) {
      if (signal && signal.aborted) return { ok: false, error: 'aborted by user' };
      if (!accepted) return { ok: true, changed: false, reason: 'The user declined the page setup.' };
      return window.WorksheetDoc.setupPage(args, settings).then(function (r) {
        if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'page setup failed' };
        var out = { ok: true, changed: r.changed };
        if (args.logo && !settings.logo) out.note = 'No logo is configured in the plugin settings – the header has no logo.';
        if (r.warnings && r.warnings.length) out.warnings = r.warnings.slice(0, 5);
        return out;
      });
    });
  };

  /** delete_elements: always asks for confirmation unless auto insert is on. */
  ChatAgent.prototype.deleteElements = function (call, signal) {
    var self = this;
    var args = call.arguments || {};
    var settings = this.hooks.getSettings();
    var from = Number(args.from);
    var to = args.to == null ? from : Number(args.to);
    // design(): new content that follows is to look like what is deleted here.
    return window.WorksheetDoc.design().then(function () { return window.WorksheetDoc.getElements(from, to, args.frame); }).then(function (info) {
      if (info.error) return { ok: false, error: info.error };
      var list = document.createElement('ul');
      list.className = 'delete-list';
      (info.elements || []).forEach(function (e) {
        var li = document.createElement('li');
        li.textContent = '[' + e.index + '] ' + (e.frames ? 'ganzes Blatt (Rahmen ' + e.frames.join(', ') + ')' : e.text ? e.text.slice(0, 80) : e.abc ? '♪ ' + e.abc.split('\n').pop() : e.rows ? 'Tabelle ' + e.rows.length + '×' + ((e.rows[0] || []).length) : '(leer)');
        list.appendChild(li);
      });
      var confirm = settings.autoInsert ? Promise.resolve(true) : self.hooks.confirmInsert(call, { element: list }, null, signal);
      return confirm.then(function (accepted) {
        if (signal && signal.aborted) return { ok: false, error: 'aborted by user' };
        if (!accepted) return { ok: true, deleted: false, reason: 'The user did not confirm the deletion.' };
        return window.WorksheetDoc.editBlocks({ op: 'delete', from: from, to: to, frame: args.frame }).then(function (r) {
          if (!r.ok) return { ok: false, error: r.error };
          var out = frameResult({ ok: true, deleted: true, removed_count: r.removed.length, removed: r.removed, note: 'Indices of later elements have shifted.' }, r.frame);
          if (r.warnings && r.warnings.length) out.warnings = r.warnings.slice(0, 8);
          return out;
        });
      });
    });
  };

  /** replace_staff: change an existing staff (keeps its width unless width_cm is given). */
  ChatAgent.prototype.replaceStaff = function (call, signal) {
    var self = this;
    var args = call.arguments || {};
    var settings = this.hooks.getSettings();
    var v = window.MusicAbc.validateAbc(args.abc, { requireClef: true });
    if (!v.valid) return Promise.resolve({ ok: false, error: 'Invalid ABC: ' + window.MusicAbc.formatValidationErrors(v) });
    var abc = v.normalized;
    var index = Number(args.index);
    return window.MusicEditor.getStaffAt(index, args.frame).then(function (staff) {
      if (!staff || !staff.found) return { ok: false, replaced: false, error: (staff && staff.error) || 'no staff at element ' + index };
      var widthCm = Number(args.width_cm) || (staff.width_mm ? Math.round(staff.width_mm) / 10 : settings.widthCm);
      return window.MusicRenderer.renderPng(abc, { widthCm: widthCm, dpi: settings.dpi }).then(function (rendered) {
        if (signal && signal.aborted) return { ok: false, replaced: false, error: 'aborted by user' };
        var confirm = settings.autoInsert ? Promise.resolve(true) : self.hooks.confirmInsert(call, rendered, abc, signal);
        return confirm.then(function (accepted) {
          if (signal && signal.aborted) return { ok: false, replaced: false, error: 'aborted by user' };
          if (!accepted) return { ok: true, replaced: false, reason: 'The user discarded the preview.' };
          return window.MusicEditor.replaceStaffAt(index, staff.drawing, {
            dataUrl: rendered.dataUrl,
            widthMm: rendered.widthMm,
            heightMm: rendered.heightMm,
            abc: abc
          }, args.frame).then(function (r) {
            if (!r || !r.ok) return { ok: false, replaced: false, error: (r && r.error) || 'replace failed' };
            return { ok: true, replaced: true, index: index, method: r.method, alt_text_set: !!r.alt_text, previous_abc: staff.abc };
          });
        });
      });
    });
  };

  /** GET /v1/info – used by the settings view to test the connection. */
  function testConnection(settings) {
    return request(settings, '/v1/info', null, null);
  }

  window.MusicAgent = {
    ChatAgent: ChatAgent,
    request: request,
    _compactHistory: compactHistory,
    _toolContent: toolContent,
    ProxyError: ProxyError,
    testConnection: testConnection
  };
})(window);
