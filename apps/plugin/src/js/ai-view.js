/*
 * The tab "KI" (shown instead of the chat when the server has no model): can an assistant such as Claude or ChatGPT
 * work on this document, example requests to copy, and what it changed last.
 */
(function (window) {
  'use strict';

  var t = window.MusicI18n.t;
  var MAX_CHANGES = 50;
  var EXAMPLES = ['worksheet', 'change', 'music', 'check'];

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
   *   name: 'off' | 'signin' | 'connecting' | 'connected' | 'no-app' | 'no-server' | 'refused' | 'unavailable'
   *   local: the app on this computer is the server
   *   url: MCP address for the AI program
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
    var action = s.name === 'off' ? 'ai.enable' : s.name === 'signin' || (s.name === 'refused' && !s.local) ? 'ai.openSettings' : '';
    $('ai-action').classList.toggle('hidden', !action);
    if (action) $('ai-action').textContent = t(action);
    $('ai-off').classList.toggle('hidden', s.name !== 'connected');
    $('ai-activity').textContent = s.name === 'connected' && this.lastActive ? t('ai.lastActive', { time: this.lastActive }) : '';
    // How the own AI gets connected: the app does it, for a server its address is needed.
    $('ai-connect').classList.toggle('hidden', s.name === 'unavailable');
    $('ai-connect-text').textContent = t(s.local ? 'ai.connectApp' : 'ai.connectUrl');
    $('ai-url-row').classList.toggle('hidden', !!s.local || !s.url);
    $('ai-url').textContent = s.url || '';
    document.querySelectorAll('.ai-example').forEach(function (b) {
      b.querySelector('.text').textContent = t('ai.example.' + b.getAttribute('data-key'));
      b.title = t('ai.copy');
    });
    $('ai-empty').classList.toggle('hidden', $('ai-list').children.length > 0);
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
