# A page's data

A page is drawn from JSON files by `page.mjs`, in this folder: the page file, and one file for each lesson or step (The
file, below). You write the files; the script checks them and draws the page, with its styles and its script, the same
way every time. For causal and architecture graphs, write a declarative `diagram` block and `page.mjs` lays out and
renders the interactive SVG automatically. The one raw HTML/SVG you write is a card's picture of concrete data or UI
state (`shows`, below).

```sh
node <this folder>/page.mjs plan docs/plans/<change>.json      # a plan (plan-flows, plan-check)
node <this folder>/page.mjs explain <file>.json                # an explanation (explain)
node <this folder>/page.mjs explain <file>.json --verbose      # comprehensive explanation with length/count caps lifted (verbose-explain)
node <this folder>/page.mjs explain <file>.json --only <file>/lessons/03.json   # check one lesson's (or, with plan, one step's) file alone
node <this folder>/page.mjs fingerprint docs/plans/<change>.json
node <this folder>/page.mjs seen <file>.json
node <this folder>/page.mjs now                                # this moment, as "at" and "approved" write it
```

- **It checks first.** On a failure it prints every problem, each with its file and its line there (a missing comma, a
  key the format doesn't have, a broken rule), and writes nothing. Fix the file and run it again.
- **`--only <file>` checks one lesson's or step's file** in its page before the others exist: the page file must name
  it, the other lessons or steps are left out, only the failures in that file are printed, and nothing is drawn. It
  prints `{ "checked": "<file>" }` when the file passes. What spans the page (answer letters that vary, a picture no
  card shows) waits for the page's own drawing.
- **It prints one line of JSON**: the page's path (`page`), and its counts: for a plan, `fingerprint`, `approved`,
  `cases`, `questions` (author choices), `quizzes`, `diagrams`, `minutes` (the whole page), `gist` (the gist alone),
  `steps` and `outlined`; for an explanation, `lessons`, `quizzes`, `diagrams`, `minutes` and `outlined`.
- **It outlines what changed** since the person last read the page. `seen` keeps a copy of the page, its lessons or
  steps in it, as they have read it: run it when their message arrives, before you edit any of its files or a writer
  starts rewriting one (it reads them all). Every drawing after outlines what differs from that copy. `--since
  <copy.json>` compares with another copy `seen` kept.
- **The page is an HTML fragment**, as Claude Code's Artifact tool and Codex's visualize skill take it. `--whole`
  writes a whole self-contained HTML document (for Antigravity HTML artifacts written directly with `--out <Artifact
  Directory Path>/<slug>.html` and registered via a 1-line `edit_file` + `ArtifactMetadata`, or for opening in a
  browser). `--out <path>` puts it elsewhere.
- **Verbose mode (`--verbose`).** Lifts all prose word-count, paragraph/frame/note count, and diagram upper-size
  ceilings for comprehensive explanations (`verbose-explain`, backed by `skills/verbose-teaching.md`) while keeping
  every schema, picture safety, diagram-integrity (min 2 nodes, min 1 edge, unique IDs, valid links, acyclic groups),
  standalone-card, quiz-symmetry, and section-ordering check strictly enforced.
- **Guided sequential reading.** Any page with two or more sequential items (explanation `lesson`s plus an optional
  final decision section, or plan `step`s) automatically renders a sticky progress strip at the top (`1 → 2 → 3 …`),
  a live quiz check counter, and a **One at a time / All lessons (or All steps)** toggle. Guided mode opens on item 1
  with Previous / Next controls and free jumping via the strip.

## Writing it

- Strict JSON: keys and texts in double quotes, no comments, no comma before `}` or `]`.
- **No text runs over a line.** A paragraph is one string on one line; multi-paragraph explanations (`explain`) and
  lines of code (`code.lines`) are lists of strings. Write `\"` for a quote inside a text.
- Keep one item to a line: a step, a row, a name, an option. Then each edit is one line, and so is each failure.
- Texts may hold `**bold**`, `*italic*`, `` `code` `` and `[links](https://…)` — including bold or links wrapping
  inline code (e.g. `` **before any `await`** ``). A link goes to `https:`, `http:`, `mailto:` or `#` a place on the
  page.
- Every key below is all there is: a key the format doesn't give is refused.

### Quick checked limits (no need to open `check.mjs`)

| Field | Checked limit (standard) | With `--verbose` | Field | Checked limit (standard) | With `--verbose` |
|---|---|---|---|---|---|
| `gist` | ≤ 90 words | uncapped | `examples[].trace[]` / `outcome` / `takeaway` | ≤ 65 / 60 / 80 words | uncapped |
| `explain` | 1–4 paragraphs, ≤ 140 words each | uncapped (non-empty) | `decides` cell / `breaks` | ≤ 50 / ≤ 90 words | uncapped |
| `frames` | 2–8 cards, caption ≤ 65 words | ≥ 2 cards, uncapped | `more` list item or table cell | ≤ 80 words | uncapped |
| `frames[].notes` | ≤ 5 notes, ≤ 60 words each | uncapped | `quiz.options[].why` | 3 options, ≤ 90 words each | 3 options, uncapped |
| `diagram` | 2–20 nodes, 1–40 edges, ≤ 16 `groups` (depth ≤ 3) | ≥ 2 nodes, ≥ 1 edge, acyclic | `diagram` label / `detail` | ≤ 14 / ≤ 24 words | uncapped |
| `deep` | unbounded panels (`p`, `list`, `table`, `code`, `chart`, `diagram`) | unbounded | `quiz.answer` across 2+ quizzes | must vary across `A`/`B`/`C` | still enforced |

## The file

```json
{
  "title": "What is explained or asked",
  "about": "For an explanation: the repository, and the pull request, branch or files, linked",
  "sections": [
    { "heading": "A section's heading", "content": [ … ] }
  ]
}
```

`pictures`, before `sections`, holds each picture more than one card shows (Pictures, below). A plan also takes
`approved`, `reviewPage` and `build` (plan-format.md), and may open with `intro`, a `content` list before the first
section.

**Each lesson and each step is a file of its own**, so the subagent writing one never touches another's (teaching.md,
One subagent writes each lesson or step). The page file names each, in order, by its path from the page file's folder,
inside the folder named after the page file: `review.json` names `{ "lesson": "review/lessons/01.json" }`, and
`docs/plans/retry.json` names `{ "step": "retry/steps/01.json" }`. The file holds the lesson or step itself, one object
with its keys at the top level (`lesson` and plan-format.md's `step`, below), and every rule checks it in its place on
the page. A lesson or step written out in the page file is refused, and so is a path outside that folder, one named
twice, or one with no file. A failure in a lesson's or step's file names that file and its line.

Each item of a `content` list is one object with one key:

| Item | What it draws |
|---|---|
| `{ "p": "…" }` | a paragraph |
| `{ "list": ["…", "…"] }`, `{ "numbered": ["…", "…"] }` | a list, with bullets or numbers |
| `{ "h3": "…" }` | a subheading |
| `{ "table": { "head": ["…", "…"], "rows": [["…", "…"]] } }` | a table, each row one text per heading |
| `{ "code": { "lang": "ts", "lines": ["…", "…"] } }` | real code excerpt, shown as written |
| `{ "diagram": { … } }` | an interactive causal, dependency, or system-impact SVG diagram (below) |
| `{ "examples": [ … ] }` | contrasting and varied worked example cards (below) |
| `{ "chart": { … } }` | a branching top-to-bottom flowchart (below) |
| `{ "case": { … } }` | one situation: `title`, `gets`, and `today` beside `after` for a change or `steps` for how something works (teaching.md, Cases); on a plan, only inside a step |
| `{ "lesson": "<page>/lessons/01.json" }` | on an explanation: one sequential lesson, in its own file, with causal prose, impact diagram, walkthrough, contrasting examples, deep dives, and an inline `quiz` (below) |
| `{ "flow": { … } }` | a way in through the code, step by step (on an explanation only; never on a plan) |
| `{ "choice": { … } }` | a decision for the person (below); on a plan, only inside a step; on an explanation, after `Lessons, in order` |
| `{ "settled": [ … ] }`, `{ "names": [ … ] }` | below |
| `{ "whole": { … } }`, `{ "step": "<page>/steps/01.json" }` | on a plan only, the step in its own file, below |

## diagram

An interactive causal, dependency, or spatial-architecture graph laid out deterministically to SVG (`page/diagram.mjs`).
Supports **nested boundary `groups`** (e.g., network/VPC/subnet tiers, cluster/namespace/pod, browser/edge/service/data,
or broken-vs-fixed trap zones) with guaranteed non-overlapping containers. On the page, hovering or clicking any node
highlights every transitive upstream cause and every transitive downstream impact with a live summary bar underneath,
and **⤢ Expand** pops the diagram open full-width in a modal.

```json
{ "diagram": {
  "title": "Where each component sits and what impacts export latency",
  "about": "Click or hover any node to trace upstream causes and downstream impacts across boundaries.",
  "direction": "LR",
  "groups": [
    { "id": "ext", "label": "External", "tone": "bad" },
    { "id": "worker", "label": "Export Service", "tone": "accent" },
    { "id": "retry-zone", "label": "Retry Guard", "parent": "worker", "tone": "ok" }
  ],
  "nodes": [
    { "id": "warehouse", "label": "Warehouse API", "detail": "2 s normal · 31 s slow · 5 min outage", "kind": "input", "group": "ext" },
    { "id": "timeout", "label": "Timeout limit (30 s)", "detail": "exports/run.ts:42", "kind": "knob", "group": "worker" },
    { "id": "try1", "label": "Try 1 attempt", "detail": "Returns CSV, fast error, or timeout", "kind": "process", "group": "worker" },
    { "id": "retry", "label": "Pause 30 s + Try 2", "detail": "Runs once on timeout only", "kind": "decision", "group": "retry-zone", "mark": "+" },
    { "id": "outcome", "label": "Shop owner result", "detail": "CSV download or Export failed", "kind": "outcome" }
  ],
  "edges": [
    { "from": "warehouse", "to": "try1", "label": "> 30 s causes timeout", "impact": "bad" },
    { "from": "timeout", "to": "try1", "label": "sets cutoff", "impact": "controls" },
    { "from": "try1", "to": "retry", "label": "timeout only", "impact": "triggers" },
    { "from": "try1", "to": "outcome", "label": "fast error skips retry", "impact": "bad" },
    { "from": "retry", "to": "outcome", "label": "succeeds or fails at 90 s", "impact": "ok" }
  ]
} }
```

- `title` and `about` are optional. `direction` is `"LR"` (left-to-right, default — best for causal chains, pipelines,
  and before-vs-after flows) or `"TB"` (top-to-bottom — best for layered network/deployment topologies and call stacks).
- `groups` (optional, up to 16): declares explicit spatial/containment boundary zones (even around a single node!):
  - `id`: unique identifier referenced by `node.group` or another group's `parent`.
  - `label`: zone header title (≤ 14 words).
  - `parent` (optional): `id` of an enclosing parent group (nests up to 3 levels deep, e.g., Region → VPC → Subnet).
  - `tone` (optional): `"neutral"` (default), `"accent"`, `"ok"`, `"bad"`, or `"note"` to color-code boundaries (such as
    public vs. private vs. isolated tiers, or broken vs. safe paths).
- `nodes` (2 to 20):
  - `id`: unique short identifier within this diagram.
  - `label`: node title (≤ 14 words).
  - `detail` (optional): concrete value, threshold, or `file:line` rendered right inside the node (≤ 24 words).
  - `kind` (optional): `"input"`, `"knob"` (parameter/config/limit), `"process"` (default), `"decision"`, `"store"`
    (DB/cache/queue/table), `"outcome"`, or `"risk"`.
  - `group` (optional): when `groups` is present, must match a declared group `id`; when `groups` is omitted, any plain
    string label groups 2+ nodes into a flat boundary box (or shows inline on a single node).
  - `mark` (optional): `"+"` (new), `"~"` (changed), or `"-"` (removed) to show blast radius of a change.
- `edges` (1 to 40):
  - `from`, `to`: existing node `id`s (cycles/feedback loops are detected automatically and routed cleanly as dashed
    return arcs!).
  - `label` (optional): concise directional causal relationship naming the actual gate, rule, route, header, or trigger
    (≤ 14 words; avoid vague labels like `"connects to"` or `"calls"`).
  - `impact` (optional): `"flow"` (default), `"ok"` (helps/succeeds), `"bad"` (hurts/fails/breaks), `"controls"`
    (parameter or guard governing target), `"triggers"` (event/causal trigger), or `"loop"` (feedback/retry arc).

**Checked**: 2–20 unique nodes, 1–40 edges, up to 16 unique `groups` (no parent cycles, max depth 3, every `node.group`
in `groups` when declared), every `from`/`to` exists in `nodes`, valid `direction`/`tone`/`kind`/`mark`/`impact`, and
concise labels/details. Any `Names` terms appearing in a diagram (including group labels) automatically surface below it.

## examples

A responsive comparison grid of **contrasting and varied worked examples** — showing concrete inputs, step-by-step
value traces, outcomes, and explicit takeaways side by side. Can appear directly inside a `lesson`, inside a plan
`step.how`, or as a top-level content block `{ "examples": [ … ] }`.

```json
"examples": [
  {
    "title": "Brief slow spell (31 s → recovers by 45 s)",
    "kind": "typical",
    "input": "Order 1042 · warehouse replies in 31 s on try 1, 2 s on try 2",
    "trace": [
      "09:00:00 — Try 1 starts with a 30 s timeout (`exports/run.ts:42`).",
      "09:00:30 — Try 1 times out 1 s early; worker classifies as timeout and pauses 30 s.",
      "09:01:00 — Try 2 hits the recovered warehouse and finishes in 2 s."
    ],
    "outcome": "Ana downloads `order-1042.csv` at 09:01:02 (total wait: 62 s).",
    "result": "ok",
    "takeaway": "Because recovery finished before 09:01:00, one retry absorbs the slow spell without manual restarts."
  },
  {
    "title": "Fast permanent error (missing order 7)",
    "kind": "contrast",
    "input": "Order 7 · warehouse returns `404 no such order` in 0.2 s",
    "trace": [
      "09:00:00 — Try 1 gets HTTP 404 in 0.2 s.",
      "09:00:00 — Classifier checks error type: not a timeout, so retry is skipped."
    ],
    "outcome": "Ben sees \"Export failed\" in 0.2 s with zero wasted wait.",
    "result": "bad",
    "takeaway": "Minimal-pair contrast: only timeouts pause and retry, so permanent errors fail fast."
  }
]
```

- `title`: names the concrete scenario.
- `kind` (optional): `"typical"` (default), `"contrast"` (minimal pair showing a different branch), `"edge"` (boundary
  or threshold flip), or `"counter"` (failure mode or naive pitfall).
- `input`: exact concrete input values and starting state.
- `shows` (optional): concrete HTML/SVG picture (`Pictures`, below).
- `trace`: 1+ concrete step strings showing actual intermediate values (≤ 65 words each).
- `outcome`: what happens at the end (≤ 60 words), with optional `result` (`"ok"` ✓ or `"bad"` ✗).
- `takeaway`: what this example proves or how it contrasts with the other examples (≤ 80 words).

**Checked**: at least 1 example; valid `kind`/`result`; non-empty `trace`; picture rules on `shows`; word limits above.
Any `Names` terms used in an example card automatically render inline at the bottom of that card.

## chart

A flowchart, top to bottom. `title` and `about` are optional. A chart has `steps`, or `columns` drawn side by side,
each `{ "title": "Today", "steps": [ … ] }`.

```json
{ "chart": { "title": "How it decides", "steps": [
  { "text": "The export asks the warehouse for order 1042", "kind": "start" },
  { "text": "Did it time out?", "kind": "question", "answers": [
    { "label": "yes", "steps": [ { "text": "Wait 30 seconds and ask again" } ] },
    { "label": "no", "steps": [ { "text": "The file downloads", "result": "ok" } ] }
  ] },
  { "text": "A step", "where": "exports/run.ts:42", "note": "the one thing to notice", "inner": [ { "text": "a step inside it" } ] }
] } }
```

A step's keys, each optional but `text`:

- `text`: the step, in the example's own values.
- `kind`: `"start"` where it starts, `"question"` a question that decides, `"here"` the piece the page is about.
- `result`: `"ok"` it works (✓), `"bad"` it fails or is refused (✗).
- `where`: a file and line, or a function; drawn small under the words.
- `note`: the one thing to notice, beside the step.
- `part`: the part of the system this step runs in.
- `mark`: on a case's `after` or a parts chart, what the change does to this step: `"+"` adds it, `"~"` changes it,
  `"-"` removes it. Drawn as a tag before the words.
- `answers`: on a question only, each `{ "label": "yes", "steps": [ … ] }`. Several fan out side by side; one alone
  sits beside its question while the chart carries on below.
- `inner`: steps drawn in a dashed box under this one.
- `shows`: on a chart's step (a quiz's and a choice's steps are a chart's), never a flow's, the example as it is at
  this step, drawn inside the step's card under its words (Pictures, below).

