/*
 * The card in front of the chat and the tab "KI" until the panel may use the server: sign in with Nextcloud
 * (Login Flow v2 in a small window), or enter what is missing (address, access code).
 */
(function (window) {
  'use strict';

  var t = window.MusicI18n.t;
  var POLL_MS = 2000;
  var SLOW_POLL_MS = 5000;
  var FLOW_MS = 20 * 60000;

  function $(id) { return document.getElementById(id); }

  function toggle(id, visible) { $(id).classList.toggle('hidden', !visible); }

  /** Only when it changed: screen readers read the text again otherwise. */
  function setText(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }

  /**
   * @param {object} opts
   *   request(url, path, body): Promise of the server's answer
   *   errorText(err): what went wrong, for the user
   *   onAddress(text), onCode(text): entered by hand
   *   onSignedIn({ url, token, userName })
   *   onRetry(): ask the server again
   *   onChange(): the card appeared or disappeared
   */
  function SignIn(opts) {
    var self = this;
    this.opts = opts;
    this.state = { name: 'hidden' };
    this.flow = null; // the running sign-in: { id, until, timer, win, link }
    $('si-login').addEventListener('click', function () { self.start(); });
    $('si-cancel').addEventListener('click', function () { self.cancel(); });
    $('si-retry').addEventListener('click', opts.onRetry);
    $('si-link').addEventListener('click', function (e) {
      if (!self.flow || !self.flow.link) return;
      e.preventDefault();
      self.openWindow(self.flow.link);
    });
    $('si-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var value = $('si-input').value.trim();
      if (!value) { $('si-input').focus(); return; }
      self.error('');
      if (self.state.name === 'token') opts.onCode(value);
      else opts.onAddress(value);
    });
  }

  SignIn.prototype.visible = function () { return this.state.name !== 'hidden'; };

  /**
   * @param {object} state
   *   name: 'hidden' | 'loading' | 'nextcloud' | 'address' | 'unreachable' | 'token'
   *   url: the server's address
   *   managed: the administrator set the address
   */
  SignIn.prototype.update = function (state) {
    var before = this.state;
    if (state.name !== 'nextcloud' || state.url !== before.url) this.stop();
    if (state.name !== before.name) this.error('');
    this.state = state;
    if (state.name === 'hidden') {
      this.notice('');
      $('si-input').value = ''; // no access code stays there
      $('si-input').removeAttribute('data-for');
    }
    this.render();
    if ((before.name === 'hidden') !== (state.name === 'hidden')) this.opts.onChange();
  };

  SignIn.prototype.render = function () {
    var s = this.state;
    var waiting = !!this.flow;
    $('sign-in').setAttribute('data-state', waiting ? 'waiting' : s.name);
    if (s.name === 'hidden') return;
    var form = s.name === 'address' || s.name === 'token' || (s.name === 'unreachable' && !s.managed);
    setText('si-text', t('signin.text.' + (waiting ? 'waiting' : s.name)));
    toggle('si-steps', s.name === 'nextcloud');
    toggle('si-notes', s.name !== 'loading');
    toggle('si-login', s.name === 'nextcloud' && !waiting);
    toggle('si-wait', waiting);
    toggle('si-retry', s.name === 'unreachable' && !!s.managed);
    toggle('si-form', form);
    toggle('si-admin', s.name === 'unreachable' || s.name === 'address');
    if (form) {
      var input = $('si-input');
      var kind = s.name === 'token' ? 'token' : 'address';
      setText('si-label', t('signin.label.' + kind));
      // Another field or another server; otherwise it keeps what is being typed.
      if (input.getAttribute('data-for') !== kind + ' ' + s.url) {
        input.setAttribute('data-for', kind + ' ' + s.url);
        input.type = kind === 'token' ? 'password' : 'text';
        input.placeholder = kind === 'token' ? '' : 'https://arbeitsblatt.schule.example';
        input.value = kind === 'token' ? '' : s.url;
      }
    }
    setText('si-admin-text', t('signin.admin.' + (s.name === 'address' ? 'address' : 'unreachable'), {
      url: s.url || '–', origin: window.location.origin
    }));
  };

  /** What was entered is being checked. */
  SignIn.prototype.busy = function (on) {
    $('si-next').disabled = on;
    setText('si-next', t(on ? 'signin.checking' : 'signin.next'));
  };

  SignIn.prototype.error = function (text) {
    $('si-error').textContent = text;
    toggle('si-error', !!text);
  };

  /** Why the user has to sign in (again). */
  SignIn.prototype.notice = function (text) {
    $('si-notice').textContent = text;
    toggle('si-notice', !!text);
  };

  SignIn.prototype.openWindow = function (url) {
    var win = null;
    try { win = window.open(url, '_blank', 'popup,width=620,height=760'); } catch (e) { win = null; }
    if (this.flow) this.flow.win = win;
    return win;
  };

  SignIn.prototype.start = function () {
    if (this.flow || this.state.name !== 'nextcloud') return;
    var self = this;
    var url = this.state.url;
    var flow = this.flow = { id: '', until: Date.now() + FLOW_MS, timer: null, win: null, link: '' };
    this.error('');
    // Right away: pop-up blockers allow a window only during the click.
    this.openWindow('about:blank');
    var focused = document.activeElement === $('si-login');
    this.render();
    if (focused) $('si-cancel').focus(); // the button is hidden now
    this.opts.request(url, '/v1/auth/login', {}).then(function (r) {
      if (self.flow !== flow) { closeWindow(flow); return; }
      flow.id = r.flow_id;
      flow.link = r.login_url;
      $('si-link').href = r.login_url;
      if (flow.win) { try { flow.win.location.href = r.login_url; } catch (e) { flow.win = null; } }
      self.poll(flow, url);
    }, function (err) {
      closeWindow(flow);
      if (self.flow !== flow) return;
      self.stop();
      self.error(self.opts.errorText(err));
    });
  };

  SignIn.prototype.poll = function (flow, url) {
    var self = this;
    if (this.flow !== flow) return;
    if (Date.now() > flow.until) { this.stop(); this.error(t('signin.expired')); return; }
    this.opts.request(url, '/v1/auth/login/poll', { flow_id: flow.id }).then(function (p) {
      if (self.flow !== flow) return;
      if (!p || !p.done) { flow.timer = setTimeout(function () { self.poll(flow, url); }, POLL_MS); return; }
      self.stop();
      self.opts.onSignedIn({ url: url, token: p.token, userName: (p.user && (p.user.display_name || p.user.id)) || '' });
    }, function (err) {
      if (self.flow !== flow) return;
      // Many sign-ins at once or a short network problem: keep waiting.
      if (err && (err.status === 429 || err.status === 502 || err.kind === 'network')) {
        flow.timer = setTimeout(function () { self.poll(flow, url); }, SLOW_POLL_MS);
        return;
      }
      self.stop();
      self.error(err && err.status === 404 ? t('signin.expired') : self.opts.errorText(err));
    });
  };

  function closeWindow(flow) {
    try { if (flow.win && !flow.win.closed) flow.win.close(); } catch (e) { /* the user closes it */ }
  }

  /** End a running sign-in (finished, cancelled or replaced). */
  SignIn.prototype.stop = function () {
    var flow = this.flow;
    if (!flow) return;
    this.flow = null;
    clearTimeout(flow.timer);
    closeWindow(flow);
    this.render();
  };

  SignIn.prototype.cancel = function () {
    this.stop();
    $('si-login').focus();
  };

  window.WorksheetSignIn = { SignIn: SignIn };
})(window);
