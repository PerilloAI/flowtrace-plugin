/* global crypto, CSS, document, location, navigator, matchMedia, NodeFilter, sendPrompt, innerHeight, scrollX, scrollY */
// An option's card picks it on a click on its words, or anywhere else on it but a link, a button or a comment box, which
// do their own thing: a click meant to read a name never answers.
const onCard = (card, pick) => {
  card.querySelector(":scope > button").addEventListener("click", pick);
  card.addEventListener("click", (event) => {
    if (!event.target.closest("a, button, textarea, input, .cmt-box")) pick();
  });
};

// Sequential guided lessons ("One at a time" vs "All lessons") and sticky progress strip.
let revealSeq = () => {};
(() => {
  const wrap = document.querySelector(".wrap");
  const bar = document.querySelector(".seq-bar");
  const items = [...document.querySelectorAll("[data-seq]")];
  if (!wrap || !bar || items.length < 2) return;
  const pills = [...bar.querySelectorAll(".seq-pill[data-seq-target]")];
  const modeButtons = [...bar.querySelectorAll("[data-mode]")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  let current = 0;

  const activate = (index, scroll = false) => {
    const next = Math.max(0, Math.min(items.length - 1, index));
    current = next;
    items.forEach((el, k) => el.classList.toggle("active", k === next));
    pills.forEach((pill, k) => {
      pill.classList.toggle("current", k === next);
      if (k === next) pill.setAttribute("aria-current", "step");
      else pill.removeAttribute("aria-current");
    });
    if (scroll) {
      const target = wrap.classList.contains("guided") ? bar : items[next];
      target.scrollIntoView({ behavior: motion, block: "start" });
    }
  };

  const setMode = (mode) => {
    const guided = mode === "guided";
    wrap.classList.toggle("guided", guided);
    modeButtons.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.mode === mode)));
  };

  revealSeq = (el) => {
    const host = el && el.closest("[data-seq]");
    if (!host) return;
    const idx = Number(host.dataset.seq);
    if (!Number.isNaN(idx)) activate(idx, false);
  };

  modeButtons.forEach((btn) => btn.addEventListener("click", () => setMode(btn.dataset.mode)));
  pills.forEach((pill) => pill.addEventListener("click", () => activate(Number(pill.dataset.seqTarget), true)));
  document.addEventListener("click", (event) => {
    const go = event.target.closest("[data-seq-go]");
    if (!go || go.disabled) return;
    activate(Number(go.dataset.seqGo), true);
  });

  // Start in Guided mode on lesson 1, or on the lesson targeted by the URL hash.
  setMode("guided");
  const hashTarget = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const hashHost = hashTarget?.closest("[data-seq]");
  activate(hashHost ? Number(hashHost.dataset.seq) : 0, false);
})();

