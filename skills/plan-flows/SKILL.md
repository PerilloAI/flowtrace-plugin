---
name: plan-flows
description: Plan a change before any code as a sequence of standalone, guided lessons (steps) in build order — the problem, whole picture, and system impact diagram first, then every step with a picture, gist, high-cohesion causal explanation, interactive impact diagram, standalone step-by-step walkthrough cards, contrasting examples, collapsible deep dives, trade-off, cases, and an inline quiz with misconception-specific feedback so the author understands thoroughly before approving. Research into how the change is best done reaches the author as a question at the step it belongs to, and during the build the page shows each step's observed result beside what was promised and stops when they differ. Use whenever a change adds or alters behaviour, before any code, whenever an approved plan changes, and when someone wants to build something while learning how it works.
---

# Plan flows, as sequential lessons

The plan is a JSON page file, `docs/plans/<change>.json`, and one file per step, `docs/plans/<change>/steps/NN.json`,
written as [plan-format.md](plan-format.md) describes, with its fingerprint and approval. `page.mjs`
(`../../page/page.mjs` from this skill's folder) checks them and draws the interactive page (Guided one-step-at-a-time
view with a sticky progress strip and an "All steps" toggle), so you write only JSON and never raw page HTML. The author
works through the steps in order, traces impact diagrams and contrasting examples, checks understanding with each step's
inline quiz, answers open questions, flips any of Claude's calls they'd change, and approves.

Read [teaching.md](../teaching.md) in full before step 1. It holds the shared teaching core: depth without walls of
text, sequential lessons, interactive impact diagrams, contrasting worked examples, standalone cards (concrete values,
zero unstated leaps, zero cross-references, automatic inline card terms), backward-designed inline quizzes, cases,
asking the person, recording decisions, showing the page, one subagent writing each step, and the cold read.
`plan-flows` adds four plan-specific mechanics:

- **Research for a better way** (step 1): subagents look up established practices before the plan is written; a better
  way that differs from the request becomes a question at its step.
- **Sequential build lessons** (step 2): every step in build order, with its hero picture, gist, causal explanation,
  impact diagram, standalone walkthrough frames, contrasting examples, collapsible deep dives, trade-off, before/after
  cases, inline quiz, and observable `see` check.
- **Plan approval and verification** (steps 5 and 6): timestamped fingerprint approval, `plan-check`, and tracked plan
  changes.
- **Live step-by-step build** (step 7): building one step at a time, recording observed results beside promised results,
  pointing at the code written, and stopping immediately if reality differs from the plan.

Then check the session by `teaching.md`'s Before reading the code.

While planning, write only the plan's files (the plan file, and its steps' files and briefs in `docs/plans/<change>/`)
and its notes (`docs/plans/<change>.notes.md`). The author commits when they choose, on the branch they're on.

## 1. Read the code, and find how the change is best done

Start research subagents and code-reader subagents **together in the first message**, so they run in parallel.

**Start the research first**, from the problem behind the author's request and the stack manifests (`package.json`,
`pyproject.toml`, `.csproj`, `go.mod`, etc.):

- Start from the underlying problem (what the author wants someone to be able to do, stop or fix), then list up to
  **three** non-obvious design choices many projects have solved before (a store/index/queue/scheduler, retry strategy,
  auth, pagination, caching, migrations, form errors, CLI output shape). Skip research for a rename or obvious fix.
