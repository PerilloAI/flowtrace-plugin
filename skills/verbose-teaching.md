# Verbose Teaching

The comprehensive, limit-free teaching rules `verbose-explain` (and any future `verbose-*` skill) reads in full before
step 1. Unlike [teaching.md](teaching.md), which keeps standard explanations tightly capped for a quick ~10–20 minute
read, this file removes artificial length, paragraph, frame, diagram, and lesson limits (`page.mjs --verbose`) so the
reader builds **complete predictive mastery** and understands **serious competing alternatives and trade-offs** — while
strictly forbidding filler, padding, or artificial complexity.

Parts: The reader · Show how it works · Comprehensive, never padded · Trade-offs and alternatives · Sequential lessons ·
Diagrams: showing where pieces sit and what impacts what · Multiple examples and contrasting cases · Standalone cards ·
Inline quizzes · Cases · Charts · Asking the person · Recording each decision · Show the page · A fresh subagent · Read
it cold · After an answer or a comment · Before reading the code

## The reader

Write in **plain, simple English** for someone who knows software but has never read this code, this branch, or this
conversation — written so clearly that they can read a lesson **once** and walk away thinking *"oh, now I really get
it."* Real technical terms and jargon are completely fine **as long as you explain the idea in plain words first and
define the term right beside it** (and list it in `Names`). And **never confuse simple English with staying
high-level**: plain wording removes reading friction; it *never* excuses skipping concrete wiring, rules, derivations,
or trade-offs. Your job is to **build a complete, builder-grade predictive mental model** — deep enough that the reader
can trace new inputs by hand, see what impacts what when something changes, evaluate competing designs against concrete
thresholds, wire or stand the system up from scratch, and debug it when a rule, hop, or dependency breaks.

People build complete mastery — and get that unmistakable *"I really get it now"* click — when:

- **Every sentence clicks on the first read (plain English + defined jargon + core insight)**:
  - **Concept first, jargon second**: explain what something *does* in everyday words right beside its technical name
    (e.g., *"a sequential crash-recovery diary — called a write-ahead log (WAL)"*), add it to `Names`, and never stack
    two or three unfamiliar terms in one sentence.
  - **Short, direct, concrete sentences**: one idea per sentence, active voice, concrete actors and verbs — never dense
    noun piles or textbook prose that forces a second read. Open each sentence from what the reader already holds from
    the previous sentence (**given → new**) so their eyes glide straight through.
  - **Intuition and the core insight before formal details**: show the naive approach breaking concretely, state the
    *one* simple underlying insight that makes the fix obvious, and tie every rule and trade-off back to that insight —
    so messy details feel inevitable instead of feeling like trivia to memorize.

- **The whole and its impact map come before the parts**: plain framing stating what this is, why it matters, the core
  engineering tension/trade-off, and what the reader will master or decide — paired with an interactive **`diagram`** of
  the moving parts and what impacts what before lesson 1.
- **Explanations go all the way to the metal — never executive summaries or "magic arrows"**: never stop at high-level
  commentary (*"we chose X over Y"* or *"A calls B over TLS"*) while glossing over the concrete wiring underneath. Spell
  out **why** the design exists (what breaks with the naive approach), **how** every mechanism works step by step,
  **every gate that makes each connection actually work** (routing/discovery, both sides of access control or auth,
  statefulness/return path, headers/protocols, prerequisite side-calls), and the **invariants** that must hold.
- **Serious alternatives and trade-offs are taught explicitly**: never present a design as "simply how it works." Name
  the real competing options, how each works mechanically, the exact conditions/thresholds where each wins, hidden
  second-order costs, and migration or reversibility constraints.
- **Diagrams make cause, boundaries, and blast radius visible**: show containment zones, inputs, knobs/limits,
  components, data stores, feedback loops, and downstream outcomes as interactive `diagram` blocks so the reader can
  trace upstream causes and downstream impacts directly instead of reconstructing graphs from prose.
- **Lifecycle, concurrency, and failure recovery are taught alongside steady state**: do not explain only how requests
  flow once everything is running — also teach **how it comes alive from zero** (prerequisites, bootstrap order,
  circular-dependency breaks, out-of-band secrets/approvals, config/ownership handoffs), concurrency/race hazards,
  failure diagnosis, rollback/teardown traps, and **honest unsolved limits**.