## Pictures

A card's `shows` is the example as it is at that moment, as a picture:
`{ "html": ["<table>", "…", "</table>"], "from": "tests/fixtures/order-1042.json" }`. `html` is the picture, in HTML or
SVG, one line a string. `from`, where it came from, is left out when there is no such file, and the card then says it
was drawn for this page.

- **Drawn once, shown wherever it's needed.** A picture more than one card shows goes under `pictures` at the top of
  the file, by a name of your own, and each card shows it with `{ "use": "<name>" }`. A change to it then reaches
  every card, and the file holds no copies.
- **Its lines are joined with line breaks.** Where a picture keeps white space as typed, a break between two strings
  shows as one.
- **Styling.** A tag may carry a `style` attribute; a picture has no classes to use. A `<table>` gets the page's own
  borders. Colour with `currentColor` and the page's colours, which follow light and dark: `var(--fg)`,
  `var(--muted)`, `var(--line)`, `var(--card)`, `var(--bg)`, `var(--accent)`, `var(--ok)`, `var(--bad)`, `var(--note)`,
  and the soft backgrounds `var(--accent-soft)`, `var(--ok-soft)`, `var(--bad-soft)`, `var(--note-soft)`. In SVG a page
  colour goes in `style` (`style="fill: var(--ok)"`), since an attribute takes no variable. The page's fonts are
  `var(--body)` and `var(--mono)`.
