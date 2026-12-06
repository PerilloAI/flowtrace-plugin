---
name: explain
description: Teach how code, a system, a change, a bug or a technical concept works — or prepare the person to make a choice — in genuine depth through sequential lessons combining high-cohesion causal explanations, interactive impact diagrams (showing what impacts what), standalone step-by-step walkthrough cards, multiple contrasting worked examples, collapsible deep dives with real code, and inline quizzes with misconception-specific feedback and retry until right. Use whenever the person asks how something works, wants to deeply understand a concept, architecture, or bug, or must choose between ways of doing something.
---

# explain

`explain` builds a deep, predictive mental model of a concept, codebase, change, bug, or decision through **sequential
lessons** that combine **high-cohesion causal prose**, **interactive impact diagrams**, **standalone step-by-step
walkthrough cards**, **multiple contrasting examples**, **collapsible deep dives**, and **inline quizzes**. Read
[teaching.md](../teaching.md) in full before step 1: it holds the shared teaching core (scoping every claim, depth
without walls of text, sequential lessons, impact diagrams, contrasting examples, standalone cards, backward-designed
inline quizzes, cases, asking the person, recording decisions, showing the page, one subagent writing each lesson, and
the cold read).

`explain` only reads: it writes nothing inside the repository. A page's JSON data (its page file, and each lesson's file
and brief in the folder named after it) goes in a temporary directory outside the repository (in Antigravity, put the
JSON under `<Artifact Directory Path>/scratch/<slug>.json`, render directly with `--whole --out <Artifact Directory
Path>/<slug>.html`, and register it via the 1-line `edit_file` + `ArtifactMetadata` step in `teaching.md`'s Show the
page — never copy rendered HTML chunks through `write_file`).

## 1. Choose the chat or a page

- **A go-ahead** (a yes on a step the person already knows: commit, push, open a PR, act on what was just explained):
  ask it in one sentence, recommendation first, and stop here.