- **Complete contrasting examples teach the real boundaries and failure modes**: follow concrete worked examples through
  the primary walkthrough, AND pair them with contrasting `examples` (typical, minimal-pair contrast, boundary/threshold
  flips, **"remove/miss one wiring piece"** ablations, and failure/recovery runs) covering every meaningful branch.
- **Lessons run in strict sequential order**: as many focused, single-concept lessons (`1 → N`) as genuine mastery
  needs, each building strictly on earlier lessons and never relying on a later one.
- **Every card stands on its own**: all concrete values, calculation bridges, causal rules and term definitions needed
  to understand a card sit right inside that card — no scrolling back, no hunting for hidden math, no guessing jargon.
- **Depth is layered with progressive disclosure**: every lesson pairs a scannable `gist` with full causal prose
  (`explain`), visual walkthroughs (`diagram`, `frames`, `chart`), contrasting `examples`, explicit trade-off matrices
  and levers (`more`, `decides`, `breaks`), and collapsible **"Go deeper"** panels (`deep`) holding exact annotated
  `code`/config excerpts, rule matrices, derivations, and operational runbooks.
- **Every lesson ends with a check**: one standalone inline `quiz` testing forward prediction, **fault isolation
  ("debug this broken setup")**, **ablation ("what breaks — or still works — when X is missing?")**, or **trade-off
  judgment ("under these constraints, which option holds up and why do the alternatives fail?")**, with thorough
  mechanistic feedback per option and retry until right.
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
4. **Cut the volume, never the why.** Verbose lifts the ceilings; it never sets quotas. Add an example, a deep dive or
   a quiz only when it teaches something the pictures do not, and when trimming, trim only those extras. The why is
   never cut to save words: the causal prose (*because*, *which causes*, *otherwise*), the naive pitfall and the core
   insight stay in every lesson. A lesson can be just its why and one clear picture.
5. **Walk through a worked example.** Explain how it works by working an example step by step: start with the
   smallest version the reader can check by hand, show the actual values at each step, check the result on a few
   concrete cases, then scale up to the real case.

## Comprehensive, never padded

**"Verbose" never means deliberately over-complicating, adding filler, or repeating yourself.** Removing word,
paragraph, frame, diagram, and lesson limits exists for one reason: so you never have to truncate real wiring, drop edge
cases, or hand-wave trade-offs just to fit an arbitrary cap.

Apply the **Earned Complexity & Length Test** to every paragraph, diagram, frame, example, table, and lesson:

- **Keep and expand** whenever extra detail unlocks real mastery:
  1. **Effortless one-pass causal prose (`explain`)**: take as many focused paragraphs as the mechanism genuinely
     warrants — written in plain, simple English that clicks on the first read. Use short, direct active-voice
     sentences (concrete actors doing concrete actions, never stacked abstract noun piles like *"cross-layer
     backpressure propagation"* when you can say *"when the downstream worker falls behind, the queue fills up and
     forces callers to wait"*), keep a smooth **given → new** bridge from sentence to sentence, and define every
     technical term in plain words the moment it appears. Unfold naive baseline → exact concrete failure → the *one*
     simple core insight → concrete mechanism and invariants → why this approach over alternatives, with explicit causal
     connectives (*"because …"*, *"which causes …"*, *"otherwise …"*) throughout. Removing length limits should make the
     explanation *easier* to read in one pass, never heavier or more academic.
  2. **The "No Magic Arrows" rule**: never draw an arrow or claim *"A calls B"*, *"X isolates Y"*, or *"Z deploys to
     W"* without explaining **every concrete piece of plumbing that makes that hop legally and physically work**:
     - **Discovery / routing**: how A resolves B's address and which route table, proxy, gateway, or dispatch rule
       carries the call (and why return traffic gets back).
     - **Both sides of authorization & trust**: what lets A initiate the call (egress rule, role/token, signing, header,
       origin check) **and** what makes B accept it (ingress rule, trust policy, claim validation, secret check), plus
       whether return traffic is stateful or requires explicit reverse rules.
     - **Prerequisite side-calls & protocol contracts**: any hidden hop that must succeed *before* the main arrow fires
       (e.g., DNS lookup, credential/secret fetch, TLS/SNI/Host rewrite, lock acquisition), and the exact symptom when
       any one piece is missing.
  3. **Concrete wiring, not just commentary**: show the actual rule matrices, exact config fields, chained
     timeout/retry invariants (`A < B < C`), and exact wire/data values with `file:line` or primary-doc citations —
     using plain words to explain *why* each line is set that way.
  4. **Lifecycle, concurrency, failure playbooks & open limits**: cover zero-to-live bootstrap order, circular-
     dependency breaks, concurrency/ordering races, backpressure/retry storms, exact observability/debugging signals,
     irreversible teardown traps, and honest unsolved limitations where current designs remain brittle.
  5. **Both directions of every knob (`decides`)**: for every threshold, timeout, limit, flag, or weight, explain what
     improves and what degrades when you raise/enable it vs. lower/disable it, with concrete numbers.
  6. **Collapsible `deep` panels for exhaustive builder-level reference**: include as many genuinely distinct **"Go
     deeper"** panels as serve real mastery (annotated real `code`/config excerpts with `file:line`, full rule/protocol
     matrices, derivations, CLI debugging runbooks, extended trade-off analyses) — while keeping **every fact needed for
     a lesson's `quiz`** visible outside collapsed `deep` panels.
