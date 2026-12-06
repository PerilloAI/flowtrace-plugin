# Teaching

The rules `explain`, `verbose-explain`, `plan-flows` and `plan-check` share. Each skill reads this file in full before
its first step; its own `SKILL.md` holds only what is its own. `verbose-explain` is `explain` with every cap lifted, by
Verbose: no caps. [teaching-sources.md](teaching-sources.md) gives where each rule comes from, for whoever changes them;
a run needn't open it.

Parts: The reader · Show how it works · Scope every claim · Depth without walls of text · Verbose: no caps ·
Sequential lessons · Diagrams: showing where pieces sit and what impacts what · Multiple examples and contrasting cases
· Standalone cards · Inline quizzes · Cases · Asking the person · Recording each decision · Show the page · A fresh
subagent · One subagent writes each lesson or step · Read it cold · After an answer or a comment · Before reading the
code

## The reader

Write in **plain, simple English** for someone who knows software but has never read this code, this branch, or this
conversation — written so clearly that they can read a lesson **once** and walk away thinking *"oh, now I really get
it."* Real technical terms and jargon are completely fine **as long as you explain the idea in plain words first and
define the term right beside it** (and list it in `Names`). And **never confuse simple English with staying
high-level**: plain wording removes reading friction; it *never* excuses skipping concrete wiring, rules, or mechanics.
Your job is to **build an expert, predictive mental model** — deep enough that the reader can trace new inputs by hand,
see what impacts what when something changes, wire or stand the system up from scratch, and debug it when a rule, hop,
or dependency breaks.

People build real understanding — and get that unmistakable *"I really get it now"* click — when:

- **Every sentence clicks on the first read (plain English + defined jargon + core insight)**:
  - **Concept first, jargon second**: explain what something *does* in everyday words right beside its technical name
    (e.g., *"a sequential crash-recovery diary — called a write-ahead log (WAL)"*), add it to `Names`, and never stack
    two or three unfamiliar terms in one sentence.
  - **Short, direct, concrete sentences**: one idea per sentence, active voice, concrete actors and verbs — never dense
    noun piles or textbook prose that forces a second read. Open each sentence from what the reader already holds from
    the previous sentence (**given → new**) so their eyes glide straight through.
  - **Every *it*, *they*, *this*, *that* and *the X* points at something already named**: "The loader checks the
    schema once. After that it trusts them" leaves the reader asking what *them* is. Write "After that it trusts every
    row it reads."
  - **Intuition and the core insight before formal rules**: show the naive approach breaking concretely, state the
    *one* simple underlying insight that makes the fix obvious, and tie every rule back to that insight — so messy
    details feel inevitable instead of feeling like trivia to memorize.

- **The whole and its impact map come before the parts**: two or three plain sentences stating what this is, why it
  matters, and what the reader will understand or decide — paired with an interactive **`diagram`** of the moving
  parts and what impacts what before lesson 1.
- **Explanations go all the way to the metal — never executive summaries or "magic arrows"**: never stop at high-level
  architecture commentary (*"we chose X over Y"* or *"A calls B over TLS"*) while glossing over the concrete wiring
  underneath. Spell out **why** the design exists (what fails with the naive approach), **how** every mechanism works
  step by step, **every gate that makes each connection actually work** (routing/discovery, both sides of access
  control or auth, statefulness/return path, headers/protocols, prerequisite side-calls), and the **invariants** that
  must hold.
- **Diagrams make cause, boundaries, and blast radius visible**: show containment zones, inputs, knobs/limits,
  components, data stores, feedback loops, and downstream outcomes as interactive `diagram` blocks so the reader can
  trace upstream causes and downstream impacts directly instead of reconstructing graphs from prose.
- **Lifecycle and setup order are taught alongside steady state**: when explaining a system, infrastructure stack,
  pipeline, or stateful service, do not explain only how requests flow once everything is running — also teach **how it
  comes alive from zero** (prerequisites, bootstrap order, circular-dependency breaks, out-of-band secrets/approvals,
  config/ownership handoffs, and teardown traps).
- **Multiple contrasting examples teach the real boundaries and failure modes**: follow one concrete worked example
  through the primary walkthrough, AND pair it with **2 to 4 contrasting `examples`** (typical, minimal-pair contrast,
  boundary/threshold flip, and **"remove/miss one wiring piece"** failure counter-examples) so the reader abstracts the
  real rule and recognizes exact failure symptoms instead of overfitting to one happy path.
- **Lessons run in strict sequential order**: one focused concept or build step per lesson (1 → N), each building
  strictly on earlier lessons and never relying on a later one.
- **Every card stands on its own**: all concrete values, calculation bridges, causal rules and term definitions needed
  to understand a card sit right inside that card — no scrolling back, no hunting for hidden math, no guessing jargon.
- **Depth is layered with progressive disclosure**: every lesson pairs a scannable `gist` with clear causal prose
  (`explain`), visual walkthroughs (`diagram`, `frames`, `chart`), contrasting `examples`, and collapsible **"Go
  deeper"** panels (`deep`) holding exact annotated `code`/config excerpts, rule matrices, derivations, and edge-case
  details.
