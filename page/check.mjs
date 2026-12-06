// The checks a page's data must pass before it is drawn: every rule blocks.md and plan-format.md mark **checked**, on
// the data itself, so the page is never read back. Limits prevent unstructured walls of filler while leaving generous
// room for high-cohesion causal bridges, contrasting examples, and interactive impact diagrams.
import { pictureProblems } from "./picture.mjs";
import { allNodes } from "./read.mjs";

export const WHOLE = "The whole thing";
export const STEPS = "What will happen, in order";
export const LESSONS = "Lessons, in order";
export const PLAN_SECTIONS = [WHOLE, "Plan changes", STEPS, "Already settled", "Names"];
// A lesson's or step's gist frames the problem, mechanism, and payoff cleanly in 2–3 sentences.
export const GIST_WORDS = 90;
// High-cohesion causal explanation prose ("explain"): 1–4 focused paragraphs with explicit causal bridges.
export const EXPLAIN_PARAGRAPHS = 4;
export const EXPLAIN_WORDS = 140;
// A standalone frame walkthrough: enough room in each caption and note for both what changes and why it causes the next step.
export const FRAMES = [2, 8];
export const FRAME_WORDS = 65;
export const FRAME_NOTES = 5;
export const NOTE_WORDS = 60;
// Additional reference items under "more" stay scannable without forcing cryptic fragments.
export const MORE_WORDS = 80;
export const BREAKS_WORDS = 90;
export const DECIDES_WORDS = 50;
// Per-option misconception feedback needs room for exact values and mechanistic reasoning.
export const WHY_WORDS = 90;
// Contrasting / varied worked examples.
export const EXAMPLE_TRACE_WORDS = 65;
export const EXAMPLE_OUTCOME_WORDS = 60;
export const EXAMPLE_TAKEAWAY_WORDS = 80;
// Interactive causal / impact & spatial boundary diagrams.
export const DIAGRAM_NODES = [2, 20];
export const DIAGRAM_EDGES = [1, 40];
export const DIAGRAM_GROUPS = 16;
export const DIAGRAM_GROUP_DEPTH = 3;
export const DIAGRAM_LABEL_WORDS = 14;
export const DIAGRAM_DETAIL_WORDS = 24;
// Minutes to read, at 230 words a minute.
export const WORDS_A_MINUTE = 230;
export const minutes = (words) => Math.max(1, Math.ceil(words / WORDS_A_MINUTE));
// "<who> · <date and time, with its offset> · <fingerprint>", and what changed an approved plan since.
export const APPROVED = /^[^·]+ · \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:[+-]\d{2}:\d{2}|Z) · [0-9a-f]{7}(?: · after (?:plan change \d+|plan-check))?$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:[+-]\d{2}:\d{2}|Z)$/;

// Every block of a page, a plan's steps or an explanation's lessons and what each holds included.
export function blocks(doc, kind) {
  return allNodes(doc).filter((n) => n.type === "block" && (!kind || n.kind === kind));
}

// Every box of a chart or flow, lanes and inner boxes included.
export function boxes(items) {
  return items.flatMap((b) => [b, ...boxes(b.inner ?? []), ...(b.lanes ?? []).flatMap((l) => boxes(l.items))]);
}
export function chartBoxes(chart) {
  return chart.columns ? chart.columns.flatMap((c) => boxes(c.items)) : boxes(chart.items);
}
// Every box a block draws as a chart: a chart's, a case's, a choice's today and options, a quiz's scenario and options.
// A flow's steps are not a chart's.
export function blockChartBoxes(b) {
  if (b.kind === "quiz") return [...boxes(b.case ?? []), ...b.options.flatMap((o) => boxes(o.items ?? []))];
  return [...(b.chart ? chartBoxes(b.chart) : []), ...boxes(b.today ?? [])];
}

// Whether any of these steps draws the example as a picture.
const pictured = (items) => boxes(items).some((b) => b.shows);

// What a plan's page counts: its cases.
export const cases = (doc) => blocks(doc, "case");

