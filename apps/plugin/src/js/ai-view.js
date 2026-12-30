/*
 * The tab "KI" (next to the chat: "Eigene KI"): can an assistant such as Claude or ChatGPT work on this document, how
 * to connect one, example requests to copy, and what it changed last.
 */
(function (window) {
  'use strict';

  var t = window.MusicI18n.t;
  var MAX_CHANGES = 50;
  var EXAMPLES = ['worksheet', 'change', 'own', 'look', 'check', 'music'];
  // Guides for assistants that sign in with OAuth (texts: ai.guide.<id>.<step>, ai.guide.<id>.note)
  var GUIDES = [
    { id: 'claude', name: 'Claude', steps: 5, link: 'https://claude.ai/customize/connectors' },
    { id: 'chatgpt', name: 'ChatGPT', steps: 5, link: 'https://chatgpt.com/plugins' },
    { id: 'lechat', name: 'Le Chat (Mistral)', steps: 4, link: 'https://chat.mistral.ai' },
    { id: 'other', name: '', steps: 2 }
  ];

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function clock() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  /** Copy through a selected text field: works without the clipboard API (http pages, desktop editors). */
  function copySelected(text) {
    var area = el('textarea', 'offscreen');
    area.value = text;
    area.setAttribute('readonly', '');
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  /** Promise<boolean>: was the text copied? */
  function copyText(text) {
    var api = window.navigator.clipboard;
    if (!api || !api.writeText) return Promise.resolve(copySelected(text));
    return api.writeText(text).then(function () { return true; }, function () { return copySelected(text); });
  }

  /**
   * @param {object} opts
   *   onEnable(on): switch the access for AI programs on or off
   *   onSettings(): open the settings
   */
  function AiView(opts) {
    var self = this;
    this.opts = opts;
    this.state = { name: 'off' };
    this.lastActive = '';
    $('ai-action').addEventListener('click', function () {
      if (self.state.name === 'off') opts.onEnable(true);
      else opts.onSettings();
    });
    $('ai-off').addEventListener('click', function () { opts.onEnable(false); });
    $('ai-url-copy').addEventListener('click', function () { self.copy($('ai-url'), $('ai-url').textContent, $('ai-url-copied')); });
    EXAMPLES.forEach(function (key) {
      var button = el('button', 'ai-example');
      button.type = 'button';
      button.setAttribute('data-key', key);
      var text = el('span', 'text');
      var copied = el('span', 'copied');
      copied.setAttribute('aria-live', 'polite');
      button.appendChild(text);
      button.appendChild(copied);
      button.addEventListener('click', function () { self.copy(text, text.textContent, copied); });
      $('ai-examples').appendChild(button);
    });
    this.render();
  }

  /** Copy and say so; if the editor does not allow it, select the text for Ctrl+C. */
  AiView.prototype.copy = function (source, text, note) {
    var self = this;
    copyText(text).then(function (ok) {
      // Only what was copied last is in the clipboard.
      clearTimeout(self.noteTimer);
      document.querySelectorAll('#view-ai .copied').forEach(function (n) { n.textContent = ''; });
      if (!ok) {
        var range = document.createRange();
        range.selectNodeContents(source);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
      note.textContent = t(ok ? 'ai.copied' : 'ai.copyFailed');
      self.noteTimer = setTimeout(function () { note.textContent = ''; }, ok ? 2500 : 8000);
    });
  };

  /**
   * @param {object} state
   *   name: 'off' | 'connecting' | 'connected' | 'no-app' | 'no-server' | 'refused' | 'unavailable'
   *   local: the app on this computer is the server
   *   url: MCP address for the AI program
   *   auth: how AI programs sign in at the server: 'none' | 'token' | 'app_password' | 'oauth+app_password'
   *   detail: technical reason of an error
   */
  AiView.prototype.update = function (state) {
    this.state = state;
    this.render();
  };

  AiView.prototype.render = function () {
    var s = this.state;
    var box = $('ai-state');
    if (box.getAttribute('data-state') !== s.name) box.setAttribute('data-state', s.name);
    $('ai-title').textContent = t('ai.title.' + s.name);
    $('ai-text').textContent = t(s.name === 'refused' && s.local ? 'ai.text.refusedApp' : 'ai.text.' + s.name, { detail: s.detail || '–' });
    var action = s.name === 'off' ? 'ai.enable' : s.name === 'refused' && !s.local ? 'ai.openSettings' : '';
    $('ai-action').classList.toggle('hidden', !action);
    if (action) $('ai-action').textContent = t(action);
    $('ai-off').classList.toggle('hidden', s.name !== 'connected');
    $('ai-activity').textContent = s.name === 'connected' && this.lastActive ? t('ai.lastActive', { time: this.lastActive }) : '';
    // How the own AI gets connected: the app does it, for a server its address is needed.
    $('ai-connect').classList.toggle('hidden', s.name === 'unavailable');
    var oauth = !s.local && /oauth/.test(s.auth || '');
    $('ai-connect-text').textContent = t(s.local ? 'ai.connectApp' : oauth ? 'ai.connectGuide' : s.auth === 'app_password' ? 'ai.connectPassword' : 'ai.connectToken');
    $('ai-guide').classList.toggle('hidden', !oauth);
    if (oauth) this.renderGuide(s.url);
    $('ai-url-row').classList.toggle('hidden', !!s.local || !s.url);
    $('ai-url').textContent = s.url || '';
    document.querySelectorAll('.ai-example').forEach(function (b) {
      b.querySelector('.text').textContent = t('ai.example.' + b.getAttribute('data-key'));
      b.title = t('ai.copy');
    });
    $('ai-empty').classList.toggle('hidden', $('ai-list').children.length > 0);
  };

  /** One foldable guide per assistant. Built again only for another language or address: opened ones stay open. */
  AiView.prototype.renderGuide = function (url) {
    var box = $('ai-guide');
    var version = window.MusicI18n.getLanguage() + ' ' + url;
    if (box.getAttribute('data-version') === version) return;
    box.setAttribute('data-version', version);
    box.textContent = '';
    GUIDES.forEach(function (g) {
      var details = el('details');
      details.setAttribute('data-id', g.id);
      details.appendChild(el('summary', '', g.name || t('ai.guide.other')));
      var list = el('ol');
      for (var i = 1; i <= g.steps; i++) {
        var li = el('li', '', t('ai.guide.' + g.id + '.' + i));
        if (i === 1 && g.link) {
          li.appendChild(document.createTextNode(' '));
          var a = el('a', '', g.link.replace('https://', ''));
          a.href = g.link;
          a.target = '_blank';
          a.rel = 'noopener';
          li.appendChild(a);
        }
        if (g.id === 'other' && i === 2) li.appendChild(el('code', 'command', 'claude mcp add --transport http worksheet-assistant ' + url));
        list.appendChild(li);
      }
      details.appendChild(list);
      details.appendChild(el('p', '', t('ai.guide.' + g.id + '.note')));
      box.appendChild(details);
    });
  };

  /** A tool call of an AI program: changes and errors are listed, reading only shows that the connection works. */
  AiView.prototype.addCall = function (call) {
    this.lastActive = clock();
    if (!call.readOnly || !call.ok) {
      var li = el('li', call.ok ? '' : 'error');
      li.appendChild(el('time', '', clock()));
      li.appendChild(document.createTextNode(' '));
      li.appendChild(el('span', '', call.text));
      var list = $('ai-list');
      list.insertBefore(li, list.firstChild);
      while (list.children.length > MAX_CHANGES) list.removeChild(list.lastChild);
    }
    this.render();
  };

  AiView.prototype.notice = function (text) {
    $('ai-notice').textContent = text;
    $('ai-notice').classList.remove('hidden');
  };

  window.WorksheetAiView = { AiView: AiView };
})(window);
