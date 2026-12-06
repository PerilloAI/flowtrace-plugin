/* global process */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { observation } from "../observations/observation.mjs";
import { formatJson, readJson } from "./json.mjs";
import { PARTS, readDocument } from "./read.mjs";
import { inline } from "./render.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "page.mjs");

// Shared fixture helpers for quizzes and pictures.
const order1042 = { html: ["<table>", "<tr><th>Order</th><td>1042</td><td>ready</td></tr>", "</table>"] };
const shown = { use: "order 1042" };
const sampleQuiz = (answer = "A", overrides = {}) => ({
  question: "Ana exports order 1042 and try 1 times out after 30 s. What happens next?",
  shows: shown,
  options: [
    { text: "Waits 30 s and tries once more", why: "A first timeout pauses 30 seconds and makes one retry." },
    { text: "Shows Export failed immediately", why: "Immediate failure only happens for non-timeout errors or a second timeout." },
    { text: "Retries every 30 s forever", why: "The worker stops after a single retry so a down warehouse never hangs the export." },
  ],
  answer,
  ...overrides,
});

// Writes a page's data the way a skill keeps it: the page file, and each lesson or step in a file of its own in the
// folder named after the page, which the page file names by its path. `format` writes each file's text.
const writePage = (file, data, format = (v) => `${formatJson(v)}\n`) => {
  const page = structuredClone(data);
  const name = path.basename(file, ".json");
  const counts = {};
  for (const s of Array.isArray(page.sections) ? page.sections : []) {
    for (const item of Array.isArray(s.content) ? s.content : []) {
      const kind = Object.keys(item ?? {}).find((k) => k in PARTS);
      if (!kind || typeof item[kind] !== "object") continue;
      counts[kind] = (counts[kind] ?? 0) + 1;
      const ref = `${name}/${PARTS[kind]}/${String(counts[kind]).padStart(2, "0")}.json`;
      mkdirSync(path.join(path.dirname(file), name, PARTS[kind]), { recursive: true });
      writeFileSync(path.join(path.dirname(file), ref), format(item[kind]));
      item[kind] = ref;
    }
  }
  writeFileSync(file, format(page));
  return file;
};

// A repository with one commit holding orders.ts, and a plan that changes exportOrder in it.
function repo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const git = (...a) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  writeFileSync(path.join(dir, "orders.ts"), "export function exportOrder() {}\nexport function loadOrder() {}\n");
  git("add", ".");
  git("commit", "-q", "-m", "orders");
  mkdirSync(path.join(dir, "docs/plans"), { recursive: true });
  return dir;
}

// A plan of one step, whose two cases it makes come true, with its inline quiz.
const plan = () => ({
  title: "Retry an export that times out",
  pictures: { "order 1042": order1042 },
  sections: [
    { heading: "The whole thing", content: [{ whole: {
      problem: "When the warehouse is slow for a moment, Ana's export of order 1042 fails and she starts it again by hand.",
      gets: "Ana's export of order 1042 is tried once more when the warehouse is slow, so she gets her file.",
      shows: { html: ["<b>order-1042.csv</b> downloaded"] },
      for: "Shop owners who export orders.", in: "An export that times out once.", out: "Exports that fail for any other reason.",
      assumes: "You have exported an order.", asking: "Approve the one step. No questions are open.",
    } }] },
    { heading: "What will happen, in order", content: [{ step: {
      title: "Retry a timed-out export once", label: "Retry",
      shows: { html: ["<b>order 1042</b> · timed out at 30 s"] }, caption: "Ana's export, waiting on the warehouse.",
      gist: "When the warehouse doesn't answer in 30 seconds, the export waits and asks once more, so a slow minute doesn't cost Ana her file.",
      how: {
        frames: [
          { part: "The export", shows: { html: ["<b>order 1042</b> · asked at 09:00:00"] }, text: "The export asks for order 1042 and waits." },
          { part: "The export", shows: { html: ["<b>order 1042</b> · no answer at 09:00:30"] }, text: "With no answer after 30 seconds, it waits 30 more and asks once again.", notes: ["Any other failure is reported at once."] },
        ],
        decides: [{ number: "30 seconds", decides: "How long it waits before it asks again" }],
        breaks: "A slow spell longer than a minute: the one retry fails too.",
      },
      trade: { chose: "One retry after 30 seconds", over: "Retrying until it answers", because: "A warehouse that is down would hold the export forever", costs: "An export that times out twice still fails" },
      cases: [
        {
          title: "The warehouse times out once",
          gets: "Ana gets her file after one retry",
          today: [{ text: "Ana exports order 1042", kind: "start", where: "exportOrder", shows: shown }, { text: "Load the order", where: "loadOrder" }, { text: '"Export failed"', result: "bad" }],
          after: [
            { text: "Ana exports order 1042", kind: "start", where: "exportOrder" },
            { text: "Did the warehouse time out?", kind: "question", mark: "+", answers: [{ label: "yes", steps: [{ text: "Wait 30 seconds and try once more", mark: "+" }] }] },
            { text: "Ana gets the file", result: "ok" },
          ],
        },
        {
          title: "The warehouse times out twice",
          gets: "Ana sees \"Export failed\" after the one retry",
          today: [{ text: "Ana sees \"Export failed\" at once", kind: "start", shows: shown }],
          after: [{ text: "One retry, then \"Export failed\"", kind: "start", mark: "+", result: "bad" }],
        },
      ],
      quiz: sampleQuiz("A"),
      see: "order-1042.csv after one retry",
    } }] },
    {
      heading: "Already settled",
      content: [{ settled: [
        { who: "Ana", how: "said", at: "2026-11-01T09:00:00-05:00", text: "Retry only a timeout" },
        { who: "Claude", how: "claude", text: "Wait 30 seconds before the retry", alternatives: ["Retry at once", "Wait a minute"], wrongIf: "The warehouse is slow for longer than a minute" },
      ] }],
    },
  ],
});

// The parts of the plan a test changes: its steps, its first step's cases, its decisions, and where a question goes.
const steps = (data) => data.sections.find((s) => s.heading === "What will happen, in order").content;
const step = (data, k = 0) => steps(data)[k].step;
const settledOf = (data) => data.sections.find((s) => s.heading === "Already settled").content[0].settled;
const section = (data, heading) => data.sections.find((s) => s.heading === heading);
const askAuthor = (data, ...choices) => { step(data).choices = [...(step(data).choices ?? []), ...choices]; };
const choiceOf = (data, k = 0) => step(data).choices[k];

// A plan's case as two columns of steps, Today and After, for a test to change.
const caseCols = (data) => {
  const c = step(data).cases[0];
  return [{ steps: c.today }, { steps: c.after }];
};

const write = (dir, data) => {
  const file = path.join(dir, "docs/plans/retry.json");
  writePage(file, data);
  return file;
};
const draw = (dir, kind, file, ...args) => spawnSync(process.execPath, [script, kind, path.join(dir, file), ...args], { encoding: "utf8" });
// Where words first stand in a page's data, the page file first and then each lesson's or step's file, and that place
// as a failure names it: "retry.json line 12", "retry/steps/01.json line 40".
const lineOf = (file, words) => {
  const home = path.join(path.dirname(file), path.basename(file, ".json"));
  const parts = existsSync(home) ? readdirSync(home, { recursive: true }).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(home, f)) : [];
  for (const f of [file, ...parts]) {
    const n = readFileSync(f, "utf8").split("\n").findIndex((l) => l.includes(words)) + 1;
    if (n) return { f, n };
  }
  return { f: file, n: 0 };
};
const at = (file, words, plus = 0) => {
  const { f, n } = lineOf(file, words);
  return `${path.relative(path.dirname(file), f).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} line ${n + plus}`;
};

test("a plan that passes every check is drawn, and the page shows each of its steps and its inline quiz", () => {
  const dir = repo();
  write(dir, plan());
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  const result = JSON.parse(run.stdout);
  assert.equal(result.cases, 2);
  assert.equal(result.questions, 0);
  assert.equal(result.quizzes, 1);
  assert.equal(result.steps, 1);
  assert.ok(Number.isInteger(result.minutes) && result.minutes >= 1 && result.gist >= 1 && result.gist <= result.minutes, `minutes: ${result.minutes}, gist: ${result.gist}`);
  const html = readFileSync(out, "utf8");
  for (const words of [
    "Ana exports order 1042", "Did the warehouse time out?", "Wait 30 seconds and try once more", "Load the order",
    '<span class="pending">Not approved yet</span>', "<b>2</b> cases change",
    "Check your understanding", "A first timeout pauses 30 seconds and makes one retry.",
  ]) {
    assert.ok(html.includes(words), words);
  }
  assert.ok(html.includes('<h3 id="k-the-warehouse-times-out-once">The warehouse times out once</h3><p class="desc">Ana gets her file after one retry</p>'));
  assert.ok(html.includes("<h4>Today</h4>") && html.includes("<h4>After</h4>"));
  assert.ok(html.includes('<span class="mk new">+ new</span>Did the warehouse time out?'));
  assert.match(html, /data-line="Approve plan [0-9a-f]{7}"/);
});

