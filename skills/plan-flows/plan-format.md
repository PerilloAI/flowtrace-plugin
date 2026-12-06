# The plan file

A plan is `docs/plans/<change>.json`, where `<change>` names the change in kebab-case (`export-dates-in-utc`), never
the branch, and one file per step, `docs/plans/<change>/steps/NN.json`, which the plan file names in order (step,
below). `page.mjs` checks every rule marked **checked** below and renders the interactive page (Guided one-step-at-
a-time mode with sticky progress strip, interactive impact diagrams, contrasting examples, collapsible deep dives,
inline card terms, per-step quizzes, and an "All steps" toggle). It uses strict JSON as [blocks.md](../../page/blocks.md)
specifies and follows [teaching.md](../teaching.md).

## The top of the file

```json
{
  "title": "What the change does, in one sentence",
  "approved": "<who> · <moment> · <fingerprint>",
  "reviewPage": "<link>",
  "build": [ … ],
  "pictures": { … },
  "sections": [
    { "heading": "The whole thing", "content": [ … ] },
    …
  ]
}
```

- `approved`, `reviewPage`, and `build` are outside the fingerprint, so updating them changes nothing approved.
- `pictures` holds any picture reused across 2+ cards (`{ "use": "<name>" }`).

## The fingerprint and approval

The **fingerprint** is the 7-character `git hash-object` of the plan, each step's file in its place, without
`approved`, `reviewPage`, and `build` (`node <page.mjs> fingerprint docs/plans/<change>.json`). Editing any step's file
changes it.

The **approval** is `"approved": "<who> · <YYYY-MM-DDTHH:MM:SS±HH:MM> · <fingerprint>"` (using `node <page.mjs> now`),
optionally followed by ` · after plan change <n>` or ` · after plan-check`. **Checked**.

## Sections, in order

**Checked**: sections stand in this exact order; `The whole thing` (first) and `What will happen, in order` are always
present, and no other headings are allowed:

1. `The whole thing`: one `whole` first, plus optionally at most one `chart` and/or one interactive `diagram` of the
   parts and what impacts what.
2. `Plan changes`: only after an approved plan has changed (newest first).
3. `What will happen, in order`: one `{ "step": "<change>/steps/NN.json" }` per build step in order, and nothing else.
4. `Already settled`: one `settled` table.
5. `Names`: alphabetical `names` glossary (also auto-surfaced right inside every frame, example, diagram, and quiz card
   that uses them).

## whole

```json
{ "whole": {
  "problem": "Sam drops invoice-1042.pdf in and none of its words are read, so a search for Total finds nothing.",
  "gets": "Drop a PDF in. Get its words back, page by page, in the order a person would read them.",
  "shows": { "html": ["…"] },
  "for": "Anyone who needs to search or copy what a PDF says.",
  "in": "PDFs made by software: invoices, reports, letters.",
  "out": "Scanned pages, locked files, tables kept as tables.",
  "assumes": "You have used a PDF. Nothing about how one is stored.",
  "unknown": "Whether the fonts in real invoices carry their letter tables. Step 2 tests it.",
  "asking": "Approve the five steps and answer one question, at step 5. Research found no better way.",
  "map": [ { "text": "Read the words", "here": true }, { "text": "Keep tables as tables" } ]
} }
```

**Checked**: exactly one `whole`, first in `The whole thing`, with `problem`, `gets`, `shows`, `for`, `in`, `out`,
`assumes` and `asking`; if `map` is present, exactly one item has `"here": true`.

## step

Each step is a sequential lesson in build order, in a file of its own, `docs/plans/<change>/steps/NN.json`, written by
its own subagent ([teaching.md](../teaching.md), One subagent writes each lesson or step). The plan file names it
under `What will happen, in order` as `{ "step": "<change>/steps/01.json" }`; the file holds the step itself:

```json
{
  "title": "Read every letter on a page, with where it sits",
  "label": "Letters",
  "shows": { "html": ["…"] },
  "caption": "Each letter of invoice 1042, placed where the file says.",
  "gist": "PDF pages store drawing commands and font-specific glyph IDs rather than plain text strings, so this step unpacks each page's command stream and resolves every glyph through its font's letter table.",
  "how": {
    "explain": [
      "Searching raw PDF bytes for `Total` fails because page streams are compressed (`FlateDecode`) and encode letters as font-local glyph IDs rather than UTF-8 characters. Unpacking the stream and mapping each glyph through its font's letter table produces exact characters plus `(x, y)` coordinates that downstream line grouping relies on."
    ],
    "diagram": {
      "title": "What feeds into letter extraction",
      "nodes": [
        { "id": "stream", "label": "Compressed page stream", "detail": "FlateDecode bytes", "kind": "input" },
        { "id": "table", "label": "Font letter table", "detail": "ToUnicode map per font", "kind": "store" },
        { "id": "letters", "label": "Positioned letters", "detail": "(char, x, y, width)", "kind": "outcome", "mark": "+" }
      ],
      "edges": [
        { "from": "stream", "to": "letters", "label": "unpacked glyph IDs + coords", "impact": "flow" },
        { "from": "table", "to": "letters", "label": "maps hex ID → character", "impact": "controls" }
      ]
    },
    "frames": [
      { "part": "Page 1, as stored", "shows": { "html": ["…"] }, "text": "The page holds drawing steps, packed like a zip file (`FlateDecode`), so scanning raw file bytes finds no words." },
      { "part": "Unpacked", "shows": { "html": ["…"] }, "text": "Unpacked, commands sit after values, with shape numbers in hex (`11` = 17, `2A` = 42) that look up letters in Font F1's table.",
        "notes": ["`412 704 Td` moves to 412 across, 704 up from the bottom.", "`Tj` draws shapes by hex number: `11` = 17 (1×16+1), `2A` = 42 (2×16+10)."] }
    ],
    "examples": [
      {
        "title": "Font F1 with a complete letter table",
        "kind": "typical",
        "input": "Hex glyphs `<11 2A>` under Font F1",
        "trace": ["Unpack `FlateDecode` stream → `412 704 Td <11 2A> Tj`.", "Decode hex `11` = 17 → `T`, `2A` = 42 → `o` in Font F1's table."],
        "outcome": "Emits `T` at `(412, 88)` and `o` at `(419, 88)`.",
        "result": "ok",
        "takeaway": "Coordinates and characters stay paired so Step 3 can group lines."
      }
    ],
    "decides": [ { "number": "A shape's width times the size", "decides": "Where the next shape starts; misreading width merges separate words or splits one word in half" } ],
    "breaks": "A font with no letter table, numbered its own way: its shapes cannot be named, so downstream search misses every word drawn in that font.",
    "more": [ { "table": { "head": ["Command", "What it does"], "rows": [["`Tf`", "Picks the font and its size"]] } } ]
  },
  "deep": [
    { "title": "Coordinate math: PDF bottom-left vs top-left", "content": [{ "p": "PDF places `(0, 0)` at the bottom-left corner (page height 792 pt), so converting to top-down `y` computes `792 − 704 = 88`." }] }
  ],
  "trade": { "chose": "Reading the drawing steps", "over": "Searching raw file bytes", "because": "Text is packed and stored as shape numbers", "costs": "A font with no letter table gives no letters" },
  "cases": [ { "title": "…", "gets": "…", "today": [ … ], "after": [ … ] } ],
  "choices": [ { "number": 1, … } ],
  "quiz": {
    "question": "Complete standalone question naming exact values?",
    "shows": { "html": ["<table>…</table>"] },
    "options": [
      { "text": "Option A", "why": "Why A works or fails on these values." },
      { "text": "Option B", "why": "Why B works or fails on these values." },
      { "text": "Option C", "why": "Why C works or fails on these values." }
    ],
    "answer": "A"
  },
  "see": "1,210 letters, each in its place, matching the page by eye",
  "unknown": true
}
```