- **A focused single-concept question** with nothing to choose (where the person asks a quick, bounded question and
  didn't ask for a lesson page): answer in the chat in the order step 5 gives, short, and offer a page for more depth.
- **Everything else** — teaching a concept, mechanism, or codebase, explaining how parts impact each other, walking
  through a multi-step flow or bug, comparing before and after, or asking the person to make a choice that belongs to
  them (by `teaching.md`'s Asking the person): draw a **page** by every step below. In the Claude app,
  `hooks/explain-before-ask.mjs` holds any multi-option choice in the next-step box until a page is out.

## 2. Gather the whole picture, causal graph, concrete wiring, and examples

Understand who is reading and what they need to do (master the system end-to-end, stand it up from scratch, trace,
debug, review, or choose). Read the relevant sources and run any needed doc/web verifications **in parallel in one
focused wave** (code, config/IaC, tests, git log, docs, PR/issue, or specs) — read far enough upstream and downstream
that you actually know **what impacts what** and **how every boundary hop is wired**, without spiraling into redundant
extra search rounds once the core mechanics are verified.

Prove every premise by [premises.md](../premises.md): trace the real path from the way in with concrete values, verify
outside behavior in its own docs, and for a bug prove the root cause (and what rules out competing causes). Mark any
premise you cannot prove plainly where it is used, and under `Still open` on a page.

Before planning lessons, collect six concrete assets:
1. **The whole-system causal & boundary map**: every containment zone, interacting component, knob/threshold, store,
   input, and downstream impact (including feedback loops and shared state).
2. **Every boundary hop's concrete wiring ("No Magic Arrows")**: for every connection between components, record the
   exact address resolution/routing rule, **both sides** of authorization/trust/firewall rules, statefulness/return
   path, protocol/header/timeout chain, and any prerequisite side-call fired before the hop.
3. **Lifecycle & setup order (not just steady state)**: whenever explaining a real system, infrastructure stack,
   pipeline, or stateful service, trace how it starts from zero — prerequisites, bootstrap sequence, circular-dependency
   breaks, out-of-band secrets/manual confirmations, config handoffs, and teardown traps.
4. **The primary worked example + 2 to 4 contrasting scenarios per core concept**: real concrete values from the
   code/tests/data for the step-by-step walkthrough, plus minimal pairs where tweaking one value or condition flips
   behavior and **"missing one wiring piece" ablation counter-examples** showing the exact failure symptom.
5. **Key source & config excerpts (`file:line`)** (when explaining a codebase): the exact annotated slices of real code,
   rules, policies, or CLI runbooks worth putting in collapsible `deep` panels so nothing critical is glossed over.
6. **The variants** (by `teaching.md`'s Scope every claim): each variant this code runs in, and the setting in code
   or config that picks each one.

Done when you can explain *why* the design exists **and** *how every wire/rule actually works* down to concrete config
lines, every premise is proved or marked unproved, and you have the causal graph, lifecycle order, and concrete values
for both the primary trace and contrasting/ablation examples.

## 3. Plan the sequential lessons (backward from each quiz) and brief a writer for each

Break the explanation into **ordered lessons (1 → N)** from whole-system architecture → concrete low-level wiring
(routing, boundaries, rules, auth, protocols) → lifecycle/setup order (when non-trivial) → operational flows, edge
cases, or change, so each lesson teaches **one focused concept all the way down to concrete mechanics** and never
depends on a later lesson.

You plan the lessons; a fresh subagent writes each one (step 4). Items 1 and 4 are yours. Items 2 and 3 are the rules
each lesson's writer follows, so from them you choose only what its brief needs: the quiz's kind and answer letter, and
the facts and values its depth rests on.

1. **Sequence the lessons**: read their titles in order — they should tell the complete causal and implementation story
   from start to finish without leaving low-level wiring or zero-to-live setup glossed over.
2. **The writer designs the lesson's inline `quiz` first** (by `teaching.md`'s Inline quizzes): pick the
   highest-leverage check that proves the reader truly understands *how* and *why* the mechanism works — rotating across
   **forward prediction**, **fault isolation ("debug this broken setup")**, and **ablation ("what breaks — or still
   works — when X is absent?")** — draw its standalone input/config state (`shows`), write 3 options of similar length
   (1 right + 2 realistic misconceptions), and write a clear mechanistic `why` (≤ 90 words) for **every option**.
3. **The writer then designs the lesson's layered depth (deep, not bloated — zero repetition across blocks)** so every
   fact needed for the quiz sits explicitly in visible content without repeating the same story in every block:
   - **`gist`** (2–3 sentences, ≤ 90 words): problem → mechanism → payoff.
   - **`explain`** (1–2 tight causal paragraphs; up to 4 max, ≤ 140 words each): spell out the mental model in plain
     words without skipping concrete mechanics — what breaks under the naive approach, the exact causal chain (*because
     X, Y changes, which causes Z*), both sides of every boundary hop, and the invariants.
   - **`diagram`** (whenever components, boundaries, parameters, state, callers, lifecycle dependencies, or failure
     traps interact): prefer a declarative `diagram` with **nested `groups`** (`id`, `label`, `parent`, `tone`) over
     hand-coded SVG pixel scripts whenever showing node-and-edge architecture, wiring, or dependency graphs! Give every
     node concrete `detail`s and every edge a concrete gate/rule/trigger `label` (no magic arrows) so the reader sees
     where each piece sits and clicks any node to trace upstream causes and downstream blast radius.
   - **`frames` and/or `chart`**: trace the primary worked example (or packet/request/bootstrap sequence) frame by frame
     (**2–4** focused cards when paired with a `diagram`, up to 8 max; captions ≤ 65 words; up to 5 notes ≤ 60 words
     each) and/or a branching `chart`. Pair `diagram` + `frames` (or `frames` + `chart`) whenever both structural impact
     and step-by-step state transformation help; reserve custom inline `<svg>` in `frames` for quantitative capacity
     bars, aligned timelines, or positional layouts (`page.mjs` gives `<svg>` frames full card width and one-click
     Expand automatically!). Pass `teaching.md`'s **Standalone card test** on every card.
   - **`examples`**: include **2 to 3 sharp contrasting concrete examples** (up to 4 max: `typical`, `contrast`, `edge`,
     `counter` — including **"missing one wire" ablation failures**) on every core lesson (unless `cases` already
     contrasts multiple scenarios), each with concrete `input`, concise 2–4 step `trace`, `outcome`, and `takeaway`.
   - **`decides` & `breaks`**: state key levers/thresholds (including what shifts if you raise/enable vs. lower/disable
     them) and where and why the mechanism breaks first.
   - **`deep`**: add **1** focused collapsible **"Go deeper"** panel (2 only when genuinely distinct) holding the exact
     annotated `code`/config excerpt (`file:line`), rule/policy matrix, or setup CLI runbook — avoid dumping 100-line
     boilerplate files unless the person asked for full copy-paste code.
4. **Brief each lesson's writer** by `teaching.md`'s One subagent writes each lesson or step, giving it every asset
   from step 2 the lesson rests on.

## 4. Write the page

Write the page file following [blocks.md](../../page/blocks.md), then start one writer per lesson by `teaching.md`'s One
subagent writes each lesson or step. Never write a lesson yourself. The page file has `title`, `about`
(repository/PR/files or topic), `pictures` (for any picture shown on 2+ cards), and these sections **in this exact
order** (omitting empty optional sections):

1. `In short` (or `What I'm asking` when a decision waits):
   - 2–4 plain sentences giving the whole before the parts (what this is, why it exists / what fails without it, and
     what the reader will understand or decide, recommendation first if asking).
   - **An interactive `diagram` (`What impacts what` / `How the pieces fit`)** whenever the topic spans multiple
     interacting parts, parameters, stores, callers, or downstream effects (and/or a `chart` showing sequence/context).
2. `Lessons, in order` (required): 1 or more sequential lessons, each named by its file's path (`{ "lesson":
   "<page>/lessons/01.json" }`). Each lesson's file holds:
   - `title`, optional short `label` (for the sticky progress strip), and `gist` (≤ 90 words).
   - `explain` (1–3 high-cohesion causal paragraphs explaining *why* and *how*, recommended on every lesson).
   - `diagram` (interactive causal/impact graph whenever inputs/knobs/components influence downstream behavior).
   - `frames` (2–8 standalone walkthrough cards) and/or `chart` (branching decision flow) — freely combinable with
     `diagram`!
   - `examples` (2–4 contrasting & varied concrete examples: `typical`, `contrast`, `edge`, `counter`).
   - Optional `decides` (key levers with directional impact), `breaks` (where and why it fails first), `more`, `cases`
     (for before/after change comparisons), and `deep` (collapsible "Go deeper" panels with real `code`, derivations, or
     edge details).
   - Required inline **`quiz`** right at the end of the lesson.
3. `The decision` (only when asking the person to choose): one `choice` standing on its own **after** `Lessons, in
   order` (so the reader understands first and decides second). Add `{ "h3": "Still open" }` + a `list` below it if
   other decisions remain open later.
4. `Already settled` (when decisions or Claude's calls exist): one `settled` table.
5. `Names` (when any unfamiliar term appears): one alphabetical `names` glossary. `page.mjs` automatically surfaces
   these definitions inside every frame, example, diagram, and quiz card that uses them.

Done when every lesson explains *why* as well as *what*, causal relationships are drawn as interactive `diagram`s, core
lessons show contrasting `examples`, every card passes the Standalone card test, every lesson has its backward-designed
quiz with mechanistic per-option `why`, and any `choice` sits after `Lessons, in order`.

## 5. Show it

- **In the chat** (only for focused single-concept questions that don't need a full lesson page): keep the answer
  short, in this order, and offer a page if the person wants more depth:
  1. **A verdict on the person's own guess**: "Yes, it's X", "Partly" or "Not quite". If an earlier answer was wrong,
     correct it next, before anything new. If they made no guess, start with the distinction.
  2. **The key distinction**: the one difference the question turns on, such as "the lock file picks the exact
     version; the manifest's range only says which versions may be picked".
  3. **One small table whose rows are cases, or one worked example**: each row or step one situation and what happens
     in it.
  4. **A one-line takeaway** the person can repeat.
  When code settles the point, quote its line itself; `file:line` sits beside it as a pointer, never instead of it.
  When the person is lost, change the form, not the amount: try a table, a picture, or an analogy shown next to the
  real mechanism, and don't add more mechanisms. Simplify by leaving things out, never by bending a fact.
- **As a page**: draw and show it **immediately** by `teaching.md`'s Show the page (`node <page.mjs> explain
  <file.json>`) — do **not** make the person wait for the cold read before seeing v1! Fix any line-numbered check
  failures until `page.mjs` succeeds. In Antigravity, render directly with `--whole --out <Artifact Directory
  Path>/<slug>.html` and register it with the 1-line `edit_file` (`ArtifactMetadata` with `UserFacing: true`,
  `RequestFeedback: false`) so it publishes interactively in ~1 second without copying HTML chunks through `write_file`.

  Start step 6's fact check and cold read right after publishing v1 (in the same turn). If the page asks for a
  decision, also ask the decision in the chat right away (recommendation first), noting that picking an option on the
  page copies its answer (`A · …`) so the person can read and answer while the checks run.

## 6. Check the facts and read it cold

Check every claim on the page against its source by [premises.md](../premises.md)'s Check after writing, in a pass
separate from the cold read. At the same time, run one fresh cold-read subagent by `teaching.md`'s Read it cold. Fix any
false claims, unstated leaps, cross-references, missing `Names`, **magic arrows or glossed-over wiring/setup
mechanics**, **shallow/terse passages missing causal bridges, contrasting/ablation examples, or impact diagrams**, words
that point at nothing, proposals not marked "not built", lines true in only some variants that don't say which,
overclaims, questions the page doesn't answer, quiz coverage gaps, contradictions, or decision-changing gaps (each in
the file it is in, by `teaching.md`'s One subagent writes each lesson or step), then redraw and show the page at the
same link.

## 7. After an answer or a comment

Update the page file and the lessons' files by `teaching.md`'s After an answer or a comment: record any answered choice
or flipped call as `"chose"` under `Already settled` with `node <page.mjs> now`, sweep the whole page so no card,
diagram, example, or quiz says the old behavior, fix every error of the kind the person flagged, and redraw once.