test("each option of a plan's question for the author is a button giving its number and letter", () => {
  const dir = repo();
  const data = plan();
  askAuthor(data,
    {
      number: 1, question: "Ana's export times out twice. Is it retried again?", today: [{ text: "Ana sees \"Export failed\" at the first timeout", kind: "start", result: "bad", shows: shown }], recommended: "No: one retry, then \"Export failed\"", alternatives: ["Yes: retry until it answers"],
      options: [
        { name: "Retry once", steps: [{ text: "Ana sees \"Export failed\" after one retry", kind: "start" }] },
        { name: "Retry until it answers", steps: [{ text: "Ana waits until the warehouse answers", kind: "start" }] },
      ],
      why: "A warehouse that is down would hold her export forever.",
      decides: "Whether a warehouse that is down for long happens to you.",
    },
  );
  write(dir, data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  const html = readFileSync(out, "utf8");
  assert.match(html, /<div class="pick-card"><button type="button" class="pick" aria-pressed="false" data-line="1 A"><span class="letter">A<\/span><span><span class="pick-name"><span class="tag rec">recommended<\/span> Retry once<\/span><span class="pick-says"><strong>No: one retry/);
  assert.match(html, /data-line="1 B"><span class="letter">B<\/span><span><span class="pick-name">Retry until it answers<\/span><span class="pick-says">Yes: retry until it answers<\/span>/);
  const cardA = html.slice(html.indexOf('data-line="1 A"'), html.indexOf('data-line="1 B"'));
  assert.ok(cardA.includes("after one retry"), "option A's chart is in its card");
  assert.match(html, /<p class="ask">Pick an option to copy your answer, such as "1 A"/);
});

test("a question for the author shows how its case runs today right under the question, before its options", () => {
  const dir = repo();
  const data = plan();
  const choice = {
    number: 1, question: "Ana's export times out twice. Is it retried again?", today: [{ text: "Ana sees \"Export failed\" at the first timeout", kind: "start", result: "bad", shows: shown }], recommended: "No", alternatives: ["Yes"],
    options: [{ name: "Retry once", steps: [{ text: "One retry", kind: "start" }] }, { name: "Keep retrying", steps: [{ text: "Many retries", kind: "start" }] }],
    why: "A warehouse that is down would hold her export forever.",
    decides: "Whether the warehouse is ever down for long.",
  };
  askAuthor(data, choice);

  write(dir, data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  const html = readFileSync(out, "utf8");
  const order = ["Is it retried again?</h3>", "How it works today", "at the first timeout", "What decides it", 'class="picks"', "Many retries"].map((words) => html.indexOf(words));
  assert.ok(order.every((at) => at >= 0), `each part is drawn: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));

  const refused = (change, message) => {
    const broken = structuredClone(data);
    change(choiceOf(broken));
    write(dir, broken);
    const again = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "refused.html"));
    assert.equal(again.status, 1);
    assert.match(again.stderr, message);
  };
  refused((c) => { delete c.today; }, /a plan's question for the author needs "today"/);
  refused((c) => { c.today = []; }, /today needs at least one step/);
  refused((c) => { c.today[0].mark = "+"; }, /a step of "today" shows what happens now/);
});

test("an explanation's choice takes no today", () => {
  const dir = repo();
  const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
  const choice = data.sections.flatMap((s) => s.content).find((n) => n.choice).choice;
  writePage(path.join(dir, "explain.json"), data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "explain", "explain.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  assert.ok(!readFileSync(out, "utf8").includes("How it works today"));

  choice.today = [{ text: "Ana sees \"Export failed\"", kind: "start" }];
  writePage(path.join(dir, "explain.json"), data);
  const refused = draw(dir, "explain", "explain.json", "--out", out);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /only a plan's question for the author takes "today"/);
});

test("a case's step that exists today, whose name the code doesn't have, stops the drawing, naming its line", () => {
  const dir = repo();
  const data = plan();
  caseCols(data)[0].steps[1].where = "loadOrders";
  const file = write(dir, data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 1);
  assert.match(run.stderr, new RegExp(`${at(file, '"loadOrders"')}: "where": "loadOrders" is on a step that exists today`));
  assert.equal(existsSync(out), false);
});

test("every broken rule is reported at once, each with its line", () => {
  const dir = repo();
  const data = plan();
  caseCols(data)[0].steps[1].mark = "~";
  delete settledOf(data)[1].alternatives;
  step(data).gist = Array.from({ length: 95 }, () => "word").join(" ");
  const file = write(dir, data);
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
  assert.equal(run.status, 1);
  assert.match(run.stderr, new RegExp(`${at(file, '"today": [')}: a case's "today" is how it runs now, so its steps take no "mark"`));
  assert.match(run.stderr, /Claude's call lists in "alternatives" what else the author could pick/);
  assert.match(run.stderr, /a step's "gist" is 90 words or fewer; this one is 95/);
});

test("the fingerprint leaves out approved, reviewPage, build and spacing, and a plan approved at it shows Approved", () => {
  const dir = repo();
  write(dir, plan());
  const fp = draw(dir, "fingerprint", "docs/plans/retry.json").stdout.trim();
  assert.match(fp, /^[0-9a-f]{7}$/);
  const file = path.join(dir, "docs/plans/retry.json");
  writePage(file, { ...plan(), approved: `Ana · 2026-11-01T09:30:00-05:00 · ${fp}`, reviewPage: "https://example.com/p", build: [{ state: "now" }] }, JSON.stringify);
  assert.equal(draw(dir, "fingerprint", "docs/plans/retry.json").stdout.trim(), fp);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(JSON.parse(run.stdout).approved, true);
  const html = readFileSync(out, "utf8");
  assert.ok(html.includes('<span class="approved">Approved</span>'));
  assert.ok(!html.includes('class="approve-btn"'));
  assert.ok(!html.includes("https://example.com/p"));
  assert.ok(html.includes("Accepted with the plan, 2026-11-01 09:30:00 -05:00"));
  assert.ok(!html.includes('class="flip"'));

  writePage(file, { ...plan(), approved: `Ana · 2026-11-01 · ${fp}` }, JSON.stringify);
  const dated = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(dated.status, 1);
  assert.match(dated.stderr, /"approved" is "<who> · <YYYY-MM-DDTHH:MM:SS±HH:MM> · <fingerprint>"/);
});

test("a drawing outlines only what changed since the author last read the plan, and nothing before they have", () => {
  const dir = repo();
  write(dir, plan());
  const out = path.join(dir, "page.html");
  assert.equal(JSON.parse(draw(dir, "plan", "docs/plans/retry.json", "--out", out).stdout).outlined, 0);
  draw(dir, "seen", "docs/plans/retry.json");
  const data = plan();
  caseCols(data)[0].steps[1].text = "Load the order and its lines";
  settledOf(data)[0].text = "Retry only a timeout, never a refusal";
  write(dir, data);
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(run.stdout).outlined, 2);
  const html = readFileSync(out, "utf8");
  assert.match(html, /class="n since">Load the order and its lines/);
  assert.match(html, /Outlined: changed since the page you last read/);
});

// The page drawn once `change` has edited the plan's steps, or anything else in it.
const drawnPlan = (change) => {
  const dir = repo();
  const data = plan();
  change(data.sections[1].content, data);
  write(dir, data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  return readFileSync(out, "utf8");
};

test("in each browser tried, a click on a name shows its line beside it, and neither the page nor the modal moves", () => {
  const seen = observation("browsers/closed-row").evidence;
  assert.ok(seen.length >= 2);
  for (const browser of seen) {
    assert.deepEqual(browser.nameClick, { pageStays: true, tipShown: true, lineInTip: true, backStaysHidden: true, keysMoveIntoTip: true, focusBackOnName: true, clickElsewhereCloses: true }, browser.name);
    assert.deepEqual(browser.nameClickInModal, { modalStays: true, flowStays: true, tipShown: true }, browser.name);
  }
});

test("with a real click and a real tap in Chrome, a name shows its line, the page stays, and anywhere else closes it", () => {
  const { nameClick, clickElsewhere, nameTap, tapElsewhere } = observation("browsers/closed-row").evidence.find((browser) => browser.realInput).realInput;
  assert.deepEqual({ nameClick, clickElsewhere, nameTap, tapElsewhere }, {
    nameClick: { pageStays: true, tipShown: true, backStaysHidden: true },
    clickElsewhere: { tipHidden: true },
    nameTap: { pageStays: true, tipShown: true },
    tapElsewhere: { tipHidden: true },
  });
});

test("with real input in Chrome, a name's line stays for the pointer to reach, and a link in it can be followed by mouse and keys", () => {
  const { tip } = observation("browsers/closed-row").evidence.find((browser) => browser.realInput).realInput;
  assert.deepEqual(tip, {
    clickKeepsItAsPointerLeaves: true,
    clickElsewhereClosesIt: true,
    pointerCrossesToIt: true,
    pointingAtNameInItKeepsIt: true,
    clickingNameInItShowsThatLine: true,
    linkInItFollowedByMouse: true,
    followingItClosesIt: true,
    enterMovesIntoIt: true,
    linkInItFollowedByKeys: true,
    escClosesItAndFocusReturns: true,
    escInModalClosesItFirst: true,
  });
});

test("a flow's modal is the script's, so a page where the script doesn't run has none", () => {
  const html = drawnPlan(() => {});
  assert.doesNotMatch(html.slice(0, html.indexOf("<script>")), /<dialog/);
});

const drawn = (data) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-review-"));
  const file = path.join(dir, "review.json");
  writePage(file, JSON.parse(data));
  const run = spawnSync(process.execPath, [script, "explain", file, "--out", path.join(dir, "page.html")], { encoding: "utf8" });
  return { run, html: run.status === 0 ? readFileSync(path.join(dir, "page.html"), "utf8") : "" };
};

test("an explanation's flows stay drawn in full", () => {
  const { run, html } = drawn(JSON.stringify({
    title: "A page",
    sections: [{ heading: "How it works", content: [{ flow: { name: "Export an order", steps: [{ keyword: "Starts", text: "Ana presses Export", mark: "+" }] } }] }],
  }));
  assert.equal(run.status, 0, run.stderr);
  assert.ok(html.includes('<section class="flowbox" id="f-export-an-order"><h3>Export an order</h3><figure>'));
  assert.ok(html.includes("Starts: Ana presses Export"));
  assert.doesNotMatch(html, /<details/);
});

test("an explanation renders sequential lessons in Guided mode with progress strip, standalone cards, inline quizzes, and decision after lessons", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const out = path.join(dir, "page.html");
  const file = writePage(path.join(dir, "explain.json"), JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8")));
  const run = spawnSync(process.execPath, [script, "explain", file, "--out", out, "--whole"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const meta = JSON.parse(run.stdout);
  assert.equal(meta.lessons, 2);
  assert.equal(meta.quizzes, 2);
  assert.equal(meta.diagrams, 1);
  const html = readFileSync(out, "utf8");
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<dt id="n-warehouse-service" data-also="warehouse">/);
  assert.match(html, /class="n here">A timed-out export is retried once/);
  assert.ok(html.includes('data-diagram="true"'), "upfront interactive impact diagram rendered");
  assert.ok(html.includes('class="explain-prose"'), "high-cohesion causal explain prose rendered");
  assert.ok(html.includes('class="examples-grid"'), "contrasting examples grid rendered");
  assert.ok(html.includes('<details class="deep-dive">'), "collapsible Go deeper panel rendered");
  // Guided mode strip, pills, mode switch, and Next/Prev navigation are drawn in order.
  const order = [
    '<dl class="card-terms" aria-label="Terms on this card">',
    '<nav class="seq-bar" aria-label="Lesson sequence">',
    'data-seq-target="0"',
    'Slow warehouse',
    'data-seq-target="1"',
    'Retry rules',
    'data-seq-target="2"',
    'The decision',
    'data-mode="guided" aria-pressed="true">One at a time</button>',
    'data-mode="all" aria-pressed="false">All lessons</button>',
    '<li class="lesson active" id="lesson-1" data-seq="0">',
    'class="qz" id="quiz-1" data-answer="A" data-seq-owner="0"',
    'Next: Retry rules →',
    '<li class="lesson" id="lesson-2" data-seq="1">',
    'class="qz" id="quiz-2" data-answer="B" data-seq-owner="1"',
    'Next: The decision →',
    '<section class="seq-decision" id="s-the-decision" data-seq="2">',
    'data-line="A · Retry once"',
  ].map((w) => [w, html.indexOf(w)]);
  for (const [w, at] of order) assert.ok(at >= 0, w);
  assert.deepEqual(order.map(([, at]) => at), order.map(([, at]) => at).sort((a, b) => a - b));
  assert.ok(html.slice(html.indexOf('id="lesson-1"')).includes('<dl class="card-terms" aria-label="Terms on this card">'), "lesson 1 cards also surface inline terms");
  assert.ok(!html.includes('class="cmt"'), "an explanation has no Comment buttons");
});

test("an explanation refuses a choice placed before Lessons, in order, and enforces lesson structure", () => {
  const explained = (change) => {
    const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
    change(data);
    return drawn(formatJson(data));
  };
  const beforeLessons = explained((d) => {
    const idx = d.sections.findIndex((s) => s.heading === "The decision");
    const [dec] = d.sections.splice(idx, 1);
    d.sections.splice(1, 0, dec);
  });
  assert.equal(beforeLessons.run.status, 1);
  assert.match(beforeLessons.run.stderr, /teach before deciding: a "choice" comes after "Lessons, in order", not before/);

  const outsideSection = explained((d) => {
    const lesson = structuredClone(d.sections.find((s) => s.heading === "Lessons, in order").content[0]);
    d.sections[0].content.push(lesson);
  });
  assert.equal(outsideSection.run.status, 1);
  assert.match(outsideSection.run.stderr, /a "lesson" stands under "Lessons, in order"/);

  const nonLessonInSection = explained((d) => {
    d.sections.find((s) => s.heading === "Lessons, in order").content.push({ p: "Not a lesson." });
  });
  assert.equal(nonLessonInSection.run.status, 1);
  assert.match(nonLessonInSection.run.stderr, /Lessons, in order holds only lessons, in sequential order/);
});

test("each lesson and step is read from its own file, named by its path inside the page's folder, and a failure in it names that file", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const file = path.join(dir, "e.json");
  const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
  const lessons = (d) => d.sections.find((s) => s.heading === "Lessons, in order").content;
  const explain = () => spawnSync(process.execPath, [script, "explain", file, "--out", path.join(dir, "page.html")], { encoding: "utf8" });
  const refusedAt = (words, message) => {
    const run = explain();
    assert.equal(run.status, 1);
    assert.match(run.stderr, new RegExp(`${at(file, words)}: ${message}`));
  };

  writePage(file, data);
  assert.equal(explain().status, 0);

  const page = JSON.parse(readFileSync(file, "utf8"));
  lessons(page)[1] = { lesson: lessons(data)[1].lesson };
  writeFileSync(file, `${formatJson(page)}\n`);
  refusedAt('"lesson": {', 'each lesson is written in a file of its own, and named here by its path from this file\'s folder: "lesson": "e/lessons/01.json"');

  for (const [ref, message] of [
    ["../outside.json", '"\\.\\./outside\\.json" is not a \\.json file inside e/, the folder named after this file'],
    ["e/lessons/01.json", '"e/lessons/01\\.json" is named twice: each lesson has a file of its own'],
    ["e/lessons/09.json", '"e/lessons/09\\.json" is not there'],
  ]) {
    lessons(page)[1] = { lesson: ref };
    writeFileSync(file, `${formatJson(page)}\n`);
    const run = explain();
    assert.equal(run.status, 1);
    assert.match(run.stderr, new RegExp(`e\\.json line \\d+: ${message}`));
  }

  lessons(page)[1] = { lesson: "e/lessons/02.json" };
  writeFileSync(file, `${formatJson(page)}\n`);
  writeFileSync(path.join(dir, "e/lessons/02.json"), '{\n  "title": "x",\n  "gist": "y",\n}\n');
  const broken = explain();
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /e\/lessons\/02\.json line 4: /);

  writePage(file, data);
  const second = path.join(dir, "e/lessons/02.json");
  const lesson = JSON.parse(readFileSync(second, "utf8"));
  lesson.quiz.answer = "D";
  writeFileSync(second, `${formatJson(lesson)}\n`);
  const wrong = explain();
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /e\/lessons\/02\.json line \d+: /);
  assert.doesNotMatch(wrong.stderr, /e\.json line/);
});

test("--only checks one lesson's file in its page before the other lessons exist, and reports only what is wrong in it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const file = writePage(path.join(dir, "e.json"), JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8")));
  const second = path.join(dir, "e/lessons/02.json");
  const lesson = JSON.parse(readFileSync(second, "utf8"));
  rmSync(path.join(dir, "e/lessons/01.json"));
  const only = (ref) => spawnSync(process.execPath, [script, "explain", file, "--only", ref, "--out", path.join(dir, "page.html")], { encoding: "utf8" });

  const ok = only(second);
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(JSON.parse(ok.stdout), { checked: second });
  assert.equal(existsSync(path.join(dir, "page.html")), false, "--only draws nothing");

  lesson.gist = Array(100).fill("word").join(" ");
  writeFileSync(second, `${formatJson(lesson)}\n`);
  const long = only(second);
  assert.equal(long.status, 1);
  assert.match(long.stderr, new RegExp(`${at(file, '"gist": "word')}: a lesson's "gist" is 90 words or fewer`));
  assert.doesNotMatch(long.stderr, /01\.json/);

  const none = only(path.join(dir, "e/lessons/07.json"));
  assert.equal(none.status, 1);
  assert.match(none.stderr, /e\.json line 1: this file names no lesson or step at "e\/lessons\/07\.json"/);
});

