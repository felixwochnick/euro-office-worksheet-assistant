# Writing into the frame of a template

Date: 2026-12-31. Proposed in the chat; the teacher answered with the template and a finished set of sheets.

## Why

Many teachers have a template of one page: a line with name, date and subject at the top and a large frame below it. The
assistant put its content *under* the template. The way out was to save, close and edit the file from outside. With
Nextcloud that is not possible: the assistant is only connected while the document is open.

## What the template looks like

The teacher's template is **one table**: three cells at the top (name, date, subject with a small picture), below them one
merged cell over the whole width. That cell is the frame. It has no height of its own, 56 empty paragraphs keep it open.
Other teachers draw the frame as a text box or as a shape, or use a table of its own for it.

## Goals

1. The assistant writes into the frame of the open document. Nobody has to save or close anything.
2. "Mach 8 Blätter": every sheet has the same top line and the same frame, one sheet per page, no empty page at the end.
3. What is in a frame can be read, changed, deleted and checked like everything else.
4. Content never sticks out of the frame unnoticed. What does not fit goes to another sheet; the font never gets smaller.
5. Top line, frame and what the teacher wrote stay.

Not goals: frames in Microsoft Word (the assistant says that it cannot write into them), grouped shapes, a frame that is a
picture, changing the top line.

Failure would be: content under the frame again, a frame that collapses, a template that is gone.

## Approaches

| | What | Trade-off |
|---|---|---|
| **A (chosen)** | Write into the frame with the editor's own functions | needs a way to address what is in a frame |
| B | Change the file on the server while it is open | the editor overwrites it at the next save |
| C | Move the frame into the page header | it appears on every page by itself, but the template is rebuilt |

## Behaviour

**What a frame is.** A cell of a table of the teacher, or a text box or shape, at least a third of the page high and half of
the text wide, with a visible border. Tables of the assistant are none. Neither is the room for the answer of a task: when a
task ("Aufgabe 2: …", "3) …") stands beside it on its page, the page is an ordinary worksheet. Frames are numbered in
document order.

**Outline.** Below the element that holds it: `FRAME 1 (175 × 264 mm, EMPTY)` or `FRAME 2 (175 × 264 mm, 52 mm free)` with its
content, numbered from 0 in every frame. OWN DESIGN counts a template with a frame, and names the top line: no name line, no
theme.

**Tools.** `insert_blocks`, `replace_elements`, `delete_elements`, `get_elements` and the tools for staves take `frame: <number>`. Indices
and positions then count inside the frame. `frame: "new"` (only when inserting) makes another sheet like the one before –
top line and empty frame – on a page of its own and writes into it; `after_frame` says after which one, else at the end.
`frame: 0` means outside of all frames on purpose.

- Without `frame` at "end", "start" or "cursor": a cursor in a frame means that frame, a single empty frame is used, otherwise the
  tool refuses and says what to pass. A number of an element outside still means outside.
- An element that holds a frame cannot be replaced, and the last one cannot be deleted. `delete_elements` with `frame` empties it.
- The first time the frame is filled it gets a fixed height (what the empty paragraphs gave it), the empty paragraphs go, and
  the content gets 9 mm distance to the border when there was less than 4 mm.

**Too much.** Every answer names the free space. If it does not fit, the answer says by how many millimetres and from which
element on, and `check_worksheet` reports `frame_overflow` as an error. The AI moves the last tasks to a new sheet.

**Check.** Every sheet is checked on its own (task 1 on every sheet is right). New: `frame_overflow` (error), `frame_empty` and
`outside_frame` (tasks beside the frames, warnings).

**Word.** The outline shows `FRAME 1 (cannot be filled in Word)`; the tool refuses without `frame: 0`.

## Limits

- Free space is computed by the editor's layout; another version may not tell it, then the answer leaves it out.
- The top line is copied as it is, also a date or a name in it.