- **Every lesson ends with a check**: one standalone inline `quiz` testing forward prediction, **fault isolation
  ("debug this broken setup")**, or **ablation ("what breaks — or still works — if X is missing?")** with mechanistic
  misconception-specific feedback per option and retry until right.
- **Every fact cites its source** (`file:line`, a test, a record, a document or a person), and what you inferred and
  couldn't prove says so where it is used.

Git stays with the person: a skill makes no commit and makes or switches no branch, since what the history says and
which branch they work on are theirs to decide. What each skill may write is in its own steps.

## Show how it works

The reader must come away able to work it themselves, not only knowing that it works. These rules add to the rules in
The reader and never override them. The core rule there still comes first, before any rule below: show the naive
approach breaking on a concrete case, state the *one* core insight that makes the fix obvious, and tie every rule back
to that insight. A lesson that shows how something works but not why leaves the reader able to repeat it, not rebuild
it.

1. **Picture the mechanism right after the why.** A lesson opens with the naive approach breaking and the core insight.
   The first picture of the mechanism comes right after them, never before, and shows the thing working on real values:
   the actual rows a query returns, the actual keys in a cache and the one it evicts, the actual order the jobs run in.
   It never shows a summary of totals. Test: could the reader rebuild it from the picture alone?
2. **Every gain sits beside its cost, on the same picture.** When a choice gives something up (cases it skips, data it
   can lose, time it adds), the picture shows exactly what.
3. **Credit only what this idea causes.** A benefit that comes from something used alongside it (the tool it runs in,
   a setting it happens to share) is not its benefit, and a problem it does not fix is not listed as one it solves.
4. **Cut the volume, never the why.** The counts and word limits elsewhere in this file are ceilings, never targets,
   and cutting toward them removes only extra examples, deep dives and quizzes. Add one only when it teaches something
   the picture does not. The why is never cut to save words: the causal prose (*because*, *which causes*, *otherwise*),
   the naive pitfall and the core insight stay in every lesson. If they will not fit in `explain`'s paragraphs, split
   the lesson instead. A lesson can be just its why and one clear picture.
5. **Walk through a worked example.** Explain how it works by working an example step by step: start with the
   smallest version the reader can check by hand, show the actual values at each step, check the result on a few
   concrete cases, then scale up to the real case.
6. **Make the example exercise the rule.** The example hits the case the rule exists for: the tie for a tie-breaker,
   the boundary for a limit, the failure for a guard. "The narrowest matching route wins" needs a path that two routes
   both match. With `/users/*` listed before `/users/42`, the path `/users/42` fits both, and `/users/42` wins although
   it comes second. A path that only one route fits shows a match, not the rule. Test: would a reader holding the
   likely wrong rule (here, "the first listed route wins") predict a different ending? If not, pick another example.

## Scope every claim

A line can hold in production but not in dev, describe a proposal rather than today's code, or hold except for work
cut off half-way. The reader can't tell which unless the page says so.

