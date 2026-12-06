---
name: verbose-explain
description: Teach how code, a system, a change, a bug, an architecture, or a technical topic works in full, comprehensive depth with explicit alternatives and trade-offs — removing length, paragraph, frame, diagram, and lesson caps (`--verbose`) while forbidding filler or artificial complexity. Builds complete predictive mastery through as many sequential lessons as the topic genuinely needs, rich multi-paragraph causal prose, interactive spatial and causal impact diagrams, complete contrasting/boundary/ablation examples, trade-off matrices with crossover thresholds, annotated deep dives, and diagnostic/trade-off inline quizzes. Use whenever the user asks for a comprehensive, exhaustive, or verbose explanation, wants full trade-offs and alternatives without truncation, or invokes `/verbose-explain`.
---

# verbose-explain

`verbose-explain` builds a **complete, builder-grade mental model** of a concept, codebase, architecture, change, bug,
or technical domain — removing artificial length and count caps so you never have to truncate concrete wiring, skip edge
cases, or hand-wave alternatives and trade-offs. Read [verbose-teaching.md](../verbose-teaching.md) in full before
step 1: it holds the complete, limit-free teaching core (Scope every claim; Comprehensive, never padded; Trade-offs and
alternatives; No Magic Arrows wiring; sequential lessons; impact diagrams; contrasting/ablation examples; standalone
cards; backward-designed inline quizzes; cases; asking the person; recording decisions; showing the page with
`--verbose`; one subagent writing each lesson; and the cold read checking depth, trade-offs, scope and unearned bloat).

`verbose-explain` only reads: it writes nothing inside the repository. A page's JSON data (its page file, and each
lesson's file and brief in the folder named after it) goes in a temporary directory outside the repository (in
Antigravity, put the JSON under `<Artifact Directory Path>/scratch/<slug>.json`, render directly with `--verbose --whole
--out <Artifact Directory Path>/<slug>.html`, and register it via the 1-line `edit_file` + `ArtifactMetadata` step in
`verbose-teaching.md`'s Show the page — never copy rendered HTML chunks through `write_file`).

## 1. Choose the chat or a page

- **A go-ahead** (a yes on a step the person already knows: commit, push, open a PR, act on what was just explained):
  ask it in one sentence, recommendation first, and stop here.
- **Explicit chat-only request** (where the person explicitly asked for an inline chat explanation or interactive chat
  walkthrough instead of a page): answer in the chat in the order step 5 gives.
- **Everything else (strong default for `verbose-explain`)**: draw a **`--verbose` interactive Flowtrace page** by every
  step below. Multi-part architectures, codebases, protocols, bugs, and trade-off comparisons become dramatically clearer
  with Guided sequential lessons, interactive click-to-trace diagrams, standalone cards, trade-off tables, collapsible
  deep dives, and inline quizzes. In the Claude app, `hooks/explain-before-ask.mjs` holds any multi-option choice in the
  next-step box until a page is out.

## 2. Gather complete ground truth, wiring, lifecycle, and the trade-off landscape

Understand who is reading and what full mastery requires (building from scratch, operating in production, debugging
failures, choosing among competing architectures, or modifying an unfamiliar codebase). Read the relevant sources and
run any needed doc/web verifications **in parallel in one focused wave** (code, config/IaC, tests, git log, docs,
RFCs/specs, benchmarks, or prior incidents) — go far enough upstream, downstream, and across competing approaches that
every mechanism and trade-off rests on verified evidence.

Prove every premise by [premises.md](../premises.md): trace the real path from entry to exit with concrete values,
verify external behavior against primary docs, and for a bug prove the root cause (and what rules out competing causes).
Mark any premise you cannot prove plainly where it is used, and under `Still open` on a page.

Before planning lessons, collect seven concrete assets:

1. **The whole-system causal & spatial boundary map**: every containment zone, interacting component, knob/threshold,
   store, input, feedback loop, and downstream impact.