// Inline quizzes: per-option misconception feedback, retry until right, and live first-try progress tracking.
(() => {
  const cards = [...document.querySelectorAll(".qz")];
  if (!cards.length) return;
  const progress = document.querySelector(".seq-progress");
  let solved = 0;
  let rightFirst = 0;

  const updateProgress = () => {
    if (!progress) return;
    const total = Number(progress.dataset.totalQuizzes) || cards.length;
    progress.textContent = solved
      ? `${solved} of ${total} checked · ${rightFirst} right first time`
      : `0 of ${total} checked`;
    progress.classList.toggle("all-done", solved === total);
  };

  cards.forEach((card) => {
    const options = [...card.querySelectorAll(".opt-card")];
    const status = card.querySelector(".qz-status");
    options.forEach((option) => onCard(option, () => {
      const button = option.querySelector("button.opt");
      if (card.dataset.solved === "true" || button.disabled) return;
      const correct = button.dataset.letter === card.dataset.answer;
      if (!card.dataset.firstTry) {
        card.dataset.firstTry = correct ? "right" : "wrong";
        if (correct) rightFirst += 1;
      }
      const fb = option.querySelector(".opt-fb");
      if (!correct) {
        button.disabled = true;
        option.classList.add("wrong");
        button.classList.add("wrong");
        if (fb) {
          fb.querySelector(".verdict").textContent = "Not quite.";
          fb.hidden = false;
        }
        if (status) {
          status.textContent = "Read why above, then try another option.";
          status.hidden = false;
        }
        return;
      }
      card.dataset.solved = "true";
      card.classList.add("solved");
      options.forEach((other) => {
        other.querySelector("button.opt").disabled = true;
      });
      option.classList.add("right");
      button.classList.add("right");
      const first = card.dataset.firstTry === "right";
      if (fb) {
        fb.querySelector(".verdict").textContent = first ? "Right!" : "Got it!";
        fb.hidden = false;
      }
      if (status) {
        status.textContent = first ? "Checked — right on the first try." : "Checked — you worked it out.";
        status.hidden = false;
      }
      solved += 1;
      updateProgress();
      const owner = card.dataset.seqOwner;
      if (owner !== undefined) {
        const pill = document.querySelector(`.seq-pill[data-seq-target="${owner}"]`);
        if (pill) {
          pill.classList.add("checked");
          const check = pill.querySelector(".seq-check");
          if (check) check.textContent = "✓";
        }
        const host = document.querySelector(`[data-seq="${owner}"]`);
        host?.querySelector(".seq-next")?.classList.add("ready");
      }
    }));
  });
})();

// Every mention of a name becomes a link naming its line under Names on this page, which the tip below shows beside it,
// outside headings, buttons, links, pictures and inline card-term strips.
(() => {
  const spellings = [];
  document.querySelectorAll(".names dt[id]").forEach((dt) => {
    dt.textContent.split(",").concat((dt.dataset.also || "").split(","))
      .map((s) => s.trim()).filter(Boolean).forEach((s) => spellings.push({ s, id: dt.id }));
  });
  if (!spellings.length) return;
  spellings.sort((a, b) => b.s.length - a.s.length);
  const idOf = new Map(spellings.map(({ s, id }) => [s.toLowerCase().replace(/’/g, "'"), id]));
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]");
  const word = (s) => (/[a-z]/.test(s[0]) ? `[${s[0]}${s[0].toUpperCase()}]${esc(s.slice(1))}` : esc(s));
  const mention = new RegExp(`(?<![\\w/#-])(${spellings.map(({ s }) => word(s)).join("|")})(?:s['’]|['’]s|s|['’])?(?![\\w-])`, "g");
  const texts = [];
  const walk = document.createTreeWalker(document.querySelector(".wrap") || document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    if (!walk.currentNode.parentElement.closest("a, button, summary, header, h1, h2, h3, h4, dt, script, style, svg, .pic, .card-terms")) texts.push(walk.currentNode);
  }
  texts.forEach((node) => {
    const dd = node.parentElement.closest(".names dd");
    const own = dd && dd.previousElementSibling ? dd.previousElementSibling.id : null;
    const text = node.nodeValue;
    let from = 0, linked = null;
    for (const m of text.matchAll(mention)) {
      const id = idOf.get(m[1].toLowerCase().replace(/’/g, "'"));
      if (!id || id === own) continue;
      linked = linked || document.createDocumentFragment();
      const a = document.createElement("a");
      a.className = "term";
      a.href = `#${id}`;
      a.textContent = m[0];
      linked.append(text.slice(from, m.index), a);
      from = m.index + m[0].length;
    }
    if (linked) {
      linked.append(text.slice(from));
      node.replaceWith(linked);
    }
  });
})();

