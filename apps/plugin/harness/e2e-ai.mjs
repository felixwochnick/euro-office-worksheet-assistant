#!/usr/bin/env node
/*
 * End-to-end test of the panel without a chat (tab "KI"): a server without a model, once as on a school server and
 * once as with the app on the same computer. Prerequisites: see e2e-lib.mjs.
 *
 *   pnpm e2e:ai [<screenshot-prefix>]
 */
import assert from 'node:assert/strict';
import { TOKEN, freePort, mcp, stop, until, withHarness } from './e2e-lib.mjs';

const shot = process.argv[2];

await withHarness(async ({ startServer, open }) => {
  const [remotePort, localPort] = [await freePort(), await freePort()];
  await startServer(remotePort, { AUTH_MODE: 'token' });
  const state = (frame, name) => frame.locator(`#ai-state[data-state="${name}"]`).waitFor({ timeout: 15000 });

  // ---- 1) A server without a model: "KI" instead of the chat, access is switched on by the user ----
  const onServer = async () => {
    const { context, page, errors, frame } = await open({ proxyUrl: `http://127.0.0.1:${remotePort}`, token: TOKEN });
    await frame.locator('.tab[data-tab=ai]').waitFor();
    assert.equal(await frame.locator('.tab:visible').first().textContent(), 'KI');
    assert.equal(await frame.locator('.tab[data-tab=chat]').isVisible(), false, 'no chat tab');
    assert.equal(await frame.locator('#chat-text').isVisible(), false, 'no input field');
    await state(frame, 'off');
    assert.match(await frame.locator('#ai-changes').textContent(), /Noch keine Änderungen/);
    await frame.locator('#ai-action').click();
    await state(frame, 'connected');
    console.log('ok - tab "KI" without a model, access switched on');

    // the address for the AI program and an example, copied with one click
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    assert.equal(await frame.locator('#ai-url').textContent(), `http://127.0.0.1:${remotePort}/mcp`);
    await frame.locator('#ai-url-copy').click();
    await until(async () => (await clipboard()) === `http://127.0.0.1:${remotePort}/mcp`, 'address copied');
    const example = frame.locator('.ai-example').first();
    const text = await example.locator('.text').textContent();
    await example.click();
    await until(async () => (await clipboard()) === text, 'example copied');
    assert.match(await example.locator('.copied').textContent(), /Kopiert/);
    console.log('ok - address and example copied on click');

    // without the clipboard API (editor pages are often not a "secure context") the old way is used
    await page.frames().find((f) => /worksheet-assistant/.test(f.url())).evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    });
    const second = frame.locator('.ai-example').nth(1);
    await second.click();
    const secondText = await second.locator('.text').textContent();
    await until(async () => (await clipboard()) === secondText, 'example copied without the clipboard API');
    assert.equal(await frame.locator('.copied:not(:empty)').count(), 1, 'only the last copy is marked');
    await until(async () => (await frame.locator('.copied:not(:empty)').count()) === 0, 'the note disappears');
    console.log('ok - copying without the clipboard API');

    // reading is only noted, changes and errors are listed, the newest first
    await mcp(remotePort, 'get_document_outline', {});
    await frame.locator('#ai-activity', { hasText: /Zuletzt aktiv: \d\d:\d\d/ }).waitFor();
    assert.equal(await frame.locator('#ai-changes li').count(), 0, 'reading is not a change');
    await mcp(remotePort, 'insert_blocks', { blocks: [{ type: 'paragraph', text: 'Von der KI <b>eingefügt</b>' }] });
    await frame.locator('#ai-changes li').first().waitFor();
    assert.match(await frame.locator('#ai-changes li').first().textContent(), /\d\d:\d\d.*eingefügt/);
    assert.ok(await page.evaluate(() => window.HarnessMock.state.elements.some((e) => /Von der KI/.test(e.text))), 'paragraph in the document');
    await mcp(remotePort, 'delete_elements', { from: 900, to: 901 });
    await frame.locator('#ai-changes li.error').waitFor();
    assert.match(await frame.locator('#ai-changes li').first().getAttribute('class'), /error/, 'newest first');
    if (shot) await page.screenshot({ path: `${shot}-server.png` });
    console.log('ok - changes and errors listed, reading noted');

    await frame.locator('#ai-off').click();
    await state(frame, 'off');
    const off = await mcp(remotePort, 'get_document_outline', {});
    assert.equal(off.result.isError, true, 'no access after switching off');
    // the settings do not offer what belongs to the chat, and the test does not mention a model
    await frame.locator('.tab[data-tab=settings]').click();
    assert.equal(await frame.locator('#s-mcp').isChecked(), false, 'same switch in the settings');
    assert.equal(await frame.locator('#s-auto').isVisible(), false);
    await frame.locator('#s-advanced summary').click();
    await frame.locator('#s-test').click();
    await frame.locator('#s-status.ok').waitFor();
    assert.doesNotMatch(await frame.locator('#s-status').textContent(), /Modell|none/);
    // an address that is only typed does not change the tabs
    await frame.locator('#s-url').fill('http://127.0.0.1:9');
    await frame.locator('#s-test').click();
    await frame.locator('#s-status.error').waitFor();
    assert.equal(await frame.locator('.tab:visible').first().textContent(), 'KI');
    await frame.locator('#s-url').fill(`http://127.0.0.1:${remotePort}`);
    // another language changes the whole view
    await frame.locator('#s-lang').selectOption('en');
    await frame.locator('#s-save').click();
    await frame.locator('.tab[data-tab=ai]').click();
    await frame.locator('#ai-state', { hasText: 'AI access is off' }).waitFor();
    const english = await frame.locator('#ai-state, #ai-connect, #ai-examples').allTextContents();
    assert.equal(english.length, 3);
    assert.doesNotMatch(english.join(' '), /[äöüß]|Kopier|Dokument/);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - access off, settings without the chat, English');
  };

  // ---- 2) The app on this computer: not running yet, started, stopped, started again ----
  const withApp = async () => {
    const local = { proxyUrl: `http://127.0.0.1:${localPort}`, token: TOKEN, companion: true };
    const { context, page, errors, frame } = await open({ language: 'de' }, local);
    await state(frame, 'no-app');
    assert.equal(await frame.locator('.tab:visible').first().textContent(), 'KI', '"KI" also while the app is not running');
    assert.match(await frame.locator('#ai-state').textContent(), /App .*läuft nicht/);
    // the retries must not make the text flicker between two states
    const seen = await frame.locator('#ai-state').evaluate((el) => new Promise((resolve) => {
      const states = new Set([el.dataset.state]);
      const mo = new MutationObserver(() => states.add(el.dataset.state));
      mo.observe(el, { attributes: true });
      setTimeout(() => { mo.disconnect(); resolve([...states]); }, 5000);
    }));
    assert.deepEqual(seen, ['no-app']);
    if (shot) await page.screenshot({ path: `${shot}-no-app.png` });

    let app = await startServer(localPort, { AUTH_MODE: 'local' });
    await state(frame, 'connected');
    assert.equal(await frame.locator('#ai-url').isVisible(), false, 'the app connects the AI, no address to copy');
    assert.match(await frame.locator('#ai-connect').textContent(), /KI verbinden/);
    if (shot) await page.screenshot({ path: `${shot}-app.png` });
    await stop(app);
    await state(frame, 'no-app');
    await new Promise((r) => setTimeout(r, 12000)); // long enough for the retries to slow down
    app = await startServer(localPort, { AUTH_MODE: 'local' });
    const started = Date.now();
    await state(frame, 'connected');
    assert.ok(Date.now() - started < 7000, `connected again after ${Date.now() - started} ms`);
    await mcp(localPort, 'insert_blocks', { blocks: [{ type: 'paragraph', text: 'Nach dem Neustart' }] });
    await frame.locator('#ai-changes li').first().waitFor();
    assert.deepEqual(errors, []);
    await context.close();
    console.log('ok - app not running, started, stopped, started again');
  };

  // ---- 3) The panel speaks the language of the office program: German, English in all other languages ----
  const languages = async () => {
    for (const [lang, saved, tab] of [['de-AT', {}, 'Einstellungen'], ['en-GB', {}, 'Settings'], ['fr-FR', {}, 'Settings'], ['fr-FR', { language: 'de' }, 'Einstellungen']]) {
      const { context, errors, frame } = await open(saved, null, `?lang=${lang}`);
      await frame.locator('.tab[data-tab=settings]', { hasText: tab }).waitFor({ timeout: 10000 });
      await frame.locator('#sign-in[data-state=address]').waitFor({ timeout: 10000 }); // the panel has started
      assert.equal(await frame.locator('#s-lang').inputValue(), saved.language || 'auto');
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('ok - language of the office program, the choice in the settings wins');
  };

  // Independent of each other (own browser profiles and servers)
  await Promise.all([onServer(), withApp(), languages()]);
});
