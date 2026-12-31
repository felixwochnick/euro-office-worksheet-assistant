# Changelog

## 0.14.0 – into the frame of your template

- **The assistant writes into the frame.** Many templates have a line for name and date and one large frame below it. The
  content now goes into this frame instead of under it, whether it is a table, a cell, a text box or a shape. Name line, frame,
  pictures and what is already in the frame stay.
- **A whole series from one template:** *"Mach 8 Blätter zur Uhrzeit"* fills the template and copies its page with name line
  and frame for every further sheet. Nothing has to be saved or closed for it.
- **Changes later** ("Ändere Aufgabe 2 auf Blatt 3") work inside of the frames, a sheet that is not needed is deleted with its
  page, Ctrl+Z takes back one step as usual.
- **Nothing runs over the frame unnoticed.** After every change the assistant measures how much space is left. What does not
  fit goes to another sheet; the font never gets smaller for it. The worksheet check looks into every frame, too.
- **In Word** the assistant recognises such a frame and says that it cannot write into it yet, instead of putting the content
  below it.
- **Tests:** `pnpm e2e:frames`, and `pnpm e2e:real-frames` in the real editor.

## 0.13.0 – your own design

- **New worksheets look like yours.** When the open document has its own header, footer, page border or way of writing
  tasks, new tasks, headings and tables follow it – "Aufgabe 3:" is as bold and underlined as "Aufgabe 2:". No setting needed;
  works with old worksheets and with empty templates, in Euro-Office and in Word.
- **Header, footer, border, margins and design are protected.** They are only changed when you ask for exactly that. Before, a
  school name or logo in the settings could replace the header of the document. No second line for the name when the header
  has one.
- **AI programs see the pages** (Claude, ChatGPT and others over MCP): pictures of the pages as they are printed. The AI looks
  once after creating a worksheet and fixes clear defects; on *"Schau dir das Blatt an"* it suggests improvements and
  changes nothing before you agree. In Word the pictures come from the PDF that Word makes.
- **The worksheet check finds faulty formatting:** a task that looks different from the others, mixed fonts and sizes, tables
  and pictures wider than the text.
- **Website, what the assistant is:** a picture right below the top shows it as the cable between your AI and your office
  program. It is neither of them itself; the first sentence and the text for search engines say so, too.
- **Website, downloads:** one row each for Windows, Mac and Linux with buttons of the same size and the advice that
  belongs to them. The buttons always lead to the installers of the latest published release.
- **Website, languages:** visitors come straight to the page in the language of their browser, and a choice in the menu
  stays. German requests read "für die 3. Klasse", also in the panel.
- **Website, smaller corrections:** the viewer for the worksheets scrolls with the keyboard, the page for schools names
  every setting the server needs, and the note sheet has the four bars its task asks for. English example files are no
  longer marked as German text for the spelling check.
- **Panel in Word:** messages about a Word that cannot run the assistant are marked with their language for screen
  readers, and an unnamed document is called "Word document" outside of German.
- **Tests:** `pnpm e2e:look`.

## 0.12.0 – Microsoft Word

- **The panel works in Microsoft Word** (2021 or later and Microsoft 365, Windows and macOS) with the same tools: whole
  worksheets with every block type, music staves, change and delete, header and footer, worksheet check. Contents are
  Word's own paragraphs, tables, lists and equations, so everything can be edited by hand; Ctrl+Z undoes changes.
- **Desktop app: page *Office-Programme*** (was *Desktop-App*) sets up Euro-Office/Nextcloud Office and Word with one button
  each and says what to do when something is in the way.
- **Local and careful:** Word loads the panel from this computer over https. The certificate is made here, is valid for
  `localhost` only, and the key that signed it is never stored. Removing Word from the app removes it as well.
- **Nothing gets lost in Word:** what the user types while the assistant works stays. With *Track Changes* on, old text is
  only marked as deleted. Tables of contents, cover pages and form fields are left alone. After a dialog blocked Word for
  more than a minute, a change is not made a second time.
- **Song texts under the notes:** a visible gap between words. **Centred tables** without a header also centre the first
  column.
- **New website** in seven languages: nine complete worksheets by subject to look at and take away (Word and PDF, in German
  or English, some with a solution page), each with a request that gets one like it. Everything for schools with Nextcloud
  or their own Document Server is on a page of its own.