- **Cut or tighten immediately** whenever text fails the test:
  - **Give each block one distinct job**: never repeat the same explanation across `gist`, `explain`, `frames`,
    `examples`, and `deep`.
  - **Never invent artificial complexity**: if a mechanism is genuinely simple, explain it cleanly and move on.
  - **Never pad prose to look thorough**: dense mechanistic precision beats bloated paragraphs every time.

## Trade-offs and alternatives

Whenever teaching a non-trivial architecture, algorithm, protocol, data structure, library, or operational pattern, teach
the **full decision landscape** rather than presenting only one design as inevitable:

1. **The forcing problem**: state the specific workload, constraint, or failure mode that breaks the naive baseline —
   backed by a concrete broken example.
2. **Serious competing alternatives (2–4 real options)**: compare genuine engineering alternatives, never strawmen.
   Explain *how* each alternative works mechanically, not just its label.
3. **Concrete trade-off axes**: compare options across the axes that actually govern this domain (e.g.,
   correctness/consistency guarantees, latency/throughput, implementation and operational complexity, failure blast
   radius, debuggability/observability, cost/resource footprint, and lock-in/reversibility).
4. **Crossover thresholds ("When X beats Y")**: name the exact scale, workload shape, team constraint, or invariant
   where the winning choice flips from one option to another.
5. **Hidden second-order costs & migration path**: explain what breaks *later* once you pick this option (subtle edge
   cases, coordination tax, failure amplification, upgrade/migration friction) and what mitigates or detects it.

Surface trade-offs directly inside the learning flow:

- Include an explicit **Alternatives & Trade-offs `table`** (under `more` when central to the lesson, or `deep` for
  extended reference) with columns such as `Option` · `Mechanism` · `When it wins` · `Key costs & failure modes` ·
  `Migration / reversibility`.
- Populate `decides` with both directions of every tunable lever and `breaks` with the exact first failure threshold.
- Use **trade-off judgment** in inline `quiz`zes alongside forward prediction, fault isolation, and ablation.

## Sequential lessons

Teach through a clean, unbounded sequential rhythm (`Lessons, in order`, using `lesson` blocks) — **decomposing complex
systems into as many focused, single-concept lessons (`1 → N`) as mastery genuinely needs**, rather than squashing
distinct subsystems into one cramped lesson:

1. **Whole + Impact Map first**: state the problem, goal, core trade-off tension, and scope in plain words, followed by
   an interactive `diagram` (and/or a high-level `chart`) showing how the pieces connect and what impacts what.
