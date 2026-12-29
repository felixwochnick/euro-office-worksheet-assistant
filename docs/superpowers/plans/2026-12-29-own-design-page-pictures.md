# Own Design and Page Pictures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** New worksheet content follows the design of the open document, and AI programs can look at its pages.

**Architecture:** Both editors deliver the same neutral *sample* of the document (header, footer, border, formatted
paragraphs, tables). A shared pure module derives a *design* from it and turns that into a theme object for the existing
layout engine. Page pictures come from the editor's print preview code (Euro-Office) or from an exported PDF drawn with
pdf.js (Word) and leave the server as MCP image content.

**Tech Stack:** plain ES2015 modules (browser + Node), TypeScript server, node:test, Playwright, pdfjs-dist (legacy build).

**Spec:** `docs/superpowers/specs/2026-12-29-own-design-page-pictures-design.md`

## Global Constraints

- pnpm, English file names and code comments, German/English texts in the panel through `i18n.js`.
- Functions passed to `callCommand` are self-contained; every internal editor function is feature-detected.
- Header, footer, margins and design of an own design change only with `overwrite_own: true`.
- `view_pages`: at most 3 pages per call, JPEG, long edge about 1414 px, together under 700 KB base64; MCP only.
- No new check warning for any block in any of our own themes. No violet in a document with an own design.
- Word's panel stays local: the PDF never leaves the computer, only the finished pictures go to the AI program.

## Review Focus

1. Teachers who lay out the whole sheet in a table: "Aufgabe 1" in a cell is still recognised → Task 1/2.
2. An ordinary numbered list ("1. Eier 2. Mehl") is not taken for tasks → Task 1.
3. The AI deletes the old content first and inserts afterwards: the look is still used → Task 4.
4. A header made of an empty paragraph, or the header the assistant wrote itself, is not an own design → Task 1/4.
5. `view_pages` with a page that does not exist, in a document that shrank: clear message, no crash → Task 6.

---

### Task 1: Derive a design from a sample

**Files:** Create `packages/shared/worksheet-own-design.js` (global `WorksheetOwnDesign`), test
`packages/shared/test/worksheet-own-design.test.js`.

**Interfaces – produces:**

```
sample = { header: string|null, footer: string|null, headerMedia: bool, border: { color, size }|null, textWidthMm,
           mine: string|null (stored fingerprint of the assistant's own header/footer),
           paragraphs: [{ index, inTable, text, style, level, auto, task, media, widthMm?, jc, before, after, line, indLeft,
                          indFirst, shd, borders, runs: [{ text, b, i, u, color, size, font }] }],
           tables: [{ index, block, widthMm, border: { color, size }|null, head: { shd, b, color }|null }] }
derive(sample) -> { own, letterhead, header, footer, border, nameIn: 'header'|'body'|null, font, size, accent, title, heading,
                    task, nameLine, table }
theme(design) -> theme object (id 'document', .own = design)       describe(design) -> string for the AI
fingerprint(header, footer) -> string (digits do not count)          taskPattern(text) -> { before, number, after, rest }|null
task = { before, after, sameLine, style, label: run format, text: run format, props }
```

- [ ] Tests: `Aufgabe 1:` bold + underlined, text plain → `task.before === 'Aufgabe '`, `after === ':'`, `label.u && label.b`,
  `text.b === false`; majority wins over one odd header; title on the next line → `sameLine === false`; plain list `1.`/`2.`
  → no task, bold `1.`/`2.` headers → task; `Aufgabe 1` in a table cell → task; accent from headings, else border, else
  null; empty header → `own === false`; header with matching `mine` → `own === false`; `Name: ___` in header →
  `nameIn === 'header'`; two typed lines → `own === false`; theme of a design without accent has no `#4f46e5`.
- [ ] Run `node --test packages/shared/test/worksheet-own-design.test.js` → fails; implement; passes; commit.

### Task 2: Layout and writers follow the design

**Files:** Modify `packages/shared/worksheet-layout.js`, `worksheet-docx.js`, `apps/plugin/src/js/blocks.js` (`format`), tests in
`worksheet-own-design.test.js`.

**Interfaces – consumes** `theme.own`. **Produces** run flag `exact: true` = also write *not* bold/italic/underlined; task
paragraphs without a badge (`runs[0].text === 'Aufgabe 3:'`); `name_line` in the look of the sheet.

- [ ] Tests: `compose([{type:'task', number:3, instruction:'Lies.'}], {theme})` gives one paragraph `Aufgabe 3: Lies.` with
  the label's format and `exact`; with `points: 4` a right tab and `___ / 4 P.`; `sameLine: false` gives two paragraphs;
  title and heading take their look; box, table and word bank use accent or black; without a task pattern the badge has the
  accent colour; docx output has `<w:b w:val="0"/>` for an exact run that is not bold.