1. **Name the variants a line is true for.** Before writing, list everything that can change a fact here: environment
   (local, dev, staging, production), platform or OS, version (of the code, a dependency, the runtime or browser), a
   config flag or setting, a vendor default versus a value set in code, and size or scale. Say once on the page what a
   line means when it names no variant ("a line that names no environment means production", or "a line that names no
   platform holds on all of them"). Every line, example, diagram and quiz that is true in only some variants names
   them, and shows the setting that picks the variant: "Nightly backups run in production, where `backups: true`. Dev
   sets it to `false`, so a restore drill in dev finds nothing." Label only where the variants differ, since a label
   on every line hides the ones that matter.
2. **Say what runs today before what you propose.** A recommendation first says what happens today, then the change.
   The change is tagged "not built" wherever it appears: prose, tables, examples, diagrams and the chat. Say once what
   a line with no tag means (on an explanation, what runs today). A table of changes gets a Today column ("Today: the
   import stops at the first bad row" beside "Not built: skip bad rows and list them at the end"). On an explanation
   page a `choice` has no `today` chart, so write what happens today into its `question`. Then check each verb for a
   second meaning. "Add", "would", "switch on" and "keep" can make a built thing sound like a to-do ("add a retry"
   about a CLI that already retries), and the present tense can make a proposal sound built. Name who or what does
   each action, and say plainly whether it already runs.
3. **Word a claim only as strong as its evidence.** Walk every guarantee ("nothing is lost", "always", "never",
   "every") through the moment it is most likely to break, from the user's side: a request that arrives while a
   setting is changing, a file half written when the CLI is killed, a save caught mid-failure. Then state its limit in
   the same sentence. "The editor never loses your text" becomes "Text is safe once the draft saves, every 2 s, but
   what you typed after the last save is lost if the tab crashes."
4. **Keep the scoping words when you shorten.** A gist, a caption, a table cell or a quiz that condenses a longer
   source keeps the words that scope each fact: who does it, when, in which variant, and, for a number, whether it is
   fixed or comes from a formula. "One worker per two CPUs, at least 2" never shrinks to "2 workers": that is the
   number on a 4-CPU laptop, and a 16-CPU build machine runs 8. State the formula, then one machine's value as its
   example.

## Depth without walls of text

**Do not confuse scannability with terseness — and do not confuse plain English with high-level hand-waving.** Dropping
causal connectives, skipping *why* a rule exists, or summarizing *"service A talks to database B securely"* without
showing the actual routes, permissions, config entries, and handshake steps leaves readers with an illusion of
understanding that collapses the moment they try to build, configure, or debug the system themselves.

Achieve **both** scannability and real engineering mastery through seven habits:

1. **Write crisp, one-pass causal prose (`explain`)**: explain the mental model in 1 to 2 tight, focused paragraphs per
   lesson (up to 4 max, ≤ 140 words each) using plain, everyday English, active voice, concrete verbs, and given→new
   sentence flow so every line clicks on the first read. Define any technical term right in place the first time it
   appears. Lead with what the naive approach would do, the exact concrete case where it breaks, and the *one* simple
   core insight behind the real mechanism, connecting every step with explicit causal language (*"because …"*,
   *"which causes …"*, *"otherwise …"*).
2. **Enforce the "No Magic Arrows" rule**: never draw an arrow or claim *"A calls B"*, *"X isolates Y"*, or *"Z deploys
   to W"* without explaining **every concrete piece of plumbing that makes that hop legally and physically work**:
   - **Discovery / routing**: how A resolves B's address and which route table, proxy, gateway, or dispatch rule carries
     the call (and why return traffic gets back).
   - **Both sides of authorization & trust**: what lets A initiate the call (egress rule, role/token, signing, header,
     origin check) **and** what makes B accept it (ingress rule, trust policy, claim validation, secret check), plus
     whether return traffic is stateful or requires explicit reverse rules.
   - **Prerequisite side-calls & protocol contracts**: any hidden hop that must succeed *before* the main arrow fires
     (e.g., DNS lookup, credential/secret fetch, TLS/SNI/Host rewrite, lock acquisition), and the exact symptom when any
     one piece is missing.
3. **Teach concrete wiring, not just architectural commentary**: avoid "architecture-review syndrome" (spending an
   entire page debating *why we chose X over Y* while glossing over *how X is actually configured*). Show the concrete
   rule matrices, exact config fields, chained timeout/retry invariants (`A < B < C`), and exact wire/data values with
   `file:line` citations — using plain words to explain *why* each line is set that way.
4. **Cover lifecycle & zero-to-live order, not only steady state**: whenever a system has non-trivial setup, bootstrap
   ordering, circular dependencies, migrations, out-of-band manual steps, or irreversible teardown flags, dedicate a
   lesson or explicit walkthrough to how it starts from zero, hands off to steady-state automation, and avoids
   chicken-and-egg crashes.
5. **Explain both directions of every knob (`decides`)**: for every threshold, timeout, limit, flag, or weight, state not
   only what it names, but what shifts downstream if you raise/enable it vs. lower/disable it (up to 50 words per cell).
6. **Use collapsible `deep` panels for exhaustive internals and real code/config**: put focused, annotated real
   `code`/config excerpts (with exact `file:line`), rule/permission tables, CLI runbooks, or derivations inside `deep`
   ("Go deeper") panels so readers who want full builder-level depth get it in one click without burying the main
   walkthrough.
7. **Deep, not bloated — give each block one distinct job**: depth comes from concrete mechanisms and exact values,
   *never* from repeating the same explanation five times across `gist`, `explain`, `frames`, `examples`, and `deep`.
   When a lesson already has a rich `diagram`, keep `frames` to **2–4** focused state-change moments, `examples` to
   **2–3** crisp contrasting cases, and `deep` to **1** focused code/config panel (2 only if genuinely distinct — avoid
   pasting 100-line boilerplate files unless requested). Aim for a tight ~10–20 minute read, unless the page is
   verbose (Verbose: no caps).

## Verbose: no caps

A skill runs verbose when its own steps say so: `verbose-explain` runs every step of `explain` verbose. A verbose run
follows every rule in this file and every step of its skill, with one change: nothing limits length or count. Every
cap here and in the skill's steps lifts: the words in a gist, caption, note, quiz `why` or `decides` cell; the
paragraphs in `explain`; the frames, notes, examples and `deep` panels in a lesson; the nodes, edges, groups and depth
of a diagram; the lessons on a page; and the ~10–20 minute read. Every `page.mjs` command runs with `--verbose`: each
drawing, each redraw, and each writer's `--only` check. It checks every rule but the caps. Each writer's brief says the
page is verbose.

The caps are what keep a standard lesson short. Without them the topic sets the length, and the reader should come away
able to build, run and debug the system themselves. So nothing is cut to fit: the wiring of every arrow, back to where
its data first comes from; how the system starts from zero; every contrasting, boundary and missing-piece case; as many
`deep` panels as there are distinct things to show; and as many lessons as the topic holds, each still one concept.
What lifting the caps never allows: a block that repeats another, a sentence that teaches nothing, or complexity the
mechanism doesn't have. Length comes from more mechanism, never from more words about the same mechanism.

## Sequential lessons

Both `explain` (`Lessons, in order`, using `lesson` blocks) and `plan-flows` (`What will happen, in order`, using
`step` blocks) teach through the same layered, sequential rhythm:

1. **Whole + Impact Map first**: state the problem, goal and scope in plain words, followed by an interactive
   `diagram` (and/or a high-level `chart`) showing how the pieces connect and what impacts what.
2. **Teach lesson by lesson (1 → N)**: each lesson builds understanding in layers:
   - `gist`: 2–3 clear sentences framing problem → mechanism → payoff (up to 90 words).
   - `explain`: 1–3 high-cohesion paragraphs explaining the mental model, naive pitfall, causal chain, and invariants.
   - `diagram`: interactive causal/impact/dependency diagram whenever knobs, state, callers, or parts affect downstream
     behavior.
   - `frames` and/or `chart`: step-by-step concrete state trace (`frames`) and/or branching decision tree (`chart`).
     **You may combine `diagram`, `frames`, and `chart` in the same lesson** — never sacrifice a diagram to keep frames
     or vice versa.
   - `examples`: 2–4 contrasting and varied concrete examples (`typical`, `contrast`, `edge`, `counter`) showing how
     changing inputs or conditions changes the trace and outcome.
   - `decides` & `breaks` (plus optional `more` and `cases`): key levers with directional impact, failure modes with
     concrete triggers and symptoms, and before/after cases where helpful.
   - `deep`: collapsible "Go deeper" panels with real annotated `code`, derivations, or edge-case tables.
   - `quiz`: required inline understanding check right at the end.
3. **Decide after understanding**: on an explanation, any `choice` for the person comes **after** `Lessons, in order`
   so they never decide blind. On a plan, a `choice` sits inside the step it belongs to, right after that step's
   walkthrough teaches what it turns on.

`page.mjs` automatically renders any sequence of 2 or more items in **Guided mode** (one lesson at a time, with a
sticky top progress strip `1 → 2 → 3 …`, live quiz checkmarks, Previous/Next buttons, and a one-click **All lessons /
All steps** toggle for scanning everything at once).

## Diagrams: showing where pieces sit and what impacts what

Diagrams are not optional decoration — they are the fastest way for a human to see **where each component sits inside
its boundaries**, **which components interact**, and **what impacts what** (including failure paths and traps) without
reconstructing spatial graphs in working memory. **Do not rely on tables alone** whenever spatial placement,
containment boundaries, traffic/data flows, or failure traps are involved: a table lists properties, while a diagram
shows where pieces live and how an action ripples through them. It is completely fine — and encouraged — to include
**multiple diagrams across a page** whenever they make the system clearer.

- **Use declarative `diagram` blocks liberally** ([blocks.md](../page/blocks.md), `diagram`):
  - **System & spatial boundary map up front** (under `In short` / `What I'm asking` or `The whole thing`): whenever a
    system spans deployment boundaries, network/security tiers, nested containers, or multiple services, draw an
    interactive `diagram` using **nested `groups`** (`parent` + `tone`, up to 3 levels deep) so the reader immediately
    sees *where* every construct sits, *why* it sits in that zone, and *which boundaries* calls cross.
  - **Focused causal & impact diagrams inside lessons/steps**: draw a `diagram` whenever inputs, knobs/limits, caches,
    queues, locks, or branches influence downstream outcomes or form feedback loops.
  - **Visual diagrams on traps, bugs, and failure modes too**: when explaining a pitfall, outage, or before-vs-after
    fix, **draw the trap itself** — put the broken path in a `"bad"` zone/edges alongside the fixed path in an `"ok"`
    zone/edges (in a `diagram`, or as a focused SVG in a `frame` / `example`) so the reader literally *sees* where the
    bad request slips through, hangs, leaks, or gets blocked.
- **Make every node and edge carry real causal meaning (no magic arrows)**:
  - Give nodes concrete `detail` values, thresholds, rules, or `file:line` locations (never vague boxes like
    `"Processor"` or `"Network"`).
  - Tag node `kind` (`input`, `knob`, `process`, `decision`, `store`, `outcome`, `risk`), zone `tone` (`accent`, `ok`,
    `bad`, `note`), and edge `impact` (`controls`, `triggers`, `ok`, `bad`, `flow`, `loop`) with explicit directional
    edge `label`s naming the **actual gate, route, permission, header, or trigger** (e.g., `"egress + ingress :5432"`,
    `"> 30 s triggers timeout"`, `"invalidates rows"`, `"blocks until lock releases"` — never a vague `"connects to"`
    or `"calls"`).
  - Whenever an edge crosses a security, network, process, or trust boundary, ensure the lesson's prose/cards also
    unpack *both* sides of that edge plus any prerequisite side-call needed before it fires.
  - On plans and change explanations, mark new (`"+"`), changed (`"~"`), and removed (`"-"`) nodes so blast radius
    stands out immediately.
  - Wire **all** real causal edges, including shared stores and feedback/retry loops — `page.mjs` lets the reader hover
    or click any node to highlight every transitive upstream cause and downstream impact, and expand any diagram
    full-width.
- **Match each visual tool to the right job** (and avoid pasting a redundant full table right under a diagram that
  already shows the exact same rows — use `explain` prose, frame `notes`, or `deep` panels for extra detail instead):
  - **`diagram`** (preferred for any node-and-edge graph): spatial boundary architectures (`groups`), causal/impact maps,
    dependency graphs, feedback loops, and broken-vs-fixed trap paths — zero hand-coded coordinates, zero text clipping,
    built-in click-to-trace interactivity.
  - **Custom inline `<svg>` in `shows`**: when geometry carries quantitative or positional meaning that a graph cannot —
    proportional capacity/bottleneck bar charts, aligned timeout/latency timelines, memory/byte layouts, or UI
    wireframes. Keep SVG text crisp (`≥ 11px` body, `≥ 10px` mono, generous box padding, `<defs><marker id="...">`
    arrowheads); `page.mjs` automatically lays out `<svg>` frames at full card width with one-click Expand.
  - **`chart`**: branching top-to-bottom control-flow decisions and side-by-side `today` vs. `after` execution cases.
  - **HTML `table` / cards in `shows`**: concrete payloads, config diffs, status rows, and step-by-step math bridges.

## Multiple examples and contrasting cases

One happy-path example is never enough to build a reliable mental model: readers overfit to accidental details of that
single input and cannot tell where the rule actually changes behavior.

- **Primary worked example (`frames`)**: pick one rich, realistic case taken from the code, a test, or real data, and
  trace it frame by frame through the main walkthrough so the reader watches real state transform step by step.
  - Draw it as a person would see it (`shows` in HTML or SVG).
  - Cite where it comes from in `from` when taken from a fixture, test or recorded run; leave `from` out when drawn
    specifically for the page (the card then notes "Drawn for this page").
  - Reuse shared pictures under top-level `pictures` via `{ "use": "<name>" }`, never copy-pasting the same HTML.
- **Contrasting and varied examples (`examples`)**: on every core lesson (and any non-trivial plan step), include
  **2 to 4 concrete `examples`** (unless `cases` already contrasts multiple distinct scenarios):
  - **`typical`**: a clean normal run with concrete input values, intermediate trace values, and outcome.
  - **`contrast`**: a minimal-pair variation — change *one* input or state from the typical example so the reader sees
    the exact condition that sends execution down a different branch.
  - **`edge`**: a boundary or threshold case (e.g., `29 s` vs `31 s`, empty input, max size, concurrent run, stale
    version) showing the exact point where behavior flips or hits its ceiling.
  - **`counter`**: a failure mode, naive-approach pitfall, or **"missing one wiring piece" ablation** (e.g., ingress
    configured while egress is forgotten, stale header, missing bootstrap step) showing the exact concrete failure
    symptom and *why* that missing link breaks the chain.
- Every example states concrete `input`, numbered `trace` steps with actual intermediate values, concrete `outcome`,
  and an explicit `takeaway` explaining **what this contrast proves**.

## Standalone cards

Each `frames` walkthrough traces the worked example through **2 to 8 standalone frames** (split a lesson if it needs
more). Every card (each `frame`, `example`, `diagram`, and `quiz`) must pass the **Standalone card test**:

- **Show real state, not abstract prose**: draw concrete inputs, transformations, or outputs as HTML or SVG (`shows`,
  [blocks.md](../page/blocks.md)) — actual rows, UI cards, labeled payloads, timelines, or focused SVG diagrams. A
  picture that merely repeats its caption in a box fails the test.
- **Zero unstated leaps**: whenever a card converts, calculates, decodes, or compares values (base conversion, unit or
  coordinate math, threshold comparison, status transition), show the exact bridge right inside that card (e.g.
  `hex 11 = 17`, `792 − 704 = 88`, `gap 6.1 > limit 1.8`). Never leave the reader to reverse-engineer how input became
  output.
- **State both what changed and why**: use the generous caption budget (up to **65 words**) and up to **5 `notes`**
  (up to **60 words** each) to explain both the state change *and* its causal reason, invariant, or `file:line` source —
  never compress captions into cryptic shorthand. **Checked**.
- **Zero backward or forward cross-references**: never write `"as shown in step 2"`, `"from above"`, `"still known from
  earlier"`, or `"covered later"`. Restate the exact concrete value right on the card, or reuse a shared picture via
  `{ "use": "<name>" }`.
- **Self-explanatory terms on the card**: use plain words first, and list every non-obvious term in `Names` (with its
  formal technical name in `usual`). `page.mjs` automatically renders a compact **"Terms on this card"** strip at the
  bottom of every frame, example, diagram, and quiz card that uses a `Names` term — even terms appearing inside SVG or
  HTML pictures — so readers never have to scroll down or hover to decode a card.

## Inline quizzes

Every `lesson` (on explanations) and every `step` (on plans) ends with **one inline `quiz`**.

**Design the quiz first (backward design):**

1. **Pick the point**: name the one concrete thing a reader who thoroughly understood this lesson can predict, trace,
   or diagnose — pick from the highest-leverage check for this lesson:
   - **Forward prediction**: what a person gets in a new/boundary case, which branch runs, or what downstream node is
     impacted when a knob shifts.
   - **Fault isolation ("debug this broken setup")**: given a concrete error/symptom and an exact config or state
     snapshot, pinpoint *which* missing rule, route, permission, header, timeout, or ordering step caused it (with 2
     plausible red herrings).
   - **Ablation ("what breaks — or still works — when X is absent?")**: challenge a common false assumption by pointing
     to a removed or intentionally absent rule/component and asking what actually happens and why.
   Never ask for trivial recall of a filename, symbol name, count or date.
2. **Make the quiz card standalone**: write `question` naming the person, exact values and situation, and draw the
   concrete input state in `shows` (a compact table or visual) — or `steps` only when a multi-step setup chart adds
   clarity. The reader must be able to answer without scrolling back to earlier cards.
3. **Write 3 sharp options of similar length**: 1 right answer and 2 plausible misconceptions a skimming reader would
   believe. Keep options clear; add `shows` (or `steps` with no `result` ✓/✗) to options only when visual outcomes
   differ meaningfully, and then to **all three** options alike so none stands out.
4. **Write mechanistic per-option `why` feedback (90 words or fewer each)**:
   - On each **wrong** option: pinpoint the exact value, condition, or causal link in the scenario where that
     misreading breaks, and contrast it with what actually happens. On the page, wrong clicks reveal this feedback
     right inside that option card and let the reader **try again** while tracking first-try accuracy.
   - On the **right** option: confirm the underlying causal rule and why the concrete values satisfy it.
5. **Verify coverage**: check that every single fact, threshold, formula and term needed to solve the quiz sits
   explicitly inside this lesson's visible cards (`explain`, `diagram`, `frames`/`chart`, `examples`, `decides`,
   `breaks`) — never only in a later lesson, never hidden solely inside a collapsed `deep` panel, and never unstated.

Across 2 or more quizzes on a page, vary which letter (`A`, `B`, `C`) holds the right answer. **Checked**.

## Cases

A **case** is one concrete situation charted step by step: who does what, with which values, in which state. Find them
by walking each way in (a route, a page, a CLI command, a job, a tool handler, a library's public function, a skill's
command) and testing: the usual input, empty, missing, duplicate, too large, another person's, in another state, twice
at once, stopped half-way, and an outside call that fails.

- **Keep what matters**: for a change, situations that end differently after it than today; for how something works,
  distinct execution paths or before/after comparisons where side-by-side charts clarify flow differences beyond
  `examples`.
- **Group what ends alike**: situations with the same ending are one case, its title naming them all.
- **For a change**, `today` charts how the code runs now (flaws included, unmarked) beside `after` (marking new `"+"`,
  changed `"~"` and removed `"-"` steps). **For how something works**, use `steps` with no marks.
- Write every step in plain English; put code names only in `where` (a function or repo-relative path, never a line).
- **Checked**: each case draws a picture (`shows`) on at least one step; `today` and `steps` carry no `mark`; `after`
  carries at least one `mark`.

## Charts

Each chart step holds the example's real values in plain words, with `where` on existing code steps, `result` (`"ok"` ✓
or `"bad"` ✗) on outcomes, and `note` beside the one thing to notice. Use `chart` for branching control-flow decisions
and `today` vs. `after` execution paths; use `diagram` for component/causal/impact graphs.