test("--only reports a failure in the checked file however its path is written, and never another file's", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const file = writePage(path.join(dir, "e.json"), JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8")));
  const only = (...args) => spawnSync(process.execPath, [script, "explain", file, "--only", ...args], { encoding: "utf8" });
  const first = path.join(dir, "e/lessons/01.json");
  const second = path.join(dir, "e/lessons/02.json");
  const lesson = JSON.parse(readFileSync(first, "utf8"));
  lesson.gist = Array(100).fill("word").join(" ");
  writeFileSync(first, `${formatJson(lesson)}\n`);

  const clean = only(realpathSync(second));
  assert.equal(clean.status, 0, clean.stderr);
  const long = only(realpathSync(first));
  assert.equal(long.status, 1);
  assert.match(long.stderr, /e\/lessons\/01\.json line \d+: a lesson's "gist" is 90 words or fewer/);

  writeFileSync(second, '{\n  "title": "x",\n}\n');
  const broken = only(second);
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /e\/lessons\/02\.json line 3: /);

  const bare = spawnSync(process.execPath, [script, "explain", file, "--only"], { encoding: "utf8" });
  assert.equal(bare.status, 2);
  assert.equal(bare.stdout, "", "--only with no file draws nothing");
});

test("on a plan, --only checks one step's file, and a step's own rule names that file", () => {
  const dir = repo();
  const data = plan();
  step(data).unknown = true;
  write(dir, data);
  const file = path.join(dir, "docs/plans/retry.json");
  const only = spawnSync(process.execPath, [script, "plan", file, "--only", path.join(dir, "docs/plans/retry/steps/01.json")], { encoding: "utf8" });
  assert.equal(only.status, 1);
  assert.match(only.stderr, new RegExp(`${at(file, '"unknown": true')}: "unknown": true marks the step that tests "whole"'s "unknown"`));
  delete step(data).unknown;
  write(dir, data);
  const ok = spawnSync(process.execPath, [script, "plan", file, "--only", path.join(dir, "docs/plans/retry/steps/01.json")], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
});

test("a plan's fingerprint holds every step's file, so editing a step after approval shows", () => {
  const dir = repo();
  write(dir, plan());
  const fp = draw(dir, "fingerprint", "docs/plans/retry.json").stdout.trim();
  const stepFile = path.join(dir, "docs/plans/retry/steps/01.json");
  const s = JSON.parse(readFileSync(stepFile, "utf8"));
  writeFileSync(stepFile, JSON.stringify(s));
  assert.equal(draw(dir, "fingerprint", "docs/plans/retry.json").stdout.trim(), fp, "spacing in a step's file changes nothing");
  s.see = "order-1042.csv after two retries";
  writeFileSync(stepFile, `${formatJson(s)}\n`);
  assert.notEqual(draw(dir, "fingerprint", "docs/plans/retry.json").stdout.trim(), fp);
});

test("an explanation records each decision the way a plan does, and Claude's call stands until it is flipped", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const file = path.join(dir, "e.json");
  const run = (settled) => {
    const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
    data.sections.find((s) => s.heading === "Already settled").content[0].settled = settled;
    writePage(file, data);
    return spawnSync(process.execPath, [script, "explain", file, "--out", path.join(dir, "p.html")], { encoding: "utf8" });
  };
  const refused = run([{ who: "Ana", text: "Retry only a timeout" }]);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /a settled item says "how" it was decided/);
  const drawnOk = run([
    { who: "Ana", how: "said", at: "2026-11-01T09:00:00-05:00", text: "Retry only a timeout" },
    { who: "Claude", how: "claude", text: "Wait 30 seconds before the retry", alternatives: ["Retry at once"] },
  ]);
  assert.equal(drawnOk.status, 0, drawnOk.stderr);
  const html = readFileSync(path.join(dir, "p.html"), "utf8");
  assert.ok(html.includes("Stands unless you flip it"));
  assert.ok(!html.includes("Accepted when you approve"));
  assert.ok(html.includes('data-line="call 1 B"'));
});

test("an explanation draws how something works as cases of one chart, each picturing its example, with no marks", () => {
  const page = (kase) => {
    const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
    data.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.cases = [kase];
    return drawn(formatJson(data));
  };
  const caseSteps = [{ text: "Ana exports order 1042", kind: "start", shows: { html: ["<b>order 1042</b>"] } }, { text: "The file downloads", result: "ok" }];
  const ok = page({ title: "The warehouse answers at once", gets: "Ana gets her file", steps: caseSteps });
  assert.equal(ok.run.status, 0, ok.run.stderr);
  assert.ok(ok.html.includes("The warehouse answers at once"));
  assert.match(page({ title: "t", gets: "g", steps: [{ ...caseSteps[0], mark: "+" }] }).run.stderr, /"steps" show how it works now, so they take no "mark"/);
  assert.match(page({ title: "t", gets: "g", steps: [{ text: "Ana exports", kind: "start" }] }).run.stderr, /a case draws its example as a picture/);
  assert.match(page({ title: "t", gets: "g", today: caseSteps }).run.stderr, /a case has "today" and "after", for a change, or "steps" alone/);
});

test("a step names the part of the system it runs in, drawn above its words", () => {
  const dir = repo();
  const data = plan();
  const [, after] = caseCols(data);
  after.steps[1].part = "the export worker (new)";
  write(dir, data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  assert.ok(readFileSync(out, "utf8").includes('<span class="part">the export worker (new)</span>'));
});

test("a plan's case is a change, today beside after", () => {
  const dir = repo();
  const data = plan();
  const kase = step(data).cases[0];
  kase.steps = kase.after;
  delete kase.today;
  delete kase.after;
  write(dir, data);
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
  assert.equal(run.status, 1);
  assert.match(run.stderr, /a plan's case is a change: it has "today" and "after"/);
});

test("a JSON mistake names its line and what was expected there", () => {
  const cases = [
    ['{\n  "title": "t"\n  "sections": []\n}', /line 3: expected , or } after the value of "title"/],
    ['{\n  "title": "t",\n  "sections": [],\n}', /line 4: expected a "key" in quotes, found "}" \(a comma before } is not allowed\)/],
    ['{\n  "title": "a\nb",\n  "sections": []\n}', /line 2: a string runs past the end of its line/],
    ['{\n  "title": "t",\n  "title": "u",\n  "sections": []\n}', /line 3: "title" appears twice/],
    ['{\n  "title": "t",\n  "sections": [1, 2,]\n}', /line 3: a comma before \] is not allowed/],
  ];
  for (const [text, message] of cases) assert.throws(() => readJson(text), message);
});

test("a key the format doesn't give, or answers on a step that asks nothing, is refused at its line", () => {
  const unknown = '{\n  "title": "t",\n  "sections": [\n    { "heading": "s", "content": [ { "p": "x", "colour": "red" } ] }\n  ]\n}';
  assert.throws(() => readDocument(unknown), /line 4: each item of "content" is one object with one key/);
  const typo = '{\n  "title": "t",\n  "sectons": []\n}';
  assert.throws(() => readDocument(typo), /line 3: "sectons" is not a key here/);
  const answers = formatJson({ title: "t", sections: [{ heading: "s", content: [{ chart: { steps: [{ text: "A step", answers: [{ label: "yes", steps: [{ text: "x" }] }] }] } }] }] });
  assert.throws(() => readDocument(answers), /only a step of "kind": "question" has answers/);
});

test("answers under a question fan out, one answer sits beside it, and inner steps go in a box of their own", () => {
  const { doc } = readDocument(formatJson({
    title: "t",
    sections: [{ heading: "s", content: [{ chart: { steps: [
      { text: "Many?", kind: "question", answers: [{ label: "yes", steps: [{ text: "one" }] }, { label: "no", steps: [{ text: "two" }] }] },
      { text: "One?", kind: "question", answers: [{ label: "yes", steps: [{ text: "only" }] }] },
      { text: "A step", inner: [{ text: "under it" }] },
    ] } }] }],
  }));
  const [many, one, st] = doc.sections[0].nodes[0].chart.items;
  assert.deepEqual(many.lanes.map((l) => [l.label, l.items[0].text]), [["yes", "one"], ["no", "two"]]);
  assert.equal(one.lanes.length, 1);
  assert.equal(st.inner[0].text, "under it");
});

test("a link goes only to the web, mail or the page itself, and bold/links wrapping inline code render cleanly", () => {
  assert.equal(inline("[x](javascript:alert(1))"), "x)");
  assert.equal(inline("(*a [l](http://h/x*y)"), '(*a <a href="http://h/x*y">l</a>');
  assert.equal(inline("[see](#s-names) **it**"), '<a href="#s-names">see</a> <strong>it</strong>');
  assert.equal(inline("**before any `await`** and **popup (`target=\"_blank\"`) scope**"), '<strong>before any <code>await</code></strong> and <strong>popup (<code>target=&quot;_blank&quot;</code>) scope</strong>');
  assert.equal(inline("**allow `0.0.0.0/0` or `*` origins** and `[a](https://x)` and [`fn()`](https://y)"), '<strong>allow <code>0.0.0.0/0</code> or <code>*</code> origins</strong> and <code>[a](https://x)</code> and <a href="https://y"><code>fn()</code></a>');
  assert.equal(inline("*note `x*y` here*"), "<em>note <code>x*y</code> here</em>");
});