2. **Every boundary hop's concrete wiring ("No Magic Arrows")**: for every connection between components, record the
   exact routing/discovery rule, **both sides** of authorization/trust/firewall rules, statefulness/return path,
   protocol/header/timeout chain, and any prerequisite side-call fired before the hop.
3. **Lifecycle, concurrency & failure-recovery behavior**: zero-to-live bootstrap order, circular-dependency breaks,
   out-of-band manual steps or secrets, steady-state concurrency/ordering hazards, retry/backpressure dynamics, exact
   observability/diagnostic signals, and rollback or teardown traps.
4. **The Trade-offs & Alternatives Map** (by `verbose-teaching.md`'s Trade-offs and alternatives): for every major
   architectural, algorithmic, protocol, library, or workflow decision in the topic, record:
   - What was chosen (or recommended) and the exact naive baseline it replaces.
   - 2–4 serious competing alternatives and *how* each actually works mechanically.
   - Concrete trade-off axes (correctness, latency/throughput, complexity, blast radius, operability, cost,
     reversibility/lock-in).
   - Concrete crossover thresholds ("When option B beats option A").
   - Hidden second-order costs, failure modes, and honest open/unsolved limits.
5. **Primary worked examples + complete contrasting/ablation cases**: real concrete values for step-by-step traces plus
   minimal-pair contrasts, boundary/threshold flips, missing-piece ablations, and failure/recovery runs covering every
   meaningful branch.
6. **Key source, config & operational excerpts (`file:line` or primary references)**: exact annotated code/config
   slices, rule/policy matrices, derivations, and CLI/debugging runbooks for collapsible `deep` panels.
7. **The variants** (by `verbose-teaching.md`'s Scope every claim): each variant this code runs in, and the setting in
   code or config that picks each one.

Done when you can explain *why* every design exists, *how* every wire works down to exact config/code lines, *which*
alternatives exist and exactly when each wins, *how* the system comes alive and fails, and *what* remains unsolved.

## 3. Plan as many sequential lessons as mastery genuinely needs (backward from each quiz) and brief a writer for each

Break the explanation into **ordered, single-concept lessons (`1 → N`)** without compressing distinct subsystems into
one cramped lesson. Simple topics may need 4–5 deep lessons; multi-subsystem architectures, end-to-end engineering
harnesses, or large codebases often naturally span **7–14+ focused lessons** (progressing cleanly from problem &
system map → core mechanics → concrete boundary wiring → lifecycle/setup → alternatives & trade-offs → failure modes,
debugging & open problems). Keep every lesson centered on **one coherent mental model** so Guided mode stays focused
and never depends on a later lesson.

You plan the lessons; a fresh subagent writes each one (step 4). Items 1 and 4 are yours. Items 2 and 3 are the rules
each lesson's writer follows, so from them you choose only what its brief needs: the quiz's kind and answer letter, and
the facts, values and trade-offs its depth rests on.

1. **Sequence the lessons**: read their titles in order — they should tell the complete causal, implementation,
   lifecycle, and trade-off story from start to finish with zero glossed-over jumps.
2. **The writer designs the lesson's inline `quiz` first** (by `verbose-teaching.md`'s Inline quizzes): rotate across
   **forward prediction**, **fault isolation ("debug this broken setup")**, **ablation ("what breaks — or still works —
   when X is absent?")**, and **trade-off judgment ("given these exact constraints, which design/setting holds up and
   why do the alternatives fail?")**. Draw its standalone input/config state (`shows`), write 3 sharp options of similar
   length (1 right + 2 realistic misconceptions), and write thorough mechanistic `why` feedback for **every option**.
3. **The writer then designs the lesson's layered depth (comprehensive, zero repetition across blocks)** so every fact
   needed for the quiz sits explicitly in visible content while each block owns one distinct job:
   - **`gist`**: crisp, scannable framing of problem → mechanism → payoff.
   - **`explain`**: full high-cohesion causal prose — as many focused paragraphs as the mechanism genuinely warrants.
     Unfold naive baseline → concrete failure → mechanism → both sides of every boundary hop → invariants → why this
     approach over competing alternatives, using explicit causal bridges throughout.
   - **`diagram`**: interactive spatial boundary & causal impact diagrams (`groups` with `parent` + `tone`, concrete
     node `detail`s, concrete gate/rule edge `label`s — never magic arrows). Pair a whole-system overview map with
     dedicated per-lesson subsystem, wiring, and broken-vs-fixed trap diagrams so every canvas stays legible at a
     glance.
   - **`frames` and/or `chart`**: trace the primary worked example (or packet/request/bootstrap/recovery flow) across as
     many standalone frames (≥ 2) as the actual state transitions need, with captions and notes explaining *both* what
     changed *and* why. Combine `diagram` + `frames` + `chart` freely whenever each adds distinct clarity; reserve
     custom inline `<svg>` in `frames` for quantitative capacity bars, aligned timelines, memory/byte layouts, or
     positional diagrams. Pass `verbose-teaching.md`'s **Standalone card test** on every card.
   - **`examples`**: complete contrasting set (`typical`, `contrast`, `edge`, `counter` — including missing-wire
     ablations and failure/recovery runs) with exact inputs, full intermediate traces, concrete outcomes, and explicit
     takeaways explaining what each contrast proves.
   - **Trade-offs, Levers & Failure Modes (`decides`, `more`, `breaks`, `cases`)**:
     - `decides`: every meaningful lever/parameter with both raise/enable and lower/disable downstream effects.
     - **Alternatives & Trade-offs `table`** (under `more` when core to the lesson's mental model, or `deep` when
       extended reference): compare the chosen approach against 2–4 real alternatives across mechanism, crossover
       conditions ("when it wins"), key downsides/failure modes, and switching/migration cost.
     - `breaks`: where and why the design fails first, exact diagnostic symptoms, and what mitigates or catches it.
   - **`deep`**: as many genuinely distinct collapsible **"Go deeper"** panels as builder-level mastery warrants
     (annotated real code/config slices with `file:line`, full rule/protocol matrices, derivations, operational/
     debugging runbooks, extended trade-off analyses) — never dumping unannotated boilerplate and never hiding facts
     required for the lesson's `quiz` solely inside `deep`.
4. **Brief each lesson's writer** by `verbose-teaching.md`'s One subagent writes each lesson or step, giving it every
   asset from step 2 the lesson rests on, its slice of the Trade-offs & Alternatives Map included.

## 4. Write the page

Write the page file following [blocks.md](../../page/blocks.md) (validated with `--verbose`), then start one writer per
lesson by `verbose-teaching.md`'s One subagent writes each lesson or step. Never write a lesson yourself. The page file
has `title`, `about` (repository/PR/files or topic), `pictures` (for any picture shown on 2+ cards), and these sections
**in this exact order** (omitting empty optional sections):

1. `In short` (or `What I'm asking` when a decision waits):
   - Plain overview stating the whole before the parts (what this is, why it exists / what fails without it, the core
     trade-off tension, and what the reader will master or decide — recommendation first if asking).
   - **An interactive `diagram` (`What impacts what` / `System & boundary map`)** showing containment boundaries,
     components, knobs, stores, feedback loops, and downstream effects (paired with a `chart` if high-level sequencing
     also helps).
2. `Lessons, in order` (required): as many sequential lessons (`1 → N`) as genuine mastery needs, each named by its
   file's path (`{ "lesson": "<page>/lessons/01.json" }`). Each lesson's file holds
   `title`, optional short `label`, `gist`, `explain`, visual walkthrough (`diagram`, `frames`, and/or `chart`),
   `examples`, optional `decides`, `breaks`, `more` (including Trade-offs & Alternatives tables where design choices
   matter), `cases`, `choices`, `deep`, and required inline **`quiz`** right at the end.
3. `The decision` (only when asking the person to choose): one `choice` standing on its own **after** `Lessons, in
   order`. Add `{ "h3": "Still open" }` + a `list` below it for unresolved questions, trade-offs pending data, or open
   research/engineering limits.
4. `Already settled` (when decisions or Claude's calls exist): one `settled` table.
5. `Names` (when any unfamiliar term appears): one alphabetical `names` glossary. `page.mjs` automatically surfaces
   these definitions inside every frame, example, diagram, and quiz card that uses them.

*(If a subject spans multiple huge independent domains that would exceed ~15 deep lessons, tell the user and offer to
split cleanly into a linked Part 1 / Part 2 / … sequence rather than truncating depth or cramming unrelated domains
into one massive file.)*

Done when every lesson explains *why*, *how every wire works*, *what the real alternatives and trade-offs are*, and
*where it breaks*, every card passes the Standalone card test, every lesson has a backward-designed quiz covered by
visible content, there is zero filler repetition across blocks, and any top-level `choice` sits after `Lessons, in
order`.

## 5. Show it

- **In the chat** (only when the user explicitly asked for a chat-only reply): give the answer this shape, in this
  order. `--verbose` caps none of its parts, but the depth comes from the table and the example, never from more parts:
  1. **A verdict on the person's own guess**: "Yes, it's X", "Partly" or "Not quite". If an earlier answer was wrong,
     correct it next, before anything new. If they made no guess, start with the distinction.
  2. **The key distinction**: the one difference the question turns on, such as "the lock file picks the exact
     version; the manifest's range only says which versions may be picked".
  3. **One table whose rows are cases, or one worked example**: each row or step one situation and what happens in it.
     For a trade-off question, the rows are what runs today and each serious option, with when it wins and what it
     costs.
  4. **A one-line takeaway** the person can repeat.
  When code settles the point, quote its line itself; `file:line` sits beside it as a pointer, never instead of it.
  When the person is lost, change the form, not the amount: try a table, a picture, or an analogy shown next to the
  real mechanism, and don't add more mechanisms. Simplify by leaving things out, never by bending a fact.
- **As a page**: validate and draw **immediately** with **`--verbose`** by `verbose-teaching.md`'s Show the page:
  `node <page.mjs> explain <file.json> --verbose` — do **not** make the person wait for the cold read before seeing v1.
  Fix every line-numbered structural, safety, or integrity failure until `page.mjs` succeeds. In Antigravity, render
  directly with `node <page.mjs> explain <scratch>/<slug>.json --verbose --whole --out <Artifact Directory
  Path>/<slug>.html` and register it with the 1-line `edit_file` (`ArtifactMetadata` with `UserFacing: true`,
  `RequestFeedback: false`) so it publishes interactively in ~1 second without copying HTML chunks through `write_file`.

  Start step 6's fact check and cold read right after publishing v1 (in the same turn). If the page asks for a
  decision, also ask the decision in the chat right away (recommendation first), noting that picking an option on the
  page copies its answer (`A · …`) so the person can read and answer while the checks run.

## 6. Check the facts and read it cold

Check every claim on the page against its source by [premises.md](../premises.md)'s Check after writing, in a pass
separate from the cold read. At the same time, run one fresh cold-read subagent by `verbose-teaching.md`'s Read it cold
(which checks standalone cards, wiring depth / no magic arrows, missing trade-offs or alternatives, unearned bloat or
repetition, words that point at nothing, built vs proposed, variant scope, overclaims, questions the page doesn't
answer, quiz coverage/consistency, and decision gaps). Fix every false claim and genuine gap **and** cut any flagged
repetition (each in the file it is in, by `verbose-teaching.md`'s One subagent writes each lesson or step), then redraw
with `--verbose` and show the updated page at the same link.

## 7. After an answer or a comment

Update the page file and the lessons' files by `verbose-teaching.md`'s After an answer or a comment: record any answered
choice or flipped call as `"chose"` under `Already settled` with `node <page.mjs> now`, sweep the whole page so no card,
diagram, trade-off table, example, or quiz still describes the old behavior, fix every error of the kind the person
flagged, and redraw once with `--verbose`.
