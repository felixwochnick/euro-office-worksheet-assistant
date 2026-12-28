# Any AI assistant, Word, easier Nextcloud sign-in, new website – design

Approved in the conversation on 2026-12-28 ("Ja passt – bitte von alleine los arbeiten").

## Intent

Teachers without technical knowledge create worksheets with the AI subscription they already have – no API key, no
server address, no configuration files. Four steps, each its own pull request, in this order.

Non-goals: writing free three.js code from the AI; a new AI chat; publishing the Word add-in in Microsoft's store.
Anti-goal: anything that works in the test harness but not in the installed Euro-Office. Every step is tested there.

## What was measured first

Installed Euro-Office desktop 9.3.10 (Linux, Chromium 109), throwaway profile: the plugin works, but **WebGL does not
exist**. Euro-Office starts its browser with `disable-gpu` on Linux unless the user changes it
(`cefapplication.cpp`, default settings), and with the setting switched on WebGL was still off in the invisible test
window. Coloured 3D scenes therefore fell back to the line drawing for every Linux user.

## Step 1 – local app

**Connect any AI assistant.** The page "Claude & MCP" becomes **"KI verbinden"**: one row per assistant, found ones
first, one click to connect or disconnect.

| Assistant | How |
|-----------|-----|
| Claude Desktop | its `claude_desktop_config.json` |
| Claude Code | its `claude mcp` command |
| ChatGPT & Codex (one shared configuration) | `~/.codex/config.toml` (`CODEX_HOME`) |
| Antigravity (app and `agy`) | its `mcp_config.json` |
| Cursor | `~/.cursor/mcp.json` |
| VS Code (Copilot) | `~/.copilot/mcp-config.json` (`COPILOT_HOME`) |
| LM Studio | `~/.lmstudio/mcp.json` |
| others | MCP address and command to copy |

File entries start `<app> mcp-stdio`, so the assistant starts the app itself when it is not running. Rules as before for
Claude: only our entry is touched, a `.bak` copy, an atomic replace, a file we cannot parse is never written; entries
that start an outdated program are repaired when the app starts; uninstalling removes the entries.

**No chat with an API key.** The page "KI-Chat", the providers and the stored key are gone from the app (an existing key
is deleted from its settings file). The server of the app always runs without a chat. In Nextcloud the chat stays.
The plugin's first tab becomes **"KI"** wherever the server has no chat: whether an assistant can work on the document,
example requests to copy, and the list of the latest changes.

**3D colours without a graphics card.** The filled bodies are computed in JavaScript (depth buffer, the same light as
before) and embedded as a picture in print size, as before. One path for every system; three.js (540 KB) is no longer
needed and removed.

*Approaches for 3D:* (a) render in a hidden browser window of the desktop app – works only where the app runs, depends on
that system's web view and graphics driver; (b) keep WebGL and add a fallback – two pictures to keep alike; (c) compute
the picture without WebGL everywhere. Chosen: (c); it also serves Nextcloud on old school computers and Word.

## Step 2 – Nextcloud sign-in

The administrator gives the server address once when installing the plugin (`install-aio.sh --server <url>`, or the
`deploy/` setup), written to the plugin's `local-config.js`. Teachers then see one button **"Mit Nextcloud anmelden"** in
the panel. After signing in, access for assistants is on and the panel shows how to connect the own AI (address with a
copy button, a short guide per assistant); the chat is there when the server has one. Address, token, insertion method
and similar fields move to **"Erweitert"**.

## Step 3 – Word

A side panel for Word on Windows and Mac with the same tools, set up by the app. The shared modules already turn blocks
into layout elements; a new writer turns those into Word's own format, which the panel inserts. Word needs a secure
address: the app creates a certificate for this computer, which the user confirms once. Cannot be tested on Linux; the
panel is tested against a simulated Word, the generated documents by opening them in real editors.

## Step 4 – website

New design with a gallery of real worksheets by subject: the request, a preview and the file to download. Pictures of
worksheets are always real; Higgsfield is used for mood pictures only.

## Left to the builder

Names, file layout, texts (German, plain words, no "Proxy", "Token", "MCP" outside of advanced places).