test("a step's picture is drawn inside its card under its words, saying where it came from or that it was drawn for the page", () => {
  const dir = repo();
  const data = plan();
  const [today, after] = caseCols(data);
  today.steps[0].shows = { html: ["<table>", "<tr><th>Order</th><td>1042</td></tr>", "</table>"], from: "the warehouse's answer" };
  after.steps[0].shows = { html: ['<svg viewBox="0 0 40 10"><rect width="40" height="10" fill="#ccc"/><text x="2" y="8">1042</text></svg>'] };
  write(dir, data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  const html = readFileSync(out, "utf8");
  assert.ok(html.includes('Ana exports order 1042<span class="where">exportOrder</span><div class="pic"><table>\n<tr><th>Order</th><td>1042</td></tr>\n</table></div><div class="pic-src">the warehouse\'s answer</div>'));
  assert.ok(html.includes('<text x="2" y="8">1042</text></svg></div><div class="pic-src">Drawn for this page</div>'));
});

test("a picture drawn once at the top of the file is shown by each step that names it, and is checked once", () => {
  const dir = repo();
  const named = () => {
    const data = plan();
    const [today, after] = caseCols(data);
    today.steps[0].shows = { use: "order 1042, ready" };
    after.steps[0].shows = { use: "order 1042, ready" };
    data.pictures["order 1042, ready"] = { html: ["<table>", "<tr><th>Order</th><td>1042</td></tr>", "</table>"], from: "the warehouse's answer" };
    return data;
  };
  write(dir, named());
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  const drawnOnce = 'Ana exports order 1042<span class="where">exportOrder</span><div class="pic"><table>\n<tr><th>Order</th><td>1042</td></tr>\n</table></div><div class="pic-src">the warehouse\'s answer</div>';
  assert.equal(readFileSync(out, "utf8").split(drawnOnce).length - 1, 2, "both steps hold the picture");

  const sources = (data) => readDocument(formatJson(data)).doc.sections[1].nodes[0].cases[0].chart.columns.map((c) => c.items[0].source);
  const changed = named();
  changed.pictures["order 1042, ready"].html[1] = "<tr><th>Order</th><td>1043</td></tr>";
  assert.notDeepEqual(sources(changed), sources(named()));

  const refused = (change, message) => {
    const data = named();
    change(data);
    const file = write(dir, data);
    const again = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "refused.html"));
    assert.equal(again.status, 1);
    const said = message(file);
    assert.match(again.stderr, said);
    return again.stderr;
  };
  const csteps = (data) => caseCols(data).map((c) => c.steps[0]);
  refused((d) => { csteps(d)[0].shows.use = "order 7"; }, (file) => new RegExp(`${at(file, '"use": "order 7"')}: "use": "order 7" names no picture under "pictures"`));
  refused((d) => { for (const s of csteps(d)) delete s.shows; }, () => /the picture "order 1042, ready" is shown by no step/);
  refused((d) => { csteps(d)[0].shows.html = ["<b>1042</b>"]; }, () => /a "shows" naming a picture with "use" takes no "html" or "from"/);
  const unsafe = refused((d) => { d.pictures["order 1042, ready"].html[1] = '<tr><td onclick="go()">1042</td></tr>'; }, (file) => new RegExp(`${at(file, "onclick")}: a picture holds no \`onclick\``));
  assert.equal(unsafe.split("a picture holds no `onclick`").length - 1, 1, "a named picture's problem is reported once, though two steps show it");
  const copied = (d) => { csteps(d)[1].shows = { html: [...d.pictures["order 1042, ready"].html] }; };
  refused(copied, (file) => new RegExp(`this picture is written out at line ${lineOf(file, '"order 1042, ready": {').n} too: draw it once under "pictures"`));
});

test("a picture that runs, loads or styles anything, holds an id, or leaves a tag open is refused at its line", () => {
  const dir = repo();
  const data = plan();
  caseCols(data)[0].steps[0].shows = { html: [
    '<img src="https://tracker.example.com/open.gif">',
    "<style>table{display:none}</style>",
    '<div id="w-exportorder" onclick="go()">',
    "<span>left open",
  ] };
  const file = write(dir, data);
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
  assert.equal(run.status, 1);
  assert.match(run.stderr, new RegExp(`${at(file, "open.gif")}: a picture holds no \`<img>\``));
  assert.match(run.stderr, new RegExp(`${at(file, "open.gif")}: a picture holds no \`src\``));
  assert.match(run.stderr, new RegExp(`${at(file, "<style>")}: a picture holds no \`<style>\``));
  assert.match(run.stderr, new RegExp(`${at(file, "onclick")}: a picture holds no \`id\``));
  assert.match(run.stderr, new RegExp(`${at(file, "onclick")}: a picture holds no \`onclick\``));
  assert.match(run.stderr, new RegExp(`${at(file, "left open")}: \`<span>\` is never closed`));
});

test("a flow's step takes no picture", () => {
  const { run } = drawn(JSON.stringify({ title: "A page", sections: [{ heading: "How it works", content: [{ flow: { name: "Export", steps: [{ keyword: "Starts", text: "Ana presses Export", shows: { html: ["<b>order 1042</b>"] } }] } }] }] }));
  assert.equal(run.status, 1);
  assert.match(run.stderr, /a flow's step takes no picture/);
});

// An explanation whose first lesson quiz `change` has edited, drawn: its file, the run, and the page.
const explainedQuiz = (change) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
  change(data.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.quiz, data);
  const file = path.join(dir, "explain.json");
  writePage(file, data);
  const out = path.join(dir, "page.html");
  const run = spawnSync(process.execPath, [script, "explain", file, "--out", out], { encoding: "utf8" });
  return { file, run, html: run.status === 0 ? readFileSync(out, "utf8") : "" };
};