- **SVG arrowheads, readability & sizing.** Inside `<svg><defs>`, `id` is permitted on `marker`, `linearGradient`,
  `radialGradient`, `clipPath`, `mask`, `pattern`, and `symbol`, referenced via local `url(#...)` (`page.mjs` scopes
  those IDs per picture so multiple SVGs never collide). Frames containing `<svg>` automatically expand to full card
  width (caption and notes stack cleanly underneath) and get a one-click **⤢ Expand** button. Draw custom SVGs at
  `viewBox="0 0 680 …"` to `760` wide with readable text (`font-size: 11px`–`12.5px` body, `10px`–`11px` mono — avoid
  tiny `8px` labels) and generous box padding so text never overflows its rectangle. Use custom SVGs for proportional
  capacity/bottleneck bars, aligned timeout/latency timelines, memory/byte layouts, or UI wireframes; prefer
  declarative `diagram` blocks for node-and-edge architecture, boundary, causal, or trap graphs.
- **Width.** Draw HTML tables/cards for about 600px (or 400px in a column); wider pictures scroll inside their card.

**Checked**: a picture only draws, with HTML boxes and tables or SVG shapes and text: `div`, `span`, `p`, text tags
such as `b`, `em`, `mark`, `kbd` and `code`, `pre`, tables, lists, `figure`, `h4` to `h6`, and SVG's shapes, `text`,
gradients and markers. It holds no script, `style` tag, frame, image, link, form, HTML `id`, `on…` attribute, nothing
that loads from elsewhere (`src`, `href`, external `url(…)`), and no tag left open; write a `<` in its words as `&lt;`.
Each `use` names one of `pictures`, each of `pictures` is shown by at least one card, and no picture is written out
twice.