- A recorded decision of the repository does not remove a choice from research; weigh the research against it below.
- Start one fresh subagent per choice (by `teaching.md`'s A fresh subagent) with this brief:

> Find how this is best done: `<the choice, in a sentence>`. The author asked for: `<their request, in their words>`.
> The problem behind it: `<what they want someone to be able to do, stop or fix>`. The stack, which is what exists today
> and no limit on the answer: `<languages, frameworks, versions>`. Read only, and change nothing in the repository.
> Search the web, preferring official docs for these versions, standards, and guides from teams known for the subject;
> use blog posts or forums only where those say nothing.
>
> Return, in under 300 words:
> - **Established way**: what a specialist would reach for today, in 2–3 sentences, and what it gives users.
> - **The obvious way, and what it costs**: what goes wrong with the naive approach on one concrete case.
> - **Alternatives**: other sound ways and when each fits better.
> - **Pitfalls**: mistakes the sources warn about.
> - **Sources**: each a link and the claim it supports, with versions/modes. Mark unsourced claims `"unsourced"`.
>
> Return `"No established way"` when sources disagree or say nothing, explaining the disagreement.

If the harness cannot run web-searching subagents, note in the chat and in `whole.asking` that no web research ran.

**Read the author too.** From what they said and how they phrased the request, set `whole.assumes` (what they already
know so you don't over-explain basics or skip concepts they need).

**Start the code readers** in the same message: do a few targeted searches to find the files/functions touched and the
ways in reaching them (routes, pages, CLI commands, jobs, tool handlers, library functions), then start up to four
fresh read-only subagents grouped by way in:

> Trace how `<the way in>` runs today in this repository, for this change: `<the request, in a sentence>`. It reaches
> `<the functions or files the change touches>`. Read only, and change nothing. Read each function on its path, every
> caller of the touched code used by this way in, and the tests that run them.
>
> Return, in under 500 words, quoting at most one line of code anywhere:
> - **Path**: ordinary call steps in order, plain sentences with `file:line` and concrete values handed on.
> - **Situations**: how each ends today with deciding `file:line` (or `"can't arise"` + why): usual, empty, missing,
>   duplicate, too large, another person's, another state, twice at once, stopped half-way, outside call failure.
> - **Tests**: tests pinning this path and what each checks.
> - **Surprises**: anything misnamed, buggy, or missing a check.

While subagents run, read repo instruction files and recorded decisions, prove premises about outside tools from their
own docs, and pick both the primary worked example and contrasting boundary/failure examples. When readers return, read
code directly only where traces are unclear or disagree.

**Weigh research findings against the code** (ignore `"unsourced"` claims and `"No established way"`):

- **Agrees with the request (or adds an uncontroversial detail)**: build it; if noticeable, list it as Claude's call
  under `Already settled` with its source link.
- **Differs in user outcome or carries a real trade-off cost** (dependency, migration, extra work): put it as a
  `choice` on the step it belongs to (established way first unless the code argues otherwise, the author's request as
  an option, sources linked in `why`). Never swap the request silently.
- **A recorded decision forbids a better way the code could take**: never drop it silently. Do both:
  1. **Tell the author at once in the chat** (before finishing the plan): quote the recorded decision and where it
     lives, state the better way and what it gives people, and say the page will ask it as question 1. Keep planning
     without waiting.
  2. **Ask it on the page as question 1**: quote the decision and its location, chart `today` under the decision and
     options keeping vs. replacing it, explain in `why` what the decision protected and whether that reason still
     holds, and if adopted include updating/retiring that recorded decision in the plan.
- **Code rules it out** (e.g. framework cannot support it): leave it out.

**Save the notes**: write each research and reader return verbatim into `docs/plans/<change>.notes.md`, and add
`Plan fingerprint: <fp>` on line 1 once drawn.

**Name what nobody knows yet**: if anything critical can only be settled by building and running (real data, scale,
external behavior), name it in `whole.unknown` and place the step testing it (`"unknown": true`) as early as possible.

**Prove premises** by [premises.md](../premises.md): trace every assumed code path from its way in and verify outside
tool behavior from its docs. Anything unprovable becomes a `choice` for the author at its step.

## 2. Write the plan

Read [plan-format.md](plan-format.md) and [blocks.md](../../page/blocks.md) before writing `docs/plans/<change>.json`
(named after the change in kebab-case, never the branch). Follow one primary worked example consistently across every
step, supplemented by contrasting examples where thresholds or edge cases flip behavior.

You plan the steps and write the plan file; a fresh subagent writes each step's file, by `teaching.md`'s One subagent
writes each lesson or step. Never write a step yourself. Items 1, 4, 5 and 6 are yours. Items 2 and 3 are the rules each
step's writer follows, so from them you choose only what its brief needs.

1. **Sequence the steps first**: order everything to be built from the thinnest working end-to-end slice first, each
   later step adding one focused piece, testing `unknown` as early as possible. Read the step titles in order: they
   must tell the whole story with no forward dependencies.
2. **The writer designs the step's inline `quiz` first** (backward design, by `teaching.md`'s Inline quizzes): pick the
   one concrete forward-prediction, fault-isolation ("debug this broken setup"), or ablation ("what breaks if X is
   missing?") question that checks this step's core mechanism or wiring, write its standalone visual scenario (`shows`),
   3 options of equal length, and mechanistic per-option misconception feedback (`why`, ≤ 90 words).
3. **The writer then writes the step** with genuine mechanistic and wiring depth plus scannable progressive disclosure:
   - **Picture (`shows`) & `gist`**: the step's headline outcome/visual (so even `"The gist only"` tells a visual
     story) + a 2–3 sentence gist (≤ 90 words, plain English: problem → mechanism → payoff). Avoid copying the exact
     same picture into Frame 1 unless Frame 1 shows the starting state before transformation.
   - **How it works (`how`)**:
     - `explain` (recommended on non-trivial steps): 1–4 high-cohesion paragraphs explaining *why* this step is designed
       this way (what breaks with the naive approach), the causal chain, concrete wiring across every boundary (no magic
       arrows — routing, both sides of auth/rules, lifecycle ordering), and key invariants.
     - `diagram` (whenever this step modifies shared state, deployment/network boundaries, knobs/limits, bootstrap
       dependencies, traps, or downstream blast radius): an interactive spatial/causal diagram (using nested `groups`
       with `parent` and `tone` when containment boundaries matter) marking added (`"+"`), changed (`"~"`), and removed
       (`"-"`) nodes and labeled impact edges naming the real gate/rule/trigger.
     - `frames` (2–8 standalone cards; caption ≤ 65 words; up to 5 `notes` ≤ 60 words each) and/or a branching `chart`
       — freely combinable with `diagram`! Every frame must pass `teaching.md`'s **Standalone card test**.
     - `examples`: 2–4 contrasting concrete scenarios (`typical`, `contrast`, `edge`, `counter` — including missing-wire
       ablation failures) whenever thresholds, validation rules, wiring, or branches change behavior on different inputs.
     - `decides` (key levers with directional impact, ≤ 50 words), required `breaks` (where and why it fails first,
       ≤ 90 words), and optional `more` (`p`, `list`, `numbered`, `table`, `code`, `chart`, `diagram`).
   - **Go deeper (`deep`, optional)**: collapsible panels holding real target interfaces, schema/config/policy matrices,
     code snippets, bootstrap sequences, derivations, or edge-case tables without cluttering the main scan.
   - **Trade-off (`trade`) or Question (`choices`)**: every sensible alternative gets a `trade` with a real cost (never
     `"nothing"`), or a `choice` (with `decides`) when `teaching.md`'s Asking the person sends it to the author.
   - **Cases (`cases`)**: situations whose user-visible behavior changes at this step (`today` beside `after`).
   - **Inline quiz (`quiz`)**: verify every value, formula and term needed to answer it is visible right in this step's
     visible cards (never only inside a collapsed `deep` panel).
   - **Observable check (`see`)**: what the author can actually observe when the step works, in the example's values.
4. **Write the plan file before the writers start**, so each can check its step in place: `whole` (`problem`, `gets`,
   `shows`, `for`, `in`, `out`, `assumes`, optional `unknown`, `asking`, and optional `map`), an interactive
   system-impact **`diagram`** (and/or a high-level `chart`) under `The whole thing` showing how the change ripples
   across parts, stores, and callers, `What will happen, in order` naming every step's file, `Already settled` (every
   decision: `said`, `rule`, `claude` with `alternatives`, and `wrongIf` on the 1–2 Claude calls most likely to be
   wrong), and `Names` (every non-obvious term, alphabetical, with `usual` formal names where applicable). While any
   question is open, steps assume the recommended option, and `whole.asking` says so.