## Asking the person

Every decision the work rests on is either a question for the person (`choice`) or Claude's call, which they can flip.
Ask only what Claude can't decide well on their behalf:

- **A better way.** What you found (research, code, docs) gives people something clearly different from what was asked,
  or a recorded decision stands in its way.
- **A fact only they know.** A premise nothing in the code or docs can prove: production setup, intent, unseen data.
- **They could go either way.** Neither the request, code, rules, recorded decisions nor earlier answers point to one
  option, and the options change what people get.
- **A wrong call costs a lot.** It can't be undone or is costly to undo: data deleted or rewritten, something sent, a
  contract other people rely on, money, access, security. Always ask this, however sure you are.

Otherwise make it Claude's call under `Already settled` (your pick in `text`, alternatives in `alternatives`, supporting
source in `from`) so they can flip it if they disagree. A choice with only one sensible answer is not a decision: do it
and say nothing.

**A question stands on its own.** The person answers from the question and its charts alone. `question` names who does
what, with which values, in which state, and what is being decided, without undefined jargon or cross-references. Put
the recommendation first, and explain in `why` (2–4 clear sentences, with source links) why it wins and what it costs.

## Recording each decision

`Already settled` records every decision the page rests on ([blocks.md](../page/blocks.md), `settled`):

- `"said"`: what the person stated in their request or a comment, with `at` when you write it in.
- `"chose"`: a question they answered or a call they flipped, with `at` the moment their answer arrived.
- `"rule"`: what a repository file holds, with `from` naming the file and no `at`.
- `"claude"`: Claude's call, with `alternatives` and no `at` (stands once answered or approved).