## lesson

One sequential lesson on an explanation page, under `Lessons, in order`, in a file of its own that the page file names
(`{ "lesson": "review/lessons/01.json" }`). The file holds the lesson below. Each lesson teaches one focused concept in
depth through layered progressive disclosure and ends immediately with its inline `quiz`.

```json
{
  "title": "Why order 1042 fails today when the warehouse is slow",
  "label": "Slow warehouse",
  "gist": "The export worker aborts any warehouse request after 30 seconds. During brief 31-second slow spells this fails 1 second too early, so retrying timeouts once after a 30-second pause turns transient blips into clean downloads.",
  "explain": [
    "Today `exports/run.ts:42` enforces a hard 30-second timeout with no retry. Because brief warehouse load spikes routinely take 31–45 seconds to clear, a single 1-second overrun aborts the entire job and forces Ana to restart manually.",
    "Pausing 30 seconds before a single retry expands the survival window to 90 seconds (30 s try 1 + 30 s pause + 30 s try 2) while bounding worst-case worker time during a real outage."
  ],
  "diagram": { "title": "What impacts export success", "groups": [ { "id": "worker", "label": "Export Service", "tone": "accent" } ], "nodes": [ … ], "edges": [ … ] },
  "frames": [
    { "part": "09:00:00 · Export starts", "shows": { "use": "order 1042, ready" }, "text": "Ana presses Export on order 1042. The worker calls the warehouse API and arms a 30-second abort timer so a hung socket cannot block the worker forever.", "notes": ["The 30-second limit lives in `exports/run.ts:42`."] },
    { "part": "09:00:30 · Timer expires (Today)", "shows": { "html": ["…"] }, "text": "At 30 s the timer fires 1 s before the warehouse finishes (31 s), aborting the request and returning \"Export failed\"." }
  ],
  "examples": [ { "title": "…", "kind": "typical", "input": "…", "trace": [ … ], "outcome": "…", "result": "ok", "takeaway": "…" } ],
  "decides": [ { "number": "30 seconds (timeout)", "decides": "Per-attempt cutoff; lowering it fails more brief spikes, while raising it holds worker slots longer during a true outage" } ],
  "breaks": "A warehouse outage longer than ~90 seconds: try 1 times out at 30 s, pauses 30 s, and try 2 times out at 90 s, so the export still fails.",
  "cases": [ { "title": "…", "gets": "…", "today": [ … ], "after": [ … ] } ],
  "deep": [
    { "title": "Under the hood: exact timeout check in exports/run.ts", "content": [ { "code": { "lang": "ts", "lines": ["…"] } } ] }
  ],
  "quiz": { "question": "…", "shows": { "html": ["…"] }, "options": [ … ], "answer": "A" }
}
```

