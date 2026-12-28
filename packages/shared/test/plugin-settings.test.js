'use strict';
// The plugin's settings (apps/plugin/src/js/settings.js): who decides about the server – the desktop app, the
// administrator (address in local-config.js) or the user.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../../apps/plugin/src/js/settings.js'), 'utf8');
const KEY = 'music-notation-plugin.settings.v1';
const SCHOOL = 'https://worksheets.example.org';

function load(config, stored) {
  const store = new Map(stored ? [[KEY, JSON.stringify(stored)]] : []);
  const window = {
    WORKSHEET_LOCAL: config,
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) },
  };
  vm.runInNewContext(source, { window, URL });
  return { S: window.MusicSettings, stored: () => JSON.parse(store.get(KEY)) };
}

test('without a configuration nothing is preset', () => {
  const { S } = load(null);
  const s = S.load();
  assert.equal(s.proxyUrl, '');
  assert.equal(s.mcpEnabled, false);
  assert.equal(S.local(), null);
  assert.equal(S.managedUrl(), '');
});

test('the administrator\'s address is used, the access stays off until the sign-in', () => {
  const { S } = load({ proxyUrl: SCHOOL + '/' });
  assert.equal(S.managedUrl(), SCHOOL);
  assert.equal(S.local(), null, 'not the desktop app');
  const s = S.load();
  assert.equal(s.proxyUrl, SCHOOL);
  assert.equal(s.token, '');
  assert.equal(s.mcpEnabled, false);
});

test('typed by hand before: the same address stays signed in, another one is replaced', () => {
  const same = load({ proxyUrl: SCHOOL }, { proxyUrl: SCHOOL, token: 'abc', userName: 'Kim', school: 'Schule' }).S.load();
  assert.deepEqual([same.proxyUrl, same.token, same.userName, same.school], [SCHOOL, 'abc', 'Kim', 'Schule']);
  const moved = load({ proxyUrl: SCHOOL }, { proxyUrl: 'https://old.example.org', token: 'abc', userName: 'Kim', school: 'Schule' });
  const s = moved.S.load();
  assert.deepEqual([s.proxyUrl, s.token, s.userName, s.school], [SCHOOL, '', '', 'Schule'], 'the token of another server is not sent');
});

test('an own server chosen in the settings wins until it is taken back', () => {
  const { S, stored } = load({ proxyUrl: SCHOOL });
  let s = S.save({ proxyUrl: 'https://own.example.org', token: 'own' });
  assert.equal(stored().ownServer, true);
  s = S.load();
  assert.deepEqual([s.proxyUrl, s.token], ['https://own.example.org', 'own']);
  s = S.save({ widthCm: 12 });
  assert.equal(s.proxyUrl, 'https://own.example.org', 'other settings do not change the server');
  s = S.save({ proxyUrl: '', token: '' });
  assert.deepEqual([s.proxyUrl, s.ownServer], [SCHOOL, false], 'an empty field means the preset address');
  s = S.save({ proxyUrl: SCHOOL });
  assert.equal(s.ownServer, false);
});

test('addresses as people type them', () => {
  const { S } = load(null);
  const cases = [
    ['worksheets.example.org', SCHOOL], [' https://worksheets.example.org/ ', SCHOOL], ['https://worksheets.example.org/mcp', SCHOOL],
    ['http://intranet:8787', 'http://intranet:8787'], ['localhost:8787', 'http://localhost:8787'], ['127.0.0.1:8787/', 'http://127.0.0.1:8787'],
    ['HTTPS://Worksheets.example.org', 'https://worksheets.example.org'], ['https://example.org/sheets/', 'https://example.org/sheets'], ['', ''],
  ];
  for (const [typed, expected] of cases) assert.equal(S.normalizeUrl(typed), expected, typed);
  for (const bad of ['javascript:alert(1)', 'ftp://example.org', 'two words', 'https://']) assert.equal(S.normalizeUrl(bad), null, bad);
});

test('an unusable preset address is ignored', () => {
  for (const proxyUrl of ['javascript:alert(1)', '', 42, null]) assert.equal(load({ proxyUrl }).S.managedUrl(), '', String(proxyUrl));
});

test('the desktop app: its address and token, access on', () => {
  const app = { proxyUrl: 'http://127.0.0.1:8787', token: 'app', companion: true };
  const { S } = load(app);
  assert.equal(S.local().token, 'app');
  assert.equal(S.managedUrl(), '');
  const s = S.load();
  assert.deepEqual([s.proxyUrl, s.token, s.mcpEnabled], [app.proxyUrl, 'app', true]);
  const own = load(app, { proxyUrl: SCHOOL, token: 'abc', mcpEnabled: false }).S.load();
  assert.deepEqual([own.proxyUrl, own.token, own.mcpEnabled], [SCHOOL, 'abc', false], 'another server chosen by the user');
});