Run `node <page.mjs> now` for each `at`. When an answer or flip arrives, replace that item with `"chose"` and the
picked option in `text`.

## Show the page

Draw it with `node <page.mjs> plan|explain <data file>` (`../page/page.mjs` from this folder), adding `--verbose` on a
verbose page. Fix every line-numbered error it reports until it prints its JSON summary. Show the page the way this
harness displays HTML best:

- In **Claude Code**, publish that file with the Artifact tool, the same path each time, so the page keeps its link.
- In **Codex**, show it with its visualize skill.
- In **Antigravity**, draw with `--whole --out <Artifact Directory Path>/<slug>.html` directly (byte-exact, <1 s), then
  immediately register it as a rendered artifact with **one single-line `edit_file` call** carrying `ArtifactMetadata`
  (`UserFacing: true`, `RequestFeedback: false`, and a concise `Summary`), replacing `<!doctype html>\n<html lang="en">`
  with `<!doctype html>\n<html lang="en" data-published="1">`. That natively creates/updates the artifact's metadata so
  Antigravity renders it as an interactive HTML artifact instead of raw source — in ~1 second with zero copy-paste
  errors. **Never** read back and re-emit rendered HTML chunks through `write_file`! Publish v1 immediately after
  `page.mjs` succeeds (before/alongside the cold read) so the user can start reading right away. On redraws (cold-read
  fixes or updates), re-run `page.mjs --whole --out <Artifact Directory Path>/<slug>.html` and repeat the exact same
  1-line `edit_file` with updated `ArtifactMetadata`, then link clickably to `<Artifact Directory Path>/<slug>.html`
  (never to `scratch/`). Deliver full lesson and plan pages as standalone side-pane artifacts (no `<agent-embed>`).