2. **Teach lesson by lesson (1 → N)**: each lesson owns **one coherent mental model** and builds understanding in
   layers:
   - `gist`: crisp, scannable framing of problem → mechanism → payoff (uncapped under `--verbose`, still concise enough
     to orient the reader immediately).
   - `explain`: full high-cohesion causal prose — as many focused paragraphs as the mechanism genuinely warrants.
   - `diagram`: interactive causal/impact/dependency/boundary diagram whenever knobs, state, callers, boundaries, or
     failure traps interact.
   - `frames` and/or `chart`: step-by-step concrete state trace (`frames`, ≥ 2 cards with no upper cap) and/or branching
     decision tree (`chart`). **Combine `diagram`, `frames`, and `chart` freely** whenever each adds distinct clarity.
   - `examples`: complete set of contrasting and varied concrete examples (`typical`, `contrast`, `edge`, `counter`)
     covering every meaningful branch, threshold flip, and missing-piece ablation.
   - `decides`, `breaks`, `more` (including Alternatives & Trade-offs comparison `table`s), and `cases`: directional
     levers, first failure modes and symptoms, trade-off matrices, and side-by-side flow comparisons.
   - `deep`: as many genuinely distinct collapsible **"Go deeper"** panels as builder-level mastery warrants.
   - `quiz`: required inline understanding check right at the end.
3. **Decide after understanding**: any `choice` for the person comes **after** `Lessons, in order` so they never decide
   blind.

`page.mjs` automatically renders any sequence of 2 or more items in **Guided mode** (one lesson at a time, with a sticky
top progress strip `1 → 2 → 3 …`, live quiz checkmarks, Previous/Next buttons, and a one-click **All lessons** toggle
for scanning everything at once).

## Diagrams: showing where pieces sit and what impacts what

Diagrams are not optional decoration — they are the fastest way for a human to see **where each component sits inside
its boundaries**, **which components interact**, and **what impacts what** (including failure paths and traps) without
reconstructing spatial graphs in working memory. **Do not rely on tables alone** whenever spatial placement,
containment boundaries, traffic/data flows, or failure traps are involved. Include **multiple diagrams across a page**
whenever they make the system clearer.

- **Use declarative `diagram` blocks liberally** ([blocks.md](../page/blocks.md), `diagram`):
  - **System & spatial boundary map up front** (under `In short` / `What I'm asking`): whenever a system spans
    deployment boundaries, network/security tiers, nested containers, or multiple services, draw an interactive
    `diagram` using **nested `groups`** (`parent` + `tone`) so the reader immediately sees *where* every construct sits,
    *why* it sits in that zone, and *which boundaries* calls cross.
  - **Focused causal, wiring & impact diagrams inside lessons**: draw a `diagram` whenever inputs, knobs/limits, caches,
    queues, locks, or branches influence downstream outcomes or form feedback loops. Even though `--verbose` removes
    upper node/edge/group/depth limits, **keep every canvas visually legible**: prefer pairing a clean whole-system map
    with dedicated per-lesson subsystem, wiring, and failure-trap diagrams rather than tangling 30 unrelated nodes onto
    one overcrowded canvas.
  - **Visual diagrams on traps, bugs, and failure modes too**: when explaining a pitfall, outage, or before-vs-after
    fix, **draw the trap itself** — put the broken path in a `"bad"` zone/edges alongside the fixed path in an `"ok"`
    zone/edges so the reader literally *sees* where the bad request slips through, hangs, leaks, or gets blocked.
- **Make every node and edge carry real causal meaning (no magic arrows)**:
  - Give nodes concrete `detail` values, thresholds, rules, or `file:line` locations (never vague boxes like
    `"Processor"` or `"Network"`).
  - Tag node `kind` (`input`, `knob`, `process`, `decision`, `store`, `outcome`, `risk`), zone `tone` (`accent`, `ok`,
    `bad`, `note`), and edge `impact` (`controls`, `triggers`, `ok`, `bad`, `flow`, `loop`) with explicit directional
    edge `label`s naming the **actual gate, route, permission, header, or trigger** (never vague `"connects to"` or
    `"calls"`).
  - Whenever an edge crosses a security, network, process, or trust boundary, unpack *both* sides of that edge plus any
    prerequisite side-call in the lesson's prose/cards.
  - Wire **all** real causal edges, including shared stores and feedback/retry loops — `page.mjs` lets the reader hover
    or click any node to highlight every transitive upstream cause and downstream impact, and expand any diagram
    full-width.
