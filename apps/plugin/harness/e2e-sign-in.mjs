#!/usr/bin/env node
/*
 * End-to-end test of the sign-in: what a teacher sees before the assistant may be used, with a stand-in for Nextcloud
 * (the real one: dev/nextcloud/e2e-nextcloud.mjs). Prerequisites: see e2e-lib.mjs.
 *
 *   pnpm e2e:sign-in [<screenshot-prefix>]
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { TOKEN, freePort, stop, until, withHarness } from './e2e-lib.mjs';

const shot = process.argv[2];
const TECHNICAL = /proxy|token|mcp|cors|oauth|\burl\b/i;

/** Login Flow v2 as in Nextcloud: a page to confirm, polling, app passwords. */
async function fakeNextcloud() {
  const flows = new Map(); // id -> { pollToken, granted }
  const passwords = new Set();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    let body = '';
    for await (const chunk of req) body += chunk;
    const json = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const html = (text) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(text); };
    const page = /^\/index\.php\/login\/v2\/flow\/(\w+)$/.exec(url.pathname);
    if (url.pathname === '/index.php/login/v2') {
      const [id, pollToken] = [crypto.randomBytes(8).toString('hex'), crypto.randomBytes(16).toString('hex')];
      flows.set(id, { pollToken, granted: false });
      return json(200, { poll: { token: pollToken, endpoint: `${base}/index.php/login/v2/poll` }, login: `${base}/index.php/login/v2/flow/${id}` });
    }
    if (page && req.method === 'POST') { flows.get(page[1]).granted = true; return html('<p>Konto verbunden</p>'); }
    if (page) return html('<title>Nextcloud</title><form method="post"><button>Zugriff gewähren</button></form>');
    if (url.pathname === '/index.php/login/v2/poll') {
      const flow = [...flows.values()].find((f) => f.pollToken === new URLSearchParams(body).get('token'));
      if (!flow || !flow.granted) return json(404, []);
      const appPassword = 'app-' + crypto.randomBytes(8).toString('hex');
      passwords.add(appPassword);
      return json(200, { server: base, loginName: 'lehrkraft', appPassword });
    }
    const password = Buffer.from((req.headers.authorization || '').replace('Basic ', ''), 'base64').toString().split(':')[1];
    if (url.pathname === '/ocs/v2.php/cloud/user') {
      return passwords.has(password) ? json(200, { ocs: { data: { id: 'lehrkraft', 'display-name': 'Kim Lehrkraft' } } }) : json(401, {});
    }
    if (url.pathname === '/ocs/v2.php/core/apppassword' && req.method === 'DELETE') { passwords.delete(password); return json(200, {}); }
    return json(404, {});
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { url: base, passwords, flows, close: () => { server.closeAllConnections(); server.close(); } };
}

