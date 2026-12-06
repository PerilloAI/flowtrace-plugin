# Flowtrace

Flowtrace is a plugin for Claude Code, Codex, and Antigravity, by [Perillo](https://perillo.ai). Its four skills
build a deep, predictive mental model of code, concepts and changes — well enough to trace, debug, steer or decide —
by drawing a guided sequential page with high-cohesion causal explanations, interactive impact diagrams (showing what
impacts what), standalone step-by-step walkthrough cards, contrasting worked examples, collapsible deep dives, and
inline quizzes.

| Skill | What it does |
|---|---|
| `plan-flows` | Plans a change before any code as sequential lessons in build order: the problem, whole picture, and system impact diagram first, then every step with a picture, gist, high-cohesion causal explanation, interactive impact diagram, standalone walkthrough cards (with inline term definitions), contrasting examples, collapsible deep dives, trade-off, before/after cases, an inline quiz with mechanistic misconception feedback and retry until right, and what you will see when it works. Pages open in Guided one-step-at-a-time mode with a sticky progress strip and an "All steps" toggle, plus a switch to hide technical details. It asks only what you alone can decide at the step it belongs to, lists Claude's calls most likely to be wrong for you to flip, and during the build shows each step's observed result beside what was promised (stopping when they differ). |
| `plan-check` | Has a fresh subagent test what the approved plan, its impact diagrams, its contrasting examples, and its step quizzes take as true and find edge cases it leaves open, then asks you each one before building starts. |
| `explain` | Teaches how code, a system, a change, a bug or a technical concept works — or prepares you to choose — in genuine depth through sequential lessons (`Lessons, in order`) shown one at a time with a sticky progress strip and an "All lessons" toggle. Each lesson pairs high-cohesion causal prose with interactive spatial & impact diagrams (supporting nested containment boundaries like networks/tiers/zones, click-or-hover tracing of upstream causes and downstream blast radius, and one-click full-width zoom), full-width SVG and standalone walkthrough cards, multiple contrasting worked examples, collapsible "Go deeper" panels (with real annotated code and derivations), and an inline quiz giving mechanistic misconception feedback per option and retry until right. Any decision for you comes after the lessons that teach it. Every claim on a page is checked again against its source after it is drawn. A quick question gets a short chat answer instead: a verdict on your guess, the key distinction, a small table of cases, and a line to take away. |
| `verbose-explain` | Comprehensive, limit-free version of `explain`, backed by `skills/verbose-teaching.md` and `page.mjs --verbose` (removing prose word-count, paragraph/frame/note, and diagram upper-size ceilings while keeping all safety, integrity, standalone-card, and quiz checks enforced). Decomposes complex architectures, codebases, protocols, or domains into as many sequential lessons as mastery genuinely requires — forbidding filler or artificial complexity while mandating concrete wiring, full edge/lifecycle coverage, serious competing alternatives, crossover thresholds, hidden trade-offs, annotated deep dives, and diagnostic/trade-off inline quizzes, with a cold-read audit checking for omitted trade-offs/wiring, unearned repetition, and lines that don't say whether what they describe runs today, which environment or version they hold for, or where a guarantee stops. Every claim on a page is checked again against its source after it is drawn. |

In Claude Code a skill runs as `/flowtrace:plan-flows`, in Codex as `$flowtrace:plan-flows`, and in Antigravity as
`/flowtrace:plan-flows` (or automatically when your request fits it).

## Install

Claude Code:

```bash
claude plugin marketplace add PerilloAI/flowtrace-plugin
claude plugin install flowtrace@flowtrace
```

Codex:

```bash
codex plugin marketplace add PerilloAI/flowtrace-plugin
codex plugin add flowtrace@flowtrace
```

## What it needs

- **Node 18 or later and git**, on your machine. The page script and the hook are plain Node files, with nothing to
  install.
- **A coding harness opened on the code.** `plan-flows` and `plan-check` check for commands, `git` and `node` first,
  and say so when missing. `explain` and `verbose-explain` run without a git repository.

## Updates

A plugin added from this repository doesn't update by itself. Either turn on auto-update for the `flowtrace` marketplace
in Claude Code's `/plugin` menu, or update by hand and restart:

```bash
claude plugin marketplace update flowtrace
claude plugin update flowtrace@flowtrace
```

In Codex:

```bash
codex plugin marketplace upgrade flowtrace
codex plugin add flowtrace@flowtrace
```

## What it runs, reads and sends

Everything below happens for the person using the plugin. Nothing else in this repository runs for you.

**On your machine**

- The skills read your code, and write plans under `docs/plans` when you plan a change: the plan JSON, its steps' files
  and briefs, and the notes its research and code reading returned. They make no commit and switch no branch.
- Once you approve a plan, or run `plan-check` on it, your approval is written into the plan with the moment you gave
  it, and each decision records who made it, how and when. When its last question is answered, the skill builds step by
  step under your harness's usual permissions, writes observed results into the plan, stops when a step shows something
  other than what was promised, and shows you every change before anything is committed.
- `page/page.mjs` checks each JSON data file (supporting `--verbose` to lift upper length/count ceilings while keeping
  all schema, safety, integrity, and quiz checks enforced), lays out declarative `diagram` blocks to interactive SVG,
  and draws its page to a temporary folder. A page's data is a page file and one file per lesson or step, which the page
  file names; `--only` checks one of those files alone. It runs `git` to look up names and the default branch on plans,
  makes no network call of its own, and refuses any card picture HTML/SVG that would run code or load anything
  externally.
- On every page (`explain`, `verbose-explain`, `plan-flows`, and the steps `plan-check` sends back to be rewritten),
  each lesson or step is written by its own fresh subagent, all at once, on the same model as the session, from a brief
  of the facts it rests on. Its file and brief sit in the folder named after the page file: a temporary folder for an
  explanation, `docs/plans/<change>/` for a plan.
- `plan-flows`, `plan-check` and `explain` share their teaching rules in `skills/teaching.md`, while `verbose-explain`
  reads its limit-free, trade-off-focused teaching rules from `skills/verbose-teaching.md` before step 1.

**A hook, in every session in the Claude app**

`hooks/explain-before-ask.mjs` runs each time Claude is about to fill the app's next-step box. When that box asks you to
choose between ways of doing something, and no page has been published or opened since your last message, the hook
refuses the call and tells Claude to draw the page with `explain` and publish it with the Artifact tool first. A plain
go-ahead passes. It reads that session's transcript locally, imports only Node's file reading, and sends nothing
anywhere.

**What leaves your machine**

- **Google Fonts.** Opening a page loads its fonts from `fonts.googleapis.com` and `fonts.gstatic.com`, which see your
  IP address as for any web font. No page content goes with the request.
- **What you write on a page.** A pick, a flipped call, a comment or words at a stopped step go to the chat you are in
  (sent where the page can send or copied for you to paste), and nowhere else.
- **Published pages.** In Claude Code, pages may be published via the Artifact tool (private to you unless shared). In
  Codex, a page is shown with its visualize skill. In Antigravity, `--whole` HTML is published locally as a native HTML
  artifact in the side pane. Elsewhere, `--whole` writes a local HTML file.
- **Web searches.** `plan-flows` may start subagents that search the web in your harness's own web tool for established
  ways to solve a design choice, given the choice, your request and your stack.

Nothing else leaves your machine: the plugin names no server of its own. Perillo's general privacy policy is at
[perillo.ai/privacy](https://perillo.ai/privacy).

## For developers

`observations/` holds what outside tools were seen to do, each with the small script that captured it (`*.probe.mjs`).
Those probes are for people working on this plugin; the plugin never runs them.

```bash
node --test hooks/*.test.mjs page/*.test.mjs scripts/*.test.mjs
```

`AGENTS.md` gives the rules for changing the plugin.

## License

[Apache-2.0](LICENSE).