- **Match each visual tool to the right job** (without pasting a redundant table right under a diagram that shows the
  exact same rows):
  - **`diagram`** (preferred for any node-and-edge graph): spatial boundary architectures (`groups`), causal/impact maps,
    dependency graphs, feedback loops, and broken-vs-fixed trap paths.
  - **Custom inline `<svg>` in `shows`**: when geometry carries quantitative or positional meaning that a graph cannot —
    proportional capacity/bottleneck bar charts, aligned timeout/latency timelines, memory/byte layouts, or UI
    wireframes. Keep SVG text crisp (`≥ 11px` body, `≥ 10px` mono, generous box padding, `<defs><marker id="...">`
    arrowheads); `page.mjs` automatically lays out `<svg>` frames at full card width with one-click Expand.
  - **`chart`**: branching top-to-bottom control-flow decisions and side-by-side `today` vs. `after` execution cases.
  - **HTML `table` / cards in `shows`**: concrete payloads, config diffs, status rows, and step-by-step math bridges.

## Multiple examples and contrasting cases

One happy-path example is never enough to build a reliable mental model: readers overfit to accidental details of that
single input and cannot tell where the rule actually changes behavior.

- **Primary worked example (`frames`)**: pick a rich, realistic case taken from the code, a test, or real data, and
  trace it frame by frame through every meaningful state transition — never dropping intermediate steps to fit an
  arbitrary frame count.
  - Draw it as a person would see it (`shows` in HTML or SVG).
  - Cite where it comes from in `from` when taken from a fixture, test or recorded run; leave `from` out when drawn
    specifically for the page (the card then notes "Drawn for this page").
  - Reuse shared pictures under top-level `pictures` via `{ "use": "<name>" }`, never copy-pasting the same HTML.
- **Complete contrasting and varied examples (`examples`)**: on every core lesson, include all contrasts needed to
  expose the real decision boundaries and failure signatures (unless `cases` already contrasts those scenarios):
  - **`typical`**: a clean normal run with concrete input values, intermediate trace values, and outcome.
  - **`contrast`**: a minimal-pair variation — change *one* input or state from the typical example so the reader sees
    the exact condition that sends execution down a different branch.
  - **`edge`**: boundary or threshold cases (e.g., `29 s` vs `31 s`, empty input, max size, concurrent race, stale
    version) showing the exact point where behavior flips or hits its ceiling.
  - **`counter`**: failure modes, naive-approach pitfalls, or **"missing one wiring piece" ablations** (e.g., ingress
    configured while egress is forgotten, stale header, missing bootstrap step) showing the exact failure symptom and
    *why* that missing link breaks the chain.
- Every example states concrete `input`, numbered `trace` steps with actual intermediate values, concrete `outcome`,
  and an explicit `takeaway` explaining **what this contrast proves**.

## Standalone cards

Each `frames` walkthrough traces the worked example through **2 or more standalone frames** (no upper cap under
`--verbose`; split into two lessons only when the walkthrough covers two distinct concepts). Every card (each `frame`,
`example`, `diagram`, and `quiz`) must pass the **Standalone card test**:

- **Show real state, not abstract prose**: draw concrete inputs, transformations, or outputs as HTML or SVG (`shows`,
  [blocks.md](../page/blocks.md)) — actual rows, UI cards, labeled payloads, timelines, or focused SVG diagrams. A
  picture that merely repeats its caption in a box fails the test.
- **Zero unstated leaps**: whenever a card converts, calculates, decodes, or compares values (base conversion, unit or
  coordinate math, threshold comparison, status transition), show the exact bridge right inside that card (e.g.
  `hex 11 = 17`, `792 − 704 = 88`, `gap 6.1 > limit 1.8`). Never leave the reader to reverse-engineer how input became
  output.
- **State both what changed and why**: use each frame's caption and `notes` (uncapped under `--verbose`) to explain both
  the concrete state change *and* its causal reason, invariant, or `file:line` source — crisp and clear, never cryptic
  shorthand and never repetitive padding.
- **Zero backward or forward cross-references**: never write `"as shown in step 2"`, `"from above"`, `"still known from
  earlier"`, or `"covered later"`. Restate the exact concrete value right on the card, or reuse a shared picture via
  `{ "use": "<name>" }`.
- **Self-explanatory terms on the card**: use plain words first, and list every non-obvious term in `Names` (with its
  formal technical name in `usual`). `page.mjs` automatically renders a compact **"Terms on this card"** strip at the
  bottom of every frame, example, diagram, and quiz card that uses a `Names` term — even terms appearing inside SVG or
  HTML pictures — so readers never have to scroll down or hover to decode a card.