5. **Brief each step's writer and start them all at once**, by `teaching.md`'s One subagent writes each lesson or step.
   Besides what that section lists, a step's brief gives: the research findings and the code readers' traces it rests
   on (by their place in the notes file); the cases it makes come true, with each existing `where`; any question it
   asks the author, with its number (numbers stay unique across the plan); its `trade`, if it has one; whether it
   carries `"unknown": true`; and its `see`.
6. **Once every writer has replied**, finish by that section, and make `whole` match the steps as written (it is read
   first but written to fit them).

Every external number (price, limit, size, benchmark) must link its source or state what it is estimated from.

## 3. Draw the page

Each time a message from the author arrives, run `node <page.mjs> seen docs/plans/<change>.json` before editing so
changes since their last read are outlined.

1. **Draw**: from the repository root, run `node <page.mjs> plan docs/plans/<change>.json`. Fix every reported line
   error until it prints its JSON summary (`page`, `fingerprint`, counts).
2. **Show the page**: by `teaching.md`'s Show the page (in Antigravity, render `--whole --out <Artifact Directory
   Path>/<change>.html` directly, then register it with the 1-line `edit_file` + `ArtifactMetadata` call so it renders
   interactively in ~1 second without copying HTML chunks through `write_file`).
3. **Save `reviewPage`** after the first publish that returns a link (`"reviewPage": "<link>"`, outside the
   fingerprint, so no redraw needed).
4. **Read it cold** (only on a new plan or after `plan-check` adds findings): start one cold-read subagent by
   `teaching.md`'s Read it cold while asking the author.
5. **Ask at once** after a new plan's first drawing: tell the author in chat how many questions are open (without
   re-listing them) and note that they can step through the lessons, explore impact diagrams, answer each step's check,
   pick options / flip calls on the page (copied as `1 A, call 2 B`), comment, and approve.
6. **Apply cold-read fixes** (wording/depth/diagram/standalone/quiz gaps on an unapproved plan, each in the file it is
   in by `teaching.md`'s One subagent writes each lesson or step; propose first in chat on an already-approved plan),
   redraw once at the same link, and state in one line what changed.

## 4. Answer each comment and answer

Reply in chat to comments with what changes or why it stays. For question answers (`1 A, 3 B`) or call flips
(`call 2 B`):

1. Run `node <page.mjs> now` and record `{ "who": "<author>", "how": "chose", "at": "<moment>", "text": "<chosen>" }`
   under `Already settled` (replacing the flipped call if a flip).
2. Update affected steps, diagrams, examples, cases, quizzes, and `trade`, each in its step's file, removing answered
   questions.
3. Sweep the entire plan by `teaching.md`'s After an answer or a comment so nothing reflects the old choice, then
   redraw once (step 3). On an approved plan, follow step 6.

## 5. Approve

When the author sends `Approve plan <fingerprint>` or says approve (or runs `/plan-check`, which handles approval
directly):

1. If already approved at the current fingerprint and `plan-check` has run, build (step 7). If `plan-check` hasn't
   run, start it (step 5 below).
2. If the fingerprint changed or no page was shown in this session, draw (step 3) and ask the author to approve the
   current page.
3. If questions are still open, name their numbers and ask the author to answer them on the page first; write answers
   in (step 4) and redraw until none remain open.
4. Write `"approved": "<who> · <moment> · <fingerprint>"` (`node <page.mjs> now`), accepting remaining Claude calls.
   Do not redraw before `plan-check`.
5. Start the `plan-check` skill on this plan. Once its questions are answered, it builds by step 7 automatically.

## 6. When an approved plan changes

Any edit after approval (author comment, build discovery, false premise, or validation fix) updates the plan without
requiring a full re-approval cycle because every change is outlined and shown with the code:

1. Edit the affected steps, diagrams, examples, cases and quizzes in their steps' files, and add a numbered entry at the
   top of `Plan changes` (newest first): what changed, why, and who.
2. Update `approved` with the new fingerprint (`node <page.mjs> fingerprint`) and tail ` · after plan change <n>`, then
   draw (step 3).

## 7. Build to the plan, step by step

Check the plan's steps and `Already settled` before asking the author anything during the build. Track progress in
top-level `build` in the plan file (outside the fingerprint).

Build each step in order, one at a time:

1. **Build it** (`"state": "now"`), making every case end as its `after` specifies, with tests exercising the primary
   and contrasting examples.
2. **Run and observe**: actually execute it on the example and record what you observed in `saw` (never fabricate `saw`
   from reading code).
3. **If `saw` matches `see`**: mark `"state": "done"`, record any surprise or `unknown` answer in `found`, and record
   the files/symbols written in `code` (`where`, optional `name`, `does`).
4. **If `saw` differs from `see`**: mark `"state": "stopped"`. Do not build past it or silently hack around it. List
   possible `causes` (cheapest check first, each with its `check`), draw the page (step 6.2), and alert the author in
   one line with promised vs. showed. Act on their reply (`step <n>: <words>` or chat); if fixing changes user-visible
   behavior, cases, or trade-offs, record a plan change (step 6).

Draw the page whenever a step stops and when the final step is `done`. Show the author every plan change alongside the
code changes before anything is committed.

Done when every step is `done` with observed `saw` beside `see` and verified `code`, every case is tested on its
example, and all plan changes are shown to the author.