- Elsewhere (a terminal harness), draw with `--whole`, give the user a clickable link to the HTML file, and open/preview
  it in the browser when available.

## A fresh subagent

Start one the way this harness starts one (in Claude Code, the Agent tool with a general-purpose agent; in Antigravity,
`invoke_subagent` with a read-only research agent). Give it only its brief, with nothing from this chat, so it reads
cold like someone who didn't write the work.

## One subagent writes each lesson or step

Only where a skill's steps call for it. A page's data is a page file and one file per lesson or step. The page file,
`<page>.json`, names each in order by its path from the page file's folder: `{ "lesson": "<page>/lessons/01.json" }`
on an explanation, `{ "step": "<page>/steps/01.json" }` on a plan, each inside the folder named after the page file
([blocks.md](../page/blocks.md), The file). Each lesson's or step's file is written by its own fresh subagent, never by
the skill. One writer working through every lesson leaves gaps: later lessons thinned to get them done, facts gathered
but never put on a card, quizzes resting on a fact only the writer's notes hold. A writer with one file gives it its
whole attention, and no writer touches another's file. The skill does everything else as it did: the research, reading
the code, proving premises, planning the sequence, the page file, drawing, the fact check and the cold read.

1. **Write the page file first**, naming every lesson's or step's file in order, so each writer can check its own file
   in place before the others exist.