// Pointing at a name, moving to it with the keyboard, or clicking or tapping it shows its line beside the mention and
// lights the mention, so the reader keeps their place.
(() => {
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.id = "name-tip";
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  document.body.append(tip);
  let shown = null, pinned = false, returning = false;
  const mentions = "a.term";
  const words = (target) => {
    const strong = (text) => Object.assign(document.createElement("strong"), { textContent: text });
    const copy = (el) => [...el.childNodes].map((n) => n.cloneNode(true));
    if (target.matches("dt")) return [strong(target.textContent), " ", ...copy(target.nextElementSibling)];
    const heads = target.closest("table").querySelectorAll("th");
    return [strong(target.cells[0].textContent), ...[...target.cells].slice(1).map((cell, k) => {
      const part = document.createElement("div");
      part.append(Object.assign(document.createElement("span"), { className: "tag alt", textContent: heads[k + 1].textContent }), " ", ...copy(cell));
      return part;
    })];
  };
  const hide = () => {
    if (!shown) return;
    const within = tip.contains(document.activeElement);
    shown.classList.remove("lit");
    shown.removeAttribute("aria-describedby");
    shown = null;
    pinned = false;
    tip.hidden = true;
    if (within) {
      returning = true;
      tip.from.focus({ preventScroll: true });
      returning = false;
    }
  };
  const show = (term) => {
    const target = document.getElementById(decodeURIComponent(term.getAttribute("href").slice(1)));
    if (!target || shown === term) return;
    const at = term.getBoundingClientRect();
    hide();
    if (!term.closest(".tip")) tip.from = term;
    const host = term.closest("dialog") || document.body;
    if (tip.parentElement !== host) host.append(tip);
    const [dx, dy] = host === document.body ? [scrollX, scrollY] : [0, 0];
    tip.style.position = host === document.body ? "" : "fixed";
    tip.replaceChildren(...words(target));
    tip.hidden = false;
    shown = term;
    term.classList.add("lit");
    term.setAttribute("aria-describedby", tip.id);
    const width = tip.offsetWidth;
    const left = Math.min(Math.max(8, at.left), document.documentElement.clientWidth - width - 8);
    const below = at.bottom + 6 + tip.offsetHeight < innerHeight;
    tip.style.left = `${left + dx}px`;
    tip.style.top = `${(below ? at.bottom + 6 : at.top - 6 - tip.offsetHeight) + dy}px`;
    tip.classList.toggle("above", !below);
  };
  document.addEventListener("pointerover", (event) => {
    const mouse = event.pointerType === "mouse";
    if (event.target.closest(".tip") || (mouse && pinned)) return;
    const term = mouse && event.target.closest(mentions);
    if (term) show(term);
    else hide();
  });
  document.addEventListener("focusin", (event) => {
    if (returning || event.target.closest(".tip")) return;
    const term = event.target.closest(mentions);
    if (term) show(term);
    else hide();
  });
  document.addEventListener("click", (event) => {
    const term = event.target.closest(mentions);
    if (!term) {
      if (!event.target.closest(".tip") || event.target.closest("a")) hide();
      return;
    }
    event.preventDefault();
    show(term);
    pinned = Boolean(shown);
    if (!event.detail) tip.querySelector("a")?.focus({ preventScroll: true });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !shown) return;
    event.preventDefault();
    hide();
  });
  document.addEventListener("scroll", (event) => {
    if (event.target !== document) hide();
  }, true);
})();