test("an inline quiz checks per-option why, scenario visuals, option symmetry, no result marks, and varied answer letters", () => {
  const refused = (change, message) => {
    const { run } = explainedQuiz(change);
    assert.equal(run.status, 1, `expected failure for ${message}`);
    assert.match(run.stderr, message);
  };
  refused((q) => { delete q.shows; }, /a quiz shows its scenario as "shows" \(a picture\) or "steps" \(a chart\)/);
  refused((q) => { q.steps = [{ text: "Ana exports order 1042", kind: "start" }]; }, /and never both/);
  refused((q) => { delete q.shows; q.steps = [{ text: "Ana exports order 1042", kind: "start" }]; }, /a quiz using "steps" draws its scenario as a picture/);
  refused((q) => { delete q.options[0].why; }, /needs "why"/);
  refused((q) => { q.options[0].why = Array.from({ length: 91 }, () => "word").join(" "); }, /a quiz option's "why" is 90 words or fewer; this one is 91/);
  refused((q) => { q.options[1].shows = { use: "order 1042, ready" }; }, /either every quiz option holds a picture \("shows"\) or none does/);
  refused((q) => { q.options[1].steps = [{ text: "Next step", kind: "start" }]; }, /either every quiz option charts its "steps" or none does/);
  refused((q) => { for (const o of q.options) o.steps = [{ text: "Step", kind: "start", result: "ok" }]; }, /an option's chart carries no ✓ or ✗/);
  refused((q, d) => {
    q.answer = "B";
    d.sections.find((s) => s.heading === "Lessons, in order").content[1].lesson.quiz.answer = "B";
  }, /the right option sits in the same place in every quiz/);

  // Symmetric option pictures pass and render inside each option card with per-option feedback blocks.
  const ok = explainedQuiz((q) => { for (const o of q.options) o.shows = { use: "order 1042, ready" }; });
  assert.equal(ok.run.status, 0, ok.run.stderr);
  const qz = ok.html.slice(ok.html.indexOf('id="quiz-1"'), ok.html.indexOf('id="lesson-2"'));
  assert.equal(qz.split('<div class="opt-pic">').length - 1, 3);
  assert.equal(qz.split('<div class="opt-fb" hidden>').length - 1, 3);
});

test("standalone cards automatically surface Names definitions inside the card, even when a term appears only in the picture", () => {
  const dir = repo();
  const data = plan();
  data.sections.push({
    heading: "Names",
    content: [{ names: [
      { name: "backoff window", usual: "retry delay", text: "the 30-second pause before trying again" },
      { name: "warehouse service", also: ["warehouse"], text: "the service holding stock" },
    ] }],
  });
  // Mention "backoff window" ONLY inside Frame 1's HTML picture, and "warehouse" in the quiz prompt.
  step(data).how.frames[0].shows = { html: ["<div><b>order 1042</b> · backoff window: 30 s</div>"] };
  step(data).quiz.question = "Ana exports order 1042 and the warehouse times out after 30 s. What happens next?";
  write(dir, data);
  const out = path.join(dir, "page.html");
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  const html = readFileSync(out, "utf8");
  const frame1 = html.slice(html.indexOf('<li class="frame cell">'), html.indexOf('<span class="fn">2</span>'));
  assert.ok(frame1.includes('<dl class="card-terms" aria-label="Terms on this card">'), "inline term strip rendered inside frame 1");
  assert.ok(frame1.includes('<dt>backoff window <span class="usual">(retry delay)</span></dt><dd>the 30-second pause before trying again</dd>'));
  // Quiz card mentioning "warehouse" also gets inline card terms.
  const quizHtml = html.slice(html.indexOf('id="quiz-1"'), html.indexOf('You will see:'));
  assert.ok(quizHtml.includes('<dl class="card-terms" aria-label="Terms on this card">'));
  assert.ok(quizHtml.includes("<dt>warehouse service</dt><dd>the service holding stock</dd>"));
});

test("a question for the author draws the example: on a step of today in a plan, of an option in an explanation", () => {
  const dir = repo();
  const data = plan();
  const choice = {
    number: 1, question: "Ana's export times out twice. Is it retried again?", today: [{ text: "Ana sees the export fail", kind: "start" }], recommended: "No", alternatives: ["Yes"],
    options: [{ name: "Retry once", steps: [{ text: "One retry", kind: "start", shows: shown }] }, { name: "Keep retrying", steps: [{ text: "Many retries", kind: "start" }] }],
    why: "A warehouse that is down would hold her export forever.",
    decides: "Whether the warehouse is ever down for long.",
  };
  askAuthor(data, choice);
  const file = write(dir, data);
  const out = path.join(dir, "page.html");
  const bare = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, new RegExp(`${at(file, '"choices": [', 1)}: a question for the author draws its case as a picture \\("shows"\\) on a step of "today"`));

  choice.today[0].shows = shown;
  write(dir, data);
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", out);
  assert.equal(run.status, 0, run.stderr);
  const html = readFileSync(out, "utf8");
  const today = html.slice(html.indexOf("How it works today"), html.indexOf('class="picks"'));
  assert.ok(today.includes('Ana sees the export fail<div class="pic"><table>'), "today holds its picture");

  const explained = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
  for (const o of explained.sections.flatMap((s) => s.content).find((n) => n.choice).choice.options) for (const st of o.steps) delete st.shows;
  writePage(path.join(dir, "explain.json"), explained);
  const refused = draw(dir, "explain", "explain.json", "--out", out);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /a choice draws its case as a picture \("shows"\) on a step of an option's chart/);
});

test("in each browser tried, a click on a name inside an option's card picks nothing, a click elsewhere on it picks it, and a picture's words stay as written", () => {
  const seen = observation("browsers/closed-row").evidence;
  assert.ok(seen.length >= 2);
  for (const browser of seen) {
    const { nameInCard, cardClick, pictureWords } = browser;
    assert.deepEqual({ nameInCard, cardClick, pictureWords }, {
      nameInCard: { tipShown: true, notPicked: true },
      cardClick: { picked: true, feedbackShown: true },
      pictureWords: { namesLinked: 0, drawn: true, inFull: true },
    }, browser.name);
  }
});

test("each of Claude's calls under Already settled can be flipped to one of its alternatives, which adds its call to the answers", () => {
  const html = drawnPlan(() => {});
  assert.ok(html.includes('<table class="decided">'));
  assert.ok(html.includes('<span class="by said">Ana said</span>'));
  assert.ok(html.includes("2026-11-01 09:00:00 -05:00"));
  assert.ok(html.includes('<span class="by claude">Claude\'s call 1</span>'));
  assert.ok(html.includes("Accepted when you approve"));
  assert.ok(html.includes('data-line="call 1 B"><span class="letter">B</span><span>Retry at once</span>'));
  assert.ok(html.includes('data-line="call 1 C"><span class="letter">C</span><span>Wait a minute</span>'));
  assert.ok(html.includes('<div class="flipped-line">'));
});

test("a plan's settled item says how it was decided, and when unless it is Claude's call", () => {
  const refused = (change, message) => {
    const dir = repo();
    const data = plan();
    change(settledOf(data));
    write(dir, data);
    const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
    assert.equal(run.status, 1);
    assert.match(run.stderr, message);
  };
  refused((rows) => { delete rows[0].how; }, /says "how" it was decided/);
  refused((rows) => { rows[0].how = "guessed"; }, /"how" is one of "chose", "said", "rule", "claude"/);
  refused((rows) => { rows[0].at = "2026-11-01"; }, /says when, in "at": YYYY-MM-DDTHH:MM:SS±HH:MM/);
  refused((rows) => { rows[1].at = "2026-11-01T09:00:00-05:00"; }, /Claude's call takes no "at"/);
  refused((rows) => { rows[0].alternatives = ["Retry everything"]; }, /only Claude's call lists "alternatives"/);
});

test("a plan's cases sit in its steps, each drawing its example and marking what changes after, and it has no flows, lessons or told", () => {
  const refused = (change, message) => {
    const dir = repo();
    const data = plan();
    change(data);
    write(dir, data);
    const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
    assert.equal(run.status, 1);
    assert.match(run.stderr, message);
  };
  refused((d) => d.sections.splice(1, 1), /a plan has a "What will happen, in order" section/);
  refused((d) => { delete caseCols(d)[0].steps[0].shows; }, /a case draws its example as a picture/);
  refused((d) => { for (const s of caseCols(d)[1].steps) delete s.mark; delete caseCols(d)[1].steps[1].answers[0].steps[0].mark; }, /mark the steps of "after" that are new/);
  refused((d) => { step(d).how.more = [{ flow: { name: "Export", steps: [{ keyword: "Starts", text: "Ana presses Export" }] } }]; }, /each item of "more" is one of \{ "p": … \}, \{ "list": … \}, \{ "numbered": … \}, \{ "table": … \}, \{ "code": … \}, \{ "chart": … \}, \{ "diagram": … \}/);
  refused((d) => { d.sections[1].content.push({ flow: { name: "Export", steps: [{ keyword: "Starts", text: "Ana presses Export" }] } }); }, /a plan has no "flow"/);
  refused((d) => { d.sections[1].content.push({ case: structuredClone(step(d).cases[1]) }); }, /a plan's case sits in the "cases" of the step that makes its "after" come true/);
  refused((d) => { d.sections.push({ heading: "How it's built", content: [{ p: "Code." }] }); }, /"How it's built" is not a plan section/);
  refused((d) => { d.sections.splice(2, 0, { heading: "Check your reading", content: [{ p: "x" }] }); }, /"Check your reading" is not a plan section/);
  refused((d) => { d.told = { at: "2026-11-21T16:40:00-05:00", said: "old" }; }, /"told" is not a key here/);
});

// A plan changed by `change`, drawn, refused with every message given.
const refusedPlan = (change, ...messages) => {
  const dir = repo();
  const data = plan();
  change(data);
  const file = write(dir, data);
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
  assert.equal(run.status, 1, `drawn though it should be refused: ${messages.join(", ")}`);
  for (const message of messages) assert.match(run.stderr, typeof message === "function" ? message(file) : message);
  return run.stderr;
};

// The fixture plan, drawn in a repository holding the code its cases name.
function drawnFixture(change = () => {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "page-test-"));
  const git = (...a) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  mkdirSync(path.join(dir, "invoices"));
  writeFileSync(path.join(dir, "invoices/upload.py"), "def upload(path):\n    pass\n");
  writeFileSync(path.join(dir, "invoices/read.py"), "def read_invoice(path):\n    return None\n\n\ndef read_letters(page):\n    return []\n\n\ndef lines_of(letters):\n    return []\n");
  git("add", ".");
  git("commit", "-q", "-m", "invoices");
  mkdirSync(path.join(dir, "docs/plans"), { recursive: true });
  const data = JSON.parse(readFileSync(path.join(here, "fixtures/plan.json"), "utf8"));
  change(data);
  const file = path.join(dir, "docs/plans/read-invoice-words.json");
  writePage(file, data);
  const out = path.join(dir, "page.html");
  const run = spawnSync(process.execPath, [script, "plan", file, "--out", out], { encoding: "utf8" });
  return { run, file, html: run.status === 0 ? readFileSync(out, "utf8") : "" };
}

test("the fixture plan passes every check and draws as guided sequential steps with inline quizzes and card terms", () => {
  const { run, html } = drawnFixture();
  assert.equal(run.status, 0, run.stderr);
  const result = JSON.parse(run.stdout);
  assert.deepEqual(Object.keys(result), ["page", "fingerprint", "approved", "cases", "questions", "quizzes", "diagrams", "minutes", "gist", "steps", "outlined"]);
  assert.deepEqual([result.cases, result.questions, result.quizzes, result.diagrams, result.steps], [4, 1, 5, 1, 5]);
  assert.ok(result.gist >= 1 && result.gist < result.minutes, `gist ${result.gist}, whole ${result.minutes}`);
  const said = (m) => (m === 1 ? "one minute" : `${m} minutes`);
  const order = [
    '<div class="seg" role="group" aria-label="How much to show"><button type="button" data-show="all" aria-pressed="true">The gist and the technical parts</button><button type="button" data-show="gist" aria-pressed="false">The gist only</button></div>',
    '<p class="problem"><span class="lbl">The problem today</span>Sam drops invoice-1042.pdf in',
    '<p class="gets"><span class="lbl">With this plan</span>Drop a PDF in.',
    '<ol class="storyline"><li><a href="#step-1"><span class="n">1</span> Pages</a></li>',
    '<li class="mine"><a href="#step-5"><span class="n">5</span> Unnamed letters</a></li></ol>',
    `5 steps, each ending with a quick check and something you can look at. Step 5 holds a question for you, shaded. The gist alone reads in about ${said(result.gist)}; the whole page, with how each step works, in about ${said(result.minutes)}.`,
    '<h3 id="h-the-parts">The parts</h3>',
    '<dl class="card-terms" aria-label="Terms on this card"><div><dt>index <span class="usual">(cross-reference table)</span></dt>',
    '<nav class="seq-bar" aria-label="Lesson sequence">',
    'data-mode="guided" aria-pressed="true">One at a time</button><button type="button" data-mode="all" aria-pressed="false">All steps</button>',
    '<li class="step done active" id="step-1" data-seq="0"><div class="num">1</div><div class="step-pic"><div class="pic">',
    '<p class="cap">Invoice 1042 as Sam sees it: one page.</p>',
    '<div class="step-head"><h3>Open the file and find its pages <span class="state done">Done</span></h3><p class="gist">A PDF keeps an index',
    '<div class="step-body"><div class="tech"><h4>How it works</h4><div class="explain-prose">',
    '<ol class="frames"><li class="frame cell"><div class="fhead"><span class="fn">1</span><span class="part">The file\'s last lines</span></div><div class="fpic"><div class="pic">',
    '<p class="breaks"><strong>Where it goes wrong first:</strong> A damaged index.',
    '<div class="trade"><h4>The trade-off</h4><dl><dt>Chose</dt><dd>An established PDF library to open the file</dd>',
    'id="quiz-1" data-answer="B" data-seq-owner="0"',
    '<div class="seesaw"><div><span class="lbl">Promised</span>invoice-1042.pdf · 1 page</div><div><span class="lbl">Showed</span>invoice-1042.pdf · 1 page</div></div>',
    '<div class="tech built"><h4>Where it is in the code</h4><ul><li><code>invoices/read.py</code> · <code>read_invoice</code> <span class="does">',
    'Next: Letters →',
    '<span class="tag unk">Tests what nobody knows yet</span>',
    'hex 11 = 17, 2A = 42',
    '792 − 704',
    '<li class="step stopped" id="step-3" data-seq="2">',
    '<div class="causes"><h4>What may have caused it, the cheapest to check first</h4><ol><li>Letters on one line sit a hair apart',
    '<div class="step-say" data-prefix="step 3">',
    '<li class="step not" id="step-4" data-seq="3">',
    '<li class="step not mine" id="step-5" data-seq="4">',
    '<span class="tag mine">Your call · question 1</span>',
    '<h4 class="today">What decides it</h4>',
    'id="quiz-5" data-answer="A" data-seq-owner="4"',
    'Review &amp; approve ↓',
    '<h3 id="h-every-trade-off">Every trade-off, in the order it is made</h3>',
    '<h4 class="sub">Calls most likely to be wrong</h4>',
    '<span class="usual">The field calls it <b>ToUnicode map</b></span>',
  ].map((w) => [w, html.indexOf(w)]);
  for (const [w, at] of order) assert.ok(at >= 0, w);
  assert.deepEqual(order.map(([, at]) => at), order.map(([, at]) => at).sort((a, b) => a - b), "drawn in reading order");
  assert.ok(!html.includes('data-prefix="told"'), "post-build tell-it-back is removed");
  const scriptBlock = html.slice(html.indexOf("<script>"));
  assert.ok(scriptBlock.includes('classList.toggle("gist-only", button.dataset.show === "gist")'));
  assert.ok(scriptBlock.includes('classList.toggle("guided", guided)'));
  assert.ok(html.includes(".gist-only .tech { display: none; }"));
  assert.ok(html.includes(".guided [data-seq]:not(.active) { display: none; }"));
});

test("a plan's sections stand in their order, The whole thing first and What will happen, in order always there", () => {
  refusedPlan((d) => { d.sections.splice(1, 0, { heading: "Plan changes", content: [{ p: "Nothing yet." }] }); d.sections.reverse(); }, /The whole thing comes first/, /out of order/);
  refusedPlan((d) => { d.sections.push({ heading: "How it is built", content: [{ p: "x" }] }); }, /"How it is built" is not a plan section/);
  refusedPlan((d) => { d.sections.push({ heading: "What a person gets", content: [{ p: "x" }] }); }, /"What a person gets" is not a plan section/);
  refusedPlan((d) => { steps(d).push({ p: "Then it ships." }); }, /What will happen, in order holds only steps, in the order they are built/);
  refusedPlan((d) => { section(d, "The whole thing").content.push({ step: structuredClone(step(d)) }); }, /a "step" stands under What will happen, in order/);
  const dir = repo();
  const data = plan();
  data.sections.splice(1, 0, { heading: "Plan changes", content: [{ h3: "1. One retry, not two (2026-11-02T10:00:00-05:00, Ana)" }, { p: "Why: Ana's call." }] });
  data.sections[0].content.push({ chart: { title: "The parts", steps: [{ text: "Export worker: asks the warehouse, and once more on a timeout", kind: "start", mark: "~" }] } });
  write(dir, data);
  const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
  assert.equal(run.status, 0, run.stderr);
  refusedPlan((d) => { d.sections[0].content.push({ p: "More." }); }, /The whole thing holds its "whole" and, when helpful, at most one "chart" and one "diagram" of the parts, and nothing else/);
});

test("a plan has one whole, first, with the keys it requires and one plan here on its map", () => {
  const whole = (d) => d.sections[0].content[0].whole;
  refusedPlan((d) => { delete whole(d).out; }, /whole needs "out"/);
  refusedPlan((d) => { delete whole(d).problem; }, /whole needs "problem"/);
  refusedPlan((d) => { whole(d).pace = "build"; }, /"pace" is not a key here/);
  refusedPlan((d) => { whole(d).learn = ["a"]; }, /"learn" is not a key here/);
  refusedPlan((d) => { whole(d).map = [{ text: "This plan" }, { text: "The next" }]; }, /"map" marks exactly one plan, this one, with "here": true/);
  refusedPlan((d) => { d.sections[0].content.unshift({ chart: { steps: [{ text: "A part", kind: "start" }] } }); }, /"whole" is the first item of The whole thing/);
  refusedPlan((d) => { d.sections[0].content.splice(0, 1, { p: "No whole." }); }, /a plan has one "whole"; this one has 0/);
});

test("a step has its picture, gist, how, quiz and see; a short gist; a full trade-off that costs something; and the unknown on one step", () => {
  refusedPlan((d) => { delete step(d).shows; }, /step needs "shows"/);
  refusedPlan((d) => { delete step(d).how; }, /step needs "how"/);
  refusedPlan((d) => { delete step(d).quiz; }, /step needs "quiz"/);
  refusedPlan((d) => { delete step(d).see; }, /step needs "see"/);
  refusedPlan((d) => { delete step(d).trade.costs; }, /trade needs "costs"/);
  refusedPlan((d) => { step(d).trade.costs = "Nothing"; }, (file) => new RegExp(`${at(file, '"costs": "Nothing"')}: a trade-off's "costs" says what the choice costs`));
  refusedPlan((d) => { step(d).gist = Array.from({ length: 91 }, () => "word").join(" "); }, /a step's "gist" is 90 words or fewer; this one is 91/);
  refusedPlan((d) => { step(d).how.more = [{ h3: "A subheading" }]; }, /each item of "more" is one of/);
  refusedPlan((d) => { step(d).cases.push({ case: step(d).cases[1] }); }, /"case" is not a key here; sections\.1\.content\.0\.step\.cases\.2 takes "title"/);
  refusedPlan((d) => { d.sections[1].content = []; }, /a plan has at least one "step"/);
  refusedPlan((d) => { step(d).unknown = true; }, /"unknown": true marks the step that tests "whole"'s "unknown", and "whole" has none/);
  refusedPlan((d) => { d.sections[0].content[0].whole.unknown = "Whether the warehouse answers a retry. Step 1 tests it."; }, /exactly one step carries "unknown": true; 0 do/);
  const html = drawnPlan((_, d) => { delete step(d).label; delete step(d).trade; delete step(d).caption; });
  assert.ok(html.includes('<ol class="storyline"><li><a href="#step-1"><span class="n">1</span> Retry a timed-out export once</a></li></ol>'));
  assert.ok(!html.includes('id="h-every-trade-off"'));
  assert.ok(!html.includes('class="cap"'));
});

test("how a step works supports causal explain prose, interactive diagrams, frames and chart together, contrasting examples, and deep dives", () => {
  const how = (d) => step(d).how;
  const words = (n) => Array.from({ length: n }, () => "word").join(" ");
  const frame = (text = "A moment.") => ({ shows: { html: ["<b>x</b>"] }, text });
  const charted = { steps: [{ text: "The export asks for order 1042", kind: "start", shows: { html: ["<b>order 1042</b>"] } }, { text: "It asks once more", result: "ok" }] };
  refusedPlan((d) => { delete how(d).frames; }, /"how" needs at least one visual walkthrough: "frames", "chart", or "diagram"/);
  refusedPlan((d) => { how(d).frames = [frame()]; }, /"frames" holds 2 to 8 frames, the example at each moment of the step; this one holds 1/);
  refusedPlan((d) => { how(d).frames = Array.from({ length: 9 }, () => frame()); }, /this one holds 9\. A step that needs more is two steps/);
  refusedPlan((d) => { delete how(d).frames[0].shows; }, /needs "shows"/);
  refusedPlan((d) => { how(d).frames[0].text = words(66); }, /a frame's caption is 65 words or fewer; this one is 66/);
  refusedPlan((d) => { how(d).frames[0].notes = ["a", "b", "c", "d", "e", "f"]; }, /a frame carries at most 5 notes; this one carries 6/);
  refusedPlan((d) => { how(d).frames[0].notes = [words(61)]; }, /a frame's note is 60 words or fewer; one here is 61/);
  refusedPlan((d) => { how(d).explain = [words(141)]; }, /each paragraph of "explain" is 140 words or fewer; one here is 141/);
  refusedPlan((d) => { how(d).explain = ["a", "b", "c", "d", "e"]; }, /"explain" holds at most 4 focused paragraphs; this one holds 5/);
  refusedPlan((d) => { delete how(d).breaks; }, /how needs "breaks"/);
  refusedPlan((d) => { how(d).breaks = words(91); }, /"breaks" says where the step goes wrong first in 90 words or fewer; this one is 91/);
  refusedPlan((d) => { how(d).decides[0].decides = words(51); }, /each text of "decides" is 50 words or fewer/);
  refusedPlan((d) => { how(d).more = [{ list: [words(81)] }]; }, /each item of a list and each cell of a table under "more" is 80 words or fewer; one here is 81/);
  refusedPlan((d) => { how(d).more = [{ table: { head: ["A"], rows: [[words(81)]] } }]; }, /under "more" is 80 words or fewer/);
  refusedPlan((d) => { delete how(d).frames; how(d).chart = { steps: charted.steps.map(({ shows, ...rest }) => rest) }; }, /a step drawn only as a chart shows the example on at least one of its steps, as a picture/);
  refusedPlan((d) => { delete how(d).frames; how(d).chart = { steps: [{ ...charted.steps[0], text: words(66) }] }; }, /a step of a step chart is 65 words or fewer/);
  // Frames AND chart can now appear together in the same step.
  const combined = drawnPlan((_, d) => { how(d).chart = charted; });
  assert.ok(combined.includes('<ol class="frames">') && combined.includes('<div class="chart">'));
  const chartOnly = drawnPlan((_, d) => { delete how(d).frames; how(d).chart = charted; });
  assert.ok(chartOnly.includes('<div class="tech"><h4>How it works</h4><figure><div class="chart">'));
  const html = drawnPlan((_, d) => {
    how(d).explain = ["Because the warehouse can stall briefly, one paused retry absorbs blips cleanly."];
    how(d).more = [{ p: "A short extra paragraph." }, { list: ["One more thing."] }];
  });
  const tech = html.slice(html.indexOf('<div class="tech">'), html.indexOf('<div class="step-cases">'));
  for (const part of [
    '<h4>How it works</h4><div class="explain-prose"><p class="prose">Because the warehouse can stall briefly, one paused retry absorbs blips cleanly.</p></div><ol class="frames"><li class="frame cell"><div class="fhead"><span class="fn">1</span><span class="part">The export</span></div><div class="fpic"><div class="pic"><b>order 1042</b> · asked at 09:00:00</div></div><div class="fwords"><p class="fcap">The export asks for order 1042 and waits.</p></div>',
    '<li class="frame cell"><div class="fhead"><span class="fn">2</span>',
    '<ul class="fnotes"><li>Any other failure is reported at once.</li></ul></div>',
    '</ol><div class="pic-src">Pictures drawn for this page</div><div class="tablewrap decides"><table><thead><tr><th>The lever / number</th><th>What it controls &amp; impacts</th></tr></thead><tbody><tr><td>30 seconds</td><td>How long it waits before it asks again</td></tr></tbody></table></div>',
    '<p class="breaks"><strong>Where it goes wrong first:</strong> A slow spell longer than a minute: the one retry fails too.</p><div class="more-how"><h5>More detail</h5><p class="prose">A short extra paragraph.</p>\n<ul class="prose"><li>One more thing.</li></ul></div>',
  ]) assert.ok(tech.includes(part), part);
});

test("interactive causal diagrams lay out LR, TB, groups, feedback loops, and reject invalid nodes or edges", () => {
  const mkDiagram = (overrides = {}) => ({
    title: "What impacts cache hits",
    direction: "LR",
    nodes: [
      { id: "ttl", label: "Cache TTL", detail: "60 seconds", kind: "knob", group: "Config" },
      { id: "cache", label: "Redis cache", detail: "key = order:{id}", kind: "store", group: "Backend" },
      { id: "db", label: "Orders DB", detail: "Postgres primary", kind: "store", group: "Backend" },
      { id: "resp", label: "API response", kind: "outcome" },
    ],
    edges: [
      { from: "ttl", to: "cache", label: "evicts after 60 s", impact: "controls" },
      { from: "cache", to: "resp", label: "hit returns fast", impact: "ok" },
      { from: "cache", to: "db", label: "miss queries primary", impact: "triggers" },
      { from: "db", to: "cache", label: "populates key", impact: "loop" },
      { from: "db", to: "resp", label: "returns row", impact: "flow" },
    ],
    ...overrides,
  });
  const okLr = drawn(formatJson({ title: "Diagrams", sections: [{ heading: "Overview", content: [{ diagram: mkDiagram() }] }] }));
  assert.equal(okLr.run.status, 0, okLr.run.stderr);
  assert.equal(JSON.parse(okLr.run.stdout).diagrams, 1);
  assert.ok(okLr.html.includes('data-diagram="true"'));
  assert.ok(okLr.html.includes('data-dg-node="ttl"'));
  assert.ok(okLr.html.includes('data-from="db" data-to="cache" data-impact="loop"'));
  assert.ok(okLr.html.includes('class="dg-group-box"'), "contiguous 2-node group gets backdrop");
  assert.ok(okLr.html.includes("Feedback / retry loop"), "legend shows used impact types");

  const okTb = drawn(formatJson({ title: "Diagrams TB", sections: [{ heading: "Overview", content: [{ diagram: mkDiagram({ direction: "TB" }) }] }] }));
  assert.equal(okTb.run.status, 0, okTb.run.stderr);
  assert.ok(okTb.html.includes('<svg class="dg-svg"'));

  const badEdge = drawn(formatJson({ title: "Bad", sections: [{ heading: "Overview", content: [{ diagram: mkDiagram({ edges: [{ from: "ttl", to: "missing" }] }) }] }] }));
  assert.equal(badEdge.run.status, 1);
  assert.match(badEdge.run.stderr, /diagram edge "to": "missing" names no node in this diagram/);

  const dupNode = drawn(formatJson({ title: "Dup", sections: [{ heading: "Overview", content: [{ diagram: mkDiagram({ nodes: [{ id: "a", label: "A" }, { id: "a", label: "A2" }], edges: [{ from: "a", to: "a" }] }) }] }] }));
  assert.equal(dupNode.run.status, 1);
  assert.match(dupNode.run.stderr, /diagram node id "a" appears twice/);

  const tooFew = drawn(formatJson({ title: "Small", sections: [{ heading: "Overview", content: [{ diagram: mkDiagram({ nodes: [{ id: "a", label: "A" }], edges: [{ from: "a", to: "a" }] }) }] }] }));
  assert.equal(tooFew.run.status, 1);
  assert.match(tooFew.run.stderr, /a diagram holds 2 to 20 nodes; this one holds 1/);
});

test("diagrams support nested spatial boundary groups (parent + tone), full-width SVG frames, Expand buttons, and compact card-term folding", () => {
  const vpcDiagram = (direction = "TB") => ({
    title: "Spatial Architecture Boundaries",
    about: "Click any component to trace upstream causes and downstream impacts across network zones.",
    direction,
    groups: [
      { id: "edge", label: "Global Edge", tone: "accent" },
      { id: "vpc", label: "Private Network (2 AZs)" },
      { id: "pub", label: "Public Subnets", parent: "vpc", tone: "note" },
      { id: "priv", label: "Private App Subnets", parent: "vpc", tone: "accent" },
      { id: "data", label: "Isolated Data Subnets", parent: "vpc", tone: "ok" },
      { id: "ext", label: "External API", tone: "bad" },
    ],
    nodes: [
      { id: "cdn", label: "Edge CDN + WAF", detail: "TLS 1.2+ · Rate limit", kind: "input", group: "edge" },
      { id: "lb", label: "Load Balancer", detail: "Verifies edge header", kind: "process", group: "pub" },
      { id: "nat", label: "NAT Gateway", detail: "Outbound :443", kind: "process", group: "pub" },
      { id: "api", label: "API Service", detail: "2-20 containers", kind: "process", group: "priv" },
      { id: "db", label: "Primary Database", detail: "Zero internet route", kind: "store", group: "data" },
      { id: "llm", label: "Upstream Model API", detail: "15 s stream", kind: "risk", group: "ext" },
    ],
    edges: [
      { from: "cdn", to: "lb", label: "/api/* + secret header", impact: "flow" },
      { from: "lb", to: "api", label: "HTTPS / WSS", impact: "ok" },
      { from: "api", to: "db", label: "TLS :5432", impact: "ok" },
      { from: "api", to: "nat", label: "outbound call", impact: "triggers" },
      { from: "nat", to: "llm", label: "HTTPS :443", impact: "bad" },
    ],
  });

  // Render TB and LR nested architecture diagrams + an SVG frame mentioning 7 Names terms (triggers >5 folding).
  const makeNames = (n) => Array.from({ length: n }, (_, i) => ({ name: `Term${i + 1}`, text: `definition for term ${i + 1}` }));
  const res = drawn(formatJson({
    title: "Nested Boundaries & SVG Polish",
    sections: [
      { heading: "In short", content: [{ diagram: vpcDiagram("TB") }, { diagram: vpcDiagram("LR") }] },
      {
        heading: "Lessons, in order",
        content: [{
          lesson: {
            title: "Visualizing capacity and terms",
            gist: "SVG frames expand full width and dense glossary strips fold cleanly.",
            frames: [
              {
                part: "Capacity SVG",
                shows: { html: ['<svg viewBox="0 0 680 120"><rect x="10" y="10" width="200" height="30" style="fill:var(--ok-soft)"/><text x="20" y="30">Term1 Term2 Term3 Term4 Term5 Term6 Term7</text></svg>'] },
                text: "Custom SVG frame automatically gets full card width.",
              },
              {
                part: "Compact table",
                shows: { html: ["<table><tr><th>A</th><td>Term1</td></tr></table>"] },
                text: "Plain HTML table frame stays side-by-side.",
              },
            ],
            quiz: sampleQuiz("A", { shows: { html: ["<b>Term1 check</b>"] } }),
          },
        }],
      },
      { heading: "Names", content: [{ names: makeNames(7) }] },
    ],
  }));
  assert.equal(res.run.status, 0, res.run.stderr);
  assert.equal(JSON.parse(res.run.stdout).diagrams, 2);
  // All 6 declared groups (including outer VPC parent and 1-node data/ext zones) are rendered with tones and depths!
  for (const marker of [
    'data-dg-group="vpc" data-dg-depth="0"',
    'class="dg-group dg-group-note" data-dg-group="pub" data-dg-depth="1"',
    'class="dg-group dg-group-accent" data-dg-group="priv" data-dg-depth="1"',
    'class="dg-group dg-group-ok" data-dg-group="data" data-dg-depth="1"',
    'class="dg-group dg-group-bad" data-dg-group="ext" data-dg-depth="0"',
    'class="dg-zoom"',
    'class="frame cell frame-svg"',
    '<details class="card-terms-more"><summary>+2 more terms on this card (Term6, Term7)</summary>',
  ]) {
    assert.ok(res.html.includes(marker), `missing: ${marker}`);
  }
  // Plain non-SVG frame does not get frame-svg and does not trigger folding when only 1 term matches.
  assert.ok(res.html.includes('<li class="frame cell"><div class="fhead"><span class="fn">2</span>'));

  // Validation checks on nested groups: unknown parent, parent cycle, depth > 3, unknown node.group.
  const badDiag = (patch) => drawn(formatJson({ title: "Bad", sections: [{ heading: "S", content: [{ diagram: { ...vpcDiagram("TB"), ...patch } }] }] }));
  assert.match(badDiag({ groups: [{ id: "a", label: "A", parent: "ghost" }], nodes: [{ id: "x", label: "X", group: "a" }, { id: "y", label: "Y" }], edges: [{ from: "x", to: "y" }] }).run.stderr, /parent "ghost" names no group/);
  assert.match(badDiag({ groups: [{ id: "a", label: "A", parent: "b" }, { id: "b", label: "B", parent: "a" }], nodes: [{ id: "x", label: "X", group: "a" }, { id: "y", label: "Y" }], edges: [{ from: "x", to: "y" }] }).run.stderr, /creates a parent cycle/);
  assert.match(badDiag({ groups: [{ id: "g1", label: "1" }, { id: "g2", label: "2", parent: "g1" }, { id: "g3", label: "3", parent: "g2" }, { id: "g4", label: "4", parent: "g3" }], nodes: [{ id: "x", label: "X", group: "g4" }, { id: "y", label: "Y" }], edges: [{ from: "x", to: "y" }] }).run.stderr, /nest at most 3 levels deep/);
  assert.match(badDiag({ groups: [{ id: "a", label: "A" }], nodes: [{ id: "x", label: "X", group: "typo" }, { id: "y", label: "Y" }], edges: [{ from: "x", to: "y" }] }).run.stderr, /group "typo" names no group in "groups"/);
});

test("contrasting examples and progressive-disclosure deep panels render cleanly and validate inputs", () => {
  const makeEx = (overrides = {}) => ({
    title: "Boundary case at 30 s",
    kind: "edge",
    input: "warehouse replies at 30.1 s",
    trace: ["Timer fires at 30.0 s", "Worker pauses 30 s and retries"],
    outcome: "Try 2 succeeds",
    result: "ok",
    takeaway: "Crossing 30 s by 0.1 s triggers the full pause-and-retry path.",
    ...overrides,
  });
  const ok = drawn(formatJson({
    title: "Examples and Deep",
    sections: [
      {
        heading: "Lessons, in order",
        content: [{
          lesson: {
            title: "Retry boundaries",
            gist: "Understanding exact boundaries prevents off-by-one surprises.",
            explain: ["Because timeouts abort at 30 seconds sharp, 29.9 s succeeds on try 1 while 30.1 s pays a 30-second pause."],
            diagram: { nodes: [{ id: "a", label: "Warehouse" }, { id: "b", label: "Worker" }], edges: [{ from: "a", to: "b", label: "replies" }] },
            examples: [makeEx({ kind: "typical", title: "Fast reply" }), makeEx()],
            deep: [
              { title: "Real code", content: [{ code: { lang: "ts", lines: ["const ms = 30_000;"] } }] },
              { title: "Math", content: [{ p: "Total survival window is 30 + 30 + 30 = 90 seconds." }] },
            ],
            quiz: sampleQuiz("A", { shows: { html: ["<b>30.1 s</b>"] } }),
          },
        }],
      },
      { heading: "Names", content: [{ names: [{ name: "warehouse", text: "the stock service" }] }] },
    ],
  }));
  assert.equal(ok.run.status, 0, ok.run.stderr);
  assert.ok(ok.html.includes('class="ex-card ex-typical"'));
  assert.ok(ok.html.includes('class="ex-card ex-edge"'));
  assert.ok(ok.html.includes('class="deep-all"'), "2+ deep panels render Expand all button");
  assert.ok(ok.html.includes('<pre data-lang="ts">const ms = 30_000;</pre>'));
  assert.ok(ok.html.includes('<dl class="card-terms" aria-label="Terms on this card">'), "Names terms surface inside examples and diagrams");

  const badKind = drawn(formatJson({ title: "Bad", sections: [{ heading: "S", content: [{ examples: [makeEx({ kind: "weird" })] }] }] }));
  assert.equal(badKind.run.status, 1);
  assert.match(badKind.run.stderr, /"kind" is one of "typical", "contrast", "edge", "counter"/);
});

test("inline SVG pictures allow defs marker/gradient IDs and scope them per picture while still refusing HTML IDs and external URLs", () => {
  const svgWithMarker = [
    '<svg viewBox="0 0 120 40" xmlns="http://www.w3.org/2000/svg">',
    '<defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L10 5 L0 9z" style="fill:var(--accent)"/></marker></defs>',
    '<line x1="10" y1="20" x2="100" y2="20" marker-end="url(#arr)" style="stroke:var(--accent);stroke-width:2"/>',
    "</svg>",
  ];
  const ok = drawn(formatJson({
    title: "SVG arrows",
    pictures: { arrow: { html: svgWithMarker } },
    sections: [{
      heading: "Flow",
      content: [{ chart: { steps: [{ text: "Step 1", shows: { use: "arrow" } }, { text: "Step 2", shows: { use: "arrow" } }] } }],
    }],
  }));
  assert.equal(ok.run.status, 0, ok.run.stderr);
  assert.ok(ok.html.includes('id="p1-arr"') && ok.html.includes('marker-end="url(#p1-arr)"'));
  assert.ok(ok.html.includes('id="p2-arr"') && ok.html.includes('marker-end="url(#p2-arr)"'));

  const extUrl = drawn(formatJson({
    title: "Bad URL",
    sections: [{ heading: "Flow", content: [{ chart: { steps: [{ text: "Step 1", shows: { html: ['<div style="background: url(https://evil.example/x.png)">hi</div>'] } }] } }] }],
  }));
  assert.equal(extUrl.run.status, 1);
  assert.match(extUrl.run.stderr, /a picture's `style` loads nothing from elsewhere/);
});

test("the gist alone and the whole page are timed at 230 words a minute, leaving out pictures, Names and Claude's folded calls", () => {
  const long = (n) => Array.from({ length: n }, () => "word").join(" ");
  const counts = (change) => {
    const dir = repo();
    const data = plan();
    change(data);
    write(dir, data);
    const run = draw(dir, "plan", "docs/plans/retry.json", "--out", path.join(dir, "page.html"));
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
  };
  const base = counts(() => {});
  const technical = counts((d) => { step(d).how.more = [{ list: Array.from({ length: 92 }, () => long(25)) }]; });
  assert.equal(technical.gist, base.gist);
  assert.equal(technical.minutes, base.minutes + 10);
  const left = counts((d) => {
    d.sections.push({ heading: "Names", content: [{ names: [{ name: "export", text: long(5000) }] }] });
    caseCols(d)[1].steps[2].shows = { html: [`<p>${long(5000)}</p>`] };
    settledOf(d).push({ who: "Claude", how: "claude", text: long(5000), alternatives: ["Another"] });
  });
  assert.deepEqual([left.gist, left.minutes], [base.gist, base.minutes]);
});

test("each question for the author sits in its step, says what decides it, and makes its step's trade-off the author's", () => {
  const choice = (number) => ({
    number, question: `Question ${number}: is a timed-out export retried?`, today: [{ text: `Ana's export ${number} times out`, kind: "start", shows: shown }], recommended: "Once", alternatives: ["Never"],
    options: [{ name: "Retry once", steps: [{ text: "One retry", kind: "start" }] }, { name: "Don't retry", steps: [{ text: "No retry", kind: "start" }] }],
    why: "One retry catches most timeouts.", decides: "How long the warehouse stays slow.",
  });
  refusedPlan((d) => { askAuthor(d, choice(1)); delete choiceOf(d).decides; }, /a plan's question for the author says in "decides" what about the author's situation makes each option the right one/);
  refusedPlan((d) => { askAuthor(d, choice(1), choice(1)); }, /two questions are numbered 1/);
  refusedPlan((d) => { askAuthor(d, { ...choice(1), hold: true }); }, /"hold" is not a key here/);
  refusedPlan((d) => { d.sections[1].content.push({ choice: choice(2) }); }, /a plan's question for the author sits in the "choices" of the step it belongs to/);
  const html = drawnPlan((_, d) => { askAuthor(d, choice(1)); delete step(d).trade; });
  assert.ok(html.includes('<li class="mine"><a href="#step-1">'));
  assert.ok(html.includes('<span class="tag mine">Your call · question 1</span>'));
  const card = html.slice(html.indexOf('id="q-1"'));
  assert.ok(card.indexOf("What decides it") < card.indexOf('class="picks"'));
  assert.ok(card.includes('<span class="tag rec">recommended</span> Retry once'));
  assert.ok(html.includes('<tr class="mine"><td>1</td><td colspan="3"><a href="#step-1">Your call: question 1</a></td></tr>'));
});

test("on a plan, one or two of Claude's calls say what would make them wrong, drawn first, and its other calls fold under a line counting them", () => {
  refusedPlan((d) => { delete settledOf(d)[1].wrongIf; }, /one or two of Claude's calls, those most likely to be wrong, say in "wrongIf" what would make them wrong/);
  const call = (text) => ({ who: "Claude", how: "claude", text, alternatives: ["Not so"], wrongIf: "Ana says otherwise" });
  refusedPlan((d) => { settledOf(d).push(call("Two"), call("Three")); }, /one or two of Claude's calls carry "wrongIf"; 3 do/);
  refusedPlan((d) => { settledOf(d)[0].wrongIf = "Never"; }, /only Claude's call takes "wrongIf"/);
  const html = drawnPlan((_, d) => { settledOf(d).push({ who: "Claude", how: "claude", text: "Log each retry", alternatives: ["Log nothing"] }, { who: "Claude", how: "claude", text: "Name the file by its order", alternatives: ["Name it by the day"] }); });
  const settled = html.slice(html.indexOf("Calls most likely to be wrong"));
  const order = ["Wait 30 seconds before the retry", "<summary>Claude's other 2 calls, each yours to flip</summary>", "Log each retry", "Retry only a timeout"].map((w) => settled.indexOf(w));
  assert.ok(order.every((at) => at >= 0), `each is drawn: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(settled.includes('<p class="wrong-if"><strong>Wrong if:</strong> The warehouse is slow for longer than a minute</p>'));
  assert.ok(settled.includes('data-line="call 2 B"><span class="letter">B</span><span>Log nothing</span>'));
  assert.equal(html.split('<div class="flipped-line">').length - 1, 1);
});

const WHERE = { where: "orders.ts", name: "exportOrder", does: "Catches the timeout and asks once more" };
test("the build holds one item a step started, every one done but the last, and each step draws where the build stands at it", () => {
  const second = (d) => steps(d).push({ step: {
    title: "Say how many tries it took",
    shows: { html: ["<b>2 tries</b>"] },
    gist: "The file's name says how many tries it took.",
    how: { frames: [{ shows: { html: ["<b>1 try</b>"] }, text: "Count each try." }, { shows: { html: ["order-1042 (2 tries).csv"] }, text: "Put the count in the file's name." }], breaks: "A try that never ends is never counted." },
    quiz: sampleQuiz("B", { question: "After 2 tries succeed, what is the file named?" }),
    see: "Exported after 2 tries",
  } });
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [WHERE] }, { state: "now" }]; }, /"build" has 2 items and the plan 1 steps/);
  refusedPlan((d) => { second(d); d.build = [{ state: "now" }, { state: "now" }]; }, /every step of "build" but the last is "done"/);
  refusedPlan((d) => { d.build = [{ state: "done" }]; }, /a done step says in "saw" what it showed/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [WHERE], causes: [{ text: "a", check: "b" }] }]; }, /only a stopped step has "causes"/);
  refusedPlan((d) => { d.build = [{ state: "stopped", saw: "x", guess: "The clock" }]; }, /"guess" is not a key here/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", said: "s" }]; }, /"said" is not a key here/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x" }]; }, /a done step says in "code" where its code is/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [] }]; }, /a done step says in "code" where its code is/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [{ where: "orders.ts" }] }]; }, /needs "does"/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [{ ...WHERE, where: "exports.ts" }] }]; }, /there is no exports\.ts/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [{ ...WHERE, where: "../orders.ts" }] }]; }, /there is no \.\.\/orders\.ts/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [{ ...WHERE, where: "docs/plans/retry.json", name: undefined }] }]; }, /outside docs\/plans/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [{ ...WHERE, name: "retryExport" }] }]; }, /orders\.ts holds no retryExport/);
  refusedPlan((d) => { d.build = [{ state: "done", saw: "x", code: [{ ...WHERE, name: "Order" }] }]; }, /orders\.ts holds no Order: "name" is a function or class in that file/);
  refusedPlan((d) => { d.build = [{ state: "waiting" }]; }, /"state" is "now", "done", "stopped"/);
  const html = drawnPlan((_, d) => {
    second(d);
    d.build = [{ state: "done", saw: "order-1042.csv after one retry", found: "The warehouse answers within 40 seconds", code: [WHERE, { where: "orders.ts", does: "Holds the export" }] }, { state: "stopped", saw: "Exported, with no count of tries", causes: [{ text: "The count is not kept", check: "Print the count after the retry" }] }];
  });
  assert.ok(!html.includes("buildband") && !html.includes("The build so far"));
  assert.ok(html.includes('<h3>Retry a timed-out export once <span class="state done">Done</span></h3>'));
  assert.ok(html.includes('<div class="seesaw"><div><span class="lbl">Promised</span>order-1042.csv after one retry</div><div><span class="lbl">Showed</span>order-1042.csv after one retry</div></div><p class="found"><strong>Found:</strong> The warehouse answers within 40 seconds</p><div class="tech built"><h4>Where it is in the code</h4><ul><li><code>orders.ts</code> · <code>exportOrder</code> <span class="does">Catches the timeout and asks once more</span></li><li><code>orders.ts</code> <span class="does">Holds the export</span></li></ul></div>'));
  const stopped = html.slice(html.indexOf('<li class="step stopped" id="step-2" data-seq="1">'));
  assert.ok(stopped.includes('<span class="state stopped">Stopped for you</span>'));
  assert.ok(stopped.includes('<div class="causes"><h4>What may have caused it, the cheapest to check first</h4><ol><li>The count is not kept <span class="check">Check: Print the count after the retry</span></li></ol></div><div class="step-say" data-prefix="step 2">'));
  assert.ok(stopped.includes('<textarea rows="3" aria-label="Your words on step 2"></textarea><div class="say-go"><button type="button" class="step-btn" disabled>Send</button></div>'));
  assert.equal(html.split('class="step-say"').length - 1, 1, "only the stopped step has a box");
  const scriptBlock = html.slice(html.indexOf("<script>"));
  assert.ok(scriptBlock.includes("give(`${box.dataset.prefix}: ${words}`"));
  const before = drawnPlan(() => {});
  assert.ok(before.includes('<p class="see"><strong>You will see:</strong> order-1042.csv after one retry</p>'));
  assert.ok(!before.includes('class="state'));
});

test("an explanation takes none of a plan's own items, and draws a name's usual name beside it", () => {
  const explained = (change) => {
    const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
    change(data);
    return drawn(formatJson(data));
  };
  const first = (d) => d.sections.find((s) => s.heading === "What I'm asking").content;
  const choice = (d) => d.sections.flatMap((s) => s.content).find((n) => n.choice).choice;
  const cases = [
    [(d) => { d.build = [{ state: "now" }]; }, /only a plan has a "build"/],
    [(d) => { d.told = { at: "2026-11-21T16:40:00-05:00", said: "s" }; }, /"told" is not a key here/],
    [(d) => { first(d).push({ step: { title: "t", shows: { html: ["<b>x</b>"] }, gist: "g", how: { frames: [{ shows: { html: ["<b>x</b>"] }, text: "a" }, { shows: { html: ["<b>y</b>"] }, text: "b" }], breaks: "c" }, quiz: sampleQuiz("A", { shows: { html: ["<b>q</b>"] } }), see: "s" } }); }, /only a plan has a "step"/],
    [(d) => { first(d).push({ whole: { problem: "p", gets: "g", shows: { html: ["<b>x</b>"] }, for: "f", in: "i", out: "o", assumes: "a", asking: "a" } }); }, /only a plan has a "whole"/],
    [(d) => { choice(d).decides = "What would change it"; }, /only a plan's question for the author takes "decides"/],
    [(d) => { d.sections.find((s) => s.heading === "Already settled").content[0].settled.push({ who: "Claude", how: "claude", text: "t", alternatives: ["u"], wrongIf: "w" }); }, /only a plan's call takes "wrongIf"/],
  ];
  for (const [change, message] of cases) {
    const { run } = explained(change);
    assert.equal(run.status, 1, String(message));
    assert.match(run.stderr, message);
  }
  const { run, html } = explained((d) => { d.sections.at(-1).content[0].names[1].usual = "inventory service"; });
  assert.equal(run.status, 0, run.stderr);
  assert.ok(html.includes('<dd><span class="usual">The field calls it <b>inventory service</b></span> the service that holds stock'));
  assert.ok(!html.includes('data-show="gist"'), "an explanation has no gist-only switch");
  assert.ok(html.includes('data-mode="guided"'), "an explanation with 2+ sequential items has the reading-mode switch");
});

test("--verbose lifts upper word, count, and diagram-size ceilings while keeping safety, integrity, standalone-card, and quiz rules enforced", () => {
  const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
  const runExplain = (data, extraArgs = []) => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "page-verbose-"));
    const file = path.join(dir, "verbose.json");
    const out = path.join(dir, "page.html");
    writePage(file, data);
    const run = spawnSync(process.execPath, [script, "explain", file, "--out", out, ...extraArgs], { encoding: "utf8" });
    return { run, html: run.status === 0 ? readFileSync(out, "utf8") : "" };
  };

  // Build an oversized explanation that intentionally exceeds EVERY standard upper ceiling:
  // gist (>90), explain (>4 paragraphs, >140 words/para), frames (>8 cards, >65-word caption, >5 notes, >60-word note),
  // examples (>65 trace, >60 outcome, >80 takeaway), decides (>50), breaks (>90), more (>140 p, >80 list/table),
  // quiz why (>90), and diagram (>20 nodes, >40 edges, >16 groups, depth 4, >14-word label, >24-word detail).
  const deepGroups = [
    { id: "g0", label: words(16), tone: "accent" },
    { id: "g1", label: "Level 2 zone", parent: "g0", tone: "note" },
    { id: "g2", label: "Level 3 zone", parent: "g1", tone: "ok" },
    { id: "g3", label: "Level 4 deep nested zone", parent: "g2", tone: "bad" },
    ...Array.from({ length: 14 }, (_, i) => ({ id: `gx${i}`, label: `Extra zone ${i}`, tone: "neutral" })),
  ];
  const bigNodes = Array.from({ length: 22 }, (_, i) => ({
    id: `n${i}`,
    label: i === 0 ? words(16) : `Component ${i}`,
    detail: i === 0 ? words(30) : `Detail for node ${i}`,
    kind: i === 0 ? "input" : i === 21 ? "outcome" : "process",
    group: i < 4 ? "g3" : `gx${(i - 4) % 14}`,
  }));
  const bigEdges = [];
  for (let i = 0; i < 21; i++) {
    bigEdges.push({ from: `n${i}`, to: `n${i + 1}`, label: i === 0 ? words(16) : `hop ${i}`, impact: "flow" });
  }
  for (let i = 0; i < 21; i++) {
    bigEdges.push({ from: `n${i}`, to: `n${(i + 2) % 22}`, label: `secondary ${i}`, impact: i % 2 === 0 ? "controls" : "triggers" });
  }
  const makeBigData = () => {
    const data = JSON.parse(readFileSync(path.join(here, "fixtures/explain.json"), "utf8"));
    const lesson = data.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson;
    lesson.gist = words(120);
    lesson.explain = [words(180), words(160), words(150), words(150), words(150)];
    lesson.diagram = { title: "Comprehensive boundary graph", direction: "LR", groups: deepGroups, nodes: bigNodes, edges: bigEdges };
    lesson.frames = Array.from({ length: 10 }, (_, i) => ({
      part: `Moment ${i + 1}`,
      shows: { html: [`<div><b>Frame ${i + 1}</b></div>`] },
      text: words(85),
      notes: Array.from({ length: 6 }, () => words(75)),
    }));
    lesson.examples = [{
      title: "Comprehensive trace",
      kind: "typical",
      input: "Order 9001",
      trace: [words(85), words(80)],
      outcome: words(75),
      result: "ok",
      takeaway: words(110),
    }];
    lesson.decides = [{ number: words(60), decides: words(70) }];
    lesson.breaks = words(120);
    lesson.more = [
      { p: words(170) },
      { list: [words(95)] },
      { table: { head: ["Option", "Trade-off"], rows: [["A", words(95)]] } },
    ];
    lesson.quiz.options[0].why = words(120);
    lesson.quiz.options[1].why = words(115);
    lesson.quiz.options[2].why = words(110);
    return data;
  };

  // Without --verbose, every standard upper limit fires as before.
  const standardRun = runExplain(makeBigData());
  assert.equal(standardRun.run.status, 1);
  assert.match(standardRun.run.stderr, /a diagram holds 2 to 20 nodes; this one holds 22/);
  assert.match(standardRun.run.stderr, /a diagram holds 1 to 40 edges; this one holds 42/);
  assert.match(standardRun.run.stderr, /a diagram holds at most 16 groups; this one holds 18/);
  assert.match(standardRun.run.stderr, /diagram groups nest at most 3 levels deep/);
  assert.match(standardRun.run.stderr, /a lesson's "gist" is 90 words or fewer; this one is 120/);
  assert.match(standardRun.run.stderr, /"explain" holds at most 4 focused paragraphs; this one holds 5/);
  assert.match(standardRun.run.stderr, /each paragraph of "explain" is 140 words or fewer; one here is 180/);
  assert.match(standardRun.run.stderr, /"frames" holds 2 to 8 frames.*this one holds 10/);
  assert.match(standardRun.run.stderr, /a frame's caption is 65 words or fewer; this one is 85/);
  assert.match(standardRun.run.stderr, /a frame carries at most 5 notes; this one carries 6/);
  assert.match(standardRun.run.stderr, /a quiz option's "why" is 90 words or fewer; this one is 120/);

  // With --verbose, the exact same comprehensive page validates and renders cleanly.
  const verboseRun = runExplain(makeBigData(), ["--verbose"]);
  assert.equal(verboseRun.run.status, 0, verboseRun.run.stderr);
  assert.ok(verboseRun.html.includes('data-dg-node="n21"'), "renders all 22 diagram nodes");
  assert.ok(verboseRun.html.includes('data-dg-depth="3"'), "renders 4-level nested groups (depth 0..3)");
  assert.ok(verboseRun.html.includes("Frame 10"), "renders all 10 frames");

  // Even with --verbose, safety, schema, structural integrity, and quiz rules stay strictly enforced.
  const refusedVerbose = (mutate, pattern) => {
    const data = makeBigData();
    mutate(data);
    const { run } = runExplain(data, ["--verbose"]);
    assert.equal(run.status, 1, `expected --verbose to refuse ${pattern}`);
    assert.match(run.stderr, pattern);
  };
  refusedVerbose((d) => {
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.frames[0].shows = { html: ['<script>alert(1)</script>'] };
  }, /a picture holds no `<script>`/);
  refusedVerbose((d) => {
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.explain.push("   ");
  }, /each paragraph of "explain" must not be empty/);
  refusedVerbose((d) => {
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.frames = [{ shows: { html: ["<b>Only one</b>"] }, text: "Single frame." }];
  }, /"frames" holds at least 2 frames.*this one holds 1/);
  refusedVerbose((d) => {
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.diagram.nodes = [{ id: "solo", label: "Solo" }];
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.diagram.edges = [{ from: "solo", to: "solo" }];
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.diagram.groups = [];
  }, /a diagram holds at least 2 nodes; this one holds 1/);
  refusedVerbose((d) => {
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.diagram.edges.push({ from: "n0", to: "ghost" });
  }, /diagram edge "to": "ghost" names no node in this diagram/);
  refusedVerbose((d) => {
    d.sections.find((s) => s.heading === "Lessons, in order").content[0].lesson.diagram.groups[0].parent = "g3";
  }, /creates a parent cycle/);
  refusedVerbose((d) => {
    const lessons = d.sections.find((s) => s.heading === "Lessons, in order").content;
    lessons[0].lesson.quiz.answer = "A";
    lessons[1].lesson.quiz.answer = "A";
  }, /the right option sits in the same place in every quiz/);
  refusedVerbose((d) => {
    const choiceSection = d.sections.find((s) => s.heading === "What I'm asking");
    const choice = d.sections.flatMap((s) => s.content).find((n) => n.choice);
    choiceSection.content.push(choice);
  }, /teach before deciding: a "choice" comes after "Lessons, in order", not before/);
});