2. **Write one brief per file** to `<page>/briefs/NN.md`. The writer sees nothing of this chat, so the brief holds
   everything its file needs: the reader and what they must be able to do afterwards; every title in order with this one
   marked, with a line on what each earlier one teaches (this one may build on it, but each card still passes the
   Standalone card test) and what each later one owns (so this one leaves it there); the one mental model this one
   builds; its quiz's kind (forward prediction, fault isolation or ablation) and answer letter, chosen so letters vary
   across the page; every proved fact it rests on, each with its `file:line` or primary source and the line itself
   quoted; whether the page is verbose; the worked example's values and its contrasting, boundary and missing-piece
   cases; the wiring of every boundary hop it draws; the variants and the setting that picks each; each premise not
   proved, marked so; where those facts came from (files, tests, docs, research notes) so the writer can read further;
   the terms `Names` already defines, to use word for word; and the `pictures` it may `use`. A fact left out of the
   brief is a fact the file can't teach.
3. **Start every writer in one message**, so all run at once: one fresh subagent per file (by A fresh subagent), on
   your own model, never a faster one, since the writing is the work. Give each this brief, with the paths filled in:

   > You write one lesson or step of a page, and nothing else. Read `<this file>` in full, `<premises.md>`, `<the
   > skill's SKILL.md>` for what a lesson or step holds, and `<blocks.md>` (and `<plan-format.md>` for a step). Then
   > read your brief, `<brief>`, and the sources it names. Where a fact you need is missing, read further and prove it
   > by premises.md before you write it; mark plainly any premise you cannot prove. Design the quiz first, with the kind
   > and answer letter the brief gives, then write the full layered depth so every fact the quiz needs sits in visible
   > content. Write the lesson or step as one JSON object, its keys at the top level, to `<its file>`, and no other
   > file. Check it with `node <page.mjs> <explain|plan> <page file> --only <its file>`, adding `--verbose` on a verbose
   > page, and fix every failure it names until it passes. Reply with: each term you used that the brief's names
   > don't hold, with a one-line plain definition; each fact you added beyond the brief, with its source; each premise
   > you could not prove; and anything you found that contradicts the brief.

4. **Then finish the page.** Settle each contradiction or unproved premise a writer reports against the source yourself.
   Add the writers' new terms to `Names`, one entry per term, worded once. Draw the page. Fix what spans files yourself:
   a term defined two ways, two lessons or steps teaching the same thing, answer letters that don't vary, a failure that
   names the page file.

Every later change to a lesson or step goes in its own file: the fact check's, the cold read's, a person's answer or
comment, a plan change. Make small fixes yourself (a wrong fact, a term, a word that points at nothing). A lesson or
step that is too shallow, lacks a case, example or diagram, or has a quiz resting on a fact it never teaches goes back
to a fresh writer with its brief and the list of gaps, never to a rewrite of your own.

## Read it cold