- `title`, optional `label` (1–3 words for the sticky progress strip), `shows` (+ optional `caption`), and `gist`
  (≤ 90 words).
- `how`:
  - `explain` (optional): 1–4 high-cohesion causal paragraphs (≤ 140 words each).
  - Visual walkthrough — at least one of `diagram`, `frames`, or `chart` (and any combination of them together!):
    - `diagram`: interactive causal/impact/boundary graph (2–20 nodes, 1–40 edges, up to 16 nested `groups`).
    - `frames`: 2–8 standalone cards; caption ≤ 65 words; up to 5 `notes` ≤ 60 words each.
    - `chart`: branching flowchart (pictured when it is the only visual; each step ≤ 65 words).
  - `examples` (optional): 1+ contrasting concrete worked examples (`typical`, `contrast`, `edge`, `counter`).
  - `decides` (optional): key levers/thresholds (≤ 50 words per cell).
  - `breaks` (required): where and why the step fails first (≤ 90 words).
  - `more` (optional): `p`, `list`, `numbered`, `table`, `code`, `chart`, or `diagram` (list items and table cells
    ≤ 80 words; paragraphs ≤ 140 words).
- `deep` (optional): collapsible "Go deeper" panels (`{ title, content }` holding `p`, `list`, `numbered`, `table`,
  `code`, `chart`, `diagram`).
- `trade` (optional): `chose`, `over`, `because`, and a real `costs` (never `"nothing"` or `"none"`). Omit when the
  step has a `choice` instead or no sensible alternative.
- `cases` (optional): before (`today`, unmarked) beside after (`after`, with `+`/`~`/`-` marks). Every existing
  `where` (non-`+`) is checked against the git merge base outside `docs/plans`.
- `choices` (optional): decisions belonging to this step (`choice`, below).
- `quiz` (required): inline understanding check right at the end of the step (`blocks.md`, `quiz`).
- `see` (required): concrete observable output when the step works.
- `unknown`: `"unknown": true` on the exact one step testing `whole.unknown` (and on none if `whole` has no `unknown`).

**Checked**: all rules above, plus no `flow` or `lesson` blocks on a plan; `cases` and `choices` live only inside
steps; across 2+ steps, `quiz.answer` does not sit in the same letter every time.

## choice

Inside a step's `choices`, as `blocks.md`'s `choice` gives it:

- **Checked**: unique integer `number`; required `decides` (facts about the author's situation making each option
  right, drawn before the options); required `today` (unmarked, with at least one picture `shows`); 2 to 4 `options`
  (recommendation first) and matching `alternatives`.

## settled

As `blocks.md`'s `settled` gives it. **Checked**: valid `how` (`chose`/`said`/`rule`/`claude`), `at`/`from`/
`alternatives` rules, and when Claude calls exist, 1 or 2 carry `wrongIf` (shown first; remaining calls fold).

## The build

Top-level `build` holds one entry per step started, in order:

```json
"build": [
  { "state": "done", "saw": "invoice-1042.pdf · 1 page", "code": [
    { "where": "invoices/read.py", "name": "read_invoice", "does": "Opens the file and hands on each page with its number" }
  ] },
  { "state": "stopped", "saw": "The total sits on the wrong line.", "causes": [
    { "text": "Letters on one line differ in height by a hair", "check": "Print the height of each letter on that line" }
  ] }
]
```

**Checked**: at most as many items as steps; every item before the last is `"done"`; `"done"` and `"stopped"` require
`saw`; `"done"` requires `code` with every `where` existing outside `docs/plans` and every `name` present in that
file; only `"stopped"` takes `causes`.

## Plan changes

Once approved, each change adds a numbered entry at the top of `Plan changes` (newest first):

```json
{ "h3": "<n>. <what changed, in a line> (<moment>, <who: the model, the author>)" },
{ "p": "Why: <the reason: a comment, something a step found, the author's call>" },
{ "p": "Changes: <the steps, cases and quizzes it touches>" }
```