- `title`: what this lesson teaches, in plain words. `label`, 1 to 3 words, is its pill name on the progress strip
  (optional; falls back to `title`).
- `gist`: 2–3 plain sentences (≤ 90 words) framing problem → mechanism → payoff.
- `explain` (optional, recommended): 1–4 high-cohesion causal paragraphs (≤ 140 words each) explaining *why*, the naive
  pitfall, the causal chain, and invariants.
- Visual walkthrough — at least one of `diagram`, `frames`, or `chart` (and any combination together!):
  - `diagram`: interactive causal/impact graph showing what impacts what.
  - `frames`: 2–8 numbered standalone cards, each with `shows` (a concrete picture), `text` (caption ≤ 65 words),
    optional `part` badge, and up to 5 `notes` (≤ 60 words each).
  - `chart`: branching flowchart (must include a picture on at least one step when standing alone; each step ≤ 65 words).
- `examples` (optional, recommended): contrasting & varied concrete worked examples (`examples`, above).
- `decides` (optional): key levers/thresholds and directional impact (≤ 50 words per cell).
- `breaks` (optional): where and why this fails first (≤ 90 words).
- `more` (optional): additional `p`, `list`, `numbered`, `table`, `code`, `chart`, or `diagram` blocks.
- `cases` / `choices` (optional): concrete before/after flowcharts or a choice belonging specifically to this lesson.
- `deep` (optional): array of collapsible **"Go deeper"** panels `{ "title": "…", "content": [ … ] }` holding `p`,
  `list`, `numbered`, `table`, `code`, `chart`, or `diagram`.