// A link to a part of the page opens a copy of it in a modal over the page, or activates its lesson/step and scrolls
// to it when it points at a sequential item or another anchor.
(() => {
  const back = document.createElement("button");
  back.type = "button";
  back.className = "back";
  back.textContent = "↩ Back to where you were";
  back.hidden = true;
  document.body.append(back);
  const modal = document.createElement("dialog");
  modal.className = "modal";
  modal.innerHTML = '<div class="modal-bar"><button type="button" class="modal-back" hidden>↩ Back</button><div class="modal-title"></div><button type="button" class="modal-close">✕ Close</button></div><div class="modal-body"></div>';
  document.body.append(modal);
  const modalBack = modal.querySelector(".modal-back");
  const close = modal.querySelector(".modal-close");
  const title = modal.querySelector(".modal-title");
  const body = modal.querySelector(".modal-body");
  const copies = new Map();
  const way = [];
  let opener = null;
  const trail = [];
  const motion = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  let lit = [];
  const show = (target, light) => {
    revealSeq(target);
    lit.forEach((el) => el.classList.remove("hit"));
    lit = light;
    light.forEach((el) => el.classList.add("hit"));
    target.scrollIntoView({ behavior: motion, block: "center" });
    if (!target.matches("a, button")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    back.hidden = !trail.length;
  };
  const partOf = (target) => target.closest(".flowbox") || (target.matches("h2, h3") ? target : null);
  const contents = (part) => {
    if (part.matches(".flowbox")) return { heading: part.querySelector("h3"), held: [part.querySelector("figure")].filter(Boolean) };
    if (part.matches("h2")) return { heading: part, held: [...part.parentElement.children].filter((el) => el !== part) };
    const held = [];
    for (let n = part.nextElementSibling; n && !n.matches("h2, h3"); n = n.nextElementSibling) {
      held.push(n);
      if (n.matches("figure")) break;
    }
    return { heading: part, held };
  };
  const around = (part) => {
    const { heading, held } = contents(part);
    return part.open !== false && [heading, ...held].some((el) => el.contains(opener));
  };
  const copyOf = (part) => {
    const copy = document.createElement("div");
    copy.append(...contents(part).held.map((el) => el.cloneNode(true)));
    copy.querySelectorAll("[id]").forEach((el) => {
      el.dataset.from = el.id;
      el.removeAttribute("id");
    });
    copy.querySelectorAll(".cmt-box").forEach((el) => el.remove());
    const asks = [...copy.querySelectorAll("button.opt, button.pick, .approve-btn, [data-prefix] button, textarea")];
    if (asks.some((button) => !button.disabled)) copy.prepend(Object.assign(document.createElement("p"), { className: "desc modal-note", textContent: "To answer, close this and use the page." }));
    asks.forEach((button) => {
      button.disabled = true;
    });
    const cells = copy.querySelectorAll(".cell");
    copies.get(part)?.querySelectorAll(".cell").forEach((cell, k) => {
      const box = cell.querySelector(":scope > .cmt-box");
      if (box) cells[k].append(box);
    });
    copies.set(part, copy);
    return copy;
  };
  const showPlace = () => {
    const { part, target, y } = way[way.length - 1];
    const copy = copyOf(part);
    copy.querySelectorAll(".hit").forEach((el) => el.classList.remove("hit"));
    body.replaceChildren(copy);
    const { heading } = contents(part);
    title.replaceChildren(...[...heading.childNodes].map((n) => n.cloneNode(true)));
    modal.setAttribute("aria-label", heading.textContent);
    modalBack.hidden = way.length < 2;
    if (!modal.open) modal.showModal();
    const step = target === part ? null : copy.querySelector(`[data-from="${CSS.escape(target.id)}"]`);
    if (step) step.classList.add("hit");
    body.scrollTop = y ?? (step ? body.scrollTop + step.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 3 : 0);
    const chart = step && step.closest(".chart");
    if (chart) chart.scrollLeft += step.getBoundingClientRect().left - chart.getBoundingClientRect().left - (chart.clientWidth - step.offsetWidth) / 2;
    const focused = step || body;
    focused.setAttribute("tabindex", "-1");
    focused.focus({ preventScroll: true });
  };
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]:not(.term)');
    const target = link && document.getElementById(decodeURIComponent(link.getAttribute("href").slice(1)));
    if (!target) return;
    event.preventDefault();
    const clicked = link.closest(".tip")?.from ?? link;
    // Links targeting a sequential lesson/step or Approve jump straight on the page instead of opening a modal.
    const jumpOnly = target.matches("[data-seq]") || target.id === "s-approve";
    const part = jumpOnly ? null : partOf(target);
    if (part) {
      if (!modal.open) {
        opener = clicked;
        way.length = 0;
      } else if (target === part && around(part)) {
        return modal.close();
      } else {
        way[way.length - 1].y = body.scrollTop;
      }
      const been = way.findIndex((place) => place.part === part);
      if (been < 0) way.push({ part, target });
      else {
        way.length = been + 1;
        if (way[been].target !== target) way[been] = { part, target };
      }
      return showPlace();
    }
    const from = modal.contains(link) ? opener : clicked;
    opener = null;
    modal.close();
    if (!from.closest(".names")) trail.length = 0;
    trail.push(from);
    show(target, target.matches(".names dt") ? [target, target.nextElementSibling] : [target]);
  });
  modal.addEventListener("close", () => {
    if (opener) opener.focus({ preventScroll: true });
    opener = null;
  });
  modalBack.addEventListener("click", () => {
    way.pop();
    showPlace();
    if (!modalBack.hidden) modalBack.focus({ preventScroll: true });
  });
  close.addEventListener("click", () => modal.close());
  let pressedInside = false;
  modal.addEventListener("pointerdown", (event) => {
    pressedInside = event.target !== modal;
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal && !pressedInside) modal.close();
  });
  back.addEventListener("click", () => {
    const link = trail.pop();
    if (link) show(link, [link]);
  });
})();