- **The panel speaks the language of the office program:** German in a German one, English in all others (before: always
  German at first). A language saved in the settings stays: where the panel was used before, that is German until you
  choose *Wie im Office-Programm* (*Same as the office program*) there. In Word, the button has its English name outside
  of German. The panel no longer stays empty in an editor that is not German.
- **Small corrections in worksheets:** picture credits read the same in every language, and solutions of matching tasks no
  longer have a period before the semicolon.
- **Tests:** `pnpm e2e:word` – every block type in a simulated Word.

## 0.11.0 – sign in with one click

- **Nextcloud: teachers only click *Mit Nextcloud anmelden*.** The panel starts with a card that shows what is missing and
  nothing else; after the confirmation in Nextcloud's window the chat is ready and the access for AI programs is on (once
  switched off it stays off). No address, no token, no technical words; the tab *Noten* works without a sign-in.
- **The administrator sets the server's address once:** `scripts/install-aio.sh --server https://…` (kept for updates) or
  `scripts/build.sh --server https://…`. A new address reaches everybody at the next start although browsers and the
  Document Server keep plugin files for a year.
- **Tab *Eigene KI*** next to the chat (with Nextcloud): step-by-step guides for Claude, ChatGPT, Le Chat and other AI
  programs.
- **When something is wrong, the panel says what to do:** expired sign-in (a typed request stays in the input field),
  server not reachable (tries again by itself, a hint for the administrator), wrong address, wrong or changed access code.
- **Several documents at the same time share the sign-in:** signing in or out in one of them works for all, and saving
  settings in one no longer overwrites what was changed in another.
- **Settings tidied:** account, access and house style first; address, access code, connection test and picture settings
  under *Erweitert*. An address can be typed without `https://`.
- **Security:** a sign-in is never sent to another server address that is entered or tested in the settings.
- **Server: request limits count per signed-in person** instead of per IP, so that a school behind one connection does
  not run into them; more sign-ins at the same time from one connection.
- **Tests:** `pnpm e2e:sign-in`, a test for the installer, and the real Nextcloud test covers the new sign-in.

## 0.10.0 – connect the AI assistant you already use

- **Desktop app: page *KI verbinden*** – one click each for Claude Desktop, Claude Code, ChatGPT/Codex, Antigravity (app
  and `agy`), Cursor, VS Code and LM Studio; any other MCP client with an address or a command to copy. Only the app's
  own entry is touched (an entry of the same name for another server stays), a `.bak` copy is made, a file that cannot
  be read is left alone, and all of them except Claude Code start the app by themselves when it is not running.
- **Desktop app: the chat with an API key is gone.** The assistant connected over MCP does the same without a key. A
  stored key is deleted from the app's settings. With Nextcloud the chat in the panel stays.
- **Panel: tab *KI*** instead of an unusable chat wherever the server has no model: can an assistant work on this
  document, example requests to copy, the latest changes. With the app the panel says when the app is not running and
  connects within a few seconds once it is. The switch is now called *KI-Zugriff* (was *MCP-Zugriff*).
- **Coloured 3D scenes work everywhere:** they are computed without WebGL now. The desktop editors on Linux have no
  WebGL, so they only got the line drawing before. three.js is no longer needed and removed (plugin 540 KB smaller).
- **Fixed, found in the installed desktop app:**
  - several writing lines (block `lines`) became a single line after saving and opening the document again;
  - text after a check box (multiple choice) was set in the font of the check box;
  - page numbers in the footer were larger and darker than the text around them;
  - status texts were hard to read in dark editor themes.
- **AI programs find the 3D scenes:** ChatGPT drew a town of geometric bodies as `svg` and answered that it saw no
  three.js function. The first paragraph of the MCP server instructions – the part clients weigh most – now sends
  pictures of geometric bodies to `scene_3d`, also when somebody asks for three.js; the `insert_blocks` description and
  the `svg` block point there too.
- **Server:** `/v1/meta` no longer has `settings_url` and `settings_in_app`.
- **Tests:** `pnpm e2e:ai` (panel without a chat) and `pnpm e2e:desktop` (the installed desktop app, every block type).

## 0.9.0 – 3D scenes of geometric bodies