- `quiz` (required): the inline understanding check right at the end of the lesson (`quiz`, below).

**Checked**: stands under `Lessons, in order` (which holds only `lesson`s); all word/structure rules above; valid
`diagram`, `examples`, and `quiz`; any top-level `choice` section comes *after* `Lessons, in order`.

## quiz

An inline understanding check at the end of every `lesson` (on explanations) and every `step` (on plans). The reader
answers from the quiz card alone, gets mechanistic misconception-specific feedback on every wrong pick, and can retry
until right while the page tracks their first-try accuracy.

```json
"quiz": {
  "question": "Ben exports order 7 and the warehouse answers in 0.2 s: \"no such order\". What happens next?",
  "shows": {
    "html": [
      "<table>",
      "<tr><th>Try</th><th>Warehouse reply</th><th>Elapsed</th></tr>",
      "<tr><td>1</td><td>Error: order 7 does not exist</td><td>0.2 s</td></tr>",
      "</table>"
    ]
  },
  "options": [
    { "text": "The worker waits 30 seconds and tries once more", "why": "A missing order is a fast permanent error (0.2 s), not a 30-second timeout; waiting 30 seconds cannot make order 7 exist, so the classifier skips the retry." },
    { "text": "Ben sees \"Export failed\" right away with no retry", "why": "Only an aborted 30-second timeout triggers the single retry; non-timeout errors fail immediately so users and workers do not wait on permanent failures." },
    { "text": "The worker retries every 30 seconds until order 7 appears", "why": "Retries happen only on timeouts and stop after a single retry (max 2 attempts total), never in an unbounded loop." }
  ],
  "answer": "B"
}
```