Only where a skill's steps call for it. Once the page is shown, start one fresh subagent (on a faster model if the
harness lets you choose) with the page file's path and this brief. Fill `<questions>` with every question the person
has asked; for each thing the person misread, the question that would catch it ("Is the nightly backup built
today?"); and for each lesson or step, one question the page must let a reader answer ("Which route handles
`/users/42`?"). Write them as plain questions that say nothing of who asked or why, so the read stays cold.

> You have never seen this project or this conversation. Read `<path>` and each lesson's or step's file it
> names, in its order. List, under ten headings:
> 1. "Not standalone": any card (`frame`, `example`, `diagram`, or `quiz`) with an unstated math/logic/encoding leap, a
>    backward or forward reference ("from step 2", "as above"), a missing value, or an unexplained term not in `Names`.
> 2. "Too shallow": any lesson or step that is overly terse, lists rules to memorize without giving the plain intuition
>    or core insight that makes them click, talks *about* architectural trade-offs while glossing over concrete
>    implementation/wiring/setup mechanics, contains **"magic arrows"** (draws or claims A connects to / secures /
>    deploys B without explaining the concrete routes, both-sided permissions/rules, protocol contracts, or prerequisite
>    hops that make it work), omits lifecycle/bootstrap order where setup order matters, states *what* happens without
>    explaining *why* (missing causal mechanism or naive pitfall), omits a contrasting/boundary/ablation example where
>    behavior flips or fails, leaves component boundaries, architecture interactions, parameter impacts, or failure traps
>    purely in tables/prose instead of a `diagram` (using nested `groups` when containment matters) or visual SVG, or
>    packs jargon into a caption without unfolding it. Ask of every lesson: *"Could you rebuild each rule in this
>    lesson from its core insight, and say what fails without it?"* List each rule where the answer is no.
> 3. "Can't follow": any sentence or paragraph that takes two reads to decode (stacked abstract nouns, passive/textbook
>    phrasing, abrupt topic jumps lacking a given→new bridge, or technical jargon used without an immediate plain-English
>    definition), any claim that contradicts another part, or any quiz whose answer requires a fact not explicitly taught
>    in that lesson's visible content (never rely solely on a collapsed `deep` panel to answer a quiz).
> 4. "Points at nothing": any *it*, *they*, *this*, *that* or *the X* whose thing was not named before it.
> 5. "Built or proposed": any line, table row, example or diagram node you can't mark from the page alone as running
>    today or as a proposal, and any verb ("add", "would", "switch on", "keep") that could mean either "already runs"
>    or "still to do".
> 6. "True only in some variants": any line, example, diagram or quiz whose environment, platform, version, setting
>    or size you would have to guess, and whether the page says what a line means when it names none.
> 7. "Overclaims": any "always", "never", "every" or "nothing is lost" with no stated limit. For each, name the moment
>    it is most likely to break (a request in flight, a file half written when the process dies) and say whether the
>    page says what happens then.
> 8. "Not answered": first answer each question below from the page alone, quoting the words you used. Then list here
>    each one the page doesn't settle, so that you couldn't answer or had to guess: `<questions>`
> 9. "Before deciding": any question you would have to ask before deciding or acting, neither answered nor listed under
>    Still open.
> 10. "Said twice": any paragraph, frame, example or deep panel that repeats what another block already says, or adds
>     detail that teaches nothing new.
> Quote the exact words each item is about, and mark an item "changes the decision" when its answer could change what
> you would decide or do. Always answer the questions. Reply "Clear" when all ten headings are empty.

The cold reader never sees the source, so it checks only that the page is clear, says where each line holds, and
agrees with itself. Whether each claim is true is checked in a separate pass against the source, by
[premises.md](premises.md)'s Check after writing. Compare its answers to the questions with the source too: an answer
the page led it to get wrong is a gap like any listed one.

Fix what is wrong: unstated leaps, cross-references, missing `Names` entries, shallow or terse passages missing causal
bridges, rules the reader can't rebuild from their core insight, missing contrasting examples or impact diagrams, quiz
coverage gaps, words that point at nothing, proposals not marked as such, lines true in only some variants that don't
say which, overclaims, questions the page doesn't answer, false/contradictory claims, and items marked "changes the
decision". Cut what was said twice, never the causal prose, naive pitfall or core insight. Check every fact a fix adds
against its source the same way. Redraw and show the page at the same link, saying in one line what changed. One
round is enough.

## After an answer or a comment

Write in everything the person's message brings, each change in the file it belongs in (a lesson's or step's own file,
or the page file), then sweep the whole page (title, overview, diagrams, lessons/steps, explain prose, frames, examples,
cases, deep dives, quizzes, choices, Already settled, Names) so no card or quiz still describes the replaced behavior.
Redraw once.

**Fix the kind, not only the instance.** When the person flags one error, name its kind, sweep the whole page and the
chat for that kind before replying, and say what was swept. Suppose the person asks what *it* is in "the parser drops
it when the header is missing". The kind is a word that points at nothing named, so check every *it*, *they*, *this*,
*that* and *the X*, and reply "That error has a kind, words that point at nothing named: I checked the page and the
chat and fixed 3 more." When a chat answer corrects something a page says, fix the page in the same turn.

## Before reading the code

A skill that reads code first checks that this session can run commands and has `git` and `node` (and for a plan, a git
repository in the working directory). If missing, say so plainly and stop.
