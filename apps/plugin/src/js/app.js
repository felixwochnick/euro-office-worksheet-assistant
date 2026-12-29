/*
 * Panel UI: chat view and/or the tab "KI" for the user's own AI program (ai-view.js), both behind the sign-in
 * (sign-in.js); manual ABC editor, settings.
 */
(function (window) {
  'use strict';

  var Abc = window.MusicAbc;
  var I18n = window.MusicI18n;
  var Settings = window.MusicSettings;
  var Renderer = window.MusicRenderer;
  var Editor = window.MusicEditor;
  var t = I18n.t;

  var TEMPLATES = {
    emptyTreble: function () { return Abc.emptyStavesAbc({ clef: 'treble', count: 1 }); },
    emptyBass: function () { return Abc.emptyStavesAbc({ clef: 'bass', count: 1 }); },
    // "Alle meine Entchen" – traditional German children's song (public domain)
    melody: function () {
      return 'X:1\nT:Alle meine Entchen\nM:4/4\nL:1/4\nK:C clef=treble\n' +
        'C D E F | G2 G2 | A A A A | G4 | A A A A | G4 |\n' +
        'w: Al-le mei-ne Ent-chen schwim-men auf dem See, schwim-men auf dem See,\n' +
        'F F F F | E2 E2 | D D D D | C4 |]\n' +
        "w: Köpf-chen in das Was-ser, Schwänz-chen in die Höh'.";
    },
    scale: function () { return 'X:1\nM:none\nL:1/4\nK:C clef=treble\nC D E F G A B c |]'; },
    bassScale: function () { return 'X:1\nM:none\nL:1/4\nK:C clef=bass\nC, D, E, F, G, A, B, C |]'; }
  };

  // Tool calls that do not change the document
  var READ_ONLY = ['get_document_outline', 'get_elements', 'check_worksheet', 'view_pages'];
  // The server did not answer: ask again after this time.
  var RETRY_MS = 15000;
  // Longest time to wait for the answer what the server offers.
  var META_TIMEOUT_MS = 10000;

  var settings = Settings.load();
  var agent = null;
  var bridge = null;
  var aiView = null;
  var signIn = null;
  // Last state of the bridge: { status, detail }
  var access = { status: 'off', detail: null };
  // GET /v1/meta of the server at the saved address (auth mode, MCP, chat available); null = unknown
  var savedMeta = null;
  // The saved address for which savedMeta is the answer (null: it did not answer); '' = not asked yet
  var askedUrl = '';
  // The same for the address in the settings form, which may be a new one
  var formMeta = null;
  var retryTimer = null;
  var chatGeneration = 0;
  var started = false;

  function $(id) { return document.getElementById(id); }

  function show(el, text, kind) {
    el.textContent = text;
    el.className = 'message' + (kind ? ' ' + kind : '');
  }

  function errorText(err) {
    if (err && err.name === 'ProxyError') {
      if (err.kind === 'auth') return t('error.auth');
      if (err.kind === 'rateLimit') return t('error.rateLimit');
      if (err.kind === 'busy') return t('error.busy');
      if (err.kind === 'network') return t('error.network', { detail: err.detail });
      if (err.kind === 'maxRounds') return t('error.maxRounds');
      if (err.kind === 'aborted') return t('chat.stopped');
      return t('error.server', { detail: err.detail });
    }
    return String(err && err.message ? err.message : err);
  }

  // ---------------------------------------------------------------------------
  // Tabs
  // ---------------------------------------------------------------------------
  function openTab(name) {
    // The chat and "KI" need the server: the sign-in stands in front of them until the panel may use it.
    var view = (name === 'chat' || name === 'ai') && signIn && signIn.visible() ? 'sign-in' : 'view-' + name;
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === name); });
    document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('active', v.id === view); });
    if (name === 'manual') loadOutlineOptions();
    // Messages added while the chat was hidden (e.g. MCP calls) did not scroll the log.
    if (name === 'chat') { var log = $('chat-log'); log.scrollTop = log.scrollHeight; }
  }

  function initTabs() {
    document.querySelectorAll('.tab').forEach(function (btn) {
      btn.addEventListener('click', function () { openTab(btn.getAttribute('data-tab')); });
    });
  }

  function tabButton(name) { return document.querySelector('.tab[data-tab=' + name + ']'); }

  function firstTab() { return tabButton('chat').classList.contains('hidden') ? 'ai' : 'chat'; }

  function isNextcloud(m) { return !!(m && m.auth_mode === 'nextcloud'); }

  /**
   * The tabs: the chat when the server has a model (never with the app on this computer), "KI" when it has none. With
   * Nextcloud both, because everybody can connect an own assistant there.
   */
  function updateMode() {
    var chat = savedMeta ? savedMeta.chat !== false : !usesApp();
    var ai = !chat || (isNextcloud(savedMeta) && !!savedMeta.mcp);
    var active = document.querySelector('.tab.active').getAttribute('data-tab');
    tabButton('chat').classList.toggle('hidden', !chat);
    tabButton('ai').classList.toggle('hidden', !ai);
    tabButton('ai').setAttribute('data-i18n', chat ? 'tab.ownAi' : 'tab.ai');
    tabButton('ai').textContent = t(chat ? 'tab.ownAi' : 'tab.ai');
    // Changes of an AI program are never previewed: the switch only concerns the chat.
    $('s-auto-field').classList.toggle('hidden', !chat);
    updateSignIn();
    openTabIfChanged(tabButton(active).classList.contains('hidden') ? firstTab() : active);
    updateAiView();
  }

  function openTabIfChanged(name) {
    if (!tabButton(name).classList.contains('active')) openTab(name);
  }

  function updateAiView() {
    if (!aiView) return;
    var name = { connected: 'connected', connecting: 'connecting', auth: 'refused', origin: 'refused', error: 'no-server' }[access.status] || 'off';
    var detail = typeof access.detail === 'string' ? access.detail : '';
    if (access.status === 'origin') detail = 'CORS_ORIGINS';
    if (name === 'no-server' && usesApp()) name = 'no-app';
    if (name === 'off' && settings.mcpEnabled) name = 'connecting'; // the bridge starts in a moment
    if (savedMeta && !savedMeta.mcp) name = 'unavailable';
    aiView.update({
      name: name, detail: detail, local: usesApp(), url: mcpUrl(), auth: (savedMeta && savedMeta.mcp && savedMeta.mcp.auth) || ''
    });
  }

  function setAccess(on) {
    adopt(Settings.save({ mcpEnabled: on, accessOff: !on }));
  }

  function initAiView() {
    aiView = new window.WorksheetAiView.AiView({
      onEnable: setAccess,
      onSettings: function () { $('s-advanced').open = true; openTab('settings'); }
    });
  }

  // ---------------------------------------------------------------------------
  // Sign-in
  // ---------------------------------------------------------------------------
  /** What is missing before the panel can use the server, see SignIn.update(). */
  function signInState() {
    var managed = Settings.managedUrl();
    var state = { name: 'hidden', url: settings.proxyUrl, managed: !!managed && managed === settings.proxyUrl };
    if (usesApp()) return state;
    if (!settings.proxyUrl) state.name = 'address';
    // Signed in already: no card that disappears again after a moment.
    else if (askedUrl !== settings.proxyUrl) state.name = settings.token && !signIn.visible() ? 'hidden' : 'loading';
    else if (!savedMeta) state.name = 'unreachable';
    else if (!settings.token) state.name = isNextcloud(savedMeta) ? 'nextcloud' : 'token';
    return state;
  }

  function updateSignIn() {
    if (!signIn) return;
    var state = signInState();
    signIn.update(state);
    clearTimeout(retryTimer);
    if (state.name === 'unreachable') retryTimer = setTimeout(function () { refreshMeta(settings.proxyUrl); }, RETRY_MS);
  }

  /**
   * Use saved settings. All open documents share them, so the result of saving may contain what was changed in the
   * panel of another document (signed in or out there, another server).
   */
  function adopt(next) {
    var before = settings;
    var moved = next.proxyUrl !== before.proxyUrl;
    settings = next;
    if (moved) { savedMeta = null; askedUrl = ''; }
    if (next.language !== before.language) { I18n.setLanguage(next.language); I18n.apply(); signIn.render(); }
    $('chat-auto').checked = next.autoInsert;
    fillSettings(true);
    if (bridge) bridge.update();
    if (moved) refreshMeta(settings.proxyUrl);
  }

  /** Save the connection. Address and sign-in always together: a sign-in belongs to one server. */
  function saveConnection(values) {
    adopt(Settings.save(Object.assign({ proxyUrl: settings.proxyUrl, token: settings.token, userName: settings.userName }, values)));
  }

  /** Signed in or the access code accepted: the user's AI program may work here, too, unless it was switched off. */
  function signedIn(token, userName) {
    var values = { token: token, userName: userName };
    if (savedMeta && savedMeta.mcp && !settings.accessOff) values.mcpEnabled = true;
    saveConnection(values);
    if (!Settings.isPersistent()) {
      addChat('tool', t('signin.notStored'));
      aiView.notice(t('signin.notStored'));
    }
  }

  /** The app's own token comes from local-config.js; every other sign-in or access code can be entered again. */
  function canSignIn() { return !!savedMeta && !usesApp(); }

  /**
   * The server does not accept this sign-in or access code (any more): ask for it again, unless the panel of another
   * document has saved a newer one. Returns true when there is one to go on with.
   */
  function signInExpired(rejected) {
    var stored = Settings.load();
    if (stored.token !== rejected || stored.proxyUrl !== settings.proxyUrl) adopt(stored);
    else saveConnection({ token: '', userName: '' });
    if (settings.token) return true;
    signIn.notice(t(isNextcloud(savedMeta) ? 'signin.again' : 'signin.codeAgain'));
    refreshMeta(settings.proxyUrl); // the administrator may have changed how people sign in
    return false;
  }

  function useAddress(text) {
    var url = Settings.normalizeUrl(text);
    if (!url) { signIn.error(t('signin.badAddress')); return; }
    signIn.busy(true);
    readMeta(url).then(function (m) {
      signIn.busy(false);
      if (!m) { signIn.error(t('signin.noServer', { url: url })); return; }
      if (url !== settings.proxyUrl) saveConnection({ proxyUrl: url, token: '', userName: '' });
      setMeta(url, m);
    });
  }

  function useCode(code) {
    var url = settings.proxyUrl;
    signIn.busy(true);
    window.MusicAgent.testConnection({ proxyUrl: url, token: code }).then(function () {
      signIn.busy(false);
      if (url === settings.proxyUrl) signedIn(code, '');
    }, function (err) {
      signIn.busy(false);
      signIn.error(err && err.kind === 'auth' ? t('signin.badCode') : errorText(err));
    });
  }

  function initSignIn() {
    signIn = new window.WorksheetSignIn.SignIn({
      request: function (url, path, body) { return window.MusicAgent.request({ proxyUrl: url, token: '' }, path, body, null); },
      errorText: errorText,
      onAddress: useAddress,
      onCode: useCode,
      onSignedIn: function (r) { if (r.url === settings.proxyUrl) signedIn(r.token, r.userName); },
      onRetry: function () { askedUrl = ''; refreshMeta(settings.proxyUrl); updateSignIn(); },
      onChange: function () { openTab(document.querySelector('.tab.active').getAttribute('data-tab')); }
    });
  }

  // ---------------------------------------------------------------------------
  // Chat
  // ---------------------------------------------------------------------------
  /**
   * Assistant messages: models often answer with a little Markdown. Render **bold**, list items and headings with
   * DOM nodes (never as HTML), drop other emphasis markers.
   */
  function appendRich(div, text) {
    String(text).split('\n').forEach(function (line, i) {
      if (i) div.appendChild(document.createElement('br'));
      var item = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
      if (item) {
        var num = /^\s*(\d+[.)])/.exec(line);
        div.appendChild(document.createTextNode((num ? num[1] : '•') + ' '));
        line = item[1];
      }
      var heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
      if (heading) line = '**' + heading[1].replace(/\*\*/g, '') + '**';
      line.split(/(\*\*[^*]+\*\*)/).forEach(function (part) {
        var bold = /^\*\*([^*]+)\*\*$/.exec(part);
        if (bold) {
          var strong = document.createElement('strong');
          strong.textContent = bold[1];
          div.appendChild(strong);
        } else if (part) {
          div.appendChild(document.createTextNode(part.replace(/(^|\s)[*_]([^*_\s][^*_]*)[*_](?=\s|[.,;:!?]|$)/g, '$1$2').replace(/`([^`]+)`/g, '$1')));
        }
      });
    });
  }

  function addChat(cls, text) {
    var log = $('chat-log');
    var div = document.createElement('div');
    div.className = 'msg ' + cls;
    if (cls === 'assistant') appendRich(div, text);
    else div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function toolLabel(call) {
    var label = t('tool.' + call.name);
    if (call.name === 'insert_staff') {
      var title = /^T:(.*)$/m.exec(call.arguments.abc || '');
      if (title) label += ' „' + title[1].trim() + '“';
    }
    return label;
  }

  function fallbackNote(result) {
    if (!result || !result.method || result.method === 'api') return '';
    var extra = '';
    if (result.alt_text_set === false) extra += t('warning.noAlt');
    if (result.note) extra += t('warning.cursorInstead');
    return ' ' + t('warning.fallback', { method: result.method, extra: extra });
  }

  function confirmInsert(call, rendered, abc, signal) {
    return new Promise(function (resolve) {
      if (signal && signal.aborted) { resolve(false); return; }
      var log = $('chat-log');
      var card = document.createElement('div');
      card.className = 'card';
      var title = document.createElement('div');
      title.className = 'title';
      var replacing = call.name === 'replace_staff' || call.name === 'replace_elements';
      var deleting = call.name === 'delete_elements';
      var applying = call.name === 'setup_page';
      title.textContent = t(deleting ? 'preview.titleDelete' : replacing ? 'preview.titleReplace' : applying ? 'preview.titleSetup' : 'preview.title') + ' – ' + toolLabel(call);
      var preview = document.createElement('div');
      preview.className = rendered.element ? 'preview-doc' : 'preview';
      if (rendered.element) {
        // Worksheet blocks (DOM built with textContent, no HTML from the model) or the text to delete.
        preview.appendChild(rendered.element);
      } else {
        var img = document.createElement('img');
        img.src = rendered.dataUrl;
        img.alt = 'preview';
        preview.appendChild(img);
      }
      var row = document.createElement('div');
      row.className = 'row';
      var yes = document.createElement('button');
      yes.className = 'primary';
      yes.textContent = t(deleting ? 'preview.delete' : replacing ? 'preview.replace' : applying ? 'preview.apply' : 'preview.insert');
      if (deleting) yes.className = 'danger';
      var no = document.createElement('button');
      no.className = 'secondary';
      no.textContent = t('preview.discard');
      row.appendChild(yes);
      row.appendChild(no);
      card.appendChild(title);
      card.appendChild(preview);
      card.appendChild(row);
      log.appendChild(card);
      log.scrollTop = log.scrollHeight;
      // The loading bar (with the Stop button) stays visible: Stop and "Neuer Chat"
      // abort the run and thereby discard the open preview.
      var settled = false;
      function done(v) {
        if (settled) return;
        settled = true;
        yes.disabled = true;
        no.disabled = true;
        card.classList.add(v ? 'accepted' : 'rejected');
        resolve(v);
      }
      yes.addEventListener('click', function () { done(true); });
      no.addEventListener('click', function () { done(false); });
      if (signal) signal.addEventListener('abort', function () { done(false); });
    });
  }

  /** Short status text of an executed tool call (chat and MCP). */
  function toolStatus(call, result) {
    var status;
    if (!result || !result.ok) return t('tool.failed', { error: (result && result.error) || '?' });
    if (result.inserted === false || result.replaced === false || result.deleted === false) status = t('tool.rejected');
    else if (call.name === 'get_document_outline') status = '✓';
    else if (call.name === 'insert_blocks' || call.name === 'replace_elements') status = result.count === 1 ? t('tool.insertedAt', { index: result.first_index }) : t('tool.blocksAt', { count: result.count, from: result.first_index, to: result.last_index });
    else if (call.name === 'delete_elements') status = result.removed_count === 1 ? t('tool.deletedOne') : t('tool.deletedRange', { count: result.removed_count });
    else if (call.name === 'setup_page') status = result.changed === false ? t('tool.rejected') : t('tool.pageDone');
    else if (call.name === 'check_worksheet') status = t(result.passed ? 'tool.checkOk' : 'tool.checkIssues', { count: (result.issues || []).length });
    else if (call.name === 'get_elements') status = t('tool.read');
    else if (call.name === 'view_pages') status = t('tool.viewed', { pages: result.shown.join(', ') });
    else if (result.replaced) status = t('tool.replacedAt', { index: result.index });
    else if (result.index != null) status = t('tool.insertedAt', { index: result.index });
    else status = t('tool.inserted');
    return status + fallbackNote(result);
  }

  function setLoading(on) {
    $('chat-loading').classList.toggle('hidden', !on);
    $('chat-send').disabled = on;
  }

  function resetChat() {
    chatGeneration++;
    agent.reset();
    setLoading(false);
    $('chat-log').innerHTML = '';
    addChat('assistant', t('chat.welcome'));
  }

  function initChat() {
    agent = new window.MusicAgent.ChatAgent({
      getSettings: function () { return settings; },
      onMessage: function (m) { addChat('assistant', m.content); },
      onServerTool: function (m) {
        if (m.name !== 'convert_german_notes') return;
        var r = null;
        try { r = JSON.parse(m.content); } catch (e) { r = null; }
        if (!r || !r.notes) { addChat('tool', t('tool.convert_german_notes')); return; }
        // Show how the notes were read (digits, meter, warnings) so the user can correct it.
        addChat(r.errors && r.errors.length ? 'error' : 'tool', t('tool.convert_german_notes') + ': ' + conversionSummary({
          errors: r.errors || [],
          warnings: r.warnings || [],
          notes: r.notes.map(function (n) { return { input: n.german, duration: r.digits === 'duration' }; }),
          digits: r.digits,
          meter: r.meter,
          bars: r.bars
        }).join('\n'));
      },
      onToolStart: function () {},
      onToolDone: function (call, result) {
        if (call.name === 'get_document_outline') { addChat('tool', t('tool.get_document_outline')); return; }
        addChat(result.ok ? 'tool' : 'error', toolLabel(call) + ': ' + toolStatus(call, result));
      },
      confirmInsert: confirmInsert
    });

    $('chat-auto').checked = settings.autoInsert;
    $('chat-auto').addEventListener('change', function () {
      adopt(Settings.save({ autoInsert: $('chat-auto').checked }));
    });

    function send() {
      var text = $('chat-text').value.trim();
      if (!text || agent.busy) return;
      $('chat-text').value = '';
      var bubble = addChat('user', text);
      setLoading(true);
      var gen = chatGeneration;
      var token = settings.token;
      agent.send(text).then(function () {
        if (gen === chatGeneration) setLoading(false);
      }, function (err) {
        if (gen !== chatGeneration) return; // chat was reset meanwhile
        setLoading(false);
        if (err && err.kind === 'auth' && canSignIn()) {
          var typed = $('chat-text').value;
          if (err.unsent) { // to be sent again after signing in
            bubble.parentNode.removeChild(bubble);
            $('chat-text').value = typed ? text + '\n' + typed : text;
          }
          if (signInExpired(token) && err.unsent && !typed) send(); // signed in again in another document
          return;
        }
        addChat(err && err.kind === 'aborted' ? 'tool' : 'error', errorText(err));
      });
    }

    $('chat-send').addEventListener('click', send);
    $('chat-text').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    $('chat-stop').addEventListener('click', function () { agent.abort(); });
    $('chat-new').addEventListener('click', resetChat);
    addChat('assistant', t('chat.welcome'));
    // A plugin update hidden by the Document Server's service worker cache (see update-check.js).
    if (window.WorksheetUpdate) {
      window.WorksheetUpdate.check().then(function (r) {
        if (!r || !r.updated) return;
        var text = t('update.reopen', { from: r.from || '?', to: r.to });
        addChat('error', text);
        aiView.notice(text);
        signIn.notice(text);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Manual mode
  // ---------------------------------------------------------------------------
  var previewTimer = null;

  function manualErrors(abc) {
    var v = Abc.validateAbc(abc, { requireClef: false });
    var box = $('m-errors');
    var lyricIssues = v.warnings.filter(function (w) { return w.code === 'lyrics_mismatch'; });
    if (v.valid && lyricIssues.length) {
      // Not blocking: the text is shown, but some notes have no / too many syllables.
      box.classList.remove('hidden');
      box.textContent = lyricIssues.map(function (w) { return t('lyrics.mismatch', w); }).join('\n');
    } else if (v.valid) {
      box.classList.add('hidden');
    } else {
      box.classList.remove('hidden');
      box.textContent = t('error.invalidAbc', { detail: Abc.formatValidationErrors(v) });
    }
    return v;
  }

  function updatePreview() {
    var abc = $('m-abc').value;
    var target = $('m-preview');
    if (!abc.trim()) { target.innerHTML = ''; $('m-errors').classList.add('hidden'); return; }
    var v = manualErrors(abc);
    if (!v.valid) return;
    try {
      var r = Renderer.renderSvg(v.normalized, { widthCm: Number($('m-width').value) || settings.widthCm });
      target.innerHTML = r.svg;
      if (r.warnings.length) {
        $('m-errors').classList.remove('hidden');
        $('m-errors').textContent = r.warnings.slice(0, 3).join('\n');
      }
    } catch (e) {
      target.textContent = t('error.render', { detail: e.message });
    }
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(updatePreview, 250);
  }

  function loadOutlineOptions() {
    var sel = $('m-position');
    var keep = sel.value;
    Editor.getOutline().then(function (o) {
      while (sel.options.length > 1) sel.remove(1);
      (o.elements || []).forEach(function (el) {
        var text = (el.text || '').replace(/\s+/g, ' ').trim();
        if (!text && !el.has_image) return;
        var opt = document.createElement('option');
        opt.value = 'after:' + el.index;
        opt.textContent = '↳ [' + el.index + '] ' + (el.is_heading ? '§ ' : '') + (text ? text.slice(0, 40) : (el.abc ? '♪ ABC' : '🖼'));
        sel.appendChild(opt);
      });
      if (keep && Array.prototype.some.call(sel.options, function (op) { return op.value === keep; })) sel.value = keep;
    }).catch(function () { /* editor not ready – keep "cursor" only */ });
  }

  function manualRender() {
    var v = manualErrors($('m-abc').value);
    if (!v.valid) return Promise.reject(new Error(t('error.invalidAbc', { detail: Abc.formatValidationErrors(v) })));
    return Renderer.renderPng(v.normalized, { widthCm: Number($('m-width').value) || settings.widthCm, dpi: settings.dpi })
      .then(function (r) { r.abc = v.normalized; return r; });
  }

  /** Human-readable (translated) summary of a germanToAbc() result. */
  function formatNumber(n) {
    try { return Number(n).toLocaleString(I18n.getLanguage()); } catch (e) { return String(n); }
  }

  function conversionIssue(issue) {
    var key = 'conv.' + issue.code;
    var params = {};
    Object.keys(issue).forEach(function (k) { params[k] = typeof issue[k] === 'number' ? formatNumber(issue[k]) : issue[k]; });
    var text = t(key, params);
    return text === key ? (issue.token ? issue.token + ': ' : '') + issue.error : text;
  }

  function conversionSummary(r) {
    var lines = [];
    if (r.errors.length) {
      lines.push(t('conv.notConverted'));
      r.errors.forEach(function (e) { lines.push('• ' + conversionIssue(e)); });
      return lines;
    }
    var head = t('manual.converted', { count: r.notes.length });
    if (r.notes.some(function (n) { return n.duration || /\d/.test(n.input); })) {
      head += ' ' + t(r.digits === 'duration' ? 'conv.digitsDuration' : 'conv.digitsOctave');
    }
    if (r.meter) head += ' ' + t('conv.meter', { meter: r.meter, bars: formatNumber(r.bars) });
    lines.push(head);
    r.warnings.forEach(function (w) { lines.push('⚠ ' + conversionIssue(w)); });
    return lines;
  }

  function initManual() {
    $('m-width').value = settings.widthCm;
    $('m-abc').value = TEMPLATES.emptyTreble();
    $('m-abc').addEventListener('input', schedulePreview);
    $('m-width').addEventListener('input', schedulePreview);
    $('m-template').addEventListener('change', function () {
      var tpl = TEMPLATES[$('m-template').value];
      if (tpl) { $('m-abc').value = tpl(); updatePreview(); }
    });
    $('m-convert').addEventListener('click', function () {
      var clef = $('m-clef').value;
      var r = Abc.germanToAbc($('m-german').value, { clef: clef, digits: $('m-digits').value });
      var lines = conversionSummary(r);
      if (r.errors.length) {
        // Never replace the ABC with a partial result: show what could not be read.
        show($('m-status'), lines.join('\n'), 'error');
        return;
      }
      if (r.notes.length) {
        $('m-abc').value = r.tune;
        updatePreview();
      }
      show($('m-status'), lines.join('\n'), r.warnings.length ? 'warn' : 'ok');
    });
    $('m-add-lyrics').addEventListener('click', function () {
      var text = $('m-lyrics').value.trim();
      if (!text) { show($('m-status'), t('lyrics.no_text'), 'error'); return; }
      var r = Abc.addLyrics($('m-abc').value, text, { mode: $('m-verse').checked ? 'verse' : 'replace' });
      if (!r.ok) {
        show($('m-status'), r.errors.map(function (e) { return conversionIssue(Object.assign({}, e, { code: 'lyrics_' + e.code })); }).join('\n'), 'error');
        return;
      }
      $('m-abc').value = r.abc;
      updatePreview();
      var lines = [t('lyrics.added', { syllables: r.syllables, notes: r.notes })];
      r.warnings.forEach(function (w) { lines.push('⚠ ' + conversionIssue(Object.assign({}, w, { code: 'lyrics_' + w.code }))); });
      show($('m-status'), lines.join('\n'), r.warnings.length ? 'warn' : 'ok');
    });
    $('m-outline').addEventListener('click', loadOutlineOptions);

    $('m-insert').addEventListener('click', function () {
      var btn = $('m-insert');
      btn.disabled = true;
      var posVal = $('m-position').value;
      var position = posVal === 'cursor' ? 'cursor' : { after_paragraph_index: Number(posVal.split(':')[1]) };
      manualRender().then(function (r) {
        return Editor.insertImage({ dataUrl: r.dataUrl, widthMm: r.widthMm, heightMm: r.heightMm, abc: r.abc, position: position, method: settings.insertMethod });
      }).then(function (res) {
        if (!res.ok) throw new Error(t('error.editor', { detail: res.error }));
        var note = res.method !== 'api' ? '\n' + t('warning.fallback', { method: res.method, extra: res.warnings.indexOf('alt') !== -1 ? t('warning.noAlt') : '' }) : '';
        show($('m-status'), t('manual.inserted') + note, 'ok');
        loadOutlineOptions();
      }).catch(function (e) {
        show($('m-status'), e.message, 'error');
      }).then(function () { btn.disabled = false; });
    });

    $('m-load').addEventListener('click', function () {
      Editor.getSelectedStaff().then(function (r) {
        if (!r || !r.found || !Abc.looksLikeAbc(r.abc)) { show($('m-status'), t('manual.noSelection'), 'error'); return; }
        $('m-abc').value = r.abc;
        if (r.width_mm) $('m-width').value = Math.round(r.width_mm / 10 * 2) / 2;
        updatePreview();
        show($('m-status'), t('manual.loaded'), 'ok');
      }).catch(function (e) { show($('m-status'), e.message, 'error'); });
    });

    $('m-replace').addEventListener('click', function () {
      manualRender().then(function (r) {
        return Editor.replaceSelected({ dataUrl: r.dataUrl, widthMm: r.widthMm, heightMm: r.heightMm, abc: r.abc });
      }).then(function (res) {
        if (!res || !res.ok) throw new Error(t('error.editor', { detail: (res && res.error) || '?' }));
        show($('m-status'), t('manual.replaced'), 'ok');
      }).catch(function (e) { show($('m-status'), e.message, 'error'); });
    });

    updatePreview();
  }

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------
  var FIELDS = {
    proxyUrl: 's-url', token: 's-token', autoInsert: 's-auto', widthCm: 's-width', dpi: 's-dpi', insertMethod: 's-method',
    language: 's-lang', mcpEnabled: 's-mcp', theme: 's-theme', school: 's-school', font: 's-font'
  };
  var shown = null; // the settings the form was filled with
  var pendingLogo = null; // null = unchanged, '' = removed, data URL = new logo

  /** keepEdited: fields that were changed and not saved yet keep what was entered. */
  function fillSettings(keepEdited) {
    Object.keys(FIELDS).forEach(function (k) {
      var el = $(FIELDS[k]);
      var prop = el.type === 'checkbox' ? 'checked' : 'value';
      if (keepEdited && shown && String(el[prop]) !== String(shown[k])) return;
      el[prop] = settings[k];
    });
    shown = settings;
    showLogo(pendingLogo === null ? settings.logo : pendingLogo);
    updateAuthUi();
  }

  function showLogo(dataUrl) {
    var img = $('s-logo-preview');
    img.classList.toggle('hidden', !dataUrl);
    $('s-logo-remove').classList.toggle('hidden', !dataUrl);
    if (dataUrl) img.src = dataUrl; else img.removeAttribute('src');
  }

  /** Read a logo file and scale it to at most 600 px (PNG), so it fits into the settings storage. */
  function readLogo(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var scale = Math.min(1, 600 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((img.naturalWidth || 300) * scale));
          canvas.height = Math.max(1, Math.round((img.naturalHeight || 300) * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function () { reject(new Error('image')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('file')); };
      reader.readAsDataURL(file);
    });
  }

  /** The address in the form, or null when it is not one. An empty field stands for the preset address. */
  function formUrl() {
    var url = Settings.normalizeUrl($('s-url').value);
    return url === '' ? Settings.presetUrl() : url;
  }

  function readSettingsForm() {
    var url = formUrl();
    var token = $('s-token').value.trim();
    // The sign-in of a Nextcloud user or of the app belongs to one server and must not be sent to another one.
    var foreign = url !== settings.proxyUrl && token === settings.token && (settings.userName || isNextcloud(savedMeta) || usesApp());
    return {
      proxyUrl: url,
      token: foreign ? '' : token,
      userName: foreign || token !== settings.token ? '' : settings.userName,
      autoInsert: $('s-auto').checked,
      widthCm: Number($('s-width').value),
      dpi: Number($('s-dpi').value),
      insertMethod: $('s-method').value,
      language: $('s-lang').value,
      mcpEnabled: $('s-mcp').checked,
      theme: $('s-theme').value,
      school: $('s-school').value,
      font: $('s-font').value,
      logo: pendingLogo === null ? settings.logo : pendingLogo
    };
  }

  /** Save what was changed in the form; everything else may have been changed in another document meanwhile. */
  function saveSettingsForm() {
    var values = readSettingsForm();
    Object.keys(values).forEach(function (k) { if (values[k] === settings[k]) delete values[k]; });
    if ('mcpEnabled' in values) values.accessOff = !values.mcpEnabled; // signing in again does not switch it on
    pendingLogo = null;
    if ('proxyUrl' in values || 'token' in values || 'userName' in values) saveConnection(values);
    else adopt(Settings.save(values));
    fillSettings();
  }

  // ---------------------------------------------------------------------------
  // What the server offers, and the MCP bridge
  // ---------------------------------------------------------------------------
  /** Connected to the app on this computer (desktop editors): address and token come from local-config.js. */
  function usesApp() {
    var local = Settings.local && Settings.local();
    return !!(local && settings.proxyUrl === local.proxyUrl);
  }

  /** The address for the user's AI program. */
  function mcpUrl() {
    return settings.proxyUrl ? ((savedMeta && savedMeta.mcp && savedMeta.mcp.url) || settings.proxyUrl + '/mcp') : '';
  }

  function updateAuthUi() {
    var nc = isNextcloud(savedMeta);
    var companion = usesApp();
    $('s-companion').classList.toggle('hidden', !companion);
    $('s-origin-hint').classList.toggle('hidden', companion);
    $('s-nc').classList.toggle('hidden', !nc);
    $('s-token-field').classList.toggle('hidden', companion || isNextcloud(formMeta));
    var known = nc && !!settings.token;
    $('s-nc-user').textContent = known ? t('settings.ncSignedIn', { name: settings.userName || '?' }) : t('settings.ncSignedOut');
    $('s-nc-login').classList.toggle('hidden', known);
    $('s-nc-logout').classList.toggle('hidden', !known);
    $('s-mcp-url').textContent = mcpUrl() || '–';
    $('s-mcp').disabled = !!(savedMeta && !savedMeta.mcp);
    updateMode();
  }

  /** GET /v1/meta (public), null without an answer. Servers before 0.3 do not have it (token mode, no MCP). */
  function readMeta(url) {
    if (!url) return Promise.resolve(null);
    var limit = new AbortController();
    var timer = setTimeout(function () { limit.abort(); }, META_TIMEOUT_MS);
    return window.MusicAgent.request({ proxyUrl: url, token: '' }, '/v1/meta', null, limit.signal).then(function (m) {
      clearTimeout(timer);
      return m && m.auth_mode ? m : null;
    }, function (err) {
      clearTimeout(timer);
      return err && err.status === 404 ? { auth_mode: 'token', chat: true, mcp: null } : null;
    });
  }

  function setMeta(url, m) {
    if (url === settings.proxyUrl) { savedMeta = m; askedUrl = url; }
    if (url === formUrl()) formMeta = m;
    updateAuthUi();
    if (access.status === 'auth') showMcpStatus(access.status, access.detail); // was waiting for this answer
  }

  function refreshMeta(url) {
    return readMeta(url).then(function (m) { setMeta(url, m); return m; });
  }

  function showMcpStatus(status, detail) {
    if (status === 'auth' && canSignIn()) {
      access = { status: 'off', detail: null };
      if (settings.token) signInExpired(settings.token);
      return;
    }
    // While it keeps trying, the reason stays visible instead of alternating with "Verbinde …".
    if (!(status === 'connecting' && access.status === 'error')) access = { status: status, detail: detail };
    updateAiView();
    // The server was not reachable before: now ask what it offers (chat, sign-in).
    if (status === 'connected' && !savedMeta) refreshMeta(settings.proxyUrl);
    var el = $('s-mcp-status');
    var name = detail && typeof detail === 'object' ? (detail.display_name || detail.id || '') : '';
    el.textContent = t('settings.mcpStatus.' + status, { detail: typeof detail === 'string' ? detail : name });
    el.className = 'hint' + (status === 'connected' ? ' ok' : status === 'auth' || status === 'origin' || status === 'error' ? ' bad' : '');
  }

  function initBridge() {
    if (!window.WorksheetBridge) return;
    // Executes MCP calls with the chat's tool code, without previews (the AI client asks the user).
    var executor = new window.MusicAgent.ChatAgent({
      getSettings: function () { return Object.assign({}, settings, { autoInsert: true }); },
      onMessage: function () {},
      onToolStart: function () {},
      onToolDone: function () {},
      confirmInsert: function () { return Promise.resolve(true); }
    });
    bridge = new window.WorksheetBridge.Bridge({
      getSettings: function () { return settings; },
      executor: executor,
      onStatus: showMcpStatus,
      maxRetryMs: function () { return usesApp() ? 5000 : 60000; },
      onCall: function (call, result) {
        var text = call.name === 'get_document_outline' && result && result.ok ? toolLabel(call) : toolLabel(call) + ': ' + toolStatus(call, result);
        var ok = !!(result && result.ok);
        addChat((ok ? 'tool' : 'error') + ' mcp', t('mcp.call', { label: text }));
        aiView.addCall({ text: text, ok: ok, readOnly: READ_ONLY.indexOf(call.name) !== -1 });
      }
    });
    bridge.update();
  }

  function nextcloudLogout() {
    var old = { proxyUrl: settings.proxyUrl, token: settings.token };
    saveConnection({ token: '', userName: '' });
    resetChat();
    window.MusicAgent.request(old, '/v1/auth/logout', {}, null).catch(function () { /* the server deletes it when it is used next */ });
  }

  function initSettings() {
    fillSettings();
    // The origin the plugin runs on (= the Document Server's) – needed for the proxy's CORS_ORIGINS.
    $('s-origin').textContent = window.location.origin;
    $('s-logo-file').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      readLogo(file).then(function (dataUrl) { pendingLogo = dataUrl; showLogo(dataUrl); }, function () {
        show($('s-status'), t('settings.logoError'), 'error');
      });
    });
    $('s-logo-remove').addEventListener('click', function () { pendingLogo = ''; $('s-logo-file').value = ''; showLogo(''); });
    $('s-save').addEventListener('click', function () {
      if (formUrl() === null) { $('s-advanced').open = true; show($('s-status'), t('signin.badAddress'), 'error'); return; }
      saveSettingsForm();
      $('m-width').value = settings.widthCm;
      show($('s-status'), Settings.isPersistent() ? t('settings.saved') : t('settings.storageWarning'), Settings.isPersistent() ? 'ok' : 'error');
      refreshMeta(settings.proxyUrl);
    });
    $('s-url').addEventListener('change', function () { if (formUrl() !== null) refreshMeta(formUrl()); });
    $('s-mcp').addEventListener('change', function () {
      setAccess($('s-mcp').checked);
    });
    $('s-nc-login').addEventListener('click', function () { openTab(firstTab()); signIn.start(); });
    $('s-nc-logout').addEventListener('click', nextcloudLogout);
    $('s-test').addEventListener('click', function () {
      var candidate = readSettingsForm();
      if (!candidate.proxyUrl) { show($('s-status'), t('signin.badAddress'), 'error'); return; }
      show($('s-status'), '…', '');
      refreshMeta(candidate.proxyUrl).then(function (m) {
        if (isNextcloud(m) && !candidate.token) return null; // nothing more to test before the sign-in
        return window.MusicAgent.testConnection(candidate);
      }).then(function (info) {
        if (!info) { show($('s-status'), t('settings.testOkSignIn'), 'ok'); return; }
        show($('s-status'), info.provider === 'none' ? t('settings.testOkNoChat') : t('settings.testOk', { model: info.model || '–', provider: info.provider }), 'ok');
      }, function (err) {
        show($('s-status'), errorText(err), 'error');
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Theme & start-up
  // ---------------------------------------------------------------------------
  function applyTheme(theme) {
    if (!theme) return;
    var map = {
      '--bg': theme['background-normal'],
      '--bg-alt': theme['background-toolbar'],
      '--text': theme['text-normal'],
      '--text-muted': theme['text-secondary'],
      '--border': theme['border-regular-control'],
      '--accent': theme['background-accent-button'] || theme['highlight-button-pressed'],
      '--user-bubble': theme['highlight-button-hover']
    };
    Object.keys(map).forEach(function (k) {
      if (map[k]) document.documentElement.style.setProperty(k, map[k]);
    });
    // Dark editor themes: lighter green and red, dark scroll bars (panel.css)
    var bg = (window.getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || []).map(Number);
    document.documentElement.classList.toggle('dark', bg.length >= 3 && 0.3 * bg[0] + 0.59 * bg[1] + 0.11 * bg[2] < 110);
  }

  function start() {
    if (started) return;
    started = true;
    I18n.setLanguage(settings.language);
    I18n.apply();
    initTabs();
    initAiView();
    initSignIn();
    initChat();
    initManual();
    initSettings();
    window.addEventListener('storage', function (e) { if (e.key === null || e.key === Settings.KEY) adopt(Settings.load()); });
    refreshMeta(settings.proxyUrl).then(initBridge);
  }

  var plugin = window.Asc && window.Asc.plugin;
  if (plugin) {
    plugin.init = function () {
      start();
      try { applyTheme(plugin.theme); } catch (e) {}
    };
    plugin.button = function () {
      // Panel plugins have no buttons; the editor calls this when the panel is closed.
      try { plugin.executeCommand('close', ''); } catch (e) {}
    };
    plugin.onThemeChanged = function (theme) {
      try { if (plugin.onThemeChangedBase) plugin.onThemeChangedBase(theme); } catch (e) {}
      applyTheme(theme);
    };
    plugin.onTranslate = function () {
      // The editor calls this before init() as well: start() then takes the language.
      if (started && settings.language === 'auto') { I18n.setLanguage('auto'); I18n.apply(); updateAuthUi(); signIn.render(); }
    };
  }

  // Exposed for the local test harness.
  window.MusicApp = { start: start, applyTheme: applyTheme, _bridge: function () { return bridge; } };
})(window);