// Comment and Approve give the chat a line: sent where the page can send a message to the chat (a page shown with a
// global sendPrompt), otherwise copied, and shown ready to paste.
const give = async (line, code, desc, button) => {
  if (typeof sendPrompt === "function") {
    sendPrompt(line);
    desc.textContent = "Sent to the chat.";
  } else {
    code.textContent = line;
    code.hidden = false;
    let copied = false;
    try {
      await navigator.clipboard.writeText(line);
      copied = true;
    } catch {}
    desc.textContent = copied ? "Copied: paste it into the chat." : "Copy this line and paste it into the chat.";
  }
  desc.hidden = false;
  if (button) button.textContent = typeof sendPrompt === "function" ? "Sent" : "Copied";
};

// Comment, on every box of a plan, on the page or in the modal: a place under the box for the author's words, given to
// the chat with the box's words and where it sits.
document.addEventListener("click", (event) => {
  const button = event.target.closest("button.cmt");
  if (!button) return;
  const cell = button.closest(".cell");
  let box = cell.querySelector(".cmt-box");
  if (box) {
    box.hidden = !box.hidden;
    return;
  }
  box = document.createElement("div");
  box.className = "cmt-box";
  const area = document.createElement("textarea");
  area.setAttribute("aria-label", "Your comment");
  const go = document.createElement("button");
  go.type = "button";
  go.textContent = typeof sendPrompt === "function" ? "Send" : "Copy";
  const code = document.createElement("code");
  code.hidden = true;
  const desc = document.createElement("p");
  desc.className = "desc";
  desc.hidden = true;
  box.append(area, go, code, desc);
  cell.append(box);
  area.focus();
  go.addEventListener("click", () => {
    if (!area.value.trim()) return;
    give(`Comment on "${button.dataset.words}" (${button.dataset.at}): ${area.value.trim()}`, code, desc);
  });
});

const approve = document.querySelector(".approve-btn");
if (approve) {
  const box = approve.closest(".approve");
  approve.addEventListener("click", () => give(approve.dataset.line, box.querySelector("code"), box.querySelector(".desc"), approve));
}

