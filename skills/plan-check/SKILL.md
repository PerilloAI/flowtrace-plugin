---
name: plan-check
description: Question a plan before any code; running it approves the plan. A fresh subagent tries to prove the plan's premises false, checks its causal impact diagrams and contrasting examples for missing callers or edge cases, and checks that no step quiz rests on a false claim; each decision that belongs to the author becomes a question on its step, and the rest become Claude's calls to flip. Answers go into the plan, and the build starts as soon as the last is in, step by step. Use when plan-flows approves a plan, and whenever the person asks to check, question or approve a plan in docs/plans, or to start building one.
---

# Plan check

`plan-check` runs between the author's approval and the first line of code. Running it is the approval: the author is
moving from planning to building. Each **finding** is a premise that doesn't hold, a behaviour or downstream impact
the plan leaves open, or a step quiz that rests on a false claim. The author decides every open finding before code is
written.

Read [teaching.md](../teaching.md) in full before step 1: it holds the rules `plan-check` shares with the other
skills. Then check the session by its Before reading the code. While checking, write only the plan's files (the plan
file and its steps' files); the author commits when they choose.

## 1. Take the plan

The plan is the one `plan-flows` just approved, the file in `docs/plans` the author names, or the plan this session
drew last. Draw it via `plan-flows` step 3 (`../../page/page.mjs`). Run `node <page.mjs> seen docs/plans/<change>.json`
now, and before editing whenever answers arrive, so each redraw outlines what changed.

Its approval (if present) is `approved` ([plan-format.md](../plan-flows/plan-format.md)). A plan not yet approved at
its current fingerprint is approved by running `plan-check`: step 4 writes `approved` once every question is answered.
Questions `plan-flows` left open stay at their steps and are answered together with `plan-check`'s.

## 2. Find what the plan leaves open

Start one fresh subagent by `teaching.md`'s A fresh subagent, giving it the full paths to the plan, `../premises.md`,
`../teaching.md`, `../../page/blocks.md`, and `../plan-flows/plan-format.md`:

> Read the plan at `<plan>` and each step's file it names, `<premises.md>` and the repository's code as it is now. Read
> only, and change nothing.
>
> First, try to prove the plan's premises false: whatever its steps, impact diagrams, contrasting examples, cases, and
> quizzes take as true, today and after. Treat each `where` and claim as a claim. Trace each case's example from its
> way in, and verify external tool claims against that tool's own docs.
>
> Then, for every step a case marks `+`, `~` or `-`, read the code it touches, every caller, the tests that run it,
> and the repository's docs and recorded decisions. List each finding whose answer changes what someone gets (response,
> page, exit status, error, write, event) or invalidates a step's quiz:
>
> - **A false premise**: code or docs contradict what the plan, its diagrams, or a step's quiz states.
> - **An unproved premise**: relies on something neither code nor docs can show (only the author knows).
> - **Another way in**: a caller, route, job, command or public function reaching touched code not covered by any case
>   or impact diagram.
> - **An unhandled input or state**: empty, missing, duplicate, too large, another person's, or another state.
> - **Twice at once**: concurrent run, retry, or stopped half-way.
> - **An unsaid outcome**: a branch or failed outside call whose result is unspecified.
> - **A pinned behaviour**: a test the change breaks or a tested contract not mentioned.
> - **A contradiction**: conflicts with a doc, recorded decision, comment, or another part of the plan.
> - **An untested unknown**: something only building and running can settle, missing from `whole.unknown` or untested;
>   or a step whose `see` cannot be observed.
> - **A magic arrow or missing wiring**: a step or diagram assumes component A reaches, authorizes, or bootstraps B
>   while omitting one half of the contract (routing, both-sided permissions/rules, prerequisite side-call, circular
>   dependency, or initialization order).
> - **A hidden trade-off**: a step built one way where another sensible way exists without a `trade`, or a `trade`
>   whose real cost is larger than stated.
>
> Leave out what is already under `Already settled`, already asked in a step's `choices`, or changes nothing anyone
> gets. Sort each finding by `<teaching.md>`'s Asking the person into **Ask** or **Call**.
>
> Return findings ordered by highest user impact first, each as:
> - `### <n>. <headline, at most 12 words>`, then `Ask` or `Call`, then `Step: <step title>`
> - `Changes: <steps, diagrams, examples, cases and quizzes this answer changes or adds>`
> - For **Call**: one `settled` item in a `json` block (`"who": "Claude"`, `"how": "claude"`, `text`, `alternatives`,
>   `from`), plus the updated/added `case` (and updated `quiz` if a premise changed).
> - For **Ask**: one `choice` in a `json` block (`<blocks.md>` + `<plan-format.md>`), no `number`, standing on its
>   own by `<teaching.md>`'s Asking the person: real concrete `today` with `file:line` and at least one picture
>   (`shows`), 2–4 options with concrete outcomes/pictures, recommendation first with evidence in `why`, and `decides`
>   stating what makes each option right.
>
> Return `"Nothing to ask"` when there is no finding.

When the subagent returns:

- If it failed or returned invalid output, tell the author `"plan-check didn't finish"`, explain why, and offer to
  re-run. Stop here.
- If it returned `"Nothing to ask"` or only Calls and no `plan-flows` questions remain open: add any Calls (step 3.2),
  write `approved` if missing (step 4.2), redraw so it shows `"Approved"`, tell the author `"Nothing to ask; building
  now"` (with the count of Calls added), and build (step 5).
- If questions remain open, continue to step 3.

## 3. Put the findings on the page

1. Verify every finding directly against the cited code/docs before adding it. Correct any subagent error, drop
   findings already answered, and verify Ask vs. Call sorting.
2. Add each Ask's `choice` to its step's `choices`, in that step's file (numbered on from the highest open question).
   Add each Call under `Already settled`, update its step's `diagram`, `examples`, `cases`, `trade`, and `quiz` in its
   file if affected, and keep at most two `wrongIf` calls across the page. A step the findings leave too shallow or
   missing a case goes to a fresh writer by `teaching.md`'s One subagent writes each lesson or step.
3. Update `whole.asking` with the count of open questions and Calls added.
4. Draw the page by `plan-flows` step 3 (its one cold read covers the new questions) and ask the author in chat how
   many questions are open (without listing them), noting they can pick options and flip calls on the page.

## 4. Write the answers in

1. Write each answer in by `plan-flows` step 4 (updating every step, diagram, example, case, trade-off and quiz
   touched).
2. Once no question remains open, write `"approved"` with `node <page.mjs> now` and tail ` · after plan-check`.
3. Draw the page once (no cold read needed for the author's own answers), then build (step 5).

## 5. Build

The author's last answer is their go-ahead: start building immediately in the same turn without asking again (normal
harness permission prompts apply). State in one line that the plan is approved and the build has started, and build
step by step via `plan-flows` step 7 (`../plan-flows/SKILL.md`).
