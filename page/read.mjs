// Reads a page's data file (JSON, as blocks.md gives it) into its title, sections, blocks and boxes, refusing any key
// or shape blocks.md doesn't give, with the line to fix. Nothing here reads the code or draws HTML: check.mjs judges
// what this reads, render.mjs draws it.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { DIRECTIONS, EDGE_IMPACTS, GROUP_TONES, NODE_KINDS } from "./diagram.mjs";
import { PageError, readJson } from "./json.mjs";

export { PageError };

const KEYWORDS = ["Starts", "Step", "Check", "Only if", "Repeats", "Tries", "Returns", "Raises", "Exits", "Finishes"];
const QUESTION_KEYWORDS = ["Check", "Only if", "Repeats", "Tries"];
const END_KEYWORDS = ["Returns", "Raises", "Exits", "Finishes"];
const MARKS = ["+", "~", "-"];
const EXAMPLE_KINDS = ["typical", "contrast", "edge", "counter"];

export function slug(text) {
  return text.toLowerCase().replace(/[`*_]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

// How a settled item was decided: the person picked it, said it, a file's rule holds it, or it is Claude's call.
export const HOW = ["chose", "said", "rule", "claude"];
// Where a plan's build stands at a step: being built, done, or stopped for the author.
export const STATES = ["now", "done", "stopped"];
// What a lesson/step's "more" or "deep" panels may hold: prose, lists, tables, real code excerpts, charts, and diagrams.
const MORE_ITEMS = ["p", "list", "numbered", "table", "code", "chart", "diagram"];
const DEEP_ITEMS = ["p", "list", "numbered", "table", "code", "chart", "diagram"];

// Every item of a page, a plan's steps or an explanation's lessons followed by what each holds, in page order.
export function allNodes(doc) {
  const walk = (nodes) => nodes.flatMap((n) => {
    if (n.kind === "step") {
      const deepNodes = (n.deep ?? []).flatMap((d) => walk(d.content));
      return [n, ...n.how, ...n.cases, ...n.choices, ...deepNodes, n.quiz];
    }
    if (n.kind === "lesson") {
      const parts = [
        ...(n.diagram ? [n.diagram] : []),
        ...n.walkthrough,
        ...(n.examples ? [n.examples] : []),
        ...n.more,
      ];
      const deepNodes = (n.deep ?? []).flatMap((d) => walk(d.content));
      return [n, ...parts, ...n.cases, ...n.choices, ...deepNodes, n.quiz];
    }
    return [n];
  });
  return walk([...doc.intro, ...doc.sections.flatMap((s) => s.nodes)]);
}

// The strict reader every page's data shares: an object with only the keys given, each of its type, and a list, each
// failure naming the line to fix.
export function reader(lineOf) {
  const fail = (path, message) => {
    throw new PageError(lineOf(path), message);
  };
  const where = (path) => (path.length ? path.join(".") : "the file");

  // An object with only these keys, the required ones present, each of the type given.
  const shape = (v, path, spec) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) fail(path, `${where(path)} must be an object { … }`);
    for (const key of Object.keys(v)) if (!(key in spec)) fail([...path, key], `"${key}" is not a key here; ${where(path)} takes ${Object.keys(spec).map((k) => `"${k}"`).join(", ")}`);
    for (const [key, type] of Object.entries(spec)) {
      const optional = type.endsWith("?");
      const t = type.replace("?", "");
      if (!(key in v)) {
        if (!optional) fail(path, `${where(path)} needs "${key}"`);
        continue;
      }
      const x = v[key];
      const ok = t === "string" ? typeof x === "string" && x.trim() !== "" : t === "number" ? Number.isInteger(x) : t === "boolean" ? typeof x === "boolean" : t === "array" ? Array.isArray(x) : t === "strings" ? Array.isArray(x) && x.every((s) => typeof s === "string") : Boolean(x) && typeof x === "object" && !Array.isArray(x);
      const said = { string: "text in quotes, not empty", number: "a whole number", boolean: "true or false", array: "a list [ … ]", strings: "a list of texts in quotes", object: "an object { … }" }[t];
      if (!ok) fail([...path, key], `"${key}" must be ${said}`);
    }
    return v;
  };
  const list = (v, path, each) => {
    if (!Array.isArray(v)) fail(path, `${where(path)} must be a list [ … ]`);
    return v.map((x, k) => each(x, [...path, k]));
  };

  return { fail, where, shape, list };
}

// What a page keeps in files of their own, and the folder each goes in: an explanation's lessons and a plan's steps,
// one file apiece, so the subagent writing one never touches another's.
export const PARTS = { lesson: "lessons", step: "steps" };

// Reads a page's data file and the file of each lesson or step it names, each in the place it names it, into one value.
// The page file names each as `{ "lesson": "<page>/lessons/01.json" }`, its path from the page file's folder and inside
// the folder named after the page file. Every line a failure names says which file it is in: "14 of
// <page>/lessons/02.json" for a lesson's file, a plain number for the page file. `files` is every file read, in order.
// With `only`, the path of one lesson's or step's file from the page file's folder, it reads that one and leaves the others out of the page, so a
// subagent can check the one it writes before the rest exist; `only` comes back as the page file spells it, as each
// failure in it names it.
export function readPage(file, only = null) {
  const page = readJson(readFileSync(file, "utf8"));
  const dir = path.dirname(file);
  const name = path.basename(file, ".json");
  const home = path.join(dir, name);
  const parts = new Map();
  const files = [realpathSync.native(file)];
  const sections = Array.isArray(page.value?.sections) ? page.value.sections : [];
  const wanted = only === null ? null : path.resolve(dir, only);
  let onlyRef = null;
  // On a case-blind disk, the file named however the page spells it.
  const same = (a, b) => a === b || (existsSync(a) && existsSync(b) && realpathSync.native(a) === realpathSync.native(b));
  if (wanted) {
    const named = (item) => {
      const keys = item && typeof item === "object" && !Array.isArray(item) ? Object.keys(item) : [];
      return keys.length === 1 && keys[0] in PARTS && typeof item[keys[0]] === "string" ? path.resolve(dir, item[keys[0]]) : null;
    };
    const match = sections.flatMap((s) => (Array.isArray(s?.content) ? s.content : [])).map(named).find((n) => n && same(n, wanted));
    if (!match) throw new PageError(1, `this file names no lesson or step at "${path.relative(dir, wanted)}"`);
    onlyRef = path.relative(dir, match);
    for (const s of sections) if (Array.isArray(s?.content)) s.content = s.content.filter((item) => !named(item) || same(named(item), wanted));
  }
  sections.forEach((s, i) => {
    const content = Array.isArray(s?.content) ? s.content : [];
    content.forEach((item, j) => {
      const keys = item && typeof item === "object" && !Array.isArray(item) ? Object.keys(item) : [];
      const kind = keys.length === 1 && keys[0] in PARTS ? keys[0] : null;
      if (!kind) return;
      const at = ["sections", i, "content", j, kind];
      const ref = item[kind];
      const example = `"${kind}": "${name}/${PARTS[kind]}/01.json"`;
      const fail = (message) => {
        throw new PageError(page.lineOf(at), message);
      };
      if (typeof ref !== "string") fail(`each ${kind} is written in a file of its own, and named here by its path from this file's folder: ${example}`);
      const full = path.resolve(dir, ref);
      // Inside the page's folder as written and as it is on disk, a link followed; and each file named once, however
      // its name is spelled (a case-blind disk takes Lessons/ for lessons/).
      const within = (from, to) => {
        const inside = path.relative(from, to);
        return inside !== "" && inside !== ".." && !inside.startsWith(`..${path.sep}`) && !path.isAbsolute(inside);
      };
      if (!ref.endsWith(".json") || !within(home, full)) fail(`"${ref}" is not a .json file inside ${name}/, the folder named after this file: ${example}`);
      if (!existsSync(full)) fail(`"${ref}" is not there: write the ${kind} to it, or name the file it is in`);
      const real = realpathSync.native(full);
      if (!within(realpathSync.native(home), real)) fail(`"${ref}" leads outside ${name}/ through a link: put the ${kind}'s file itself in that folder`);
      if (files.includes(real)) fail(`"${ref}" is named twice: each ${kind} has a file of its own`);
      let part;
      try {
        part = readJson(readFileSync(full, "utf8"));
      } catch (error) {
        if (error instanceof PageError) throw new PageError(`${error.line} of ${path.relative(dir, full)}`, error.said);
        throw error;
      }
      item[kind] = part.value;
      parts.set(at.join("\u0000"), { lineOf: part.lineOf, ref: path.relative(dir, full) });
      files.push(real);
    });
  });
  const lineOf = (p) => {
    const part = p.length >= 5 ? parts.get(p.slice(0, 5).join("\u0000")) : null;
    return part ? `${part.lineOf(p.slice(5))} of ${part.ref}` : page.lineOf(p);
  };
  return { value: page.value, lineOf, files, only: onlyRef };
}