// Picking an option of a question for the author gives the chat its answer. Where the line is copied, every question's
// pick so far goes in one line, "1 A, 3 B", so one paste answers them all; a pick made again replaces that question's.
// Flipping one of Claude's calls under Already settled adds "call 2 B" to the same line; flipping it again takes it out.
(() => {
  const cards = [...document.querySelectorAll(".decision")].filter((card) => card.querySelector("button.pick"));
  const calls = [...document.querySelectorAll("tr.call")].filter((row) => row.querySelector("button.flip-pick"));
  const picked = new Map();
  const sends = typeof sendPrompt === "function";
  const all = () => [...cards, ...calls].filter((c) => picked.has(c)).map((c) => picked.get(c)).join(", ");
  calls.forEach((row) => {
    const flip = row.querySelector("button.flip");
    flip.addEventListener("click", () => flip.setAttribute("aria-expanded", String(row.classList.toggle("open"))));
    const buttons = [...row.querySelectorAll("button.flip-pick")];
    buttons.forEach((button) => button.addEventListener("click", async () => {
      const undo = button.getAttribute("aria-pressed") === "true";
      buttons.forEach((other) => other.setAttribute("aria-pressed", String(!undo && other === button)));
      row.classList.toggle("flipped", !undo);
      if (undo) picked.delete(row);
      else picked.set(row, button.dataset.line);
      const box = document.querySelector(".flipped-line");
      const line = sends ? (undo ? `undo ${button.dataset.line}` : button.dataset.line) : all();
      if (line) await give(line, box.querySelector("code"), box.querySelector(".desc"));
      else box.querySelectorAll("code, .desc").forEach((el) => (el.hidden = true));
    }));
  });
  cards.forEach((card) => {
    const buttons = [...card.querySelectorAll("button.pick")];
    buttons.forEach((button) => onCard(button.closest(".pick-card"), async () => {
      if (button.disabled) return;
      buttons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
      picked.set(card, button.dataset.line);
      const line = sends ? button.dataset.line : all();
      const desc = card.querySelector(".picked .desc");
      await give(line, card.querySelector(".picked code"), desc);
      const open = cards.filter((c) => !picked.has(c)).length;
      if (!sends && open > 0) desc.textContent += ` ${open} question${open === 1 ? "" : "s"} still to pick; picking ${open === 1 ? "it" : "them"} adds to this line.`;
    }));
  });
})();

// A plan's switch: the gist and the technical parts, or the gist alone, which hides every step's "How it works".
document.querySelectorAll("[data-show]").forEach((button) => button.addEventListener("click", () => {
  document.querySelector(".wrap").classList.toggle("gist-only", button.dataset.show === "gist");
  document.querySelectorAll("[data-show]").forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
}));

// The author's own words at a stopped build step: gives the chat "step <n>: <their words>".
document.querySelectorAll("[data-prefix]").forEach((box) => {
  const area = box.querySelector(":scope > textarea");
  const button = box.querySelector(":scope > .say-go > button");
  if (typeof sendPrompt !== "function") button.textContent = "Copy";
  area.addEventListener("input", () => {
    button.disabled = !area.value.trim();
  });
  button.addEventListener("click", () => {
    const words = area.value.trim();
    if (words) give(`${box.dataset.prefix}: ${words}`, box.querySelector(":scope > code"), box.querySelector(":scope > .desc"));
  });
});