## Inline quizzes

Every `lesson` ends with **one inline `quiz`**.

**Design the quiz first (backward design):**

1. **Pick the point**: name the one concrete thing a reader who thoroughly mastered this lesson can predict, trace,
   diagnose, or evaluate — rotating across the four highest-leverage checks:
   - **Forward prediction**: what happens in a new or boundary case, which branch runs, or what downstream node is
     impacted when a knob shifts.
   - **Fault isolation ("debug this broken setup")**: given a concrete error/symptom and an exact config or state
     snapshot, pinpoint *which* missing rule, route, permission, header, timeout, or ordering step caused it (with 2
     plausible red herrings).
   - **Ablation ("what breaks — or still works — when X is absent?")**: challenge a common false assumption by pointing
     to a removed or intentionally absent rule/component and asking what actually happens and why.
   - **Trade-off judgment ("under these exact constraints, which design holds up?")**: give concrete workload, scale, or
     consistency constraints and ask which design/configuration succeeds and why the alternatives fail on those exact
     constraints.
   Never ask for trivial recall of a filename, symbol name, count or date.
2. **Make the quiz card standalone**: write `question` naming the person, exact values and situation, and draw the
   concrete input state in `shows` (a compact table or visual) — or `steps` only when a multi-step setup chart adds
   clarity. The reader must be able to answer without scrolling back to earlier cards.
3. **Write 3 sharp options of similar length**: 1 right answer and 2 plausible misconceptions a skimming reader would
   believe. Add `shows` (or `steps` with no `result` ✓/✗) to options only when visual outcomes differ meaningfully, and
   then to **all three** options alike so none stands out.
4. **Write thorough mechanistic per-option `why` feedback (uncapped under `--verbose`)**:
   - On each **wrong** option: pinpoint the exact value, condition, trade-off constraint, or causal link in the scenario
     where that misreading breaks, and contrast it with what actually happens. On the page, wrong clicks reveal this
     feedback right inside that option card and let the reader **try again** while tracking first-try accuracy.
   - On the **right** option: confirm the underlying causal rule or trade-off threshold and why the concrete values
     satisfy it.
5. **Verify coverage**: check that every single fact, threshold, formula, trade-off condition, and term needed to solve
   the quiz sits explicitly inside this lesson's visible cards (`explain`, `diagram`, `frames`/`chart`, `examples`,
   `decides`, `breaks`, `more`) — never only in a later lesson, never hidden solely inside a collapsed `deep` panel, and
   never unstated.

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
the recommendation first, and explain in `why` (with source links) why it wins, what it costs, and under what threshold
another option would win instead.

## Recording each decision

`Already settled` records every decision the page rests on ([blocks.md](../page/blocks.md), `settled`):

- `"said"`: what the person stated in their request or a comment, with `at` when you write it in.
- `"chose"`: a question they answered or a call they flipped, with `at` the moment their answer arrived.
- `"rule"`: what a repository file holds, with `from` naming the file and no `at`.
- `"claude"`: Claude's call, with `alternatives` and no `at` (stands once answered or approved).

Run `node <page.mjs> now` for each `at`. When an answer or flip arrives, replace that item with `"chose"` and the
picked option in `text`.

## Show the page

Draw it with **`node <page.mjs> explain <data file> --verbose`** (`../page/page.mjs` from this folder). `--verbose`
lifts upper word, paragraph, frame, note, example, quiz-feedback, and diagram-size caps while still strictly enforcing
schema validity, picture safety, diagram structural integrity, standalone pictures, quiz symmetry, varied answers, and
section ordering. Fix every line-numbered error it reports until it prints its JSON summary. Show the page the way this
harness displays HTML best:

- In **Claude Code**, publish that file with the Artifact tool, the same path each time, so the page keeps its link.
- In **Codex**, show it with its visualize skill.
- In **Antigravity**, draw with `--verbose --whole --out <Artifact Directory Path>/<slug>.html` directly (byte-exact,
  <1 s), then immediately register it as a rendered artifact with **one single-line `edit_file` call** carrying
  `ArtifactMetadata` (`UserFacing: true`, `RequestFeedback: false`, and a concise `Summary`), replacing
  `<!doctype html>\n<html lang="en">` with `<!doctype html>\n<html lang="en" data-published="1">`. That natively
  creates/updates the artifact's metadata so Antigravity renders it as an interactive HTML artifact instead of raw
  source — in ~1 second with zero copy-paste errors. **Never** read back and re-emit rendered HTML chunks through
  `write_file`! Publish v1 immediately after `page.mjs` succeeds (before/alongside the cold read) so the user can start
  reading right away. On redraws (cold-read fixes or updates), re-run `page.mjs explain <scratch>/<slug>.json --verbose
  --whole --out <Artifact Directory Path>/<slug>.html` and repeat the exact same 1-line `edit_file` with updated
  `ArtifactMetadata`, then link clickably to `<Artifact Directory Path>/<slug>.html` (never to `scratch/`). Deliver
  full lesson pages as standalone side-pane artifacts (no `<agent-embed>`).
- Elsewhere (a terminal harness), draw with `--verbose --whole`, give the user a clickable link to the HTML file, and
  open/preview it in the browser when available.

## A fresh subagent

Start one the way this harness starts one (in Claude Code, the Agent tool with a general-purpose agent; in Antigravity,
`invoke_subagent` with a read-only research agent). Give it only its brief, with nothing from this chat, so it reads
cold like someone who didn't write the work.

## Read it cold

Once the v1 page is shown, start one fresh subagent (on a faster model if the harness lets you choose) with the data
file's path and this brief:

> You have never seen this project or this conversation. Read `<path>`. List, under six headings:
> 1. "Not standalone": any card (`frame`, `example`, `diagram`, or `quiz`) with an unstated math/logic/encoding leap, a
>    backward or forward reference ("from step 2", "as above"), a missing value, or an unexplained term not in `Names`.
> 2. "Too shallow or magic arrows": any lesson that stays high-level while glossing over concrete implementation,
>    wiring, or setup mechanics; lists rules or details to memorize without giving the plain intuition or core insight
>    that makes them click; contains **"magic arrows"** (claims A connects to / secures / deploys B without explaining
>    the concrete routes, both-sided permissions/rules, protocol contracts, or prerequisite hops); omits
>    lifecycle/bootstrap order or failure-recovery where it matters; states *what* happens without explaining *why*;
>    omits contrasting, boundary, or missing-piece ablation examples; or leaves boundaries, interactions, or failure
>    traps purely in prose/tables instead of a `diagram` or visual SVG. Ask of every lesson: *"Could you rebuild each
>    rule in this lesson from its core insight, and say what fails without it?"* List each rule where the answer is no.
> 3. "Missing trade-offs or alternatives": any major design, architecture, algorithm, protocol, or operational pattern
>    presented as inevitable without serious competing alternatives, concrete crossover thresholds ("when X beats Y"),
>    hidden second-order downsides, switching costs, or honest open/unsolved limits.
> 4. "Unearned bloat or repetition": any paragraph, frame, example, or deep panel that merely repeats an adjacent block
>    or adds artificial complexity without teaching a new mechanism, concrete value, contrast, or trade-off.
> 5. "Can't follow": any sentence or paragraph that takes two reads to decode (stacked abstract nouns, passive/textbook
>    phrasing, abrupt topic jumps lacking a given→new bridge, or technical jargon used without an immediate plain-English
>    definition), any claim that contradicts another part, or any quiz whose answer requires a fact not explicitly taught
>    in that lesson's visible content (never rely solely on a collapsed `deep` panel to answer a quiz).
> 6. "Before deciding": any question you would have to ask before deciding or acting, neither answered nor listed under
>    Still open.
> Quote the exact words each item is about, and mark an item "changes the decision" when its answer could change what
> you would decide or do. Reply "Clear" when all six are empty.

Fix every genuine gap **and** trim any flagged repetition or filler (never the causal prose, naive pitfall or core
insight), then redraw with `--verbose` and show the page at the same link, saying concisely what changed. One round is
enough.

## After an answer or a comment

Write in everything the person's message brings, then sweep the whole page (title, overview, diagrams, lessons, explain
prose, frames, examples, trade-off tables, cases, deep dives, quizzes, choices, Already settled, Names) so no card or
quiz still describes the replaced behavior. Redraw once with `--verbose`.

## Before reading the code

A skill that reads code first checks that this session can run commands and has `git` and `node`. If missing, say so
plainly and stop.
