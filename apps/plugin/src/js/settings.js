/*
 * Settings persisted in localStorage (per browser and document server origin).
 * local-config.js may preset the server: the desktop app writes its address and token, the administrator of a
 * Document Server only the address (scripts/install-aio.sh --server, scripts/build.sh --server).
 * Every access is wrapped in try/catch: storage may be blocked (private mode,
 * third-party iframe restrictions) – the plugin then works with in-memory values.
 */
(function (window) {
  'use strict';

  var KEY = 'music-notation-plugin.settings.v1';
  var DEFAULTS = {
    proxyUrl: '',
    token: '',
    autoInsert: false,
    widthCm: 16,
    dpi: 300,
    insertMethod: 'auto', // auto | api | imageData | html
    language: 'auto', // auto (the office program's) | de | en
    // Let MCP clients edit this document through the proxy's plugin bridge (bridge.js).
    mcpEnabled: false,
    // The user switched that access off: signing in does not switch it on again.
    accessOff: false,
    // The user entered another server than the administrator's (settings, "Erweitert").
    ownServer: false,
    // Display name of the Nextcloud user (AUTH_MODE=nextcloud; the token is then a sign-in token).
    userName: '',
    // House style: design of new worksheets, school name and logo (PNG data URL) for the page header.
    theme: 'modern',
    school: '',
    logo: '',
    // Optional font for the worksheet text (e.g. a "Grundschrift" installed on the Document Server).
    font: ''
  };

  var memory = null;
  var persistent = true;

  /**
   * An address as people type it: without https://, with a slash or the path /mcp at the end.
   * '' = nothing entered, null = not an address of a server.
   */
  function normalizeUrl(text) {
    var s = String(text || '').trim();
    if (!s) return '';
    var local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(s);
    if (local || !/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[^/:\s]+:\d+(\/|$)/.test(s)) s = (local ? 'http://' : 'https://') + s;
    if (/\s/.test(s)) return null;
    var u;
    try { u = new URL(s); } catch (e) { return null; }
    if ((u.protocol !== 'http:' && u.protocol !== 'https:') || !u.hostname) return null;
    return u.origin + u.pathname.replace(/\/+$/, '').replace(/\/mcp$/, '');
  }

  var config = window.WORKSHEET_LOCAL && typeof window.WORKSHEET_LOCAL.proxyUrl === 'string' ? window.WORKSHEET_LOCAL : null;
  // The desktop app on this computer: its server and token
  var LOCAL = config && config.companion && config.proxyUrl ? config : null;
  // The server the administrator chose
  var MANAGED = (config && !LOCAL && normalizeUrl(config.proxyUrl)) || '';

  function isLoopback(url) {
    return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(url || '');
  }

  function load() {
    var stored = null;
    try {
      var raw = window.localStorage.getItem(KEY);
      stored = raw ? JSON.parse(raw) : null;
    } catch (e) {
      persistent = false;
    }
    var s = {};
    Object.keys(DEFAULTS).forEach(function (k) { s[k] = DEFAULTS[k]; });
    var src = stored || memory || {};
    Object.keys(DEFAULTS).forEach(function (k) {
      if (src[k] !== undefined && typeof src[k] === typeof DEFAULTS[k]) s[k] = src[k];
    });
    if (LOCAL) {
      // Companion app: use it unless the user chose another (non-local) server; MCP is on by default.
      if (!s.proxyUrl || isLoopback(s.proxyUrl)) {
        s.proxyUrl = LOCAL.proxyUrl;
        s.token = LOCAL.token;
      }
      if (src.mcpEnabled === undefined) s.mcpEnabled = true;
    }
    if (MANAGED && !s.ownServer) {
      if (normalizeUrl(s.proxyUrl) !== MANAGED) {
        s.token = ''; // belongs to another server
        s.userName = '';
      }
      s.proxyUrl = MANAGED;
    }
    return s;
  }

  function save(values) {
    var s = load();
    Object.keys(values || {}).forEach(function (k) {
      if (k in DEFAULTS) s[k] = values[k];
    });
    s.widthCm = Math.min(19, Math.max(3, Number(s.widthCm) || DEFAULTS.widthCm));
    s.dpi = Math.min(600, Math.max(96, Number(s.dpi) || DEFAULTS.dpi));
    s.proxyUrl = normalizeUrl(s.proxyUrl) || '';
    s.ownServer = !!(MANAGED && s.proxyUrl && s.proxyUrl !== MANAGED);
    if (!s.proxyUrl) s.proxyUrl = LOCAL ? LOCAL.proxyUrl : MANAGED;
    if (LOCAL && s.proxyUrl === LOCAL.proxyUrl) s.token = LOCAL.token;
    if (['classic', 'modern', 'primary'].indexOf(s.theme) === -1) s.theme = DEFAULTS.theme;
    s.school = String(s.school || '').trim().slice(0, 120);
    s.font = String(s.font || '').replace(/[^\w .\-äöüÄÖÜß]/g, '').trim().slice(0, 60);
    if (!/^data:image\/(png|jpeg);base64,/.test(s.logo) || s.logo.length > 400000) s.logo = '';
    memory = s;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
      persistent = true;
    } catch (e) {
      persistent = false;
    }
    return s;
  }

  window.MusicSettings = {
    DEFAULTS: DEFAULTS,
    /** Name of the entry in localStorage (all open documents share it). */
    KEY: KEY,
    load: load,
    save: save,
    isPersistent: function () { return persistent; },
    normalizeUrl: normalizeUrl,
    /** The desktop app's configuration, or null. */
    local: function () { return LOCAL; },
    /** The address preset by the administrator, or ''. */
    managedUrl: function () { return MANAGED; },
    /** The address that is used without an own one: the app's or the administrator's, or ''. */
    presetUrl: function () { return LOCAL ? LOCAL.proxyUrl : MANAGED; }
  };
})(window);