// Interactive causal / impact diagram tracing: hover or click any node to highlight all transitive upstream causes
// and all transitive downstream impacts, with a live summary bar beneath the diagram.
const wireDiagram = (root) => {
  const svg = root.querySelector(".dg-svg");
  const trace = root.querySelector(".dg-trace");
  if (!svg || !trace) return;
  const nodes = [...svg.querySelectorAll(".dg-node[data-dg-node]")];
  const edges = [...svg.querySelectorAll(".dg-edge[data-from][data-to]")];
  if (!nodes.length) return;
  const labelOf = new Map(nodes.map((n) => [n.dataset.dgNode, n.dataset.dgLabel || n.dataset.dgNode]));
  const outEdges = new Map(nodes.map((n) => [n.dataset.dgNode, []]));
  const inEdges = new Map(nodes.map((n) => [n.dataset.dgNode, []]));
  edges.forEach((e) => {
    outEdges.get(e.dataset.from)?.push(e);
    inEdges.get(e.dataset.to)?.push(e);
  });

  let locked = null;
  const walk = (start, map, nextKey) => {
    const seenNodes = new Set();
    const seenEdges = new Set();
    const queue = [start];
    while (queue.length) {
      const id = queue.shift();
      for (const e of map.get(id) ?? []) {
        seenEdges.add(e);
        const nxt = e.dataset[nextKey];
        if (nxt !== start && !seenNodes.has(nxt)) {
          seenNodes.add(nxt);
          queue.push(nxt);
        }
      }
    }
    return { seenNodes, seenEdges };
  };

  const clear = () => {
    svg.classList.remove("dg-tracing");
    nodes.forEach((n) => {
      n.classList.remove("dg-selected", "dg-up", "dg-down");
      n.setAttribute("aria-pressed", "false");
    });
    edges.forEach((e) => e.classList.remove("dg-up", "dg-down"));
    trace.hidden = true;
    trace.replaceChildren();
  };

  const apply = (id, isLocked) => {
    if (!id) return clear();
    const up = walk(id, inEdges, "from");
    const down = walk(id, outEdges, "to");
    svg.classList.add("dg-tracing");
    nodes.forEach((n) => {
      const nid = n.dataset.dgNode;
      n.classList.toggle("dg-selected", nid === id);
      n.classList.toggle("dg-up", up.seenNodes.has(nid));
      n.classList.toggle("dg-down", down.seenNodes.has(nid));
      n.setAttribute("aria-pressed", String(isLocked && nid === id));
    });
    edges.forEach((e) => {
      e.classList.toggle("dg-up", up.seenEdges.has(e));
      e.classList.toggle("dg-down", down.seenEdges.has(e));
    });
    const upNames = [...up.seenNodes].map((x) => labelOf.get(x));
    const downNames = [...down.seenNodes].map((x) => labelOf.get(x));
    trace.replaceChildren();
    const sel = Object.assign(document.createElement("span"), { className: "dg-t-sel", textContent: labelOf.get(id) });
    const upEl = Object.assign(document.createElement("span"), { className: "dg-t-up" });
    upEl.append(Object.assign(document.createElement("strong"), { textContent: "Affected by: " }), upNames.length ? upNames.join(" → ") : "none (root input / knob)");
    const downEl = Object.assign(document.createElement("span"), { className: "dg-t-down" });
    downEl.append(Object.assign(document.createElement("strong"), { textContent: "Impacts: " }), downNames.length ? downNames.join(" → ") : "none (final outcome)");
    trace.append(sel, upEl, downEl);
    if (isLocked) {
      const btn = Object.assign(document.createElement("button"), { type: "button", className: "dg-clear", textContent: "Clear" });
      btn.addEventListener("click", () => {
        locked = null;
        clear();
      });
      trace.append(btn);
    }
    trace.hidden = false;
  };

  nodes.forEach((n) => {
    const id = n.dataset.dgNode;
    n.addEventListener("pointerenter", (ev) => {
      if (ev.pointerType === "mouse" && !locked) apply(id, false);
    });
    n.addEventListener("pointerleave", (ev) => {
      if (ev.pointerType === "mouse" && !locked) clear();
    });
    const toggle = () => {
      locked = locked === id ? null : id;
      apply(locked, Boolean(locked));
    };
    n.addEventListener("click", toggle);
    n.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        toggle();
      } else if (ev.key === "Escape" && locked) {
        locked = null;
        clear();
      }
    });
  });
};

document.querySelectorAll('[data-diagram="true"]').forEach(wireDiagram);