- **3D scenes for worksheets on geometric bodies:** a new block `scene_3d`. The AI describes the scene, the
  assistant computes the picture – before, the AI drew such pictures by hand as `svg` and got perspective and viewing
  angle wrong. Bodies: cube, cuboid, sphere, cylinder, cone, pyramid and triangular prism, up to 40 per scene:
  - placed on the ground (`at`), stacked on flat tops (`on`: cube, cuboid, upright cylinder, upright prism), turned
    (`turn`), cylinders and prisms `lying` (a lying prism is a roof) – houses, towers, trees and vehicles are built
    from bodies;
  - projections `perspective`, `isometric` and `oblique` (Schrägbild, without a ground plate by default), views from
    the front, front left or front right, three camera heights, an optional ground plate;
  - short labels on bodies ("1", "A"), drawn circled, for tasks like "Welcher Körper ist Nr. 3?".
- **Line drawing to colour in** (`style: "outline"`, the default): computed analytically in the shared module
  (`packages/shared/worksheet-3d.js`, no dependencies) – all bodies are convex, so the outlines of spheres, cylinders
  and cones are exact smooth curves, hidden lines are removed, the intersection curves of overlapping bodies are drawn
  and every visible face is a closed region to colour in; `hidden_edges: "dashed"` shows hidden edges dashed
  (maths-book style).
- **Coloured version** (`style: "colored"`): rendered in the plugin with WebGL at print resolution – colours by shape
  (cube red, cuboid blue, sphere yellow, cylinder green, cone orange, pyramid purple, prism brown) or each body's
  `color`, soft shading, the same vector lines on top. Without WebGL the plugin inserts the line drawing and reports
  a warning. One scene, two blocks: the task with `outline`, the solution `colored`.
- **Warnings** for what the AI cannot see: a body completely inside another or hidden behind others, a label on a
  body that cannot be seen, a stacked body whose centre is not on its support.
- **Prompt:** a section on geometric bodies – `scene_3d` instead of `svg` for bodies, how to build common objects,
  colouring tasks with a coloured solution, Schrägbilder with dashed hidden edges for grades 4–6.