// Reads a page's data into its title, sections, blocks and boxes: from readPage, or from one text holding it all, as
// `seen` keeps its copy.
export function readDocument(input) {
  const { value, lineOf } = typeof input === "string" ? readJson(input) : input;
  const { fail, where, shape, list } = reader(lineOf);

  shape(value, [], { title: "string", approved: "string?", reviewPage: "string?", build: "array?", about: "string?", pictures: "object?", intro: "array?", sections: "array" });
  // The pictures drawn once at the top of the file, each by its name, for the steps that show them with "use".
  const pictures = new Map(Object.entries(value.pictures ?? {}).map(([name, v]) => {
    const p = ["pictures", name];
    shape(v, p, { html: "strings", from: "string?" });
    if (!v.html.length) fail([...p, "html"], '"html" holds the picture, one line a string');
    return [name, { name, html: v.html, from: v.from ?? null, lines: v.html.map((_, k) => lineOf([...p, "html", k])), line: lineOf(p), used: 0 }];
  }));

  // A picture of the example, written out or named from "pictures", its lines as written and the line in the file of
  // each, for check.mjs to read.
  const picture = (v, p) => {
    shape(v, p, { html: "strings?", from: "string?", use: "string?" });
    if (v.use) {
      if (v.html || v.from) fail(p, 'a "shows" naming a picture with "use" takes no "html" or "from": they are the picture\'s own');
      const named = pictures.get(v.use);
      if (!named) fail([...p, "use"], `"use": "${v.use}" names no picture under "pictures", at the top of the file`);
      named.used++;
      return { html: named.html, from: named.from, lines: named.lines, use: named.name };
    }
    if (!v.html?.length) fail(p, '"shows" holds the picture as "html", one line a string, or names one of "pictures" with "use"');
    return { html: v.html, from: v.from ?? null, lines: v.html.map((_, k) => lineOf([...p, "html", k])), use: null };
  };

  const step = (v, path, flow) => {
    const s = shape(v, path, flow
      ? { keyword: "string?", text: "string", mark: "string?", where: "string?", result: "string?", note: "string?", inner: "array?", answers: "array?", shows: "object?" }
      : { text: "string", kind: "string?", mark: "string?", part: "string?", where: "string?", result: "string?", note: "string?", inner: "array?", answers: "array?", shows: "object?" });
    if (flow && s.shows) fail([...path, "shows"], "a flow's step takes no picture: flows stay lean, and the example is drawn on a chart's step");
    if (s.result && !["ok", "bad"].includes(s.result)) fail([...path, "result"], '"result" is "ok" (✓) or "bad" (✗)');
    let kind = "step";
    let text = s.text;
    if (s.mark && !MARKS.includes(s.mark)) fail([...path, "mark"], '"mark" is "+" (new), "~" (changed) or "-" (removed); leave it out for a step that exists');
    if (flow) {
      if (s.keyword && !KEYWORDS.includes(s.keyword)) fail([...path, "keyword"], `"keyword" is one of ${KEYWORDS.join(", ")}`);
      if (s.mark && flow.mark) fail([...path, "mark"], "a flow marked as a whole marks none of its steps");
      kind = s.keyword === "Starts" ? "start" : QUESTION_KEYWORDS.includes(s.keyword) ? "q" : END_KEYWORDS.includes(s.keyword) ? "end" : "step";
      if (s.keyword) text = s.keyword === "Finishes" ? `Finishes ${s.text}` : `${s.keyword}: ${s.text}`;
    } else if (s.kind) {
      kind = { start: "start", question: "q", here: "here" }[s.kind];
      if (!kind) fail([...path, "kind"], '"kind" is "start", "question" or "here"; leave it out for a plain step');
    }
    if (s.answers && kind !== "q") fail([...path, "answers"], flow ? "only a Check, Only if, Repeats or Tries step has answers" : 'only a step of "kind": "question" has answers');
    const shows = s.shows ? picture(s.shows, [...path, "shows"]) : null;
    const box = {
      text, kind, question: kind === "q", keyword: s.keyword ?? null, mark: s.result ?? null, note: s.note ?? null,
      where: s.where ?? null, part: s.part ?? null, shows, line: lineOf(path),
      // A flow's step is new, changed, removed or existing (" "); a chart's step only when it says so.
      flowMark: flow ? s.mark ?? flow.mark ?? " " : s.mark,
      // A step showing a named picture changes when that picture does, so its source holds the picture too.
      source: JSON.stringify({ ...s, inner: undefined, answers: undefined, mark: flow ? s.mark ?? flow.mark : s.mark, ...(shows?.use ? { shows: { use: shows.use, html: shows.html, from: shows.from } } : {}) }),
    };
    if (s.inner) box.inner = list(s.inner, [...path, "inner"], (x, p) => step(x, p, flow));
    if (s.answers) {
      box.lanes = list(s.answers, [...path, "answers"], (a, p) => {
        shape(a, p, { label: "string", steps: "array" });
        return { label: a.label, line: lineOf(p), items: list(a.steps, [...p, "steps"], (x, q) => step(x, q, flow)) };
      });
      if (!box.lanes.length) fail([...path, "answers"], '"answers" holds at least one answer');
    }
    return box;
  };
  const steps = (v, path, flow) => {
    const items = list(v, path, (x, p) => step(x, p, flow));
    if (!items.length) fail(path, `${where(path)} needs at least one step`);
    return items;
  };
  const chart = (v, path) => {
    if (v.steps && v.columns) fail(path, 'a chart has "steps" or "columns", not both');
    if (v.columns) {
      return {
        columns: list(v.columns, [...path, "columns"], (c, p) => {
          shape(c, p, { title: "string", steps: "array" });
          return { title: c.title, line: lineOf(p), items: steps(c.steps, [...p, "steps"]) };
        }),
      };
    }
    if (!v.steps) fail(path, 'a chart needs "steps", or "columns" to draw side by side');
    return { items: steps(v.steps, [...path, "steps"]) };
  };

  // Walkthrough visuals inside a lesson or plan step: frame-by-frame cards ("frames"), a branching flowchart ("chart"),
  // and/or an interactive causal/impact diagram ("diagram"). They can be combined freely; at least one is required.
  const parseWalkthrough = (v, path, ownerLabel) => {
    if (!v.frames && !v.chart && !v.diagram) {
      fail(path, `${ownerLabel} needs at least one visual walkthrough: "frames", "chart", or "diagram"`);
    }
    const framesBlock = v.frames
      ? {
        type: "block", kind: "chart", strip: true, line: lineOf([...path, "frames"]), title: null, about: null,
        chart: { items: list(v.frames, [...path, "frames"], (x, p) => {
          const f = shape(x, p, { text: "string", part: "string?", shows: "object", notes: "strings?" });
          const box = step({ text: f.text, shows: f.shows, ...(f.part ? { part: f.part } : {}) }, p);
          return {
            ...box,
            notes: f.notes ?? [],
            notesLine: lineOf([...p, "notes"]),
            source: JSON.stringify({ ...f, ...(box.shows?.use ? { shows: { use: box.shows.use, html: box.shows.html, from: box.shows.from } } : {}) }),
          };
        }) },
      }
      : null;
    const chartBlock = v.chart
      ? { type: "block", kind: "chart", strip: false, line: lineOf([...path, "chart"]), ...BLOCKS.chart(v.chart, [...path, "chart"]) }
      : null;
    const diagramBlock = v.diagram
      ? { type: "block", kind: "diagram", line: lineOf([...path, "diagram"]), ...BLOCKS.diagram(v.diagram, [...path, "diagram"]) }
      : null;
    const walkthrough = [framesBlock, chartBlock].filter(Boolean);
    return { framesBlock, chartBlock, diagramBlock, walkthrough };
  };

  const parseDecides = (v, path) => list(v, path, (x, p) => ({ ...shape(x, p, { number: "string", decides: "string" }), line: lineOf(p) }));

  // Contrasting / varied worked examples: concrete inputs, step-by-step traces, outcomes, and explicit takeaways.
  const parseExamplesData = (v, path) => {
    const items = list(v, path, (ex, p) => {
      shape(ex, p, { title: "string", kind: "string?", input: "string", shows: "object?", trace: "strings", outcome: "string", result: "string?", takeaway: "string" });
      if (ex.kind && !EXAMPLE_KINDS.includes(ex.kind)) fail([...p, "kind"], `"kind" is one of ${EXAMPLE_KINDS.map((k) => `"${k}"`).join(", ")}`);
      if (ex.result && !["ok", "bad"].includes(ex.result)) fail([...p, "result"], '"result" is "ok" (✓) or "bad" (✗)');
      if (!ex.trace.length) fail([...p, "trace"], '"trace" needs at least one concrete step');
      const shows = ex.shows ? picture(ex.shows, [...p, "shows"]) : null;
      return {
        title: ex.title,
        kind: ex.kind ?? "typical",
        input: ex.input,
        shows,
        trace: ex.trace,
        traceLine: lineOf([...p, "trace"]),
        outcome: ex.outcome,
        outcomeLine: lineOf([...p, "outcome"]),
        result: ex.result ?? null,
        takeaway: ex.takeaway,
        takeawayLine: lineOf([...p, "takeaway"]),
        line: lineOf(p),
        source: JSON.stringify({ ...ex, ...(shows?.use ? { shows: { use: shows.use, html: shows.html, from: shows.from } } : {}) }),
      };
    });
    if (!items.length) fail(path, '"examples" needs at least one example');
    return { items, source: JSON.stringify(items.map((i) => i.source)) };
  };

  const parseMore = (v, path) => list(v, path, (x, p) => {
    const [only, ...rest] = Object.keys(x ?? {});
    if (!only || rest.length || !MORE_ITEMS.includes(only)) fail(p, `each item of "more" is one of ${MORE_ITEMS.map((t) => `{ "${t}": … }`).join(", ")}`);
    return node(x, p);
  });

  // Progressive-disclosure "Go deeper" panels: real code excerpts, derivations, edge tables, and secondary diagrams.
  const parseDeep = (v, path) => list(v, path, (d, p) => {
    shape(d, p, { title: "string", content: "array" });
    if (!d.content.length) fail([...p, "content"], 'a "deep" panel needs at least one item in "content"');
    const content = list(d.content, [...p, "content"], (item, ip) => {
      const [only, ...rest] = Object.keys(item ?? {});
      if (!only || rest.length || !DEEP_ITEMS.includes(only)) fail(ip, `each item of "deep" content is one of ${DEEP_ITEMS.map((t) => `{ "${t}": … }`).join(", ")}`);
      return node(item, ip);
    });
    return { title: d.title, content, line: lineOf(p), source: JSON.stringify(d) };
  });

  // An inline quiz at the end of a lesson or plan step: standalone scenario ("shows" or "steps"), 3 options each with
  // misconception-specific "why" feedback, and the right option's letter.
  const parseQuiz = (v, path) => {
    shape(v, path, { question: "string", shows: "object?", steps: "array?", options: "array", answer: "string" });
    if (Boolean(v.shows) === Boolean(v.steps)) fail(path, 'a quiz shows its scenario as "shows" (a picture) or "steps" (a chart), and never both');
    const right = "ABC".indexOf(v.answer);
    if (v.answer.length !== 1 || right < 0 || right >= v.options.length) fail([...path, "answer"], '"answer" is the right option\'s letter: "A", "B" or "C"');
    const shows = v.shows ? picture(v.shows, [...path, "shows"]) : null;
    const scenarioSteps = v.steps ? steps(v.steps, [...path, "steps"]) : null;
    const options = list(v.options, [...path, "options"], (o, p) => {
      shape(o, p, { text: "string", why: "string", shows: "object?", steps: "array?" });
      if (o.shows && o.steps) fail(p, 'a quiz option takes "shows" or "steps", not both');
      return {
        text: o.text,
        why: o.why,
        whyLine: lineOf([...p, "why"]),
        line: lineOf(p),
        shows: o.shows ? picture(o.shows, [...p, "shows"]) : null,
        items: o.steps ? steps(o.steps, [...p, "steps"]) : null,
      };
    });
    return {
      type: "block",
      kind: "quiz",
      line: lineOf(path),
      question: v.question,
      shows,
      case: scenarioSteps,
      options: options.map((o, k) => ({ ...o, right: k === right })),
      source: JSON.stringify({
        ...v,
        ...(shows?.use ? { shows: { use: shows.use, html: shows.html, from: shows.from } } : {}),
        options: options.map((o, k) => ({
          ...v.options[k],
          ...(o.shows?.use ? { shows: { use: o.shows.use, html: o.shows.html, from: o.shows.from } } : {}),
        })),
      }),
    };
  };

  const PROSE = {
    p: (v, path) => {
      if (typeof v !== "string" || !v.trim()) fail(path, '"p" is a paragraph, as text in quotes');
      return { type: "p", text: v };
    },
    h3: (v, path) => {
      if (typeof v !== "string" || !v.trim()) fail(path, '"h3" is a heading, as text in quotes');
      return { type: "h3", text: v };
    },
    list: (v, path) => ({ type: "list", ordered: false, items: list(v, path, (x, p) => (typeof x === "string" ? x : fail(p, "a list item is text in quotes"))) }),
    numbered: (v, path) => ({ type: "list", ordered: true, items: list(v, path, (x, p) => (typeof x === "string" ? x : fail(p, "a list item is text in quotes"))) }),
    table: (v, path) => {
      shape(v, path, { head: "strings", rows: "array" });
      const rows = list(v.rows, [...path, "rows"], (r, p) => {
        if (!Array.isArray(r) || r.length !== v.head.length || !r.every((c) => typeof c === "string")) fail(p, `a row is a list of ${v.head.length} texts, one per heading`);
        return r;
      });
      return { type: "table", head: v.head, rows };
    },
    code: (v, path) => {
      shape(v, path, { lang: "string?", lines: "strings" });
      return { type: "code", lang: v.lang ?? "", lines: v.lines };
    },
  };
  const prose = (v, path, kinds) => {
    const [key, ...more] = Object.keys(v ?? {});
    if (!key || more.length || !kinds.includes(key)) fail(path, `each item here is one of ${kinds.map((k) => `{ "${k}": … }`).join(", ")}`);
    return { ...PROSE[key](v[key], [...path, key]), line: lineOf(path) };
  };

  const BLOCKS = {
    // One situation: for a change, how it runs today beside how it runs after; for how something works, one chart.
    case: (v, path) => {
      shape(v, path, { title: "string", gets: "string", today: "array?", after: "array?", steps: "array?" });
      const change = v.today !== undefined || v.after !== undefined;
      if (change && (v.today === undefined || v.after === undefined || v.steps !== undefined)) fail(path, 'a case has "today" and "after", for a change, or "steps" alone, for how something works');
      if (!change && v.steps === undefined) fail(path, 'a case has "today" and "after", for a change, or "steps" alone, for how something works');
      return {
        title: v.title, about: v.gets, change,
        chart: change
          ? { columns: [{ title: "Today", line: lineOf([...path, "today"]), items: steps(v.today, [...path, "today"]) }, { title: "After", line: lineOf([...path, "after"]), items: steps(v.after, [...path, "after"]) }] }
          : { items: steps(v.steps, [...path, "steps"]) },
      };
    },
    chart: (v, path) => {
      shape(v, path, { title: "string?", about: "string?", steps: "array?", columns: "array?" });
      return { title: v.title ?? null, about: v.about ?? null, chart: chart(v, path) };
    },
    // Interactive causal, dependency, or spatial architecture diagram rendered deterministically to SVG.
    diagram: (v, path) => {
      shape(v, path, { title: "string?", about: "string?", direction: "string?", groups: "array?", nodes: "array", edges: "array" });
      if (v.direction && !DIRECTIONS.includes(v.direction)) fail([...path, "direction"], `"direction" is ${DIRECTIONS.map((d) => `"${d}"`).join(" or ")}`);
      const groups = v.groups
        ? list(v.groups, [...path, "groups"], (g, p) => {
          shape(g, p, { id: "string", label: "string", parent: "string?", tone: "string?" });
          if (g.tone && !GROUP_TONES.includes(g.tone)) fail([...p, "tone"], `"tone" is one of ${GROUP_TONES.map((k) => `"${k}"`).join(", ")}`);
          return { id: g.id, label: g.label, parent: g.parent ?? null, tone: g.tone ?? "neutral", line: lineOf(p) };
        })
        : [];
      const nodes = list(v.nodes, [...path, "nodes"], (n, p) => {
        shape(n, p, { id: "string", label: "string", detail: "string?", kind: "string?", group: "string?", mark: "string?" });
        if (n.kind && !NODE_KINDS.includes(n.kind)) fail([...p, "kind"], `"kind" is one of ${NODE_KINDS.map((k) => `"${k}"`).join(", ")}`);
        if (n.mark && !MARKS.includes(n.mark)) fail([...p, "mark"], '"mark" is "+" (new), "~" (changed) or "-" (removed); leave it out for a node that exists');
        return { id: n.id, label: n.label, detail: n.detail ?? null, kind: n.kind ?? "process", group: n.group ?? null, mark: n.mark ?? null, line: lineOf(p) };
      });
      const edges = list(v.edges, [...path, "edges"], (e, p) => {
        shape(e, p, { from: "string", to: "string", label: "string?", impact: "string?" });
        if (e.impact && !EDGE_IMPACTS.includes(e.impact)) fail([...p, "impact"], `"impact" is one of ${EDGE_IMPACTS.map((k) => `"${k}"`).join(", ")}`);
        return { from: e.from, to: e.to, label: e.label ?? null, impact: e.impact ?? "flow", line: lineOf(p) };
      });
      return { title: v.title ?? null, about: v.about ?? null, direction: v.direction ?? "LR", groups, nodes, edges, source: JSON.stringify(v) };
    },
    examples: (v, path) => parseExamplesData(v, path),
    choice: (v, path) => {
      shape(v, path, { number: "number?", question: "string", today: "array?", recommended: "string", alternatives: "strings", options: "array", why: "string", decides: "string?" });
      const columns = list(v.options, [...path, "options"], (o) => o);
      return {
        number: v.number ?? null, question: v.question, today: v.today ? steps(v.today, [...path, "today"]) : null, recommended: v.recommended, alternatives: v.alternatives, why: v.why,
        decides: v.decides ?? null, decidesLine: lineOf([...path, "decides"]),
        names: columns.map((o) => (typeof o?.name === "string" ? o.name : "")),
        chart: {
          columns: columns.map((o, k) => {
            const p = [...path, "options", k];
            shape(o, p, { name: "string", steps: "array" });
            return { title: `${"ABCD"[k] ?? "?"} · ${o.name}${k === 0 ? " (recommended)" : ""}`, line: lineOf(p), items: steps(o.steps, [...p, "steps"]) };
          }),
        },
      };
    },
    settled: (v, path) => ({
      rows: list(v, path, (r, p) => {
        shape(r, p, { who: "string", how: "string?", at: "string?", from: "string?", text: "string", alternatives: "strings?", wrongIf: "string?" });
        if (r.how && !HOW.includes(r.how)) fail([...p, "how"], `"how" is one of ${HOW.map((h) => `"${h}"`).join(", ")}`);
        return { who: r.who, how: r.how ?? null, at: r.at ?? null, from: r.from ?? null, text: r.text, alternatives: r.alternatives ?? [], wrongIf: r.wrongIf ?? null, line: lineOf(p) };
      }),
    }),
    names: (v, path) => ({ rows: list(v, path, (r, p) => ({ ...shape(r, p, { name: "string", also: "strings?", usual: "string?", text: "string" }), also: r.also ?? [], usual: r.usual ?? null, line: lineOf(p) })) }),
    flow: (v, path) => {
      shape(v, path, { name: "string", mark: "string?", steps: "array" });
      if (v.mark && !["+", "-"].includes(v.mark)) fail([...path, "mark"], 'a whole flow is marked "+" (new) or "-" (removed)');
      return { name: v.name, nameMark: v.mark ?? " ", items: steps(v.steps, [...path, "steps"], { mark: v.mark }) };
    },
    // One sequential lesson on an explanation page: gist, mechanistic explanation prose ("explain"), causal impact
    // diagram ("diagram"), standalone frames and/or branching chart, contrasting examples ("examples"), levers/breaks,
    // cases, collapsible "deep" dives, optional choices, and an inline quiz right at the end.
    lesson: (v, path) => {
      shape(v, path, {
        title: "string", label: "string?", gist: "string", explain: "strings?",
        diagram: "object?", frames: "array?", chart: "object?", examples: "array?",
        decides: "array?", breaks: "string?", cases: "array?", more: "array?", deep: "array?", choices: "array?", quiz: "object",
      });
      const { framesBlock, chartBlock, diagramBlock, walkthrough } = parseWalkthrough(v, path, "a lesson");
      const examples = v.examples ? { type: "block", kind: "examples", line: lineOf([...path, "examples"]), ...parseExamplesData(v.examples, [...path, "examples"]) } : null;
      const decides = parseDecides(v.decides ?? [], [...path, "decides"]);
      const more = v.more ? parseMore(v.more, [...path, "more"]) : [];
      const deep = v.deep ? parseDeep(v.deep, [...path, "deep"]) : [];
      const bare = (key, kind) => list(v[key] ?? [], [...path, key], (x, p) => ({ type: "block", kind, line: lineOf(p), ...BLOCKS[kind](x, p) }));
      const quiz = parseQuiz(v.quiz, [...path, "quiz"]);
      return {
        title: v.title, label: v.label ?? null, gist: v.gist, gistLine: lineOf([...path, "gist"]),
        explain: v.explain ?? [], explainLine: lineOf([...path, "explain"]),
        diagram: diagramBlock, framesBlock, chartBlock, walkthrough, examples,
        decides, breaks: v.breaks ?? null, breaksLine: lineOf([...path, "breaks"]),
        cases: bare("cases", "case"), more, deep, choices: bare("choices", "choice"), quiz,
        source: JSON.stringify({ ...v, diagram: undefined, frames: undefined, chart: undefined, examples: undefined, cases: undefined, more: undefined, deep: undefined, choices: undefined, quiz: undefined }),
      };
    },
    // A plan's whole change, in a few lines (plan-format.md, whole).
    whole: (v, path) => {
      shape(v, path, { problem: "string", gets: "string", shows: "object", for: "string", in: "string", out: "string", assumes: "string", unknown: "string?", asking: "string", map: "array?" });
      const map = v.map ? list(v.map, [...path, "map"], (m, p) => ({ ...shape(m, p, { text: "string", here: "boolean?" }), here: m.here === true, line: lineOf(p) })) : null;
      const shows = picture(v.shows, [...path, "shows"]);
      return {
        problem: v.problem, gets: v.gets, shows, for: v.for, in: v.in, out: v.out, assumes: v.assumes, unknown: v.unknown ?? null, asking: v.asking, map, mapLine: lineOf([...path, "map"]),
        source: JSON.stringify({ ...v, shows: shows.html }),
      };
    },
    // One step of a plan's storyboard: picture, gist, how it works (prose, impact diagram, frames/chart, contrasting
    // examples, levers, breaks, more), optional collapsible deep dives, trade-off, cases, choices, inline quiz, and see.
    step: (v, path) => {
      shape(v, path, {
        title: "string", label: "string?", shows: "object", caption: "string?", gist: "string",
        how: "object", deep: "array?", trade: "object?", cases: "array?", choices: "array?", quiz: "object", see: "string", unknown: "boolean?",
      });
      const shows = picture(v.shows, [...path, "shows"]);
      const trade = v.trade ? shape(v.trade, [...path, "trade"], { chose: "string", over: "string", because: "string", costs: "string" }) : null;
      const hp = [...path, "how"];
      const h = shape(v.how, hp, {
        explain: "strings?", diagram: "object?", frames: "array?", chart: "object?", examples: "array?",
        decides: "array?", breaks: "string", more: "array?",
      });
      const { framesBlock, chartBlock, diagramBlock, walkthrough } = parseWalkthrough(h, hp, '"how"');
      const examples = h.examples ? { type: "block", kind: "examples", line: lineOf([...hp, "examples"]), ...parseExamplesData(h.examples, [...hp, "examples"]) } : null;
      const decides = parseDecides(h.decides ?? [], [...hp, "decides"]);
      const more = h.more ? parseMore(h.more, [...hp, "more"]) : [];
      const deep = v.deep ? parseDeep(v.deep, [...path, "deep"]) : [];
      const bare = (key, kind) => list(v[key] ?? [], [...path, key], (x, p) => ({ type: "block", kind, line: lineOf(p), ...BLOCKS[kind](x, p) }));
      const quiz = parseQuiz(v.quiz, [...path, "quiz"]);
      const howNodes = [...(diagramBlock ? [diagramBlock] : []), ...walkthrough, ...(examples ? [examples] : []), ...more];
      return {
        title: v.title, label: v.label ?? null, shows, caption: v.caption ?? null, gist: v.gist, gistLine: lineOf([...path, "gist"]),
        explain: h.explain ?? [], explainLine: lineOf([...hp, "explain"]),
        how: howNodes, diagram: diagramBlock, framesBlock, chartBlock, walkthrough, examples,
        decides, breaks: h.breaks, breaksLine: lineOf([...hp, "breaks"]), more, deep, trade, costsLine: lineOf([...path, "trade", "costs"]),
        cases: bare("cases", "case"), choices: bare("choices", "choice"), quiz,
        see: v.see, unknown: v.unknown === true, unknownLine: lineOf([...path, "unknown"]),
        source: JSON.stringify({ ...v, how: undefined, deep: undefined, cases: undefined, choices: undefined, quiz: undefined, shows: shows.html }),
      };
    },
  };
  const node = (v, path) => {
    const [key, ...more] = Object.keys(v ?? {});
    if (key in PROSE && !more.length) return prose(v, path, Object.keys(PROSE));
    if (!key || more.length || !(key in BLOCKS)) fail(path, `each item of "content" is one object with one key: ${[...Object.keys(PROSE), ...Object.keys(BLOCKS)].join(", ")}`);
    return { type: "block", kind: key, line: lineOf(path), ...BLOCKS[key](v[key], [...path, key]) };
  };

  // A plan's build so far: one item for each step started, in order.
  const build = value.build ? list(value.build, ["build"], (r, p) => {
    shape(r, p, { state: "string", saw: "string?", found: "string?", code: "array?", causes: "array?" });
    if (!STATES.includes(r.state)) fail([...p, "state"], `"state" is ${STATES.map((x) => `"${x}"`).join(", ")}`);
    const causes = r.causes ? list(r.causes, [...p, "causes"], (c, q) => ({ ...shape(c, q, { text: "string", check: "string" }) })) : null;
    const code = r.code ? list(r.code, [...p, "code"], (c, q) => ({ ...shape(c, q, { where: "string", name: "string?", does: "string" }), name: c.name ?? null, line: lineOf(q) })) : null;
    return { state: r.state, saw: r.saw ?? null, found: r.found ?? null, code, causes, line: lineOf(p) };
  }) : null;

  const doc = {
    title: value.title, titleLine: lineOf(["title"]), approved: value.approved ?? null, reviewPage: value.reviewPage ?? null, about: value.about ?? null,
    build, buildLine: lineOf(["build"]),
    pictures: [...pictures.values()],
    intro: value.intro ? list(value.intro, ["intro"], node) : [],
    sections: list(value.sections, ["sections"], (s, p) => {
      shape(s, p, { heading: "string", content: "array" });
      return { heading: s.heading, id: `s-${slug(s.heading)}`, line: lineOf(p), nodes: list(s.content, [...p, "content"], node) };
    }),
  };
  assignIds(doc);
  return { doc, value };
}