// Full-width zoom lightbox for both declarative interactive diagrams and custom inline SVG pictures.
(() => {
  const diagrams = [...document.querySelectorAll('[data-diagram="true"]')];
  const picSvgs = [...document.querySelectorAll(".pic svg")].filter((svg) => !svg.closest('[data-diagram="true"]'));
  if (!diagrams.length && !picSvgs.length) return;

  const modal = document.createElement("dialog");
  modal.className = "modal zoom-modal";
  modal.innerHTML = '<div class="modal-bar"><div class="modal-title"></div><button type="button" class="modal-close">✕ Close</button></div><div class="modal-body"></div>';
  document.body.append(modal);
  const titleEl = modal.querySelector(".modal-title");
  const bodyEl = modal.querySelector(".modal-body");
  const closeBtn = modal.querySelector(".modal-close");
  let opener = null;
  let zoomSeq = 0;

  const scopeSvgIds = (svg) => {
    const prefix = `zm${++zoomSeq}-`;
    const renamed = new Map();
    svg.querySelectorAll("[id]").forEach((el) => {
      const oldId = el.id;
      const newId = `${prefix}${oldId}`;
      renamed.set(oldId, newId);
      el.id = newId;
    });
    if (!renamed.size) return;
    svg.querySelectorAll("*").forEach((el) => {
      for (const attr of [...el.attributes]) {
        if (!attr.value.includes("url(")) continue;
        const next = attr.value.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (m, q, id) => (renamed.has(id) ? `url(${q}#${renamed.get(id)}${q})` : m));
        if (next !== attr.value) el.setAttribute(attr.name, next);
      }
    });
  };

  const openZoom = (title, nodes, trigger, interactive) => {
    opener = trigger;
    titleEl.textContent = title || "Diagram";
    bodyEl.replaceChildren(...nodes);
    if (interactive) wireDiagram(bodyEl);
    modal.setAttribute("aria-label", titleEl.textContent);
    modal.showModal();
    closeBtn.focus({ preventScroll: true });
  };

  closeBtn.addEventListener("click", () => modal.close());
  let pressedInside = false;
  modal.addEventListener("pointerdown", (ev) => {
    pressedInside = ev.target !== modal;
  });
  modal.addEventListener("click", (ev) => {
    if (ev.target === modal && !pressedInside) modal.close();
  });
  modal.addEventListener("close", () => {
    bodyEl.replaceChildren();
    if (opener) opener.focus({ preventScroll: true });
    opener = null;
  });

  diagrams.forEach((fig) => {
    const btn = fig.querySelector("button.dg-zoom");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const svg = fig.querySelector(".dg-svg")?.cloneNode(true);
      if (!svg) return;
      scopeSvgIds(svg);
      svg.classList.remove("dg-tracing");
      svg.querySelectorAll(".dg-selected, .dg-up, .dg-down").forEach((el) => el.classList.remove("dg-selected", "dg-up", "dg-down"));
      const wrap = Object.assign(document.createElement("div"), { className: "diagram-wrap" });
      wrap.append(svg);
      const bar = fig.querySelector(".dg-bar")?.cloneNode(true);
      bar?.querySelector(".dg-zoom")?.remove();
      const trace = Object.assign(document.createElement("div"), { className: "dg-trace", hidden: true });
      const title = svg.getAttribute("aria-label") || "Interactive diagram";
      openZoom(title, [wrap, ...(bar ? [bar] : []), trace], btn, true);
    });
  });

  picSvgs.forEach((svg) => {
    const pic = svg.closest(".pic");
    const host = svg.parentElement;
    if (!pic || !host) return;
    pic.classList.add("has-svg-zoom");
    const row = Object.assign(document.createElement("div"), { className: "pic-zoom-row" });
    const btn = Object.assign(document.createElement("button"), { type: "button", className: "pic-zoom", textContent: "⤢ Expand" });
    btn.setAttribute("aria-label", "Expand diagram");
    row.append(btn);
    host.insertBefore(row, svg);
    btn.addEventListener("click", () => {
      const clone = svg.cloneNode(true);
      scopeSvgIds(clone);
      clone.classList.add("zoom-svg");
      clone.style.removeProperty("max-width");
      clone.style.width = "100%";
      clone.style.height = "auto";
      const title = clone.getAttribute("aria-label") || "Visual diagram";
      openZoom(title, [clone], btn, false);
    });
  });
})();

// Expand / collapse all "Go deeper" panels within a lesson or step.
document.querySelectorAll("button.deep-all").forEach((btn) => {
  btn.addEventListener("click", () => {
    const section = btn.closest(".deep-section");
    if (!section) return;
    const expand = btn.dataset.expanded !== "true";
    section.querySelectorAll("details.deep-dive").forEach((d) => {
      d.open = expand;
    });
    btn.dataset.expanded = String(expand);
    btn.textContent = expand ? "Collapse all" : "Expand all";
  });
});