- **Rendering library:** a subset of [three.js](https://threejs.org/) 0.187.0 (MIT) – bundled with esbuild by
  `scripts/build-three.mjs` and vendored for the plugin (`vendor/three/three.min.js`, checksum in `vendor/SHA256SUMS`).
  Only the plugin uses it. The plugin also computes the line drawing; the proxy only validates the scene.

## 0.8.2 – English file names for the desktop app

- **English file names:** the desktop app is installed as *Worksheet Assistant* (macOS `Worksheet Assistant.app`,
  Windows folder and Start menu entry, Debian package `worksheet-assistant`), its installers are called
  `worksheet-assistant_<version>_…`. Its window and menus stay German. Up to 0.8.1 it was *Arbeitsblatt-Assistent*:
  the Windows setup and the `.deb` replace that installation (plugin, autostart and the Claude entry stay). On macOS
  and with the AppImage, quit the old app, start the new one (it takes over autostart and the Claude entry), then
  delete the old one.
- **0.8.1 was not published:** its macOS builds were signed correctly, but Apple's notary service kept the first
  submissions of the new Developer ID team *In Progress* for hours, and the release stayed a draft. 0.8.2 contains
  everything of 0.8.1. Apps of 0.7.0 or older show 0.8.2 with a link to the download page.

## 0.8.1 – ChatGPT over MCP, first release with a notarized macOS app

- **First published release since 0.7.0:** 0.7.1 and 0.8.0 were never published – their macOS builds failed because
  the signing secret held a *Developer ID Installer* certificate, which cannot sign apps (*failed to resolve signing
  identity*). With a *Developer ID Application* certificate this release contains everything of 0.8.0 (computer
  science diagrams, reworked website) and 0.7.1 (self-updates, signed and notarized macOS app). Apps of 0.7.0 or older
  show 0.8.1 with a link to the download page: install it once by hand, later versions arrive by themselves.
- **ChatGPT can connect over MCP:** the sign-in failed with "Unknown client_id". ChatGPT's client ID metadata
  document prefers `private_key_jwt` but also lists `none` in `token_endpoint_auth_methods_supported`; the server
  now accepts a client that can use `none` (public client with PKCE), not only one whose preferred method is `none`.

## 0.8.0 – computer science diagrams

- **Diagrams for Informatik worksheets:** nine new blocks, drawn from a model the AI describes (the layout is computed,
  so boxes and arrows are always straight and readable):
  - `class_diagram` – UML class diagram: classes, interfaces, abstract classes and enumerations with attributes and
    methods (visibility, static underlined, abstract italic); inheritance, implementation, association (label,
    multiplicities, navigability), aggregation, composition and dependency;
  - `object_diagram` – objects `name : Klasse` with attribute values and links;
  - `sequence_diagram` – lifelines (objects and actors), synchronous and asynchronous calls, replies, object creation,
    self calls, activation bars and `alt`/`opt`/`loop`/`par`/`break` fragments;
  - `state_diagram` – UML state machines (entry/do/exit, initial and final state, `event [guard] / action`) and, with
    `notation: "automaton"`, finite automata (accepting states as double circles, start arrow);
  - `activity_diagram` – UML activity diagrams: start/end node, flow end, actions, decision/merge with guards,
    fork/join, object nodes;
  - `use_case_diagram` – UML use case diagrams: system boundary, actors on the left or right, use cases,
    associations, «include», «extend» and generalization;
  - `structogram` – Nassi-Shneiderman diagrams (DIN 66261) with branches, case selection, loops, calls and exits;
    *wahr*/*falsch*/*sonst* in the worksheet's language;
  - `flowchart` – Programmablaufpläne (DIN 66001): start/end (*Start*/*Ende* in the worksheet's language), operations,
    decisions, input/output, subroutines, connectors and loops;
  - `er_diagram` – ER diagrams in Chen notation (1:n, n:m), (min,max) or crow's foot.
  Ported from and extended beyond the diagrams of [Klonk](https://github.com/felixwochnick/klonk).
- **To fill in and solutions:** gaps `[[…]]` in any diagram text (whole writing lines for members or statements,
  `[[[…]]]` for a guard in brackets), relations/links/messages/transitions/edges/relationships with `blank: true` for
  students to draw, empty lines for attributes and methods, empty boxes in structograms, activity diagrams and
  flowcharts; `show_answers: true` gives the solution in the same layout. `check_worksheet` counts such a diagram as
  space to answer.
- **Prompt:** a section on Informatik worksheets – which diagram for which topic, German school notation, fill-in
  tasks with a solution sheet, diagrams small enough for A4.
- **Layout library:** [dagre](https://github.com/dagrejs/dagre) 3.1.2 (MIT) – vendored for the plugin
  (`vendor/dagre/dagre.min.js`, checksum in `vendor/SHA256SUMS`), the npm package for the proxy and the desktop app.
- **Proxy:** structogram steps and sequence diagram fragments may be nested deeper than other block fields.
- **Website reworked:** every feature now has its section with pictures from the real editor – the three designs side
  by side, task types and puzzles, graphics and formulas, pictures (ARASAAC), the computer science diagrams (gallery of
  six), music, MCP and the desktop app (new icon, current version) – plus example requests for pictures and diagrams
  and new FAQ entries; in all seven languages. The live demo of the note converter is gone (the website no longer
  depends on `abcjs` and `packages/shared`). The plugin's panel labels on the French, Spanish, Italian, Dutch and Polish
  pages are now the German ones the panel shows there, and menu paths use the plugin's localised menu name.
- **Screenshots:** `dev/eurooffice/website-screenshots.mjs` inserts fixed worksheet blocks over MCP instead of asking a
  model, so the pictures are reproducible without an API key; it crops page excerpts (`ONLY=…` retakes some). The test
  storage takes `?title=` and `?spellcheck=0`; the desktop app's simulated backend shows the version of its
  `package.json`.

## 0.7.1 – self-updates and a notarized macOS app

- **Self-updates:** releases now carry signed update bundles and `latest.json`. From this version on the desktop app
  (macOS, Windows, AppImage) installs a new version with one click from its update notice (see README, *Updates*);
  the `.deb` package still links to the download page.
- **macOS: signed and notarized.** The app and its server program are signed with a Developer ID certificate and
  notarized by Apple – macOS opens the app without the detour via *Privacy & Security → Open Anyway*. Release
  workflow: new secrets `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_ID`, `APPLE_PASSWORD`,
  `APPLE_TEAM_ID` (README, *Releases*); `scripts/check-macos-signature.sh` checks the signature, the stapled ticket
  and Gatekeeper. Windows installers are still unsigned (SmartScreen).
- **Updating from 0.7.0 or older:** those versions do not contain the update key yet. They show 0.7.1 with a link to
  the download page – install it once by hand, later versions arrive by themselves.

## 0.7.0 – pictures on worksheets

- **Pictures:** worksheets for primary and special-needs schools no longer have to be text only. The AI searches
  pictures with the new tool `search_images` and places them with the new block `picture` (width, alignment, caption;
  beside text with `columns`). Sources:
  - **ARASAAC pictograms** – simple, consistent drawings of objects, animals, actions and feelings, made for
    special-needs teaching, searched in German;
  - **Wikimedia Commons** – photos, drawings and historical pictures;
  - the teacher's **own pictures** – the folder `Arbeitsblatt-Bilder` in their Nextcloud (or a local folder without
    Nextcloud), e.g. comic panels for Latin or own photos, found by file and folder names.
  The licence credit of free pictures is printed under the picture automatically. The model never gives URLs: the
  proxy only contacts the fixed hosts of the free sources and the user's own folder. The plugin loads the picture
  data through the new endpoint `POST /v1/images/fetch` right before inserting, so no image data is kept in the chat
  history. Works in the built-in chat and for MCP clients.
- **Configuration:** `IMAGE_SOURCES` (default `arasaac,commons,own`, `none` = off) and `IMAGE_FOLDER` (default
  `Arbeitsblatt-Bilder` in Nextcloud). The proxy needs HTTPS access to `api.arasaac.org`, `static.arasaac.org`,
  `commons.wikimedia.org`, `upload.wikimedia.org` and `thumb.wikimedia.org`.
- **Prompt:** primary, special-needs and DaZ worksheets get 1–4 meaningful pictures by default (pictograms next to
  words, an introductory picture); older classes only on request.
- **Desktop app:** new page *Bilder* – a switch for the pictures from the internet and *Ordner wählen* (system folder
  dialog) for an own picture folder on the computer; the page shows how many pictures the assistant finds in it and
  warns when the folder is gone. Stored in the app's settings (`onlinePictures`, `imageFolder`); changes restart the
  local server. New settings API `GET/POST /companion/api/pictures`.
- **Icons:** the website favicon, the desktop app icon (Windows, macOS, Linux), the icon in its window, the macOS menu
  bar icon and the plugin button in Euro-Office still showed the two quavers of the former music notation plugin.
  They now all show the mark of the website header (a sheet with a pen, Lucide `file-pen-line`). Sources:
  `apps/desktop/icon-src/` (PNG/ICNS/ICO via `pnpm tauri icon`) and `apps/plugin/icon-src/icon.svg`.

## 0.6.0 – desktop app

- **Desktop app "Arbeitsblatt-Assistent"** (Windows, macOS, Linux; Tauri 2 with a Nuxt UI window) replaces the
  standalone companion app that was started from a terminal and showed its settings page in the browser. Install it
  like any app: it installs and updates the plugin in the Euro-Office and Nextcloud Office desktop editors and runs
  the local server (AI chat and MCP on `127.0.0.1:8787`) invisibly in the background – no terminal, no browser.
- **Window and tray:** pages *Übersicht* (setup checklist: plugin, AI chat, Claude), *Desktop-App* (plugin status
  per editor, install/update), *KI-Chat* (provider, API key, model, URL), *Claude & MCP* and *Einstellungen*
  (autostart, updates, settings and log folders, quit). Closing the window keeps the app running with an icon in the
  system tray (macOS: menu bar); starting it again opens the window. Autostart (off by default) starts it hidden.
- **Claude with one click:** adds or removes the entry in Claude Desktop's configuration (other entries are kept, a
  `.bak` backup is written) and in Claude Code (if its `claude` command is found, otherwise a command to copy);
  MCP URL and command entry for other clients. Claude Desktop starts the app in the background if it is not running.
- **Updates:** the app checks the GitHub releases shortly after the start and every 6 hours and shows new versions
  in the window and the tray. On macOS, Windows and with the AppImage one click downloads, installs and restarts
  (never silently – the restart briefly interrupts a running AI chat); the `.deb` links to the download page. The new
  app version updates the plugin in the editors.
- **Migration from the standalone companion (0.4/0.5):** the app stops a still running old companion and rewrites
  its autostart entry and the Claude Desktop entry to point to the app. Settings (AI provider, API key, port, plugin
  token) are kept – same settings folder.
- **Installers** on every release: `Arbeitsblatt-Assistent_<version>_macos-arm64.dmg` / `_macos-x64.dmg`,
  `_windows-x64-setup.exe` (current user, no admin rights), `_linux-x64.AppImage` / `_linux-arm64.AppImage` and
  `_amd64.deb` / `_arm64.deb`. The `worksheet-assistant-<os>-<arch>.zip` archives are no longer released. Not
  code-signed yet (macOS ad-hoc signed, not notarized).
- The server program `worksheet-assistant` is part of the app (same commands as before). New `--app` mode for the
  desktop app: JSON events on stdout, quits when stdin closes; its log goes to `server.log` in the app's log folder.
- **Windows:** no console window any more – neither for the app nor for its server program. The installer stops
  running server programs (Claude Desktop keeps one per MCP connection) before it replaces them; uninstalling also
  removes the plugin, the autostart entry and the Claude Desktop entry. The autostart script no longer garbles
  paths with umlauts and shows no error dialog when the app is gone.
- **macOS:** the app asks to be moved to *Programme* when it runs from the disk image (autostart, Claude entry and
  updates would point to a path that disappears).
- **Plugin:** when the AI chat is not set up yet, the panel asks to open the app (page *KI-Chat*) instead of linking
  to a settings page in the browser; it calls the app "App Arbeitsblatt-Assistent" instead of "Begleitprogramm".
- Releases are created as drafts and published once all installers are attached; the release job checks that all
  version numbers match the tag. App self-updates need a signing key (see README, *Releases*).
- **Repository as a monorepo** (pnpm workspace, one `pnpm-lock.yaml`; pnpm replaces npm, its version is pinned in
  `packageManager`): `apps/plugin` (was `plugin/` and `harness/`), `apps/server` (was `proxy/`), `apps/desktop`,
  `apps/website`, `packages/shared` (was `shared/` and `tests/`). One `pnpm install` in the root installs everything; the server, the website and the desktop app's server
  program import the shared modules as `@worksheet-assistant/shared`. The server's Docker image is built with
  `docker build -f apps/server/Dockerfile .`; the compose file and `.env.example` for the released image moved to
  `apps/server/` (raw URLs in the README). `scripts/install-aio.sh` and `scripts/build.sh` keep their paths.


## 0.5.1 – full-width tables in Google Docs and Pages

- **Fix:** tables, boxes ("Merke") and the other table-based blocks from the assistant were shown extremely narrow in
  Google Docs and Apple Pages (only as wide as their content, text wrapping after almost every word); Word was fine.
  They only had a percentage width, while the column grid stayed at 2 cm per column and the cells had no or only
  percentage widths – which also lost the column widths of tables (e.g. 1:2) outside Word. Now every table gets the
  text width of the page (page width minus margins, one page column; fallback 16 cm) in twips, a fixed layout and
  the column widths in the grid (`w:gridCol`) and in every cell (`w:tcW`); tables inside columns get the width of
  their column. Checked in the exported `.docx` of the real editor.


## 0.5.0 – designed worksheets

- **Designs (themes):** *Klassisch* (black and white, toner-saving), *Modern* (blue accent) and *Grundschule* (13 pt,
  1.5 line spacing, colourful) – fonts, sizes, colours and spacing of everything the assistant inserts come from the
  theme; the AI only chooses it (`theme` in `insert_blocks`/`replace_elements`/`setup_page`). The theme and language
  are stored in the document; content added to older documents follows their styles (*document* theme).
- **New blocks:** title (subject, grade), name line, task header (number badge, symbols for work form and activity,
  difficulty stars, points, time), cloze with automatic word bank, word bank, multiple choice, true/false, matching
  (lines or letters), crossword, word search, reading text with line numbers, formula (LaTeX → native equation, also
  inline as `\( … \)`), number line, coordinate system, chart (column/bar/line/pie, also blank), mind map, QR code,
  own SVG drawings (sanitised), cut line, self-assessment, hint cards, grade key, columns. Boxes have seven variants
  with icons; lists can be lettered or check lists; tables get column widths, row heights, answer rows and a header
  column; writing lines come as German primary lineatures (1–4) and squared paper. `show_answers` creates the
  solution version of cloze texts, quizzes and puzzles.
- **Silbenfärbung** (`syllables: true`): syllables alternately blue and red (spoken syllables, with manual breaks `|`).
- **Page setup** (`setup_page`): paper (A4, A5, Letter), orientation, margins, columns, header with the school name and
  logo from the new **Hausstil** settings, footer with page numbers.
- **Quality check** (`check_worksheet`): task numbering, instructions, space for answers, points, solutions, leftover
  markup, readability (LIX) for the grade and the page layout; the AI runs it after creating a worksheet and fixes
  errors and warnings. Headings and task headers are kept with the next paragraph (no task header alone at the bottom
  of a page).
- **Plugin updates reach the browser:** the Document Server's service worker and HTTP cache kept old plugin files
  after an update. The panel now detects a newer version on the server, refreshes the cached files and asks to reopen
  the document. (Updating from 0.4.x needs one manual cache clearing, see README.)
- The preview in the chat shows the worksheet as it will look (design, symbols, puzzles, graphics), scaled to the panel.
- The proxy lays out every block before it reaches the editor, so the AI gets precise errors (e.g. crossword words
  without shared letters, chart data of the wrong length); LaTeX in `\( … \)` is no longer mangled by the line-break
  repair. The outline shows task headers (`TASK n`), generated graphics with their source and the document's design.

## 0.4.1 – companion app runs on more Linux systems

- The Linux builds of the companion app (`worksheet-assistant-linux-*.zip`) of 0.4.0 needed the system library
  `libatomic.so.1` (dependency of the Node.js 26 runtime) and did not start on systems without it ("error while
  loading shared libraries: libatomic.so.1"). The companion app is now built with Node.js 24 LTS, which does not
  need it; CI checks that the executable starts on a minimal Ubuntu.


## 0.4.0 – companion app for the desktop editors

- **New names:** the repository is now `euro-office-worksheet-assistant` (old links redirect; the website moved to
  https://felixwochnick.github.io/euro-office-worksheet-assistant/). The server image is
  `ghcr.io/felixwochnick/euro-office-worksheet-assistant` (the old `eurooffice-music-notation-proxy` image stays at
  0.1.0); Docker Compose services are called `worksheet-server`. All file names are English: the companion app is
  `worksheet-assistant`, its archives `worksheet-assistant-<os>-<arch>.zip` with a `README.txt`.
- **Companion app** `worksheet-assistant` (Windows, macOS, Linux; one executable built with Node.js SEA): installs
  the plugin into the Euro-Office and Nextcloud Office desktop apps, runs the server on `127.0.0.1` (AI chat with
  the user's own API key, MCP without sign-in) and offers a settings page (provider and key, MCP setup, autostart).
- The installed plugin connects to the companion automatically (`local-config.js` with address and token); MCP
  access is on by default there.
- `worksheet-assistant mcp-stdio`: MCP over stdin/stdout for Claude Desktop and other clients that start a
  command; it starts the companion if needed.
- Release packages `worksheet-assistant-<os>-<arch>.zip` (Linux x64/arm64, Windows x64, macOS arm64/x64) with
  the third-party licenses of everything bundled.
- Tested in the real desktop apps (Euro-Office and Nextcloud Office 9.3.8, Linux): installation before the first
  start, automatic connection, MCP over HTTP and stdio, reconnecting after restarts.
- Fixes found with Mistral: cloze gaps (`________`) no longer underline the text between two gaps; literal `\n` in
  worksheet texts becomes a line break; the chat shows the model's **bold** and lists instead of raw Markdown;
  temporary provider errors (429/5xx) are retried and shown as "Der KI-Anbieter ist gerade überlastet …"; the
  model no longer mistakes content it inserted for pre-existing content.


## 0.3.0 – MCP endpoint and sign-in with Nextcloud

- **MCP endpoint** (`<PUBLIC_URL>/mcp`, Streamable HTTP, stateless, MCP 2026-07-28 and 2025 clients): AI assistants
  such as Claude, ChatGPT or Le Chat read and edit the document that is open in Euro-Office – with the same tools as
  the chat (worksheet blocks, staves, lyrics, German note names) plus `list_open_documents`. Arguments are validated
  by the proxy before they reach the editor.
- **Plugin bridge**: with *MCP-Zugriff erlauben* the panel keeps a WebSocket to the proxy and executes the
  assistant's tool calls in the editor; every call is shown in the chat.
- **Sign-in modes** (`AUTH_MODE`): `token` (shared token, as before), `nextcloud` (each Nextcloud user signs in;
  MCP clients only reach their own editors) and `local` (one computer, loopback only, MCP without sign-in).
- **Nextcloud sign-in**: the plugin signs in with *Mit Nextcloud anmelden* (Login Flow v2); MCP clients use a
  Nextcloud app password or **OAuth via Nextcloud** – the proxy is the authorization server for MCP clients
  (metadata discovery, PKCE, dynamic client registration, client ID metadata documents, own consent page) and uses
  Nextcloud's OAuth2 app for the login. Revoking the access in Nextcloud ends it within an hour.
- `LLM_PROVIDER=none`: MCP only, no AI chat (*„entweder KI-API oder MCP“*).
- New public `GET /v1/meta`; the proxy image stores sign-ins in `/data` (volume).
- Hardening: wrong app passwords are throttled before they reach Nextcloud (its brute-force protection would block
  the proxy's IP for everybody); client ID metadata documents are fetched with private addresses refused at
  connection time and a 64 KB limit; no redirects before the user signed in; registered clients are stored only after
  the first sign-in; Nextcloud tokens of denied or abandoned sign-ins are revoked.
- Tested end-to-end against Nextcloud 34 (`dev/nextcloud/`) and Euro-Office 9.3.8.


## 0.2.0 – Arbeitsblatt-Assistent

- **Renamed** to "Arbeitsblatt-Assistent" / "Worksheet Assistant": an AI assistant for worksheets of any subject;
  music staves are one feature. Same GUID; the plugin folder is now `worksheet-assistant` (the install script removes
  the old `music-notation` folder and service).
- **Worksheet blocks** (`insert_blocks`): headings, paragraphs with **bold**/*italic*/__underline__, numbered and
  bulleted lists, tables with a header row, writing lines, info boxes, staves, empty staves, page breaks, spacers –
  a whole worksheet in one step, with a preview in the chat.
- **Editing**: `get_elements`, `replace_elements`, `delete_elements` (deletions are confirmed in the chat).
- Outline shows list items and table sizes; an empty document is reported as empty.
- New system prompt for worksheets (structure, age-appropriate wording, solutions on request, no copyrighted texts);
  the AI answers in the user's language.
- Fixes found in the real editor: inherited bold formatting, bold heading styles overridden, adjacent tables
  merging, table cell texts with a trailing tab.
- Tested in Euro-Office 9.3.8 with Mistral: a one-page worksheet (3 tasks, tables, info box) in ~25 s, rewording a
  task for another grade, adding a solution page.


## 0.1.0 – first release

### Plugin („Noten-Assistent“)

- Side panel for the Euro-Office word editor (ONLYOFFICE plugin API, `type: panel` + `isInsideMode`), German UI,
  i18n-ready (English included). Ships its own copies of `plugins.js`, `plugins-ui.js` and abcjs – works with an
  empty `sdkjs-plugins` folder as in Nextcloud AIO.
- **AI chat**: insert staves and empty staves at the cursor, after a heading or after a paragraph; change existing
  staves („ändere Zeile 1: statt bc #c“, „die markierte Zeile …“); add song text and verses. Preview before
  inserting or automatic insertion.
- **Manual mode** without AI: ABC editor with live preview, templates, German note names → ABC, lyrics field,
  load / replace the selected staff.
- Printable images: abcjs → SVG → PNG (300 dpi). The ABC source is stored as alt text, so staves stay editable.
  Dense lines (e.g. with lyrics) are broken evenly by whole measures.
- German note names: `h`/`b`, `-is`/`-es`, accidentals in front (`bc`, `#f`), Helmholtz octaves, time
  signatures with automatic bar lines, digits as octave marks or note values (auto-detected and reported).
- Fallbacks for editor API differences (`Api.CreateImage` → `PutImageDataToSelection` → `PasteHtml`, internal alt
  text / cursor APIs for builds before ONLYOFFICE 10 / 9).

### Proxy (only needed for the AI chat)

- Fastify/TypeScript, Docker image. Keeps the API key on the server; shared token, CORS allowlist, rate limit.
- Providers: Mistral (default), OpenAI-compatible (e.g. Ollama), Anthropic, mock.
- Agent loop with iteration limit. Server-side tools `convert_german_notes` and `add_lyrics`. ABC and lyrics are
  validated before they reach the editor.
- Reasoning models: `reasoning_effort` (default `medium` for Mistral), larger token budget, clear message when an
  answer is cut off by the token limit.

### Installation & development

- `scripts/install-aio.sh`: installs the plugin into Nextcloud AIO's Euro-Office container; `--watch`
  re-installs it automatically after AIO updates (systemd + `docker events`).
- Release packages (`.tar.gz`, `.zip`, `.plugin`) and a multi-arch proxy image on GHCR.
- Test harness with mocked editor API and a local real Euro-Office test environment (`dev/eurooffice/`), unit and
  end-to-end tests, GitHub Actions CI.

Tested with Euro-Office 9.3.8 (`ghcr.io/euro-office/documentserver`) and Mistral `mistral-large-latest`.
Not yet tested inside a real Nextcloud AIO installation – see *Known limitations* in the README.