- [ ] Fail, implement, pass, all shared tests pass, commit.

### Task 3: The sample from Word's XML

**Files:** Modify `packages/shared/worksheet-docx-read.js`, test `worksheet-docx.test.js`.

**Interfaces – produces** `sample(model, { header, footer, headerMedia, mine }) -> sample` (Task 1).

- [ ] Tests with a flat package: compiled formatting (direct > style > default), page border, table header, paragraphs in
  cells, automatic numbering, picture widths; round trip: tasks written with an own design are read back as the same `task`.
- [ ] Fail, implement, pass, commit.

### Task 4: Panel: own design in both editors, protection

**Files:** Modify `blocks.js` (`cmdSample`, `design()`, `resolveTheme`, `prepare`, `editBlocks`, `setupPage`), `word-editor.js`
(`sample`, property), `agent.js`, `packages/shared/worksheet-check.js` unaffected; harness `mock-editor.js`, `word-mock.js`; create
`apps/plugin/harness/e2e-own-design.mjs`; script `e2e:own-design`; CI.

**Interfaces – produces** `WorksheetDoc.design() -> Promise<design>`; outline field `design: string`; custom property
`WorksheetPage` = fingerprint; `setup_page` error text starting `Nothing was changed: this document has its own`.

- [ ] e2e over MCP, for both simulated editors: own header + border + two tasks → outline contains `OWN DESIGN`; `insert_blocks`
  with `theme: 'modern'` → tasks look alike, warning, no badge, no stored `modern`; `name_line` left out; `setup_page` with a header
  refused, header unchanged; with `overwrite_own` replaced; delete everything, insert → same look; the assistant's own header can
  be replaced without the flag; empty template → no theme fonts.
- [ ] Fail, implement, pass; `pnpm e2e`, `e2e:word`, `e2e:ai`, `e2e:sign-in` pass; commit.

### Task 5: Formatting checks

**Files:** Modify `worksheet-check.js`, `blocks.js` (`checkData` adds `sample`), `agent.js`; tests `worksheet-check.test.js`.

**Interfaces – consumes** `check({ elements, layout, sample }, opts)`. **Produces** issue codes `task_look`, `font_mix`,
`too_wide` (warning), `size_mix` (hint).

- [ ] Tests: third of three task headers not underlined → `task_look` names its element and "underline"; one paragraph in Comic
  Sans → `font_mix`; symbol and monospaced fonts are ignored; table 190 mm in 170 mm → `too_wide`; every block of
  `test/all-blocks.js` in every theme → none of the four codes.
- [ ] Fail, implement, pass, commit.

### Task 6: view_pages

**Files:** Create `apps/plugin/src/js/pages.js` (`WorksheetPages.view(args)`), `apps/plugin/src/js/pdf-pages.js` (Word only),
`vendor/pdfjs/*`; modify `word-editor.js`, `agent.js`, `app.js`, `i18n.js`, `index.html`, `scripts/build.sh`, `vendor/SOURCES.md`,
`apps/server/src/{tools,mcp,prompt,types}.ts`, `companion/companion.ts` (type `mjs`); tests `mcp.test.ts`, `proxy.test.ts`,
`word.test.ts`, both e2e files.

**Interfaces – produces** tool `view_pages { pages?: integer[] (1–3 entries) }`; panel result `{ ok, pages, shown: [n], images:
[{ page, mime, data }] }`; MCP content `[text JSON without data, image, …]`; `MCP_ONLY_TOOLS`; `VIEW_PROMPT`.

- [ ] Server tests: image content for a fake panel; not in the chat's tools; `pages: [0]` and four pages refused; first 512
  characters of the instructions rule still holds.
- [ ] e2e: Word mock exports `apps/website/public/examples/de/hedgehog.pdf` → JPEG pictures of 2 pages, under 700 KB; page 9 →
  error naming the page count; an editor without the drawing function → error that says so.
- [ ] Fail, implement, pass, commit.

### Task 7: Real editors, texts, version

**Files:** `apps/server/src/prompt.ts`, `tools.ts`, `mcp.ts`, `README.md`, `CHANGELOG.md` (0.13.0), version files as in commit
`ed68cf9`, `dev/eurooffice/e2e-real-editor.mjs`, `dev/desktop/e2e-desktop-editor.mjs`.

- [ ] Prompt rules: no theme, name line or `setup_page` header in a document with OWN DESIGN; look at the pages once after a
  change; the teacher's own content is only reported.
- [ ] Real Euro-Office (isolated container, own ports) and the installed desktop editor: own design kept, tasks alike, two page
  pictures looked at by eye.
- [ ] Whole test suite, review of the branch by a fresh reviewer, fixes, push, pull request.