- `question`: complete on its own, naming the person, exact input values, and situation.
- `shows` **or** `steps` (never both): the standalone visual scenario right inside the quiz card. Prefer `shows` (a
  crisp table/diagram of the concrete input state); use `steps` only when a multi-step setup chart is clearer (at least
  one step must hold a picture).
- `options`: 3 distinct options, roughly equal length. Each option has:
  - `text`: the concrete predicted outcome.
  - `why`: **per-option mechanistic feedback** (≤ 90 words). For a wrong option, pinpoint where that specific misreading
    breaks on these values; for the right option, confirm the causal rule.
  - Optional `shows` (a picture of the resulting outcome) **or** optional `steps` (a short chart), never both.
- `answer`: `"A"`, `"B"` or `"C"`.

**Checked**: 3 distinct options; every option has `why` (`<= 90` words); `shows` or pictured `steps` on the quiz;
either every option holds `shows` or none does; either every option holds `steps` or none does; no `result` (`ok`/
`bad`) on option `steps`; across 2 or more quizzes on a page, `answer` does not sit in the same letter every time.

## choice

One decision for the person, charted on one real case under each option, the recommendation first.

```json
{ "choice": {
  "number": 3,
  "question": "The question, carrying its case",
  "today": [ { "text": "On a plan, the case as the code runs it now", "kind": "start", "shows": { "html": ["…"] } } ],
  "recommended": "The recommended option, in a sentence",
  "alternatives": ["Another option, in a sentence"],
  "options": [
    { "name": "Retry once", "steps": [ { "text": "The case under the recommended option", "kind": "start", "shows": { "html": ["<table>", "…", "</table>"] } } ] },
    { "name": "Don't retry", "steps": [ { "text": "The same case under this one", "kind": "start" } ] }
  ],
  "why": "Why the recommendation: a test, a file and line, a doc, a decision, or the reason",
  "decides": "On a plan: the facts about the person's own situation that make each option the right one"
} }
```

