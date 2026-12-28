# Nextcloud sign-in (Step 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A teacher opens the panel in Nextcloud, clicks "Mit Nextcloud anmelden", and is done – no address, no token, no technical words.

**Architecture:** The administrator's installer writes the server address into the plugin's `local-config.js` (`{ proxyUrl }`; the desktop app writes `{ proxyUrl, token, companion: true }` as before). A new module `js/sign-in.js` owns the Login Flow and a card that covers the chat and the tab "KI" until the user is signed in. The tab "KI" gets a guide per assistant; with a chat on the server both tabs are shown. Technical settings move into a closed `<details>` "Erweitert".

**Tech Stack:** ES5 browser scripts, bash, Playwright harness, the test Nextcloud in `dev/nextcloud`.

**Spec:** `docs/superpowers/specs/2026-12-28-any-ai-word-nextcloud-website-design.md`

## Global Constraints

- pnpm only; plugin code stays ES5-compatible (Chromium 109).
- UI texts German with real umlauts, plain words: no "Proxy", "Token", "MCP" outside of "Erweitert"; file names, code and comments English. Every text also in English (`i18n.js`).
- Works in a panel 280 px wide and in dark editor themes.
- Old installations keep working: settings of 0.10 with address and token stay signed in; a server without `/v1/meta` still works with a token.
- Version 0.11.0.

## Facts this plan builds on

- The Document Server sends `sdkjs-plugins/` with `max-age=31536000, immutable` and its service worker caches "cache first"; `update-check.js` only notices a new `config.json`.
- Nextcloud 34's Login Flow v2 shows two pages; the German buttons are "Anmelden" and "Zugriff gewähren".
- `GET /v1/meta` → `mcp.auth` is `oauth+app_password` only when the server has an OAuth client. Hosted assistants (Claude, ChatGPT, Le Chat) need it.
- Assistants (official help pages, 2026-12-28): Claude – claude.ai/customize/connectors → "Hinzufügen" → "Benutzerdefinierten Connector hinzufügen" → address → "Weiter" → "Hinzufügen" → "Verbinden", free plan one connector, in Team/Enterprise only owners add it; ChatGPT – chatgpt.com/plugins → "+" → "Benutzerdefinierten MCP-Server hinzufügen", Business/Enterprise/Edu only; Le Chat – Connectors → "+ Add Connector" → "Custom MCP Connector" → name without spaces, address → "Connect".

## Review Focus

- The administrator changes the address later → teachers get the new one at the next start although the browser cached the old file, and are asked to sign in again.
- A teacher typed an address by hand in 0.10 → after the administrator sets the same address they stay signed in; a different one is replaced.
- The sign-in expires or is revoked in Nextcloud → the card comes back with "Bitte melde dich neu an", it is not an error with "Token".
- The pop-up is blocked or closed → a link and "Abbrechen" are there; a second click does not start two flows.
- `install-aio.sh` run again without `--server` (update) → the address stays.

---

### Task 1: Address from the administrator

**Files:** Modify `scripts/install-aio.sh`, `scripts/build.sh`, `deploy/.env.example`, `apps/plugin/src/local-config.js`, `apps/plugin/src/index.html`, `apps/plugin/src/js/settings.js`; create `packages/shared/test/plugin-settings.test.js` (loads `settings.js` in `node:vm`), `scripts/test/install-aio.test.sh`; modify `.github/workflows/ci.yml`.

**Interfaces:** Produces `MusicSettings.local()` → the desktop app's config or `null` (only with `companion`); `MusicSettings.managedUrl()` → the administrator's address or `''`; setting `ownServer: boolean` (the user entered another address under "Erweitert"); setting `accessOff: boolean` (the user switched the access off).

- [x] Tests for settings: managed address without stored settings; stored equal address keeps token; stored different address → managed address, token and name empty; `ownServer` keeps the own address; saving the managed or an empty address clears `ownServer`; the app's config as before; `proxyUrl` that is not http(s) is ignored.
- [x] Tests for the script with a fake `docker` in `PATH`: `--server https://x.example/` writes `window.WORKSHEET_LOCAL = {"proxyUrl":"https://x.example"};` into store and container; running again without `--server` keeps it; `--server none` removes it; `--server 'javascript:x'` or a quote in it → error before anything is copied.
- [x] Implement. The page loads `local-config.js` with a changing query when it comes over http(s), so that the cache never hides a new address; the desktop editor loads it unchanged.
- [x] `deploy/`: `scripts/build.sh --server URL` writes the address into `dist/worksheet-assistant/local-config.js` (the archives stay neutral). A Compose `configs` entry does not work: Docker cannot place a file inside the read-only mounted plugin folder.
- [x] Commit.

### Task 2: Sign-in card

**Files:** Create `apps/plugin/src/js/sign-in.js`; modify `index.html`, `app.js`, `i18n.js`, `panel.css`, `ai-view.js`, `bridge.js`.

**Interfaces:** Produces `WorksheetSignIn.SignIn(opts)` with `update({ name, url, managed, detail })` (`name`: `'hidden' | 'address' | 'loading' | 'unreachable' | 'nextcloud' | 'token'`), `start()`, `cancel()`, `notice(text)`; `opts`: `request(url, path, body)`, `onAddress(url)`, `onSignedIn({ token, userName })`, `onRetry()`, `onSettings()`.

- [x] e2e (`harness/e2e-ai.mjs`, own part with a fake Nextcloud login on the server side): the card is the first thing to see; one click → pop-up → signed in → chat or "KI" appears, access is on; revoked sign-in → card with the notice; pop-up closed → "Abbrechen" and link; no address → field in the card; server not reachable → "Erneut versuchen"; switched off access stays off after a new sign-in.
- [x] Implement, commit.

### Task 3: Tab "KI" with a guide, settings tidied

**Files:** Modify `index.html`, `ai-view.js`, `app.js`, `i18n.js`, `panel.css`.

- [x] With `auth_mode: nextcloud`, a chat and MCP the tabs are "KI-Chat", "Eigene KI", "Noten", "Einstellungen"; without a chat "KI" stays the first.
- [x] Guide: Claude, ChatGPT, Le Chat, "Andere" as `<details>`, address with copy button above; only when `mcp.auth` offers OAuth, otherwise the address and a sentence that the administrator has to allow it.
- [x] Settings: account first, then "Automatisch einfügen", access, house style, language, "Erweitert" (address, token, origin, width, resolution, insertion method, connection test).
- [x] e2e for all of it, screenshots at 280 px, light and dark; commit.

### Task 4: Real Nextcloud, documentation, version

- [x] `dev/nextcloud/e2e-nextcloud.mjs`: new flow (address from `local-config.js`, card, German button labels), all old checks stay; `dev/eurooffice/e2e-real-editor.mjs` and `website-screenshots.mjs` follow the new settings.
- [x] README (installation A and B, settings, MCP), CHANGELOG 0.11.0, versions, website steps in seven languages.
- [x] All checks green, review by a fresh reviewer, push, pull request.
