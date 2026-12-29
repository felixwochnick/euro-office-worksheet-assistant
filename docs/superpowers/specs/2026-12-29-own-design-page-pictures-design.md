# Own design of the document and pictures of the pages

Date: 2026-12-29. Approved in the chat (variant B, page pictures also for Word, focus on MCP).

## Why

Teachers have handed out sheets in their own design for years: with or without a page border, with their own header and
footer, "Aufgabe 1:" bold and underlined. New worksheets must look like those. And faulty formatting must be noticed –
by looking at the pages, not only at the text.

## Today

- The page border survives. The header does not: with a school name or logo in the settings the assistant calls
  `setup_page` for a new worksheet, which replaces the header. The AI is never told that there is one.
- A template with only a header and a border counts as an empty document and gets the theme from the settings.
- In a document with content the theme `document` keeps the fonts, but task badges, boxes and tables are violet.
- Nobody looks at the pages. `check_worksheet` reads text and page numbers.

## Goals

1. A document with its own header, footer, page border or recognisable task design keeps it, without any setting.
2. New tasks look like the ones that are there (label, punctuation, bold/underline/colour/size/font, spacing).
3. Header, footer, margins and design are only changed when the user asks for it.
4. AI programs connected over MCP can look at the pages, find faulty formatting and fix what they made themselves.
5. Faulty formatting that can be computed is found without pictures as well.

Not goals: the chat in the panel (only a fallback; it gets 1–3 and 5, no pictures), saving designs as templates,
changing the look of what the teacher wrote.

Failure would be: a teacher's header is gone, or a sheet that mixes two designs.

## Approaches

| | What | Trade-off |
|---|---|---|
| A | Keep border, header, fonts, colours; tasks in our layout with their colour | little work; the number badges stand out in a foreign sheet |
| **B (chosen)** | also read how the tasks look and write new ones the same way | more work; needs a sheet with tasks, templates without content fall back to A |
| – | Let the AI describe the design itself (fonts, colours as arguments) | rejected: unreliable, different on every call, contradicts "the AI only picks a theme" |

Pictures: Euro-Office draws a page with the code of its print preview (tried: works from a plugin command, 35 ms, border,
header and footer included). It is internal, so it is feature-detected and the tool says when it is missing. Word has no
such function; it exports a PDF (`getFileAsync(Office.FileType.Pdf)`, Windows, Mac, iPad, not in the browser) and the
panel draws that with pdf.js.

## Behaviour

**Recognising the own design.** A document has its own design when it has no design of ours stored and one of these is
true: header or footer with content that the assistant did not write, a page border, at least one task header as text
("Aufgabe 1", "Übung 2)", or at least two paragraphs "1." "2." that are formatted as headers). Two typed lines in an
empty document are not a design.

**What is taken over.**

- Tasks: words and punctuation around the number, title on the same line or not, formatting of label and text, spacing,
  indents, border and shading of the paragraph, heading style. Most common look wins. No symbols or stars unless the AI
  passes them because the user asked; points are printed.
- Sheet title and headings: look of the existing ones.
- Name line: left out when the header has a field for the name; otherwise as in the sheet when there is one.
- Tables: colour and width of the borders, shading and font of the header row.
- Accent colour for boxes, number badges (without tasks to copy) and tables: the colour of headings or task labels, else
  of the page border, else black and grey. Never violet.
- When the old content is replaced or deleted first, the look read before is used until the panel is closed.

**Protection.** `setup_page` refuses to replace an own header or footer, to change margins or the design unless
`overwrite_own: true` is passed, which is only allowed when the user asked for exactly that. The refusal says what is there.
`insert_blocks`/`replace_elements` ignore `theme` in such a document and say so. After `setup_page {theme,
overwrite_own}` ("mach es modern") the chosen theme counts.

**What the AI is told.** The outline starts with a paragraph OWN DESIGN: header and footer text, border, font, how tasks
look, what to leave out.

**Looking at the pages.** New tool `view_pages {pages?}` (MCP only): up to 3 pages per call as JPEG, about 1000 × 1414
pixels, together under 700 KB as base64 (clients limit tool results to about 1 MB). After creating or changing a sheet
the AI looks once and fixes clear defects in what it inserted, at most two rounds. In what the teacher wrote it only
reports them. "Schau dir das Blatt an" gives suggestions, nothing is changed before a yes.

**Formatting in `check_worksheet`.** New warnings: a task header that looks different from the others, text in another
font than the rest, tables and pictures wider than the text area. New hint: text in another size.

**Privacy.** The header text and the page pictures go to the user's AI program. The README says so. Word's PDF is made
and drawn on the user's computer.

## Limits

- Tasks numbered automatically by the editor are recognised, new ones get their number as text.
- Text boxes and floating shapes are not copied, only kept.
- Word: the page pictures can only be tested with a simulated Word and real PDF files here; a look in a real Word is needed
  before a release.

## Left to the builder

File layout, names of internal functions, thresholds of the formatting checks (no new warning for any block in any of our
own themes).