On a plan a choice sits in the `choices` of the step it belongs to, written as the object inside `{ "choice": … }`. On
an explanation, a top-level choice section sits *after* `Lessons, in order` so the reader is taught before deciding.
`decides`, on a plan only, is drawn before the options as "What decides it" and names no recommendation.

The first of `options` is the recommended one (A, B, C, D). A plan numbers each choice and adds `today`; an explanation
leaves both out. **Checked**: 2 to 4 options, one `alternatives` text per option after the first; on a plan, `decides`,
`number`, and pictured `today`; on an explanation, no `decides`, no `today`, and a picture on at least one option's
chart.

## settled

```json
{ "settled": [
  { "who": "Sam", "how": "said", "at": "2026-11-14T09:30:00-05:00", "text": "What was settled" },
  { "who": "Sam", "how": "rule", "from": "AGENTS.md", "text": "A rule from a file" },
  { "who": "Claude", "how": "claude", "text": "A call the person hasn't made", "alternatives": ["What else they could pick"], "wrongIf": "What about the person's situation would make this call wrong" }
] }
```

- `how`: `"chose"`, `"said"`, `"rule"`, or `"claude"`.
- `at`: `YYYY-MM-DDTHH:MM:SS±HH:MM` (`page.mjs now`), required on `"chose"` and `"said"`, omitted on `"rule"` and
  `"claude"`.
- `from`: required on `"rule"`, optional otherwise.
- `alternatives`: required on `"claude"`, omitted otherwise.
- `wrongIf`: on a plan only, on the 1 or 2 of Claude's calls most likely to be wrong.

## flow

A way in through the code, from what starts it down to what the caller gets, for an explanation (never on a plan).
Keywords: `Starts`, `Step`, `Check`, `Only if`, `Repeats`, `Tries`, `Returns`, `Raises`, `Exits`, `Finishes`. Marks:
`"+"`, `"~"`, `"-"`. A flow's step takes no `shows` picture.

## names

One item per name a newcomer wouldn't know, in alphabetical order, `also` holding other spellings the page uses, and
`usual` holding the field's formal term when the page uses a plain word:

```json
{ "names": [
  { "name": "warehouse service", "also": ["warehouse"], "text": "the service that holds stock and answers each export's questions" },
  { "name": "letter table", "usual": "ToUnicode map", "text": "the table in a font that says which letter each shape is" }
] }
```

**Standalone cards automatically surface their terms:** whenever a `frame`, `example`, `diagram`, or `quiz` card
mentions a term from `Names` (in its prose, labels, notes, question, options, or inside its HTML/SVG picture),
`page.mjs` renders a compact **"Terms on this card"** strip right at the bottom of that card. Outside cards, every
mention in prose also gets a hover/click tooltip pointing at its line under `Names`.

## whole

A plan's first item: the whole change, in a few lines (`problem`, `gets`, `shows`, `for`, `in`, `out`, `assumes`,
optional `unknown`, `asking`, optional `map`). Its rules are in [plan-format.md](../skills/plan-flows/plan-format.md).

## step

One step of a plan's storyboard, under `What will happen, in order`. Each step holds `title`, optional `label`,
`shows`, optional `caption`, `gist`, `how` (optional `explain`, `diagram`, `frames`, `chart`, `examples`, `decides`,
required `breaks`, optional `more`), optional `deep`, optional `trade`, optional `cases`, optional `choices`, required
inline `quiz`, `see`, and optional `unknown`.

## The build on the page

Once a plan has `build` (plan-format.md, The build), each step draws where the build stands at it (Done, Building now,
Stopped for you, Not started): what the plan promised (`see`) beside what it showed (`saw`), what it `found`, where its
`code` is, and on a stopped step its `causes` and a box whose words go to the chat as `step <n>: <their words>`.