// What an internal link can reach: a chart's, diagram's or flow's title, a section's heading, a subheading, or a step's "where".
export function targets(doc) {
  const ids = new Map();
  const add = (name, id) => name && !ids.has(name) && ids.set(name, id);
  for (const s of doc.sections) add(s.heading, s.id);
  for (const n of allNodes(doc)) if (n.type === "h3") add(n.text, n.id);
  for (const b of blocks(doc)) {
    if (b.title && b.id) add(b.title, b.id);
    if (b.kind === "flow") {
      add(b.name, b.id);
      for (const box of boxes(b.items)) if (box.where) add(box.where, box.whereId);
    }
  }
  return ids;
}

// The id a reference reaches; a "where" may be written with or without brackets around it.
export function readTarget(ids, read) {
  return ids.get(read) ?? ids.get(read.replace(/^\[(.+)\]$/, "$1")) ?? null;
}

// Whether a plan's page folds Claude's smaller calls: it does once one of its calls says what would make it wrong.
export const foldsCalls = (doc) => blocks(doc, "settled").some((b) => b.rows.some((r) => r.how === "claude" && r.wrongIf));

// The words a reader reads on a page, as the data writes them: all visible texts excluding raw HTML pictures,
// Names (looked up on demand), collapsed "deep" panels, Claude's folded calls, and the build record.
// On a plan, the gist alone leaves out every step's "how", which the page's switch hides.
const count = (text) => (text ? String(text).replace(/\]\([^)\s]+\)/g, "]").replace(/[`*[\]]/g, " ").split(/\s+/).filter(Boolean).length : 0);
const boxWords = (items) => boxes(items).reduce((n, b) => n + count(b.text) + count(b.note) + count(b.where) + count(b.part)
  + (b.lanes ?? []).reduce((m, l) => m + count(l.label), 0), 0);
function nodeWords(n, folds) {
  if (n.type === "p" || n.type === "h3") return count(n.text);
  if (n.type === "list") return n.items.reduce((m, t) => m + count(t), 0);
  if (n.type === "table") return [...n.head, ...n.rows.flat()].reduce((m, t) => m + count(t), 0);
  if (n.type === "code") return n.lines.reduce((m, t) => m + count(t), 0);
  const all = (...texts) => texts.flat().reduce((m, t) => m + count(t), 0);
  switch (n.kind) {
    case "case":
    case "chart":
      return all(n.title, n.about) + (n.chart.columns ? n.chart.columns.reduce((m, c) => m + count(c.title) + boxWords(c.items), 0) : boxWords(n.chart.items));
    case "diagram":
      return all(n.title, n.about, (n.groups ?? []).map((g) => g.label), n.nodes.map((x) => [x.label, x.detail, x.group]), n.edges.map((e) => e.label));
    case "examples":
      return n.items.reduce((m, ex) => m + all(ex.title, ex.input, ex.trace, ex.outcome, ex.takeaway), 0);
    case "quiz":
      return all(n.question, n.options.map((o) => [o.text, o.why])) + boxWords(n.case ?? []) + n.options.reduce((m, o) => m + boxWords(o.items ?? []), 0);
    case "choice":
      return all(n.question, n.recommended, n.alternatives, n.names, n.why, n.decides) + boxWords(n.today ?? []) + n.chart.columns.reduce((m, c) => m + boxWords(c.items), 0);
    case "settled":
      return n.rows.filter((r) => !(folds && r.how === "claude" && !r.wrongIf)).reduce((m, r) => m + all(r.text, r.from, r.alternatives, r.wrongIf), 0);
    case "flow":
      return count(n.name) + boxWords(n.items);
    case "whole":
      return all(n.problem, n.gets, n.for, n.in, n.out, n.assumes, n.unknown, n.asking, (n.map ?? []).map((m) => m.text));
    case "lesson":
      return all(n.title, n.label, n.gist, n.explain, n.breaks);
    case "step":
      return all(n.title, n.label, n.caption, n.gist, n.see, n.trade ? [n.trade.chose, n.trade.over, n.trade.because, n.trade.costs] : []);
  }
  return 0;
}
/** @returns {{ total: number, gist: number }} the words of the whole page, and of the gist alone */
export function reading(doc) {
  const folds = foldsCalls(doc);
  const steps = blocks(doc, "step");
  const lessons = blocks(doc, "lesson");
  const technical = new Set(steps.flatMap((st) => st.how));
  let total = count(doc.title);
  let gist = total;
  const expand = (n) => {
    if (n.kind === "step") return [n, ...n.how, ...n.cases, ...n.choices, n.quiz];
    if (n.kind === "lesson") return [n, ...(n.diagram ? [n.diagram] : []), ...n.walkthrough, ...(n.examples ? [n.examples] : []), ...n.more, ...n.cases, ...n.choices, n.quiz];
    return [n];
  };
  for (const n of [...doc.intro, ...doc.sections.filter((s) => s.heading !== "Names" && s.heading !== "Names on this page").flatMap((s) => [{ type: "h3", text: s.heading }, ...s.nodes])].flatMap(expand)) {
    const words = nodeWords(n, folds);
    total += words;
    if (!technical.has(n)) gist += words;
  }
  for (const st of steps) {
    total += st.explain.reduce((m, t) => m + count(t), 0)
      + count(st.breaks)
      + st.decides.reduce((m, d) => m + count(d.number) + count(d.decides), 0);
    if (st.framesBlock) total += st.framesBlock.chart.items.reduce((m, f) => m + f.notes.reduce((k, t) => k + count(t), 0), 0);
  }
  for (const l of lessons) {
    const extra = l.decides.reduce((m, d) => m + count(d.number) + count(d.decides), 0)
      + (l.framesBlock ? l.framesBlock.chart.items.reduce((m, f) => m + f.notes.reduce((k, t) => k + count(t), 0), 0) : 0);
    total += extra;
    gist += extra;
  }
  return { total, gist };
}

/** @returns {string[]} what is wrong, each naming its line */
export function check(doc, { plan, verbose = false, nameFound, codeFound = () => true }) {
  const errors = [];
  const at = (line, message) => errors.push(`line ${line}: ${message}`);
  const all = blocks(doc);

  // Each picture as it is written, with the line it starts on: one written out a second time is a copy.
  const written = new Map();
  const copyOf = (html, line) => {
    const key = html.join("\n");
    if (written.has(key)) at(line, `this picture is written out at line ${written.get(key)} too: draw it once under "pictures" and show it with "use"`);
    else written.set(key, line);
  };
  const checkInlinePicture = (pic) => {
    if (!pic || pic.use) return;
    copyOf(pic.html, pic.lines[0]);
    for (const p of pictureProblems(pic.html)) at(pic.lines[p.k], p.message);
  };
  for (const picture of doc.pictures) {
    copyOf(picture.html, picture.lines[0]);
    for (const p of pictureProblems(picture.html)) at(picture.lines[p.k], p.message);
    if (!picture.used) at(picture.line, `the picture "${picture.name}" is shown by no step: a step shows it with "shows": { "use": "${picture.name}" }`);
  }
  for (const b of all) {
    if (b.kind === "whole" || b.kind === "step") checkInlinePicture(b.shows);
    if (b.kind === "quiz") {
      checkInlinePicture(b.shows);
      for (const o of b.options) checkInlinePicture(o.shows);
    }
    if (b.kind === "examples") {
      for (const ex of b.items) checkInlinePicture(ex.shows);
    }
    const drawn = b.kind === "flow" ? boxes(b.items) : blockChartBoxes(b);
    for (const box of drawn) checkInlinePicture(box.shows);
  }

  // Interactive causal / impact & spatial boundary diagrams: valid counts, unique IDs, valid groups/edges, concise labels.
  // In verbose mode, upper size/word ceilings are lifted while structural integrity (min nodes/edges, unique IDs, valid
  // group/edge targets, acyclic group nesting) stays strictly enforced.
  for (const d of all.filter((b) => b.kind === "diagram")) {
    const [minN, maxN] = DIAGRAM_NODES;
    if (!verbose) {
      if (d.nodes.length < minN || d.nodes.length > maxN) at(d.line, `a diagram holds ${minN} to ${maxN} nodes; this one holds ${d.nodes.length}`);
    } else if (d.nodes.length < minN) {
      at(d.line, `a diagram holds at least ${minN} nodes; this one holds ${d.nodes.length}`);
    }
    const [minE, maxE] = DIAGRAM_EDGES;
    if (!verbose) {
      if (d.edges.length < minE || d.edges.length > maxE) at(d.line, `a diagram holds ${minE} to ${maxE} edges; this one holds ${d.edges.length}`);
    } else if (d.edges.length < minE) {
      at(d.line, `a diagram holds at least ${minE} edge; this one holds ${d.edges.length}`);
    }
    const groupIds = new Map();
    if (!verbose && (d.groups ?? []).length > DIAGRAM_GROUPS) at(d.line, `a diagram holds at most ${DIAGRAM_GROUPS} groups; this one holds ${d.groups.length}`);
    for (const g of d.groups ?? []) {
      if (groupIds.has(g.id)) at(g.line, `diagram group id "${g.id}" appears twice`);
      else groupIds.set(g.id, g);
      if (!verbose && count(g.label) > DIAGRAM_LABEL_WORDS) at(g.line, `a diagram group's "label" is ${DIAGRAM_LABEL_WORDS} words or fewer; this one is ${count(g.label)}`);
    }
    for (const g of d.groups ?? []) {
      if (g.parent && !groupIds.has(g.parent)) {
        at(g.line, `diagram group "${g.id}" parent "${g.parent}" names no group in this diagram`);
        continue;
      }
      const seen = new Set([g.id]);
      let cur = g.parent;
      let depth = 1;
      while (cur && groupIds.has(cur)) {
        if (seen.has(cur)) {
          at(g.line, `diagram group "${g.id}" creates a parent cycle`);
          break;
        }
        seen.add(cur);
        depth += 1;
        cur = groupIds.get(cur).parent;
      }
      if (!verbose && depth > DIAGRAM_GROUP_DEPTH) at(g.line, `diagram groups nest at most ${DIAGRAM_GROUP_DEPTH} levels deep; "${g.id}" is ${depth} levels deep`);
    }
    const ids = new Set();
    for (const n of d.nodes) {
      if (ids.has(n.id)) at(n.line, `diagram node id "${n.id}" appears twice`);
      ids.add(n.id);
      if (groupIds.size && n.group && !groupIds.has(n.group)) at(n.line, `diagram node "${n.id}" group "${n.group}" names no group in "groups"`);
      if (!verbose && count(n.label) > DIAGRAM_LABEL_WORDS) at(n.line, `a diagram node's "label" is ${DIAGRAM_LABEL_WORDS} words or fewer; this one is ${count(n.label)}`);
      if (!verbose && n.detail && count(n.detail) > DIAGRAM_DETAIL_WORDS) at(n.line, `a diagram node's "detail" is ${DIAGRAM_DETAIL_WORDS} words or fewer; this one is ${count(n.detail)}`);
    }
    for (const e of d.edges) {
      if (!ids.has(e.from)) at(e.line, `diagram edge "from": "${e.from}" names no node in this diagram`);
      if (!ids.has(e.to)) at(e.line, `diagram edge "to": "${e.to}" names no node in this diagram`);
      if (!verbose && e.label && count(e.label) > DIAGRAM_LABEL_WORDS) at(e.line, `a diagram edge's "label" is ${DIAGRAM_LABEL_WORDS} words or fewer; this one is ${count(e.label)}`);
    }
  }

  // Contrasting / varied worked examples.
  if (!verbose) {
    for (const block of all.filter((b) => b.kind === "examples")) {
      for (const ex of block.items) {
        for (const stepText of ex.trace) {
          if (count(stepText) > EXAMPLE_TRACE_WORDS) at(ex.traceLine, `each step of an example's "trace" is ${EXAMPLE_TRACE_WORDS} words or fewer; one here is ${count(stepText)}`);
        }
        if (count(ex.outcome) > EXAMPLE_OUTCOME_WORDS) at(ex.outcomeLine, `an example's "outcome" is ${EXAMPLE_OUTCOME_WORDS} words or fewer; this one is ${count(ex.outcome)}`);
        if (count(ex.takeaway) > EXAMPLE_TAKEAWAY_WORDS) at(ex.takeawayLine, `an example's "takeaway" is ${EXAMPLE_TAKEAWAY_WORDS} words or fewer; this one is ${count(ex.takeaway)}`);
      }
    }
  }

  // Shared walkthrough rules for every explanation lesson and every plan step.
  const checkMoreNodes = (moreNodes) => {
    if (verbose) return;
    for (const m of moreNodes) {
      if (m.type === "p" && count(m.text) > EXPLAIN_WORDS) {
        at(m.line, `a paragraph under "more" is ${EXPLAIN_WORDS} words or fewer; this one is ${count(m.text)}`);
      }
      const texts = m.type === "list" ? m.items : m.type === "table" ? m.rows.flat() : [];
      for (const t of texts) if (count(t) > MORE_WORDS) at(m.line, `each item of a list and each cell of a table under "more" is ${MORE_WORDS} words or fewer; one here is ${count(t)}`);
    }
  };

  const checkWalkthrough = (item, kindLabel) => {
    const words = count(item.gist);
    if (!verbose && words > GIST_WORDS) at(item.gistLine, `a ${kindLabel}'s "gist" is ${GIST_WORDS} words or fewer; this one is ${words}`);
    if (!verbose && item.explain.length > EXPLAIN_PARAGRAPHS) at(item.explainLine, `"explain" holds at most ${EXPLAIN_PARAGRAPHS} focused paragraphs; this one holds ${item.explain.length}`);
    for (const para of item.explain) {
      if (!para.trim()) at(item.explainLine, 'each paragraph of "explain" must not be empty');
      else if (!verbose && count(para) > EXPLAIN_WORDS) at(item.explainLine, `each paragraph of "explain" is ${EXPLAIN_WORDS} words or fewer; one here is ${count(para)}`);
    }
    if (item.framesBlock) {
      const drawnBoxes = chartBoxes(item.framesBlock.chart);
      const [least, most] = FRAMES;
      if (!verbose) {
        if (drawnBoxes.length < least || drawnBoxes.length > most) at(item.framesBlock.line, `"frames" holds ${least} to ${most} frames, the example at each moment of the ${kindLabel}; this one holds ${drawnBoxes.length}. A ${kindLabel} that needs more is two ${kindLabel}s`);
      } else if (drawnBoxes.length < least) {
        at(item.framesBlock.line, `"frames" holds at least ${least} frames, the example at each moment of the ${kindLabel}; this one holds ${drawnBoxes.length}`);
      }
      if (!verbose) {
        for (const b of drawnBoxes) {
          const n = count(b.text);
          if (n > FRAME_WORDS) at(b.line, `a frame's caption is ${FRAME_WORDS} words or fewer; this one is ${n}`);
          if (b.notes.length > FRAME_NOTES) at(b.notesLine, `a frame carries at most ${FRAME_NOTES} notes; this one carries ${b.notes.length}`);
          for (const t of b.notes) if (count(t) > NOTE_WORDS) at(b.notesLine, `a frame's note is ${NOTE_WORDS} words or fewer; one here is ${count(t)}`);
        }
      }
    }
    if (item.chartBlock) {
      const drawnBoxes = chartBoxes(item.chartBlock.chart);
      if (!item.framesBlock && !item.diagram && !drawnBoxes.some((b) => b.shows)) {
        at(item.chartBlock.line, `a ${kindLabel} drawn only as a chart shows the example on at least one of its steps, as a picture`);
      }
      if (!verbose) {
        for (const b of drawnBoxes) {
          const n = count(b.text);
          if (n > FRAME_WORDS) at(b.line, `a step of a ${kindLabel} chart is ${FRAME_WORDS} words or fewer; this one is ${n}`);
        }
      }
    }
    if (!verbose && item.breaks && count(item.breaks) > BREAKS_WORDS) at(item.breaksLine, `"breaks" says where the ${kindLabel} goes wrong first in ${BREAKS_WORDS} words or fewer; this one is ${count(item.breaks)}`);
    if (!verbose) {
      for (const d of item.decides) if (count(d.number) > DECIDES_WORDS || count(d.decides) > DECIDES_WORDS) at(d.line, `each text of "decides" is ${DECIDES_WORDS} words or fewer`);
    }
    checkMoreNodes(item.more ?? []);
  };

  // Inline quizzes: standalone scenario, 3 distinct options each with misconception-specific "why", symmetrical visuals.
  const quizzes = all.filter((b) => b.kind === "quiz");
  for (const q of quizzes) {
    const texts = q.options.map((o) => o.text);
    if (q.options.length !== 3 || new Set(texts).size !== 3) at(q.line, "a quiz has three different options");
    if (q.case && !pictured(q.case)) at(q.line, 'a quiz using "steps" draws its scenario as a picture ("shows") on at least one step, so the card stands alone');
    for (const o of q.options) {
      if (!verbose && count(o.why) > WHY_WORDS) at(o.whyLine, `a quiz option's "why" is ${WHY_WORDS} words or fewer; this one is ${count(o.why)}`);
      for (const box of boxes(o.items ?? []).filter((b) => b.mark)) at(box.line, "an option's chart carries no ✓ or ✗ (\"result\"), so it doesn't give the answer away");
    }
    const withShows = q.options.filter((o) => o.shows).length;
    if (withShows && withShows !== q.options.length) at(q.line, 'either every quiz option holds a picture ("shows") or none does, so none stands out');
    const withSteps = q.options.filter((o) => o.items).length;
    if (withSteps && withSteps !== q.options.length) at(q.line, 'either every quiz option charts its "steps" or none does, so none stands out');
  }
  if (quizzes.length >= 2) {
    const places = quizzes.map((q) => q.options.findIndex((o) => o.right));
    if (new Set(places).size === 1) at(quizzes[0].line, "the right option sits in the same place in every quiz");
  }

  const numbers = new Set();
  for (const c of all.filter((b) => b.kind === "choice")) {
    const cols = c.chart.columns ?? [];
    if (cols.length < 2 || cols.length > 4) at(c.line, `a choice charts 2 to 4 options, the recommended one first; this one has ${cols.length}`);
    if (c.alternatives.length !== cols.length - 1) at(c.line, `a choice with ${cols.length} options has ${cols.length - 1} "alternatives", one per option after the first`);
    if (plan && !c.today) at(c.line, 'a plan\'s question for the author needs "today": its case as the code runs it now');
    if (!plan && c.today) at(c.line, 'only a plan\'s question for the author takes "today"');
    if (plan && c.today && !pictured(c.today)) at(c.line, 'a question for the author draws its case as a picture ("shows") on a step of "today", so the author sees what it asks about');
    if (!plan && !c.today && !cols.some((col) => pictured(col.items))) at(c.line, 'a choice draws its case as a picture ("shows") on a step of an option\'s chart, so the person sees what it asks about');
    for (const box of boxes(c.today ?? [])) {
      if (box.flowMark) at(box.line, `a step of "today" shows what happens now, before any change, so it takes no "mark"`);
    }
    if (plan) {
      if (c.number === null) at(c.line, 'a plan\'s choice has a "number"');
      else if (numbers.has(c.number)) at(c.line, `two questions are numbered ${c.number}`);
      numbers.add(c.number);
    }
  }

  // Each decision says how it was made and when, on a plan and an explanation alike (teaching.md, Recording each decision).
  for (const r of blocks(doc, "settled").flatMap((b) => b.rows)) {
    if (!r.how) at(r.line, 'a settled item says "how" it was decided: "chose", "said", "rule" or "claude"');
    else if (r.how === "claude") {
      if (!r.alternatives.length) at(r.line, 'Claude\'s call lists in "alternatives" what else the author could pick, so they can flip it');
      if (r.at) at(r.line, 'Claude\'s call takes no "at": it stands once the person answers the page, or approves the plan');
    } else {
      if (r.how === "rule") {
        if (r.at) at(r.line, 'a rule takes no "at": its file\'s history holds when it was made');
        if (!r.from) at(r.line, 'a rule names its file in "from"');
      } else if (!r.at || !MOMENT.test(r.at)) at(r.line, `an item the author ${r.how} says when, in "at": YYYY-MM-DDTHH:MM:SS±HH:MM`);
      if (r.alternatives.length) at(r.line, 'only Claude\'s call lists "alternatives"');
    }
  }

  // Every page's cases (teaching.md, Cases): each draws its example, and only a change's after marks its steps.
  for (const c of cases(doc)) {
    if (!chartBoxes(c.chart).some((b) => b.shows)) at(c.line, 'a case draws its example as a picture ("shows") on a step, so the reader sees what happens');
    if (c.change) {
      const [today, after] = c.chart.columns;
      if (boxes(today.items).some((b) => b.flowMark)) at(today.line, 'a case\'s "today" is how it runs now, so its steps take no "mark"');
      if (!boxes(after.items).some((b) => b.flowMark)) at(after.line, 'a case is drawn because something changes: mark the steps of "after" that are new ("+"), changed ("~") or removed ("-")');
    } else if (boxes(c.chart.items).some((b) => b.flowMark)) at(c.line, 'a case\'s "steps" show how it works now, so they take no "mark"');
  }

  if (!plan) {
    // What only a plan has: its build, its whole and steps, what decides a question, and the calls most likely to be wrong.
    if (doc.build) at(doc.buildLine, 'only a plan has a "build"');
    for (const b of all.filter((n) => ["whole", "step"].includes(n.kind))) at(b.line, `only a plan has a "${b.kind}"`);
    for (const c of all.filter((b) => b.kind === "choice")) if (c.decides) at(c.decidesLine, 'only a plan\'s question for the author takes "decides"');
    for (const r of blocks(doc, "settled").flatMap((b) => b.rows).filter((r) => r.wrongIf)) at(r.line, 'only a plan\'s call takes "wrongIf"');

    // Sequential lessons on an explanation page: stand under "Lessons, in order", and come before any top-level choice.
    const lessons = blocks(doc, "lesson");
    for (const l of lessons) checkWalkthrough(l, "lesson");
    const lessonSectionIndex = doc.sections.findIndex((s) => s.heading === LESSONS);
    if (lessonSectionIndex >= 0) {
      const lessonSection = doc.sections[lessonSectionIndex];
      if (!lessonSection.nodes.length) at(lessonSection.line, `"${LESSONS}" holds at least one "lesson"`);
      for (const n of lessonSection.nodes) if (n.kind !== "lesson") at(n.line, `${LESSONS} holds only lessons, in sequential order`);
    }
    for (const n of doc.sections.flatMap((s) => s.nodes).concat(doc.intro)) {
      if (n.kind === "lesson" && !(doc.sections[lessonSectionIndex]?.nodes ?? []).includes(n)) at(n.line, `a "lesson" stands under "${LESSONS}"`);
    }
    if (lessonSectionIndex >= 0) {
      for (let i = 0; i < lessonSectionIndex; i++) {
        for (const n of doc.sections[i].nodes) {
          if (n.kind === "choice") at(n.line, `teach before deciding: a "choice" comes after "${LESSONS}", not before`);
        }
      }
    }
    return errors;
  }

  let last = -1;
  for (const s of doc.sections) {
    const k = PLAN_SECTIONS.indexOf(s.heading);
    if (k < 0) at(s.line, `"${s.heading}" is not a plan section (plan-format.md, Sections, in order)`);
    else if (k < last) at(s.line, `"${s.heading}" stands after "${PLAN_SECTIONS[last]}", out of order`);
    else last = k;
  }
  if (doc.sections[0]?.heading !== WHOLE) at(doc.sections[0]?.line ?? doc.titleLine, `${WHOLE} comes first`);
  if (!doc.sections.some((s) => s.heading === STEPS)) at(doc.titleLine, `a plan has a "${STEPS}" section`);
  const section = (heading) => doc.sections.find((s) => s.heading === heading) ?? null;
  if (doc.approved && !APPROVED.test(doc.approved)) at(doc.titleLine, '"approved" is "<who> · <YYYY-MM-DDTHH:MM:SS±HH:MM> · <fingerprint>", the moment the author approved');

  // The whole thing: one whole, first, then optional overview visuals (at most one chart and/or one diagram).
  const wholes = blocks(doc, "whole");
  if (wholes.length !== 1) at(wholes[1]?.line ?? section(WHOLE)?.line ?? doc.titleLine, `a plan has one "whole"; this one has ${wholes.length}`);
  const whole = wholes[0] ?? null;
  const top = section(WHOLE)?.nodes ?? [];
  if (whole && top[0] !== whole) at(whole.line, `"whole" is the first item of ${WHOLE}`);
  let topCharts = 0;
  let topDiagrams = 0;
  for (const n of top.slice(1)) {
    if (n.kind === "chart" && ++topCharts <= 1) continue;
    if (n.kind === "diagram" && ++topDiagrams <= 1) continue;
    at(n.line, `${WHOLE} holds its "whole" and, when helpful, at most one "chart" and one "diagram" of the parts, and nothing else`);
  }
  if (whole?.map && whole.map.filter((m) => m.here).length !== 1) at(whole.mapLine, '"map" marks exactly one plan, this one, with "here": true');

  // What will happen, in order: the steps, and nothing else; every case and question sits in the step it belongs to.
  for (const n of section(STEPS)?.nodes ?? []) if (n.kind !== "step") at(n.line, `${STEPS} holds only steps, in the order they are built`);
  const steps = blocks(doc, "step");
  if (!steps.length) at(section(STEPS)?.line ?? doc.titleLine, `a plan has at least one "step"`);
  for (const n of doc.sections.flatMap((s) => s.nodes).concat(doc.intro)) {
    if (n.kind === "step" && !(section(STEPS)?.nodes ?? []).includes(n)) at(n.line, `a "step" stands under ${STEPS}`);
    if (n.kind === "case") at(n.line, 'a plan\'s case sits in the "cases" of the step that makes its "after" come true');
    if (n.kind === "choice") at(n.line, 'a plan\'s question for the author sits in the "choices" of the step it belongs to');
  }
  for (const st of steps) {
    checkWalkthrough(st, "step");
    if (st.trade && /^(nothing|none|no cost)\.?$/i.test(st.trade.costs.trim())) at(st.costsLine, 'a trade-off\'s "costs" says what the choice costs: a choice that costs nothing is no trade-off, so leave "trade" out');
  }
  const unknown = steps.filter((st) => st.unknown);
  if (whole?.unknown) {
    if (unknown.length !== 1) at(unknown[1]?.unknownLine ?? section(STEPS)?.line ?? doc.titleLine, `"whole" says what nobody knows yet, so exactly one step carries "unknown": true; ${unknown.length} do`);
  } else for (const st of unknown) at(st.unknownLine, '"unknown": true marks the step that tests "whole"\'s "unknown", and "whole" has none');

  for (const b of all.filter((n) => ["flow", "lesson"].includes(n.kind))) at(b.line, `a plan has no "${b.kind}": it tells what happens step by step under "${STEPS}"`);
  for (const c of cases(doc)) {
    if (!c.change) { at(c.line, 'a plan\'s case is a change: it has "today" and "after"'); continue; }
    // A step that exists today names code that is there now.
    for (const box of chartBoxes(c.chart)) {
      if (box.where && box.flowMark !== "+" && !nameFound(box.where)) at(box.line, `"where": "${box.where}" is on a step that exists today, and the code at the merge base has no such name or file`);
    }
  }

  // Each question for the author says what decides it.
  const choices = all.filter((b) => b.kind === "choice");
  for (const c of choices) if (!c.decides) at(c.line, 'a plan\'s question for the author says in "decides" what about the author\'s situation makes each option the right one');

  // Of Claude's calls, the one or two most likely to be wrong say what would make them wrong.
  const rows = blocks(doc, "settled").flatMap((b) => b.rows);
  for (const r of rows.filter((x) => x.wrongIf && x.how !== "claude")) at(r.line, 'only Claude\'s call takes "wrongIf"');
  const claudes = rows.filter((r) => r.how === "claude");
  const risky = claudes.filter((r) => r.wrongIf);
  if (claudes.length && !risky.length) at(claudes[0].line, 'one or two of Claude\'s calls, those most likely to be wrong, say in "wrongIf" what would make them wrong');
  if (risky.length > 2) at(risky[2].line, `one or two of Claude's calls carry "wrongIf"; ${risky.length} do`);

  // The build so far: one item for each step started, every one done but the last.
  if (doc.build) {
    if (doc.build.length > steps.length) at(doc.buildLine, `"build" has ${doc.build.length} items and the plan ${steps.length} steps: one item for each step started`);
    doc.build.forEach((r, k) => {
      if (k < doc.build.length - 1 && r.state !== "done") at(r.line, 'every step of "build" but the last is "done": the build goes one step at a time');
      if (r.state !== "now" && !r.saw) at(r.line, `a ${r.state} step says in "saw" what it showed, in the terms of its "see"`);
      if (r.causes && r.state !== "stopped") at(r.line, 'only a stopped step has "causes"');
      if (r.state === "done" && !r.code?.length) at(r.line, 'a done step says in "code" where its code is: each file, and what it does there');
      for (const c of r.code ?? []) {
        const has = codeFound(c.where, c.name);
        if (has === "file") at(c.line, `"where" names a file of the repository as it stands now, by its path, outside docs/plans; there is no ${c.where}`);
        else if (has === "name") at(c.line, `${c.where} holds no ${c.name}: "name" is a function or class in that file`);
      }
    });
  }

  return errors;
}