const nc = await fakeNextcloud();
try {
  await withHarness(async ({ origin, startServer, open }) => {
    const address = (port) => `http://127.0.0.1:${port}`;
    const nextcloudServer = (port, env) => startServer(port, { AUTH_MODE: 'nextcloud', PROXY_TOKEN: '', NEXTCLOUD_URL: nc.url, PUBLIC_URL: address(port), ...env });
    const withOAuth = { LLM_PROVIDER: 'mock', NEXTCLOUD_OAUTH_CLIENT_ID: 'client', NEXTCLOUD_OAUTH_CLIENT_SECRET: 'secret' };
    const [chatPort, plainPort, tokenPort, latePort, codePort, movedPort] = await Promise.all([1, 2, 3, 4, 5, 6].map(freePort));
    await Promise.all([
      nextcloudServer(chatPort, withOAuth),
      nextcloudServer(plainPort, {}),
      nextcloudServer(movedPort, { LLM_PROVIDER: 'mock' }),
      startServer(tokenPort, { AUTH_MODE: 'token' }),
    ]);

    const card = (frame, name) => frame.locator(`#sign-in.active[data-state="${name}"]`).waitFor();
    const noCard = (frame) => frame.locator('#sign-in').waitFor({ state: 'hidden' });
    const tabs = (frame) => frame.locator('.tab:visible').allTextContents();
    const chat = async (frame, text) => { await frame.locator('#chat-text').fill(text); await frame.locator('#chat-send').click(); };
    const aiState = (frame, name) => frame.locator(`#ai-state[data-state="${name}"]`).waitFor({ state: 'attached' });
    async function confirm(context, click) {
      const [popup] = await Promise.all([context.waitForEvent('page'), click()]);
      await popup.getByRole('button', { name: 'Zugriff gewähren' }).click();
      return popup;
    }
    /** The panel as narrow as in the editor, light and dark. */
    async function shots(p, name, selectors = []) {
      const overflow = await p.page.evaluate(() => { document.getElementById('panel').style.width = '280px'; }).then(() => p.panel().evaluate(() =>
        [...document.querySelectorAll('.view.active, .view.active *, .tabs')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > window.innerWidth + 1).map((e) => e.id || e.className || e.tagName)));
      assert.deepEqual(overflow, [], `${name}: wider than the panel`);
      if (shot) {
        for (const s of selectors) await p.frame.locator(s).scrollIntoViewIfNeeded();
        await p.page.locator('#panel').screenshot({ path: `${shot}-${name}.png` });
        const dark = { 'background-normal': '#333', 'background-toolbar': '#404040', 'text-normal': '#e8e8e8', 'text-secondary': '#b0b0b0', 'border-regular-control': '#666', 'background-accent-button': '#4a7ab0' };
        const before = await p.panel().evaluate((d) => { const style = document.documentElement.getAttribute('style'); window.MusicApp.applyTheme(d); return style; }, dark);
        await p.page.locator('#panel').screenshot({ path: `${shot}-${name}-dark.png` });
        await p.panel().evaluate((style) => { document.documentElement.setAttribute('style', style || ''); document.documentElement.classList.remove('dark'); }, before);
      }
      await p.page.evaluate(() => { document.getElementById('panel').style.width = ''; });
    }

    // ---- 1) School server with a chat; the address comes from the administrator ----
    const school = async () => {
      const p = await open({}, { proxyUrl: address(chatPort) });
      const { context, frame, errors } = p;
      await card(frame, 'nextcloud');
      assert.equal(await frame.locator('#chat-text').isVisible(), false, 'nothing to type before the sign-in');
      assert.doesNotMatch(await frame.locator('#sign-in').innerText(), TECHNICAL);
      await shots(p, 'card');
      await frame.locator('.tab[data-tab=manual]').click();
      await frame.locator('#m-abc').waitFor(); // works without a sign-in
      await frame.locator('.tab[data-tab=chat]').click();

      // one click, one confirmation
      const popup = await confirm(context, async () => {
        await frame.locator('#si-login').click();
        await until(() => p.panel().evaluate(() => document.activeElement.id === 'si-cancel'), 'the keyboard stays in the card');
      });
      await noCard(frame);
      await frame.locator('#chat-text').waitFor();
      await until(() => popup.isClosed(), 'the window closes by itself');
      assert.deepEqual(await tabs(frame), ['KI-Chat', 'Eigene KI', 'Noten', 'Einstellungen']);
      await aiState(frame, 'connected');
      await frame.locator('#chat-text').fill('Hallo');
      await frame.locator('#chat-send').click();
      await frame.locator('#chat-log .msg.assistant').nth(1).waitFor();
      console.log('ok - signed in with one click, chat and access work');

      // the user's own assistant
      await frame.locator('.tab[data-tab=ai]').click();
      assert.equal(await frame.locator('#ai-url').textContent(), `${address(chatPort)}/mcp`);
      assert.deepEqual(await frame.locator('#ai-guide summary').allTextContents(), ['Claude', 'ChatGPT', 'Le Chat (Mistral)', 'Andere KI-Programme']);
      await frame.locator('#ai-guide details[data-id=claude] summary').click();
      const link = frame.locator('#ai-guide details[data-id=claude] a');
      assert.equal(await link.getAttribute('href'), 'https://claude.ai/customize/connectors');
      assert.equal(await link.getAttribute('target'), '_blank');
      await shots(p, 'guide');
      assert.equal(await frame.locator('#ai-guide details[data-id=claude]').getAttribute('open'), '', 'stays open while the state changes');
      for (const id of ['chatgpt', 'lechat', 'other']) await frame.locator(`#ai-guide details[data-id=${id}] summary`).click();
      await shots(p, 'guides', ['#ai-guide details[data-id=other] p']);
      assert.match(await frame.locator('#ai-guide details[data-id=other] code').textContent(), new RegExp(`${address(chatPort)}/mcp$`));

      // settings: the account first, technical fields folded away
      await frame.locator('.tab[data-tab=settings]').click();
      assert.equal(await frame.locator('#s-nc-user').textContent(), 'Angemeldet als Kim Lehrkraft');
      assert.equal(await frame.locator('#s-mcp').isChecked(), true);
      assert.equal(await frame.locator('#s-url').isVisible(), false);
      assert.doesNotMatch(await frame.locator('#view-settings').innerText(), TECHNICAL);
      await shots(p, 'settings');
      await frame.locator('#s-advanced summary').click();
      assert.equal(await frame.locator('#s-url').inputValue(), address(chatPort));
      assert.equal(await frame.locator('#s-token-field').isVisible(), false);
      await frame.locator('#s-test').click();
      await frame.locator('#s-status.ok', { hasText: 'mock' }).waitFor();
      await shots(p, 'advanced', ['#s-save']);

      // the sign-in must not be sent to another server that is only being tried out
      const seen = [];
      p.page.on('request', (r) => { if (r.url().startsWith(address(plainPort)) && r.headers().authorization) seen.push(r.headers().authorization); });
      await frame.locator('#s-url').fill(address(plainPort));
      await frame.locator('#s-test').click();
      await frame.locator('#s-status.ok', { hasText: 'zuerst anmelden' }).waitFor();
      assert.ok(seen.length && seen.every((h) => h.trim() === 'Bearer'), `sent: ${seen}`);
      await frame.locator('#s-url').fill('keine adresse');
      await frame.locator('#s-save').click();
      await frame.locator('#s-status.error', { hasText: 'keine Internetadresse' }).waitFor();
      assert.equal((await p.saved()).proxyUrl, address(chatPort), 'nothing saved');
      console.log('ok - guides, settings without technical words, sign-in stays with its server');

      // opened again: no card that flashes
      await context.addInitScript(() => {
        window.seenCard = [];
        document.addEventListener('DOMContentLoaded', () => {
          const el = document.getElementById('sign-in');
          if (el) new MutationObserver(() => window.seenCard.push(el.className + ' ' + el.dataset.state)).observe(el, { attributes: true });
        });
      });
      await p.page.reload();
      await aiState(frame, 'connected');
      assert.deepEqual((await p.panel().evaluate(() => window.seenCard)).filter((s) => / active /.test(s)), []);

      // signed out somewhere else: the typed text survives
      const { token } = await p.saved();
      await fetch(`${address(chatPort)}/v1/auth/logout`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
      await frame.locator('#chat-text').fill('Ein langer Auftrag');
      await frame.locator('#chat-send').click();
      await card(frame, 'nextcloud');
      await frame.locator('#si-notice', { hasText: 'abgelaufen' }).waitFor();
      assert.equal((await p.saved()).token, '');
      assert.equal(await frame.locator('#chat-log .msg.user').count(), 0, 'not shown as sent');
      await shots(p, 'again');
      await confirm(context, () => frame.locator('#si-login').click());
      await noCard(frame);
      assert.equal(await frame.locator('#chat-text').inputValue(), 'Ein langer Auftrag');
      await aiState(frame, 'connected');
      console.log('ok - expired sign-in: card with a reason, the text is still there');

      // signing out, and in again from the settings
      await frame.locator('.tab[data-tab=settings]').click();
      const before = nc.passwords.size;
      await frame.locator('#s-nc-logout').click();
      await until(() => nc.passwords.size === before - 1, 'app password deleted');
      assert.equal(await frame.locator('#s-nc-user').textContent(), 'Nicht angemeldet');
      await confirm(context, () => frame.locator('#s-nc-login').click());
      await frame.locator('#chat-text').waitFor();
      assert.equal(await frame.locator('#chat-log .msg').count(), 1, 'a new chat after signing out');
      assert.deepEqual(errors, []);
      await context.close();
      console.log('ok - signed out and in again from the settings');
    };

    // ---- 2) No chat, no OAuth; access switched off stays off; window blocked or closed ----
    const withoutChat = async () => {
      // settings of 0.10 with a sign-in at an old address: the administrator's address wins
      const p = await open({ proxyUrl: 'https://alt.example.org', token: 'old-sign-in', userName: 'Kim' }, { proxyUrl: `${address(plainPort)}/` });
      const { context, frame, errors } = p;
      await card(frame, 'nextcloud');
      assert.deepEqual(await tabs(frame), ['KI', 'Noten', 'Einstellungen']);
      await p.panel().evaluate(() => { window.realOpen = window.open; window.open = () => null; });
      const flows = nc.flows.size;
      await frame.locator('#si-login').dblclick();
      await frame.locator('#si-link[href]').waitFor();
      await shots(p, 'waiting');
      assert.equal(await frame.locator('#si-login').isVisible(), false);
      await frame.locator('#si-cancel').click();
      await frame.locator('#si-login').click();
      await p.panel().evaluate(() => { window.open = window.realOpen; });
      await until(() => frame.locator('#si-link').getAttribute('href').then((h) => h && nc.flows.has(h.split('/').pop())), 'link of the new sign-in');
      const popup = await confirm(context, () => frame.locator('#si-link').click());
      await noCard(frame);
      await until(() => popup.isClosed(), 'the window closes by itself');
      assert.ok(nc.flows.size - flows >= 2);
      await aiState(frame, 'connected');
      assert.equal(await frame.locator('#ai-guide').isVisible(), false);
      assert.match(await frame.locator('#ai-connect-text').textContent(), /App-Passwort/);

      await frame.locator('#ai-off').click();
      await aiState(frame, 'off');
      await frame.locator('.tab[data-tab=settings]').click();
      await frame.locator('#s-nc-logout').click();
      await confirm(context, () => frame.locator('#s-nc-login').click());
      await noCard(frame);
      await aiState(frame, 'off');
      assert.equal((await p.saved()).mcpEnabled, false);

      // the access is on and the sign-in is revoked: the panel notices it without a click
      await frame.locator('#ai-action').click();
      await aiState(frame, 'connected');
      const { token } = await p.saved();
      await fetch(`${address(plainPort)}/v1/auth/logout`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
      await p.page.reload();
      await card(frame, 'nextcloud');
      await frame.locator('#si-notice', { hasText: 'abgelaufen' }).waitFor();
      assert.deepEqual(errors, []);
      await context.close();
      console.log('ok - blocked window, one sign-in per click, access stays off, revoked while closed');
    };

    // ---- 3) Nobody set an address: typed by hand, access code ----
    const byHand = async () => {
      const p = await open({}, null);
      const { context, frame, errors } = p;
      await card(frame, 'address');
      await shots(p, 'address');
      const input = frame.locator('#si-input');
      await input.fill('meine schule');
      await input.press('Enter');
      await frame.locator('#si-error', { hasText: 'keine Internetadresse' }).waitFor();
      await input.fill('127.0.0.1:9');
      await input.press('Enter');
      await frame.locator('#si-error', { hasText: 'http://127.0.0.1:9 antwortet kein' }).waitFor();
      await shots(p, 'address-error');
      await input.fill(` 127.0.0.1:${tokenPort}/mcp `);
      await input.press('Enter');
      await card(frame, 'token');
      assert.equal(await frame.locator('#si-error').isVisible(), false);
      assert.equal(await input.inputValue(), '');
      assert.equal(await input.getAttribute('type'), 'password');
      await input.fill('falsch');
      await frame.locator('#si-next').click();
      await frame.locator('#si-error', { hasText: 'Zugangscode stimmt nicht' }).waitFor();
      await input.fill(TOKEN);
      await frame.locator('#si-next').click();
      await noCard(frame);
      await aiState(frame, 'connected');
      assert.match(await frame.locator('#ai-connect-text').textContent(), /Zugangscode/);
      assert.equal((await p.saved()).proxyUrl, address(tokenPort));
      // English
      await frame.locator('.tab[data-tab=settings]').click();
      await frame.locator('#s-lang').selectOption('en');
      await frame.locator('#s-advanced summary').click();
      await frame.locator('#s-token').fill('');
      await frame.locator('#s-save').click();
      await frame.locator('.tab[data-tab=ai]').click();
      await card(frame, 'token');
      assert.doesNotMatch(await frame.locator('#sign-in').innerText(), /[äöüß]|Zugang|Anmeld/);
      assert.deepEqual(errors, []);
      await context.close();
      console.log('ok - address and access code by hand, English');
    };

    // ---- 4) The server is down at first; the administrator moves it later ----
    const late = async () => {
      const p = await open({}, { proxyUrl: address(latePort) });
      const { context, frame, errors } = p;
      await card(frame, 'unreachable');
      await frame.locator('#si-admin summary').click();
      const hint = await frame.locator('#si-admin-text').textContent();
      assert.ok(hint.includes(`${address(latePort)}/v1/meta`) && hint.includes(origin), hint);
      assert.equal(await frame.locator('#si-form').isVisible(), false, 'the address is not the teacher\'s business');
      await shots(p, 'unreachable');
      await frame.locator('#si-retry').click();
      await card(frame, 'unreachable');
      await nextcloudServer(latePort, {});
      await frame.locator('#sign-in[data-state=nextcloud]').waitFor({ timeout: 20000 }); // by itself
      await confirm(context, () => frame.locator('#si-login').click());
      await noCard(frame);
      const { token } = await p.saved();
      assert.ok(token);

      p.config.value = { proxyUrl: address(plainPort) };
      const sent = [];
      const configs = [];
      p.page.on('request', (r) => { if (/local-config\.js/.test(r.url())) configs.push(r.url()); });
      p.page.on('request', (r) => { if (r.url().startsWith(address(plainPort))) sent.push(r.headers().authorization || ''); });
      await p.page.reload();
      await card(frame, 'nextcloud');
      assert.equal(sent.some((h) => h.includes(token)), false, 'the old sign-in is not sent to the new server');
      await p.page.reload();
      await card(frame, 'nextcloud');
      assert.equal(new Set(configs).size, 2, `never from the browser's cache: ${configs}`);
      assert.deepEqual(errors, []);
      await context.close();
      console.log('ok - server down, back by itself, new address from the administrator');
    };

    // ---- 5) Several documents open at the same time share the sign-in ----
    const documents = async () => {
      const a = await open({}, { proxyUrl: address(chatPort) });
      const { context, errors } = a;
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(a.page.url());
      const b = { page, frame: page.frameLocator('#panel') };
      await Promise.all([card(a.frame, 'nextcloud'), card(b.frame, 'nextcloud')]);
      await confirm(context, () => a.frame.locator('#si-login').click());
      await Promise.all([a, b].map(async (d) => { await noCard(d.frame); await aiState(d.frame, 'connected'); }));
      const first = (await a.saved()).token;

      // the other document saves its own fields only; what is being typed there stays
      await b.frame.locator('.tab[data-tab=settings]').click();
      await b.frame.locator('#s-school').fill('Musterschule');
      await a.frame.locator('#chat-auto').click();
      await b.frame.locator('#s-auto:checked').waitFor();
      assert.equal(await b.frame.locator('#s-school').inputValue(), 'Musterschule');
      await b.frame.locator('#s-save').click();
      await until(async () => (await a.saved()).school === 'Musterschule', 'saved');
      const saved = await a.saved();
      assert.deepEqual([saved.token, saved.autoInsert, saved.userName], [first, true, 'Kim Lehrkraft']);
      // The browser tells the other document a moment later.
      await until(async () => (await a.frame.locator('#s-school').inputValue()) === 'Musterschule', 'the other document takes it over');

      // a new sign-in in A that B has not heard of: B goes on with it instead of deleting it
      const revoke = (token) => fetch(`${address(chatPort)}/v1/auth/logout`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
      await b.frame.locator('.tab[data-tab=chat]').click();
      const panelB = page.frames().find((f) => /worksheet-assistant\/index\.html/.test(f.url()));
      await panelB.evaluate(() => { window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true); });
      await revoke(first);
      await chat(a.frame, 'Hallo');
      await card(a.frame, 'nextcloud');
      await confirm(context, () => a.frame.locator('#si-login').click());
      await noCard(a.frame);
      const second = (await a.saved()).token;
      assert.ok(second && second !== first);
      await chat(b.frame, 'Hallo aus B');
      await b.frame.locator('#chat-log .msg.assistant').nth(1).waitFor();
      assert.equal(await b.frame.locator('#chat-log .msg.user').count(), 1);
      assert.equal((await a.saved()).token, second);
      await noCard(b.frame);

      // signed out in A: the card in B as well
      await page.reload();
      await aiState(b.frame, 'connected');
      await a.frame.locator('.tab[data-tab=settings]').click();
      await a.frame.locator('#s-nc-logout').click();
      await card(b.frame, 'nextcloud');

      // B waits for the confirmation while A moves to another server: the sign-in is not used there
      const hello = [];
      page.on('websocket', (ws) => ws.on('framesent', (f) => { const m = JSON.parse(f.payload); if (m.type === 'hello') hello.push(ws.url()); }));
      const [popup] = await Promise.all([context.waitForEvent('page'), b.frame.locator('#si-login').click()]);
      await popup.getByRole('button', { name: 'Zugriff gewähren' }).waitFor();
      await a.frame.locator('#s-advanced summary').click();
      await a.frame.locator('#s-url').fill(address(movedPort));
      await a.frame.locator('#s-save').click();
      await until(() => popup.isClosed(), 'the sign-in at the other server ends');
      await card(b.frame, 'nextcloud');
      assert.deepEqual([(await a.saved()).token, hello], ['', []]);
      await confirm(context, () => b.frame.locator('#si-login').click());
      await Promise.all([a, b].map((d) => aiState(d.frame, 'connected')));
      assert.deepEqual(hello, [`${address(movedPort).replace('http', 'ws')}/v1/bridge`]);
      assert.deepEqual(errors, []);
      await context.close();
      console.log('ok - several documents: one sign-in, nothing overwritten, no sign-in for another server');
    };

    // ---- 6) The administrator changes the access code, then switches to Nextcloud; a server that hangs ----
    const changedCode = async () => {
      let server = await startServer(codePort, { AUTH_MODE: 'token', LLM_PROVIDER: 'mock' });
      const p = await open({}, { proxyUrl: address(codePort) });
      const { context, frame, errors } = p;
      await card(frame, 'token');
      assert.equal(await frame.locator('#si-notice').isVisible(), false);
      await frame.locator('#si-input').fill(TOKEN);
      await frame.locator('#si-next').click();
      await noCard(frame);
      await aiState(frame, 'connected');
      await frame.locator('.tab[data-tab=settings]').click();
      await frame.locator('label:has(#s-mcp)').click(); // access off: only the chat notices the new code
      await frame.locator('#s-save').click();
      await frame.locator('.tab[data-tab=chat]').click();
      await aiState(frame, 'off');

      await stop(server);
      server = await startServer(codePort, { AUTH_MODE: 'token', LLM_PROVIDER: 'mock', PROXY_TOKEN: 'another-code-0123456789' });
      await chat(frame, 'Ein langer Auftrag');
      await card(frame, 'token');
      await frame.locator('#si-notice', { hasText: 'Zugangscode gilt nicht mehr' }).waitFor();
      assert.equal(await frame.locator('#si-input').inputValue(), '');
      await shots(p, 'code-again');
      await frame.locator('#si-input').fill('another-code-0123456789');
      await frame.locator('#si-next').click();
      await noCard(frame);
      assert.equal(await frame.locator('#chat-text').inputValue(), 'Ein langer Auftrag');
      await aiState(frame, 'off');

      await stop(server);
      await nextcloudServer(codePort, { LLM_PROVIDER: 'mock' });
      await frame.locator('#chat-send').click();
      await card(frame, 'nextcloud');
      await confirm(context, () => frame.locator('#si-login').click());
      await noCard(frame);
      assert.deepEqual(errors, []);
      await context.close();
      console.log('ok - changed access code, server switched to Nextcloud');

      const silent = http.createServer(() => {}); // accepts the connection and never answers
      await new Promise((resolve) => silent.listen(0, '127.0.0.1', resolve));
      const h = await open({}, { proxyUrl: address(silent.address().port) });
      await h.frame.locator('#sign-in.active[data-state=unreachable]').waitFor({ timeout: 13000 });
      await h.context.close();
      silent.closeAllConnections();
      silent.close();
      console.log('ok - server that does not answer');
    };

    // ---- 7) A browser that stores nothing ----
    const nothingStored = async () => {
      const p = await open({}, { proxyUrl: address(plainPort) });
      const { context, frame, errors } = p;
      await card(frame, 'nextcloud');
      await p.panel().evaluate(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; Storage.prototype.getItem = () => { throw new Error('blocked'); }; });
      await confirm(context, () => frame.locator('#si-login').click());
      await noCard(frame);
      await aiState(frame, 'connected');
      await frame.locator('#view-ai', { hasText: 'speichert die Anmeldung nicht' }).waitFor();
      assert.deepEqual(errors, []);
      await context.close();
      console.log('ok - storage blocked: works for this document and says so');
    };

    // Independent of each other (own browser profiles)
    await Promise.all([school(), withoutChat(), byHand(), late(), documents(), changedCode(), nothingStored()]);
  });
} finally {
  nc.close();
}