// Gives every heading, subheading, lesson, step, quiz, chart, diagram, case, flow, choice, name and first [where]
// the id links reach it by, each id once.
function assignIds(doc) {
  const used = new Set();
  const unique = (id) => {
    let out = id;
    for (let k = 2; used.has(out); k++) out = `${id}-${k}`;
    used.add(out);
    return out;
  };
  const prefix = { case: "k", chart: "h", diagram: "d" };
  for (const s of doc.sections) s.id = unique(s.id);
  const wheres = new Set();
  let steps = 0;
  let lessons = 0;
  let quizzes = 0;
  for (const node of allNodes(doc)) {
    if (node.type === "h3") node.id = unique(`h-${slug(node.text)}`);
    if (node.type !== "block") continue;
    if (node.kind === "step") {
      node.number = ++steps;
      node.id = unique(`step-${steps}`);
      continue;
    }
    if (node.kind === "lesson") {
      node.number = ++lessons;
      node.id = unique(`lesson-${lessons}`);
      continue;
    }
    if (node.kind === "quiz") {
      node.number = ++quizzes;
      node.id = unique(`quiz-${quizzes}`);
      continue;
    }
    if (node.title && prefix[node.kind]) node.id = unique(`${prefix[node.kind]}-${slug(node.title)}`);
    if (node.kind === "choice") node.id = unique(`q-${node.number ?? slug(node.question)}`);
    if (node.kind === "names") for (const row of node.rows) row.id = unique(`n-${slug(row.name)}`);
    if (node.kind === "flow") {
      node.id = unique(`f-${slug(node.name)}`);
      const walk = (items) => items.forEach((b) => {
        if (b.where && !wheres.has(b.where)) {
          wheres.add(b.where);
          b.whereId = unique(`w-${slug(b.where)}`);
        }
        walk(b.inner ?? []);
        (b.lanes ?? []).forEach((l) => walk(l.items));
      });
      walk(node.items);
    }
  }
}
