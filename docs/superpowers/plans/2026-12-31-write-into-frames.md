# Writing into Frames Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The assistant fills the frame of a teacher's template in the open document and adds further sheets like it.

**Architecture:** A small library of functions that run inside the editor (`frames.js`) finds frames, measures them and copies
sheets. Its source is put in front of the existing editor commands, which then work on the content of a frame instead of the
document. Server, prompt, outline and check get the address `frame`.

**Tech Stack:** plain ES2015 modules (browser + Node), TypeScript server, node:test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-31-write-into-frames-design.md`

## Global Constraints

- pnpm, English file names and comments. The teacher's own files are never committed; test templates are generated.
- Functions passed to `callCommand` are self-contained; every internal editor function is feature-detected.
- A frame: at least 1/3 of the page height, 1/2 of the text width, visible border, no table of the assistant.
- Distance to the border 510 twips (9 mm) when there were less than 4 mm. The font never gets smaller.
- One tool call is one step for Ctrl+Z.

## Review Focus

1. A frame already has text of the teacher, followed by empty paragraphs: the text stays, content comes after it → Task 2.
2. A table with long cells that is no frame (timetable, our own `columns`) is not taken for one → Task 1.
3. The same task number on every sheet: `after_heading "Aufgabe 2"` without `frame` is ambiguous → refused with the numbers → Task 2.
4. The AI deletes everything to start again: the template must survive → Task 2.
5. Two frames on one page: `"new"` copies the page once and fills the first one → Task 2.

---

### Task 1: Find and measure frames, outline and reading

**Files:** Create `apps/plugin/src/js/frames.js`; modify `editor.js` (`cmdOutline`), `blocks.js` (`cmdGetElements`, `cmdDocInfo`, `cmdSample`),
`index.html`, `harness/mock-editor.js`; test `apps/plugin/harness/e2e-frames.mjs`.

**Interfaces – produces:**

```
WorksheetFrames.inside(command) -> function for callCommand; the command can use `Frames`:
Frames.list() -> [{ number, index, kind: 'cell'|'shape', content, row, cell, drawing, head (text of the element outside the frame) }]
Frames.at(number) -> frame or null         Frames.holding(index) -> [frame]       Frames.cursor() -> { frame, index } or null
Frames.space(frame) -> { widthMm, heightMm, usedMm, freeMm } (freeMm < 0: too much; null when unknown)
Frames.isBlank(frame)   Frames.open(frame)   Frames.newSheet(afterNumber|null) -> frame
outline element: frames: [{ number, width_mm, height_mm, free_mm, empty, elements: [item] }]; outline: cursor_frame
checkData(): frames: [{ number, height_mm, used_mm, elements, sample }]
```

- [ ] e2e: outline of the generated template (table with 3 cells and a merged cell with 56 empty paragraphs) contains
  `FRAME 1 (… EMPTY)`; a timetable and a `columns` block have none; the text box and the shape have one.
- [ ] Implement, passes, commit.

### Task 2: Insert, replace, delete and new sheets

**Files:** `blocks.js` (`cmdBuild`, `prepare`, `editBlocks`), `agent.js`, `word-editor.js`, `packages/shared/worksheet-docx-read.js`; test `e2e-frames.mjs`.

**Interfaces – consumes** `Frames`. **Produces** `editBlocks({ …, frame: number|'new'|undefined, after_frame })` → `{ …, frame: { number, free_mm, overflow_mm, first_too_much, sheets } }`.

- [ ] e2e: `frame: 1` → content in the cell, nothing below the table, row height fixed, empty paragraphs gone; `"new"` twice → 3 frames,
  a page break before each sheet, top line alike; teacher's text in the frame stays; refusals of the spec; replace and delete inside.
- [ ] Implement, passes, commit.

### Task 3: Server – tool arguments, outline, prompt

**Files:** `apps/server/src/tools.ts`, `prompt.ts`, `types.ts`; test `apps/server/test/mcp.test.ts`, `proxy.test.ts`.

- [ ] Tests: `frame: "new"` passes for `insert_blocks` and is refused for `replace_elements`; `frame: 1.5` refused; outline text of a context
  with frames; the first 512 characters of the instructions stay self-contained.
- [ ] Implement, passes, commit.

### Task 4: Own design and check per sheet

**Files:** `packages/shared/worksheet-own-design.js`, `worksheet-check.js` and their tests.

- [ ] Tests: `derive({ frame: { head: 'Name:\tDatum:\tHSU', border } , … })` → `own`, `nameIn === 'header'`; `check({ elements, frames })`: task 1 on two
  sheets → no `task_numbering`; `used_mm > height_mm + 1` → error `frame_overflow` with `frame`; empty → `frame_empty`; tasks outside → `outside_frame`.
- [ ] Implement, passes, commit.

### Task 5: Real editor, documentation, version 0.14.0

**Files:** Create `dev/eurooffice/make-frame-templates.py`, `dev/eurooffice/e2e-frames.mjs`; modify README, CHANGELOG, CI, versions.

- [ ] Real Euro-Office: four templates, 8 sheets each → 8 pages, content inside, formula inside, saved file keeps it, one Ctrl+Z per call.
  By hand with the teacher's template (not committed).
- [ ] All unit and end-to-end tests pass; review; pull request.
