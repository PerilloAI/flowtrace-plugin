// Draws a page from its parsed data: the same data always gives the same page. The styles (page.css) and the page's
// own script (page.js) are fixed; only the content comes from the data.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LESSONS, STEPS, WHOLE, blocks, boxes, foldsCalls, minutes, reading } from "./check.mjs";
import { renderDiagram } from "./diagram.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(path.join(here, "page.css"), "utf8");
const JS = readFileSync(path.join(here, "page.js"), "utf8");
export const FONTS =
  '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,600&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">';

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Inline markdown: `code`, **bold**, *emphasis* and [links](url). Code spans are masked before links/bold/italic so
// bold or link spans wrapping `code` (e.g. **before any `await`**) render cleanly without leaking literal asterisks.
const emphasis = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
export function inline(text) {
  const codes = [];
  const masked = String(text).replace(/`([^`]+)`/g, (_, code) => {
    const idx = codes.push(`<code>${esc(code)}</code>`) - 1;
    return `\u0000CODE${idx}\u0000`;
  });
  const html = masked.split(/(\[[^\]]+\]\([^)\s]+\))/).map((piece) => {
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(piece);
    if (!link) return emphasis(piece);
    const label = emphasis(link[1]);
    return /^(https?:|mailto:|#)/i.test(link[2]) ? `<a href="${esc(link[2])}">${label}</a>` : label;
  }).join("");
  return html.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codes[Number(idx)]);
}
// The same words for inside a link or button, which can't hold another link.
export const inlineInLink = (text) => inline(String(text).replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1"));

// Strips HTML/SVG tags from a picture so glossary matching scans only visible text, never tag or CSS attribute names.
const stripHtml = (html) => String(html)
  .replace(/<[^>]+>/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]");

const EXAMPLE_BADGE = {
  typical: "Typical",
  contrast: "Contrast",
  edge: "Boundary / Edge",
  counter: "Counter-example",
};

/**
 * @param {object} doc parsed by read.mjs
 * @param {{ plan: boolean, eyebrow: string, fingerprint?: string, approvedNow?: boolean, previous?: Set<string> | null, whole?: boolean }} o
 * @returns {{ html: string, keys: Set<string>, outlined: number }}
 */
export function render(doc, o) {
  const keys = new Set();
  let outlined = 0;
  let diagramSeq = 0;
  let picSeq = 0;
  // Marks a part changed since the copy the reader last saw, by its source words.
  const changedSince = (key) => Boolean(o.previous) && !o.previous.has(key);
  const since = (key) => {
    keys.add(key);
    if (!changedSince(key)) return "";
    outlined++;
    return " since";
  };
  // A class attribute holding base, and "since" when the part changed.
  const cls = (key, base = "") => {
    const c = (base + since(key)).trim();
    return c ? ` class="${c}"` : "";
  };
  const comments = o.plan;
  let where = [];

  // Namespaces SVG <defs> IDs and local url(#...) references inside an inline picture so reused or multiple SVGs never collide.
  const picHtml = (lines) => {
    const raw = lines.join("\n");
    if (!/\bid\s*=\s*["']/.test(raw)) return raw;
    const prefix = `p${++picSeq}-`;
    const localIds = new Set();
    const withIds = raw.replace(/\bid\s*=\s*(["'])([^"']+)\1/g, (_, q, id) => {
      localIds.add(id);
      return `id=${q}${prefix}${id}${q}`;
    });
    if (!localIds.size) return withIds;
    return withIds.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (m, q, id) => (localIds.has(id) ? `url(${q}#${prefix}${id}${q})` : m));
  };

  const minutesSaid = (m) => (m === 1 ? "one minute" : `${m} minutes`);
  const steps = o.plan ? blocks(doc, "step") : [];
  const lessons = o.plan ? [] : blocks(doc, "lesson");
  const asks = (st) => st.choices.map((c) => c.number).filter((n) => n !== null);

  // Glossary terms from Names: rendered automatically inside any standalone frame, example, diagram or quiz card that
  // mentions them (including inside SVG/HTML pictures), so every card stands on its own without scrolling or hovering.
  // Dense architecture cards mentioning >5 terms show the first 5 inline and tuck the rest in a compact expandable strip.
  const INLINE_TERM_CAP = 5;
  const glossary = blocks(doc, "names").flatMap((b) => b.rows).map((r) => {
    const spellings = [r.name, ...r.also, ...(r.usual ? [r.usual] : [])].map((s) => s.trim()).filter(Boolean);
    const pattern = spellings.length
      ? new RegExp(`(?<![\\w/#-])(?:${spellings.sort((a, b) => b.length - a.length).map(escRe).join("|")})(?:s['’]|['’]s|s|['’])?(?![\\w-])`, "i")
      : null;
    return { row: r, pattern };
  });
  const cardTermsHtml = (texts) => {
    if (!glossary.length) return "";
    const haystack = texts.filter(Boolean).join(" ");
    if (!haystack) return "";
    const matched = glossary.filter((g) => g.pattern && g.pattern.test(haystack)).map((g) => g.row);
    if (!matched.length) return "";
    const fmt = (r) => `<div><dt>${esc(r.name)}${r.usual ? ` <span class="usual">(${esc(r.usual)})</span>` : ""}</dt><dd>${inline(r.text)}</dd></div>`;
    if (matched.length <= INLINE_TERM_CAP) {
      return `<dl class="card-terms" aria-label="Terms on this card">${matched.map(fmt).join("")}</dl>`;
    }
    const head = matched.slice(0, INLINE_TERM_CAP);
    const tail = matched.slice(INLINE_TERM_CAP);
    const preview = tail.map((r) => esc(r.name)).join(", ");
    return `<div class="card-terms-wrap"><dl class="card-terms" aria-label="Terms on this card">${head.map(fmt).join("")}</dl><details class="card-terms-more"><summary>+${tail.length} more term${tail.length === 1 ? "" : "s"} on this card (${preview})</summary><dl class="card-terms" aria-label="More terms on this card">${tail.map(fmt).join("")}</dl></details></div>`;
  };

  // Sequential items for the guided progress strip: plan steps, or explanation lessons (+ an optional final choice section).
  const lessonSectionIndex = o.plan ? -1 : doc.sections.findIndex((s) => s.heading === LESSONS);
  const decisionSection = !o.plan && lessonSectionIndex >= 0
    ? doc.sections.slice(lessonSectionIndex + 1).find((s) => s.nodes.some((n) => n.kind === "choice")) ?? null
    : null;
  const seqItems = o.plan
    ? steps.map((st, idx) => ({
      index: idx, id: st.id, number: st.number, label: st.label ?? st.title,
      mine: asks(st).length > 0, state: doc.build?.[idx]?.state ?? null, isDecision: false,
    }))
    : [
      ...lessons.map((l, idx) => ({
        index: idx, id: l.id, number: l.number, label: l.label ?? l.title,
        mine: l.choices.length > 0, state: null, isDecision: false,
      })),
      ...(decisionSection ? [{
        index: lessons.length, id: decisionSection.id, number: null, label: decisionSection.heading,
        mine: true, state: null, isDecision: true,
      }] : []),
    ];
  const hasSequence = seqItems.length >= 2;
  const quizTotal = blocks(doc, "quiz").length;

  // Sticky sequential progress strip + "One at a time" / "All lessons" toggle.
  const seqBarHtml = () => {
    if (!hasSequence) return "";
    const unitPlural = o.plan ? "steps" : "lessons";
    const pills = seqItems.map((item, idx) => {
      const classes = ["seq-pill", idx === 0 ? "current" : "", item.mine ? "mine" : "", item.isDecision ? "decision-pill" : "", item.state ? `state-${item.state}` : ""].filter(Boolean).join(" ");
      const num = item.isDecision ? '<span class="seq-num">★</span>' : `<span class="seq-num">${item.number}</span>`;
      const check = item.isDecision ? "" : '<span class="seq-check" aria-hidden="true"></span>';
      return `<li><button type="button" class="${classes}" data-seq-target="${idx}"${idx === 0 ? ' aria-current="step"' : ""}>${num}<span class="seq-lbl">${inlineInLink(item.label)}</span>${check}</button></li>`;
    }).join("");
    const progress = quizTotal ? `<span class="seq-progress" data-total-quizzes="${quizTotal}">0 of ${quizTotal} checked</span>` : "";
    const modeToggle = `<div class="seg seg-mode" role="group" aria-label="Reading mode"><button type="button" data-mode="guided" aria-pressed="true">One at a time</button><button type="button" data-mode="all" aria-pressed="false">All ${unitPlural}</button></div>`;
    return `<nav class="seq-bar" aria-label="Lesson sequence"><ol class="seq-pills">${pills}</ol><div class="seq-meta">${progress}${modeToggle}</div></nav>`;
  };

  // Bottom Next/Previous navigation bar for Guided mode on each sequential item.
  const seqNavHtml = (idx) => {
    if (!hasSequence) return "";
    const item = seqItems[idx];
    const next = seqItems[idx + 1] ?? null;
    const prev = seqItems[idx - 1] ?? null;
    const unit = o.plan ? "Step" : "Lesson";
    const pos = item.isDecision ? `${inline(item.label)} · final step` : `${unit} ${item.number} of ${o.plan ? steps.length : lessons.length}`;
    const prevBtn = `<button type="button" class="seq-btn seq-prev" data-seq-go="${idx - 1}"${prev ? "" : " disabled"}>← Previous</button>`;
    const nextEl = next
      ? `<button type="button" class="seq-btn seq-next" data-seq-go="${idx + 1}">Next: ${inlineInLink(next.label)} →</button>`
      : o.plan
        ? '<a class="seq-btn seq-next seq-finish" href="#s-approve">Review &amp; approve ↓</a>'
        : '<span class="seq-done">End of sequence</span>';
    return `<div class="seq-nav">${prevBtn}<span class="seq-pos">${pos}</span>${nextEl}</div>`;
  };

  // Paragraphs, lists, subheadings, tables and code, each as the data gives it.
  const prose = (n) => {
    switch (n.type) {
      case "p":
        return `<p${cls(n.text, "prose")}>${inline(n.text)}</p>`;
      case "h3":
        return `<h3${n.id ? ` id="${n.id}"` : ""}${cls(n.text)}>${inline(n.text)}</h3>`;
      case "list": {
        const tag = n.ordered ? "ol" : "ul";
        return `<${tag} class="prose">${n.items.map((t) => `<li${cls(t)}>${inline(t)}</li>`).join("")}</${tag}>`;
      }
      case "table":
        return `<div class="tablewrap"><table><thead><tr>${n.head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${n.rows
          .map((r) => `<tr${cls(r.join("|"))}>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      case "code":
        return `<pre${n.lang ? ` data-lang="${esc(n.lang)}"` : ""}${cls(n.lines.join("\n"))}>${esc(n.lines.join("\n"))}</pre>`;
    }
    return "";
  };

  const cmt = (box) => (comments ? `<button type="button" class="cmt" data-words="${esc(box.text)}" data-at="${esc(where.filter(Boolean).join(" › "))}">Comment</button>` : "");
  const MK = { "+": '<span class="mk new">+ new</span>', "~": '<span class="mk chg">~ changed</span>', "-": '<span class="mk gone">− removed</span>' };

  const arrow = '<div class="arrow"><div class="stem"></div></div>';
  const col = (items, newFlow) => `<div class="col">${items.map((b) => boxHtml(b, newFlow)).join(arrow)}</div>`;
  const boxHtml = (b, newFlow) => {
    const cls = ["n", b.kind === "step" ? "" : b.kind, b.mark ?? "", b.flowMark === "-" ? "removed" : ""].filter(Boolean).join(" ");
    const mk = b.flowMark && !newFlow ? MK[b.flowMark] ?? "" : "";
    const mark = b.mark ? ` <span class="mark ${b.mark}">${b.mark === "ok" ? "✓" : "✗"}</span>` : "";
    const whereSpan = b.where ? `<span class="where">${esc(b.where)}</span>` : "";
    // The part of the system a step runs in, on a change large enough to show how its pieces fit (teaching.md).
    const partTag = b.part ? `<span class="part">${inline(b.part)}</span>` : "";
    const id = b.whereId ? ` id="${b.whereId}"` : "";
    // The example as it is at this step, drawn inside the step's card under its words, with where it came from.
    const pic = b.shows ? `<div class="pic">${picHtml(b.shows.html)}</div><div class="pic-src">${b.shows.from ? inline(b.shows.from) : "Drawn for this page"}</div>` : "";
    const onlyLane = b.lanes?.length === 1 ? b.lanes[0] : null;
    const side = onlyLane ? `<div class="side"><div class="exit">${esc(onlyLane.label)}</div>${col(onlyLane.items, newFlow)}</div>` : "";
    const note = b.note ? (side ? `<div class="note">${inline(b.note)}</div>` : "") : "";
    const row = `<div class="row"><div class="cell"${id}><div class="${cls}${since(b.source)}">${partTag}${mk}${inline(b.text)}${mark}${whereSpan}${pic}</div>${side ? note : ""}${cmt(b)}</div>${side || (b.note ? `<div class="note">${inline(b.note)}</div>` : "")}</div>`;
    const lanes = b.lanes && !onlyLane
      ? `${arrow}<div class="br">${b.lanes.map((l) => `<div class="lane"><div class="exit">${esc(l.label)}</div>${l.items.length ? arrow + col(l.items, newFlow) : ""}</div>`).join("")}</div>`
      : "";
    const inner = b.inner ? `${arrow}<div class="inner">${col(b.inner, newFlow)}</div>` : "";
    return row + lanes + inner;
  };
  const chartHtml = (chart, title) => {
    if (!chart.columns) {
      where = [where[0], title];
      return `<div class="chart">${col(chart.items)}</div>`;
    }
    return `<div class="chart"><div class="sbs" style="--cols: ${chart.columns.length}">${chart.columns.map((c) => {
      where = [where[0], title, c.title];
      return `<div><h4>${inline(c.title)}</h4>${col(c.items)}</div>`;
    }).join("")}</div></div>`;
  };

  // High-cohesion causal prose paragraphs ("explain").
  const explainHtml = (paragraphs) => (paragraphs?.length
    ? `<div class="explain-prose">${paragraphs.map((p) => `<p${cls(p, "prose")}>${inline(p)}</p>`).join("")}</div>`
    : "");

  // Interactive causal / impact diagram block.
  const diagramHtml = (d) => {
    const terms = cardTermsHtml([
      d.title, d.about,
      ...(d.groups ?? []).map((g) => g.label),
      ...d.nodes.flatMap((n) => [n.label, n.detail, n.group]),
      ...d.edges.map((e) => e.label),
    ]);
    return renderDiagram(d, { prefix: `dg-${++diagramSeq}`, esc, inline, sinceClass: since(d.source), termsHtml: terms });
  };

  // Contrasting and varied worked examples, laid out for direct side-by-side comparison.
  const examplesHtml = (exBlock) => {
    const cards = exBlock.items.map((ex, idx) => {
      const badge = EXAMPLE_BADGE[ex.kind] ?? EXAMPLE_BADGE.typical;
      const pic = ex.shows
        ? `<div class="ex-pic"><div class="pic">${picHtml(ex.shows.html)}</div>${ex.shows.from ? `<div class="pic-src">${inline(ex.shows.from)}</div>` : ""}</div>`
        : "";
      const trace = `<ol class="ex-trace">${ex.trace.map((t) => `<li>${inline(t)}</li>`).join("")}</ol>`;
      const mark = ex.result ? `<span class="mark ${ex.result}">${ex.result === "ok" ? "✓" : "✗"}</span> ` : "";
      const outcomeCls = ex.result ? ` ${ex.result}` : "";
      const terms = cardTermsHtml([ex.title, ex.input, ...ex.trace, ex.outcome, ex.takeaway, ex.shows ? stripHtml(ex.shows.html.join(" ")) : ""]);
      return `<article class="ex-card ex-${ex.kind}${since(ex.source)}"><div class="ex-head"><span class="ex-badge ex-badge-${ex.kind}">${badge}</span><h5>${idx + 1}. ${inline(ex.title)}</h5></div><div class="ex-input"><span class="ex-lbl">Input</span><span>${inline(ex.input)}</span></div>${pic}${trace}<div class="ex-outcome${outcomeCls}"><span class="ex-lbl">Outcome</span><span>${mark}${inline(ex.outcome)}</span></div><p class="ex-takeaway"><strong>What this shows:</strong> ${inline(ex.takeaway)}</p>${terms}</article>`;
    }).join("");
    const gridCls = exBlock.items.length === 1 ? "examples-grid single" : "examples-grid";
    return `<div class="examples-wrap"><div class="${gridCls}">${cards}</div></div>`;
  };

  // Progressive-disclosure "Go deeper" panels: real code excerpts, derivations, and edge details on demand.
  const deepHtml = (panels) => {
    if (!panels?.length) return "";
    const toggle = panels.length >= 2
      ? '<button type="button" class="deep-all" data-expanded="false">Expand all</button>'
      : "";
    const items = panels.map((d) => (
      `<details class="deep-dive${since(d.source)}"><summary>${inline(d.title)}</summary><div class="deep-body">${d.content.map(node).join("\n")}</div></details>`
    )).join("");
    return `<div class="deep-section"><div class="deep-head"><h4>Go deeper</h4>${toggle}</div><div class="deep-list">${items}</div></div>`;
  };

  // Shared standalone frame-by-frame walkthrough renderer for both explanation lessons and plan steps.
  const framesHtml = (items, ownerLabel) => {
    const strip = items.map((f, k) => {
      where = [where[0], ownerLabel, `Frame ${k + 1}`];
      const rawHtml = f.shows.html.join("\n");
      const hasSvg = /<svg[\s>]/i.test(rawHtml);
      const terms = cardTermsHtml([f.part, f.text, ...f.notes, stripHtml(rawHtml)]);
      return `<li class="frame cell${hasSvg ? " frame-svg" : ""}${since(f.source)}"><div class="fhead"><span class="fn">${k + 1}</span>${f.part ? `<span class="part">${inline(f.part)}</span>` : ""}</div><div class="fpic"><div class="pic">${picHtml(f.shows.html)}</div>${f.shows.from ? `<div class="pic-src">${inline(f.shows.from)}</div>` : ""}</div><div class="fwords"><p class="fcap">${inline(f.text)}</p>${f.notes.length ? `<ul class="fnotes">${f.notes.map((t) => `<li>${inline(t)}</li>`).join("")}</ul>` : ""}</div>${terms}${cmt(f)}</li>`;
    }).join("");
    where = [where[0], ownerLabel];
    return `<ol class="frames">${strip}</ol>${items.some((f) => !f.shows.from) ? '<div class="pic-src">Pictures drawn for this page</div>' : ""}`;
  };

  // Inline quiz card with standalone scenario, inline terms, and per-option misconception feedback (retry until right).
  const quizHtml = (q, seqIdx) => {
    const answer = "ABC"[q.options.findIndex((x) => x.right)];
    const scenario = q.shows
      ? `<div class="qz-pic"><div class="pic">${picHtml(q.shows.html)}</div><div class="pic-src">${q.shows.from ? inline(q.shows.from) : "Drawn for this page"}</div></div>`
      : `<figure class="qcase">${chartHtml({ items: q.case }, q.question)}</figure>`;
    const qTexts = [
      q.question,
      q.shows ? stripHtml(q.shows.html.join(" ")) : "",
      ...boxes(q.case ?? []).flatMap((b) => [b.text, b.note ?? "", b.shows ? stripHtml(b.shows.html.join(" ")) : ""]),
      ...q.options.flatMap((opt) => [opt.text, opt.shows ? stripHtml(opt.shows.html.join(" ")) : "", ...boxes(opt.items ?? []).flatMap((b) => [b.text, b.shows ? stripHtml(b.shows.html.join(" ")) : ""])]),
    ];
    const terms = cardTermsHtml(qTexts);
    const opts = q.options.map((x, k) => {
      const letter = "ABC"[k];
      const visual = x.shows
        ? `<div class="opt-pic"><div class="pic">${picHtml(x.shows.html)}</div>${x.shows.from ? `<div class="pic-src">${inline(x.shows.from)}</div>` : ""}</div>`
        : x.items
          ? chartHtml({ items: x.items }, `${q.question} › ${letter}`)
          : "";
      return `<div class="opt-card" data-letter="${letter}"><button type="button" class="opt" data-letter="${letter}"><span class="letter">${letter}</span><span>${inline(x.text)}</span></button>${visual}<div class="opt-fb" hidden><strong class="verdict"></strong> ${inline(x.why)}</div></div>`;
    }).join("");
    return `<div class="qz${since(q.source)}" id="${q.id}" data-answer="${answer}"${seqIdx !== null ? ` data-seq-owner="${seqIdx}"` : ""}><div class="qz-head"><span class="qz-kicker">Check your understanding</span></div><p class="qt">${inline(q.question)}</p>${scenario}${terms}<div class="opts">${opts}</div><p class="qz-status" hidden></p></div>`;
  };

  // A plan's decisions: what was decided, who decided it and how, the moment, and where it came from. Each of Claude's
  // calls can be flipped to one of its alternatives, which adds "call <n> <letter>" to the answers given to the chat.
  const approvedAt = doc.approved?.split(" · ")[1] ?? null;
  const moment = (at) => esc(at.replace("T", " ").replace(/([+-]\d{2}:\d{2}|Z)$/, " $1"));
  // Claude's calls are numbered in the order the file holds them, however the page groups them.
  const callNumber = new Map(blocks(doc, "settled").flatMap((b) => b.rows).filter((r) => r.how === "claude").map((r, k) => [r, k + 1]));
  const calls = callNumber.size;
  const settledTable = (rows) => {
    if (!rows.length) return "";
    const body = rows.map((r) => {
      const key = `${r.who}: ${r.how}: ${r.text}: ${r.alternatives.join("|")}`;
      if (r.how !== "claude") {
        const by = { chose: `${esc(r.who)} chose`, said: `${esc(r.who)} said`, rule: "A rule" }[r.how];
        return `<tr${cls(key)}><td>${inline(r.text)}</td><td><span class="by ${r.how}">${by}</span></td><td class="when">${r.at ? moment(r.at) : ""}</td><td class="from">${r.from ? inline(r.from) : ""}</td></tr>`;
      }
      const n = callNumber.get(r);
      const flips = r.alternatives.map((a, k) => `<button type="button" class="flip-pick" aria-pressed="false" data-line="call ${n} ${"BCD"[k] ?? "?"}"><span class="letter">${"BCD"[k] ?? "?"}</span><span>${inline(a)}</span></button>`).join("");
      const when = o.approvedNow && approvedAt ? `Accepted with the plan, ${moment(approvedAt)}` : o.plan ? "Accepted when you approve" : "Stands unless you flip it";
      const wrong = r.wrongIf ? `<p class="wrong-if"><strong>Wrong if:</strong> ${inline(r.wrongIf)}</p>` : "";
      return `<tr class="call${since(`${key}: ${r.wrongIf ?? ""}`)}" data-call="${n}"><td><span class="was">${inline(r.text)}</span>${wrong}${o.approvedNow ? "" : `<button type="button" class="flip" aria-expanded="false">Flip</button><div class="flips">${flips}</div>`}</td><td><span class="by claude">${esc(r.who)}'s call ${n}</span></td><td class="when wait">${when}</td><td class="from">${r.from ? inline(r.from) : ""}</td></tr>`;
    }).join("");
    return `<div class="tablewrap"><table class="decided"><thead><tr><th>Decision</th><th>Decided by</th><th>When</th><th>From</th></tr></thead><tbody>${body}</tbody></table></div>`;
  };
  const flippedLine = calls ? '<div class="flipped-line"><code hidden></code><p class="desc" hidden></p></div>' : "";
  // On a plan, the calls most likely to be wrong come first, each saying what would make it wrong; Claude's other calls
  // fold under a line counting them; the rest are drawn as on any page.
  const folds = o.plan && foldsCalls(doc);
  const settledHtml = (rows) => {
    if (!folds) return settledTable(rows) + flippedLine;
    const risky = rows.filter((r) => r.how === "claude" && r.wrongIf);
    const smaller = rows.filter((r) => r.how === "claude" && !r.wrongIf);
    const rest = rows.filter((r) => r.how !== "claude");
    const first = risky.length ? `<h4 class="sub">Calls most likely to be wrong</h4>${settledTable(risky)}` : "";
    const more = smaller.length ? `<details class="more-calls"><summary>Claude's other ${smaller.length === 1 ? "call" : `${smaller.length} calls`}, each yours to flip</summary>${settledTable(smaller)}</details>` : "";
    return `${first}${more}${settledTable(rest)}${flippedLine}`;
  };

  const block = (b) => {
    switch (b.kind) {
      case "case":
      case "chart": {
        const head = b.title ? `<h3 id="${b.id}"${cls(b.title)}>${inline(b.title)}</h3>` : "";
        const about = b.about ? `<p class="desc${since(b.about)}">${inline(b.about)}</p>` : "";
        return `${head}${about}<figure>${chartHtml(b.chart, b.title)}</figure>`;
      }
      case "diagram":
        return diagramHtml(b);
      case "examples":
        return examplesHtml(b);
      case "quiz":
        return quizHtml(b, null);
      case "choice": {
        const title = b.number !== null ? `${b.number} · ${b.question}` : b.question;
        const key = [title, b.recommended, ...b.alternatives, b.why, b.decides ?? ""].join("\n");
        const ask = b.number === null ? `<p class="ask">${inline(b.question)} Pick an option to copy your answer, or answer in the chat.</p>` : "";
        const picks = [b.recommended, ...b.alternatives].map((text, k) => {
          const letter = "ABCD"[k];
          const line = b.number !== null ? `${b.number} ${letter}` : `${letter} · ${b.names[k] ?? ""}`;
          const tag = k === 0 ? '<span class="tag rec">recommended</span> ' : "";
          const column = b.chart.columns[k];
          const chart = column ? chartHtml({ items: column.items }, `${title} › ${column.title}`) : "";
          return `<div class="pick-card"><button type="button" class="pick" aria-pressed="false" data-line="${esc(line)}"><span class="letter">${letter}</span><span><span class="pick-name">${tag}${inline(b.names[k] ?? "")}</span><span class="pick-says">${k === 0 ? `<strong>${inline(text ?? "")}</strong>` : inline(text ?? "")}</span></span></button>${chart}</div>`;
        }).join("");
        const today = b.today ? `<h4 class="today">How it works today</h4><figure>${chartHtml({ items: b.today }, `${title} › Today`)}</figure>` : "";
        const decides = b.decides ? `<div class="decides"><h4 class="today">What decides it</h4><p>${inline(b.decides)}</p></div>` : "";
        return `<div class="decision${since(key)}" id="${b.id}"><h3>${inline(title)}</h3>${today}${decides}<div class="picks">${picks}</div><div class="picked"><code hidden></code><p class="desc" hidden></p></div>${b.why ? `<p class="why">${inline(b.why)}</p>` : ""}</div>${ask}`;
      }
      case "settled":
        if (b.rows.some((r) => r.how)) return settledHtml(b.rows);
        return `<ul class="settled">${b.rows.map((r) => {
          const model = /^(Claude|Codex|the agent|the model)\b/i.test(r.who);
          const tag = model ? `<span class="tag model">${esc(r.who)}'s call</span>` : `<span class="tag who">Decided by ${esc(r.who)}</span>`;
          const from = r.from ? ` <span class="tag alt">${esc(r.from)}</span>` : "";
          return `<li${cls(`${r.who}: ${r.text}`)}><span>${tag}${from}</span><span>${inline(r.text)}</span></li>`;
        }).join("")}</ul>`;
      case "names":
        return `<dl class="names">${b.rows.map((r) => `<dt id="${r.id}"${r.also.length ? ` data-also="${esc(r.also.join(","))}"` : ""}${cls(`${r.name}: ${r.usual ?? ""}: ${r.text}`)}>${esc(r.name)}</dt><dd>${r.usual ? `<span class="usual">The field calls it <b>${esc(r.usual)}</b></span> ` : ""}${inline(r.text)}</dd>`).join("")}</dl>`;
      case "flow": {
        const newFlow = b.nameMark === "+";
        where = [where[0], b.name];
        const tag = newFlow ? '<span class="tag rec">new flow</span> ' : b.nameMark === "-" ? '<span class="tag alt">removed flow</span> ' : "";
        const heading = `<h3${cls(`Flow: ${b.name}`)}>${tag}${inline(b.name)}</h3>`;
        const chart = `<figure><div class="chart">${col(b.items, newFlow)}</div></figure>`;
        return `<section class="flowbox" id="${b.id}">${heading}${chart}</section>`;
      }
      case "whole": {
        const pic = `<figure class="whole-pic"><div class="pic">${picHtml(b.shows.html)}</div><div class="pic-src">${b.shows.from ? inline(b.shows.from) : "Drawn for this page"}</div></figure>`;
        const line = (label, html) => `<dt>${label}</dt><dd>${html}</dd>`;
        const facts = [
          line("For", inline(b.for)), line("In", inline(b.in)), line("Left out for now", inline(b.out)), line("Assumes", inline(b.assumes)),
          b.unknown ? line("Not known yet", inline(b.unknown)) : "",
        ].join("");
        const map = b.map ? `<ol class="map" aria-label="The plans toward the larger change">${b.map.map((m) => `<li${m.here ? ' class="here" aria-current="step"' : ""}>${m.here ? '<span class="tag rec">this plan</span> ' : ""}${inline(m.text)}</li>`).join("")}</ol>` : "";
        return `<div class="whole${since(b.source)}"><p class="problem"><span class="lbl">The problem today</span>${inline(b.problem)}</p><p class="gets"><span class="lbl">With this plan</span>${inline(b.gets)}</p>${pic}<p class="asking">${inline(b.asking)}</p><dl class="facts">${facts}</dl>${map}</div>${storyline()}`;
      }
      case "lesson":
        return lessonHtml(b);
      case "step":
        return stepHtml(b);
    }
    return "";
  };
  const node = (n) => (n.type === "block" ? block(n) : prose(n));

  // Every step's name on one line, in order, each linking to its step, those holding a question for the author marked;
  // then how many steps there are and how long the gist and the whole take to read.
  const storyline = () => {
    if (!o.plan || !steps.length) return "";
    const read = reading(doc);
    const mine = steps.filter((st) => asks(st).length);
    const items = steps.map((st) => `<li${asks(st).length ? ' class="mine"' : ""}><a href="#${st.id}"><span class="n">${st.number}</span> ${inlineInLink(st.label ?? st.title)}</a></li>`).join("");
    const held = mine.length ? ` ${mine.length === 1 ? `Step ${mine[0].number} holds` : `Steps ${mine.map((st) => st.number).join(", ")} hold`} a question for you, shaded.` : "";
    return `<h3 class="storyhead">Everything that will happen, in order</h3><ol class="storyline">${items}</ol><p class="desc">${steps.length} step${steps.length === 1 ? "" : "s"}, each ending with a quick check and something you can look at.${held} The gist alone reads in about ${minutesSaid(minutes(read.gist))}; the whole page, with how each step works, in about ${minutesSaid(minutes(read.total))}.</p>`;
  };

  // One sequential lesson on an explanation page: title + gist, causal mechanism prose ("explain"), interactive impact
  // diagram, step-by-step walkthrough (frames and/or chart), contrasting examples, decides/breaks/more, cases,
  // collapsible deep dives, optional choices, and inline quiz.
  const lessonHtml = (l) => {
    const n = l.number;
    const seqIdx = n - 1;
    where = [where[0], `Lesson ${n}`];
    const explain = explainHtml(l.explain);
    const diagram = l.diagram ? `<div class="lesson-diagram"><h4>What impacts what</h4>${diagramHtml(l.diagram)}</div>` : "";
    const walkthroughParts = [
      l.framesBlock ? framesHtml(l.framesBlock.chart.items, `Lesson ${n}`) : "",
      l.chartBlock ? node(l.chartBlock) : "",
    ].filter(Boolean).join("\n");
    const walkthrough = walkthroughParts ? `<div class="walkthrough"><h4>Step by step</h4>${walkthroughParts}</div>` : "";
    const examples = l.examples ? `<div class="lesson-examples"><h4>Contrasting examples</h4>${examplesHtml(l.examples)}</div>` : "";
    const decides = l.decides.length
      ? `<div class="tablewrap decides"><table><thead><tr><th>The lever / number</th><th>What it controls &amp; impacts</th></tr></thead><tbody>${l.decides.map((d) => `<tr${cls(`${d.number}|${d.decides}`)}><td>${inline(d.number)}</td><td>${inline(d.decides)}</td></tr>`).join("")}</tbody></table></div>`
      : "";
    const breaks = l.breaks ? `<p class="breaks${since(`breaks: ${l.breaks}`)}"><strong>Where it goes wrong first:</strong> ${inline(l.breaks)}</p>` : "";
    const more = l.more.length ? `<div class="more-how"><h5>More detail</h5>${l.more.map(node).join("\n")}</div>` : "";
    const cases = l.cases.length ? `<div class="step-cases"><h4>What a person gets</h4>${l.cases.map(node).join("\n")}</div>` : "";
    const deep = deepHtml(l.deep);
    const choices = l.choices.length ? `<div class="step-choices">${l.choices.map(node).join("\n")}</div>` : "";
    const quiz = quizHtml(l.quiz, hasSequence ? seqIdx : null);
    const seqAttr = hasSequence ? ` data-seq="${seqIdx}"` : "";
    const active = hasSequence && seqIdx === 0 ? " active" : "";
    return `<li class="lesson${active}${since(l.source)}" id="${l.id}"${seqAttr}><div class="lesson-top"><div class="num">${n}</div><div class="lesson-head"><h3>${inline(l.title)}</h3><p class="gist">${inline(l.gist)}</p></div></div><div class="lesson-body">${explain}${diagram}${walkthrough}${examples}${decides}${breaks}${more}${cases}${deep}${choices}${quiz}${seqNavHtml(seqIdx)}</div></li>`;
  };

  // One step of a plan's storyboard: number, picture beside gist, how it works (causal prose, impact diagram, frames
  // and/or chart, contrasting examples, levers, breaks, more, deep dives), cases, trade-off or choices, inline quiz,
  // observable check / build state, and Guided navigation.
  const STATE = { now: "Building now", done: "Done", stopped: "Stopped for you", not: "Not started" };
  const stepHtml = (st) => {
    const n = st.number;
    const seqIdx = n - 1;
    where = [where[0], `Step ${n}`];
    const item = doc.build?.[n - 1] ?? null;
    const state = doc.build ? item?.state ?? "not" : null;
    const questions = asks(st);
    const tags = [
      state ? `<span class="state ${state}">${STATE[state]}</span>` : "",
      questions.length ? `<span class="tag mine">Your call · question ${questions.join(", ")}</span>` : "",
      st.unknown ? '<span class="tag unk">Tests what nobody knows yet</span>' : "",
    ].filter(Boolean).join(" ");
    const pic = `<div class="step-pic"><div class="pic">${picHtml(st.shows.html)}</div>${st.caption ? `<p class="cap">${inline(st.caption)}</p>` : ""}<div class="pic-src">${st.shows.from ? inline(st.shows.from) : "Drawn for this page"}</div></div>`;
    const explain = explainHtml(st.explain);
    const diagram = st.diagram ? diagramHtml(st.diagram) : "";
    const walkthroughParts = [
      st.framesBlock ? framesHtml(st.framesBlock.chart.items, `Step ${n}`) : "",
      st.chartBlock ? node(st.chartBlock) : "",
    ].filter(Boolean).join("\n");
    const examples = st.examples ? `<div class="lesson-examples"><h5>Contrasting examples</h5>${examplesHtml(st.examples)}</div>` : "";
    const decides = st.decides.length
      ? `<div class="tablewrap decides"><table><thead><tr><th>The lever / number</th><th>What it controls &amp; impacts</th></tr></thead><tbody>${st.decides.map((d) => `<tr${cls(`${d.number}|${d.decides}`)}><td>${inline(d.number)}</td><td>${inline(d.decides)}</td></tr>`).join("")}</tbody></table></div>`
      : "";
    const breaks = `<p class="breaks${since(`breaks: ${st.breaks}`)}"><strong>Where it goes wrong first:</strong> ${inline(st.breaks)}</p>`;
    const more = st.more.length ? `<div class="more-how"><h5>More detail</h5>${st.more.map(node).join("\n")}</div>` : "";
    const deep = deepHtml(st.deep);
    const how = `<div class="tech"><h4>How it works</h4>${explain}${diagram}${walkthroughParts}${examples}${decides}${breaks}${more}${deep}</div>`;
    const cases = st.cases.length ? `<div class="step-cases"><h4>What a person gets</h4>${st.cases.map(node).join("\n")}</div>` : "";
    const t = st.trade;
    const trade = t ? `<div class="trade"><h4>The trade-off</h4><dl><dt>Chose</dt><dd>${inline(t.chose)}</dd><dt>Over</dt><dd>${inline(t.over)}</dd><dt>Because</dt><dd>${inline(t.because)}</dd><dt>It costs</dt><dd>${inline(t.costs)}</dd></dl></div>` : "";
    const choices = st.choices.length ? `<div class="step-choices">${st.choices.map(node).join("\n")}<p class="ask">Pick an option to copy your answer, such as "${questions[0] ?? 1} A", and paste it into the chat. Or type it there, or use Comment on a box.</p></div>` : "";
    const quiz = quizHtml(st.quiz, hasSequence ? seqIdx : null);
    const see = item
      ? `<div class="seesaw"><div><span class="lbl">Promised</span>${inline(st.see)}</div><div><span class="lbl">Showed</span>${item.saw ? inline(item.saw) : '<span class="desc">Nothing yet</span>'}</div></div>`
      : `<p class="see"><strong>You will see:</strong> ${inline(st.see)}</p>`;
    const found = item?.found ? `<p class="found"><strong>Found:</strong> ${inline(item.found)}</p>` : "";
    const code = item?.code?.length ? `<div class="tech built"><h4>Where it is in the code</h4><ul>${item.code.map((c) => `<li><code>${esc(c.where)}</code>${c.name ? ` · <code>${esc(c.name)}</code>` : ""} <span class="does">${inline(c.does)}</span></li>`).join("")}</ul></div>` : "";
    const causes = item?.causes ? `<div class="causes"><h4>What may have caused it, the cheapest to check first</h4><ol>${item.causes.map((c) => `<li>${inline(c.text)} <span class="check">Check: ${inline(c.check)}</span></li>`).join("")}</ol></div>` : "";
    const box = state === "stopped" ? `<div class="step-say" data-prefix="step ${n}"><p class="qt">Which check should run, or what do you think went wrong?</p><textarea rows="3" aria-label="Your words on step ${n}"></textarea><div class="say-go"><button type="button" class="step-btn" disabled>Send</button></div><code hidden></code><p class="desc" hidden></p></div>` : "";
    const key = `${st.source}: ${JSON.stringify(item)}`;
    const seqAttr = hasSequence ? ` data-seq="${seqIdx}"` : "";
    const active = hasSequence && seqIdx === 0 ? " active" : "";
    return `<li class="step${state ? ` ${state}` : ""}${questions.length ? " mine" : ""}${active}${since(key)}" id="${st.id}"${seqAttr}><div class="num">${n}</div>${pic}<div class="step-head"><h3>${inline(st.title)}${tags ? ` ${tags}` : ""}</h3><p class="gist">${inline(st.gist)}</p></div><div class="step-body">${how}${cases}${trade}${choices}${quiz}${see}${found}${code}${causes}${box}${seqNavHtml(seqIdx)}</div></li>`;
  };

  // After the last step on a plan: every trade-off in the order it is made.
  const afterSteps = () => {
    const rows = steps.filter((st) => st.trade || asks(st).length).map((st) => (st.trade
      ? `<tr><td>${st.number}</td><td>${inline(st.trade.chose)}</td><td>${inline(st.trade.over)}</td><td>${inline(st.trade.costs)}</td></tr>`
      : `<tr class="mine"><td>${st.number}</td><td colspan="3"><a href="#${st.id}">Your call: question ${asks(st).join(", ")}</a></td></tr>`)).join("");
    return rows ? `<h3 id="h-every-trade-off">Every trade-off, in the order it is made</h3><div class="tablewrap"><table class="trades"><thead><tr><th>Step</th><th>Chose</th><th>Over</th><th>It costs</th></tr></thead><tbody>${rows}</tbody></table></div>` : "";
  };

  const body = [];
  // A plan's header says where it stands: approved or not, how many steps, questions, and cases change.
  const open = blocks(doc, "choice").length;
  const caseCount = blocks(doc, "case").length;
  const status = o.plan
    ? `<p class="status">${o.approvedNow ? `<span class="approval">Approved: ${esc(doc.approved)}</span>` : `<span class="pending">${doc.approved ? `Changed since it was approved (${esc(doc.approved)})` : "Not approved yet"}</span>`}<span><b>${steps.length}</b> step${steps.length === 1 ? "" : "s"}</span><span><b>${open}</b> question${open === 1 ? "" : "s"} for you</span><span><b>${caseCount}</b> case${caseCount === 1 ? "" : "s"} change</span></p>`
    : doc.approved ? `<p class="approval">Approved: ${esc(doc.approved)}</p>` : "";
  // A plan's switch: the gist and the technical parts, or the gist alone, which hides every step's "How it works".
  const show = o.plan && steps.length ? '<div class="seg" role="group" aria-label="How much to show"><button type="button" data-show="all" aria-pressed="true">The gist and the technical parts</button><button type="button" data-show="gist" aria-pressed="false">The gist only</button></div>' : "";
  body.push(`<header><div class="eyebrow">${o.eyebrow}</div><h1>${inline(doc.title)}</h1>${status}${show}%%LEGEND%%</header>`);
  if (doc.intro.length) body.push(`<section>${doc.intro.map(node).join("\n")}</section>`);
  for (const s of doc.sections) {
    where = [s.heading];
    if (o.plan) {
      if (s.heading === STEPS) {
        body.push(`<section class="seq-section"><h2 id="${s.id}">${inline(s.heading)}</h2>\n${seqBarHtml()}<ol class="steps">${s.nodes.map(node).join("\n")}</ol>${afterSteps()}</section>`);
      } else {
        body.push(`<section${s.heading === WHOLE ? ' class="top"' : ""}><h2 id="${s.id}">${inline(s.heading)}</h2>\n${s.nodes.map(node).join("\n")}</section>`);
      }
      continue;
    }
    if (s.heading === LESSONS) {
      body.push(`<section class="seq-section"><h2 id="${s.id}">${inline(s.heading)}</h2>\n${seqBarHtml()}<ol class="lessons">${s.nodes.map(node).join("\n")}</ol></section>`);
      continue;
    }
    if (decisionSection && s === decisionSection) {
      const idx = lessons.length;
      body.push(`<section class="seq-decision" id="${s.id}" data-seq="${idx}"><h2>${inline(s.heading)}</h2>\n${s.nodes.map(node).join("\n")}${seqNavHtml(idx)}</section>`);
      continue;
    }
    const ask = /^Questions from /.test(s.heading) ? '<p class="ask">Pick an option on each question to copy your answers, such as "1 A, 3 B", and paste them into the chat. Or type them there, or use Comment on a box.</p>' : "";
    body.push(`<section><h2 id="${s.id}">${inline(s.heading)}</h2>\n${s.nodes.map(node).join("\n")}${ask}</section>`);
  }
  if (o.plan) {
    const approve = o.approvedNow
      ? `<p><span class="approved">Approved</span> ${esc(doc.approved)}</p>`
      : `<p>Answer the questions, flip any of Claude's calls under Already settled you'd make differently, and comment in the chat or with Comment on any box. When the plan is right, press Approve plan, or type approve in the chat. The approval records who approved and the moment, and accepts each of Claude's calls you left alone.</p><button type="button" class="approve-btn" data-line="Approve plan ${o.fingerprint}">Approve plan</button><code hidden></code><p class="desc" hidden></p>`;
    body.push(`<section><h2 id="s-approve">Approve</h2><div class="approve">${approve}</div></section>`);
  }
  const legend = outlined ? '<p class="since-legend">Outlined: changed since the page you last read.</p>' : "";
  const content = body.join("\n").replace("%%LEGEND%%", legend);
  const head = `<meta charset="utf-8">\n<title>${esc(o.name)}</title>\n${FONTS}\n<style>\n${CSS}</style>`;
  const page = `${head}\n<div class="wrap">\n${content}\n</div>\n<script>\n${JS}</script>\n`;
  const html = o.whole
    ? `<!doctype html>\n<html lang="en">\n<head>\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${head}\n</head>\n<body>\n<div class="wrap">\n${content}\n</div>\n<script>\n${JS}</script>\n</body>\n</html>\n`
    : page;
  return { html, keys, outlined };
}
