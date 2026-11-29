// Deterministic layered SVG renderer for interactive causal, dependency, and spatial architecture diagrams.
// Takes declarative nodes, edges, and optional nested boundary groups (no hand-coded coordinates required), lays them
// out cleanly in LR or TB order with guaranteed non-overlapping group zones, routes forward, long-span, and
// feedback-loop edges around boxes, and emits semantic data attributes so page.js can highlight upstream causes and
// downstream impacts on hover or click (and expand diagrams into a full-width modal).

export const NODE_KINDS = ["input", "process", "decision", "store", "knob", "outcome", "risk"];
export const EDGE_IMPACTS = ["flow", "ok", "bad", "controls", "triggers", "loop"];
export const GROUP_TONES = ["neutral", "accent", "ok", "bad", "note"];
export const DIRECTIONS = ["LR", "TB"];

const KIND_BADGE = {
  input: "Input",
  knob: "Knob / Limit",
  decision: "Decision",
  store: "Store",
  outcome: "Outcome",
  risk: "Failure / Risk",
};

const IMPACT_META = {
  flow: { label: "Data / flow", stroke: "var(--muted)", dash: "" },
  ok: { label: "Helps / succeeds", stroke: "var(--ok)", dash: "" },
  bad: { label: "Hurts / fails", stroke: "var(--bad)", dash: "" },
  controls: { label: "Controls / governs", stroke: "var(--note)", dash: "5 3" },
  triggers: { label: "Triggers", stroke: "var(--accent)", dash: "" },
  loop: { label: "Feedback / retry loop", stroke: "var(--accent)", dash: "6 4" },
};

const MARK_BADGE = {
  "+": { text: "+ new", cls: "new" },
  "~": { text: "~ changed", cls: "chg" },
  "-": { text: "− removed", cls: "gone" },
};

// Strips lightweight inline markdown so SVG <text> shows clean words without raw backticks or asterisks.
const plain = (s) => String(s ?? "")
  .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
  .replace(/`([^`]+)`/g, "$1")
  .replace(/\*\*([^*]+)\*\*/g, "$1")
  .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1$2")
  .trim();

const wrap = (text, maxChars) => {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      if (w.length <= maxChars) cur = w;
      else {
        for (let i = 0; i < w.length; i += maxChars) {
          const piece = w.slice(i, i + maxChars);
          if (i + maxChars < w.length) lines.push(piece);
          else cur = piece;
        }
      }
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur = `${cur} ${w}`;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
};

// Evaluates a cubic Bézier curve at t in [0, 1] for accurate edge-label placement.
const cubicAt = (p0, p1, p2, p3, t) => {
  const m = 1 - t;
  return m * m * m * p0 + 3 * m * m * t * p1 + 3 * m * t * t * p2 + t * t * t * p3;
};

const quadAt = (p0, p1, p2, t) => {
  const m = 1 - t;
  return m * m * p0 + 2 * m * t * p1 + t * t * p2;
};

/**
 * Renders a parsed diagram block into an interactive HTML/SVG figure.
 * @param {object} diagram
 * @param {{ prefix: string, esc: (s: string) => string, inline: (s: string) => string, sinceClass?: string, termsHtml?: string }} opts
 */
export function renderDiagram(diagram, { prefix, esc, inline, sinceClass = "", termsHtml = "" }) {
  const dir = diagram.direction === "TB" ? "TB" : "LR";
  const nodes = diagram.nodes.map((n, index) => ({
    ...n,
    index,
    kind: n.kind ?? "process",
    labelLines: wrap(n.label, 22),
    detailLines: n.detail ? wrap(n.detail, 28) : [],
  }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = diagram.edges.map((e, index) => ({
    ...e,
    index,
    impact: e.impact ?? "flow",
    labelLines: e.label ? wrap(e.label, 20) : [],
    isBack: false,
  }));

  // Build group hierarchy (explicit nested `groups` when declared, or flat implicit groups from `node.group`).
  const declaredGroups = Array.isArray(diagram.groups) && diagram.groups.length > 0;
  const groupMap = new Map();
  if (declaredGroups) {
    diagram.groups.forEach((g, idx) => {
      groupMap.set(g.id, {
        id: g.id,
        label: g.label,
        parent: g.parent ?? null,
        tone: g.tone ?? "neutral",
        order: idx,
        depth: 0,
        children: [],
        directNodes: [],
        allNodes: [],
      });
    });
    for (const g of groupMap.values()) {
      if (g.parent && groupMap.has(g.parent)) groupMap.get(g.parent).children.push(g);
    }
    const computeDepth = (g, seen = new Set()) => {
      if (!g.parent || !groupMap.has(g.parent) || seen.has(g.id)) return 0;
      seen.add(g.id);
      return 1 + computeDepth(groupMap.get(g.parent), seen);
    };
    for (const g of groupMap.values()) g.depth = computeDepth(g);
  } else {
    let idx = 0;
    for (const n of nodes) {
      if (!n.group || groupMap.has(n.group)) continue;
      groupMap.set(n.group, {
        id: n.group,
        label: n.group,
        parent: null,
        tone: "neutral",
        order: idx++,
        depth: 0,
        children: [],
        directNodes: [],
        allNodes: [],
      });
    }
  }

  const ancestorsOf = (gid) => {
    const chain = [];
    const seen = new Set();
    let cur = gid;
    while (cur && groupMap.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      chain.unshift(cur);
      cur = groupMap.get(cur).parent;
    }
    return chain;
  };
  for (const n of nodes) {
    n.groupChain = n.group && groupMap.has(n.group) ? ancestorsOf(n.group) : [];
    n.groupObj = n.group && groupMap.has(n.group) ? groupMap.get(n.group) : null;
    if (n.groupObj) n.groupObj.directNodes.push(n);
    for (const gid of n.groupChain) groupMap.get(gid).allNodes.push(n);
  }
  // Keep only non-empty groups (declared or implicit).
  const activeGroup = (g) => g.allNodes.length > 0 && (declaredGroups || g.allNodes.length >= 2);

  // 1. Detect cycle back-edges via 3-color DFS so layering operates on a guaranteed DAG.
  const outAll = new Map(nodes.map((n) => [n.id, []]));
  const inDegAll = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of edges) {
    outAll.get(e.from)?.push(e);
    inDegAll.set(e.to, (inDegAll.get(e.to) ?? 0) + 1);
  }
  const color = new Map(nodes.map((n) => [n.id, 0]));
  const dfs = (id) => {
    color.set(id, 1);
    for (const e of outAll.get(id) ?? []) {
      if (e.from === e.to) {
        e.isBack = true;
        continue;
      }
      const c = color.get(e.to);
      if (c === 1) e.isBack = true;
      else if (c === 0) dfs(e.to);
    }
    color.set(id, 2);
  };
  // Start DFS from natural roots first so causal direction stays clean.
  for (const n of nodes) if ((inDegAll.get(n.id) ?? 0) === 0 && color.get(n.id) === 0) dfs(n.id);
  for (const n of nodes) if (color.get(n.id) === 0) dfs(n.id);

  // 2. Assign topological layers (longest path from roots on DAG edges).
  const dagOut = new Map(nodes.map((n) => [n.id, []]));
  const dagIn = new Map(nodes.map((n) => [n.id, []]));
  const indeg = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of edges) {
    if (e.isBack) continue;
    dagOut.get(e.from).push(e.to);
    dagIn.get(e.to).push(e.from);
    indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
  }
  const queue = nodes.filter((n) => (indeg.get(n.id) ?? 0) === 0).map((n) => n.id);
  const topo = [];
  while (queue.length) {
    const id = queue.shift();
    topo.push(id);
    for (const next of dagOut.get(id)) {
      const rem = indeg.get(next) - 1;
      indeg.set(next, rem);
      if (rem === 0) queue.push(next);
    }
  }
  for (const n of nodes) if (!topo.includes(n.id)) topo.push(n.id);

  const layerOf = new Map(nodes.map((n) => [n.id, 0]));
  for (const id of topo) {
    const preds = dagIn.get(id);
    if (preds.length) layerOf.set(id, Math.max(...preds.map((p) => (layerOf.get(p) ?? 0) + 1)));
  }
  const maxLayer = Math.max(0, ...layerOf.values());
  const layers = Array.from({ length: maxLayer + 1 }, () => []);
  for (const n of nodes) {
    n.layer = layerOf.get(n.id);
    layers[n.layer].push(n);
  }

  // 3. Barycenter ordering (2 forward + backward sweeps) to minimize edge crossings.
  const orderIndex = () => {
    const pos = new Map();
    for (const col of layers) col.forEach((n, idx) => pos.set(n.id, idx));
    return pos;
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let l = 1; l < layers.length; l++) {
      const pos = orderIndex();
      layers[l].sort((a, b) => {
        const pa = dagIn.get(a.id);
        const pb = dagIn.get(b.id);
        const ba = pa.length ? pa.reduce((s, p) => s + (pos.get(p) ?? 0), 0) / pa.length : a.index;
        const bb = pb.length ? pb.reduce((s, p) => s + (pos.get(p) ?? 0), 0) / pb.length : b.index;
        return ba - bb || a.index - b.index;
      });
    }
    for (let l = layers.length - 2; l >= 0; l--) {
      const pos = orderIndex();
      layers[l].sort((a, b) => {
        const sa = dagOut.get(a.id);
        const sb = dagOut.get(b.id);
        const ba = sa.length ? sa.reduce((s, sId) => s + (pos.get(sId) ?? 0), 0) / sa.length : a.index;
        const bb = sb.length ? sb.reduce((s, sId) => s + (pos.get(sId) ?? 0), 0) / sb.length : b.index;
        return ba - bb || a.index - b.index;
      });
    }
  }
  // Save final barycenter rank on each node so group-tree layout preserves crossing-minimized ordering.
  for (const col of layers) col.forEach((n, idx) => { n.bary = idx; });

  // Compute layer span for each active group.
  const activeGroups = [...groupMap.values()].filter(activeGroup);
  const activeGroupSet = new Set(activeGroups.map((g) => g.id));
  for (const g of activeGroups) {
    g.minL = Math.min(...g.allNodes.map((n) => n.layer));
    g.maxL = Math.max(...g.allNodes.map((n) => n.layer));
    g.bary = g.allNodes.reduce((s, n) => s + n.bary, 0) / g.allNodes.length;
    g.labelMinW = Math.round(plain(g.label).length * 7.2 + 28);
  }

  // 4. Compute node box sizes (accounting for header kicker text so badges never overflow the box).
  const PAD_X = 14;
  const PAD_Y = 12;
  const LABEL_LH = 17;
  const DETAIL_LH = 14.5;
  const GRP_PAD_X = 14;
  const GRP_HEADER_H = 26;
  const GRP_PAD_BOTTOM = 14;
  for (const n of nodes) {
    const kindBadge = KIND_BADGE[n.kind] ?? "";
    const markInfo = n.mark ? MARK_BADGE[n.mark] : null;
    const inlineGroup = n.groupObj && !activeGroupSet.has(n.groupObj.id) ? plain(n.groupObj.label) : "";
    const worstHeader = [markInfo?.text, inlineGroup, kindBadge].filter(Boolean).join(" · ");
    const longestLabel = Math.max(0, ...n.labelLines.map((l) => l.length));
    const longestDetail = Math.max(0, ...n.detailLines.map((l) => l.length));
    const estW = Math.max(longestLabel * 7.8, longestDetail * 6.8, worstHeader.length * 6.5) + PAD_X * 2;
    n.w = Math.round(Math.max(172, Math.min(280, estW)));
    const headerH = worstHeader ? 19 : 0;
    const labelH = Math.max(1, n.labelLines.length) * LABEL_LH;
    const detailH = n.detailLines.length ? 6 + n.detailLines.length * DETAIL_LH : 0;
    n.h = Math.round(PAD_Y * 2 + headerH + labelH + detailH);
  }
  // Equalize widths within each column in LR mode (or heights within each row in TB mode) for crisp alignment.
  // In LR mode, also ensure single-layer groups are wide enough for their group header label.
  if (dir === "LR") {
    layers.forEach((col, l) => {
      let maxW = Math.max(...col.map((n) => n.w));
      for (const g of activeGroups) {
        if (g.minL === l && g.maxL === l) maxW = Math.max(maxW, Math.min(300, g.labelMinW - GRP_PAD_X * 2));
      }
      for (const n of col) n.w = maxW;
    });
  } else {
    for (const row of layers) {
      const maxH = Math.max(...row.map((n) => n.h));
      for (const n of row) n.h = maxH;
    }
  }

  // 5. Compute main-axis layer offsets (accounting for opening/closing nested group borders so headers never collide).
  const maxDepthAtLayer = (l) => {
    let best = 0;
    for (const n of layers[l]) {
      const d = n.groupChain.filter((gid) => activeGroupSet.has(gid)).length;
      if (d > best) best = d;
    }
    return best;
  };
  const MARGIN_X = 28 + (dir === "LR" ? maxDepthAtLayer(0) * GRP_PAD_X : 0);
  const MARGIN_TOP = 28 + (dir === "TB" ? maxDepthAtLayer(0) * GRP_HEADER_H : (activeGroups.length ? 26 : 0));
  const MARGIN_BOTTOM = 28;
  const NODE_GAP_CROSS = 26;
  const LANE_GAP = dir === "TB" ? 36 : 38;

  const layerGaps = Array.from({ length: Math.max(0, layers.length - 1) }, (_, l) => {
    const labeled = edges.some((e) => !e.isBack && byId.get(e.from).layer === l && byId.get(e.to).layer === l + 1 && e.labelLines.length > 0);
    const base = dir === "LR" ? (labeled ? 136 : 78) : (labeled ? 92 : 60);
    // Count max nested boundaries closing after layer l or opening at layer l + 1.
    let maxClose = 0;
    for (const n of layers[l]) {
      const c = n.groupChain.filter((gid) => activeGroupSet.has(gid) && groupMap.get(gid).maxL === l).length;
      if (c > maxClose) maxClose = c;
    }
    let maxOpen = 0;
    for (const n of layers[l + 1]) {
      const o = n.groupChain.filter((gid) => activeGroupSet.has(gid) && groupMap.get(gid).minL === l + 1).length;
      if (o > maxOpen) maxOpen = o;
    }
    const extra = dir === "TB"
      ? maxClose * (GRP_PAD_BOTTOM + 2) + maxOpen * (GRP_HEADER_H + 2)
      : (maxClose + maxOpen) * (GRP_PAD_X + 4);
    return base + extra;
  });

  const layerStart = [];
  const layerSpan = layers.map((col) => (dir === "LR" ? (col[0]?.w ?? 180) : (col[0]?.h ?? 70)));
  {
    let cur = dir === "LR" ? MARGIN_X : MARGIN_TOP;
    for (let l = 0; l < layers.length; l++) {
      layerStart.push(cur);
      cur += layerSpan[l] + (layerGaps[l] ?? 0);
    }
  }

  // 6. Recursive cluster placement along the cross axis: packs overlapping-layer sibling groups into disjoint lanes
  // so outer & inner nested boundary boxes never overlap unrelated nodes or sibling zones.
  const crossSizeOf = (n) => (dir === "LR" ? n.h : n.w);
  const groupCrossPadStart = dir === "LR" ? GRP_HEADER_H : GRP_PAD_X;
  const groupCrossPadEnd = dir === "LR" ? GRP_PAD_BOTTOM : GRP_PAD_X;

  const packSiblings = (items) => {
    if (!items.length) return { size: 0, components: [] };
    // Sort by barycenter (tie-broken by original order) so edge crossings stay minimal.
    const sorted = [...items].sort((a, b) => a.bary - b.bary || a.order - b.order);
    // Partition into connected components of layer-interval overlap.
    const used = new Set();
    const components = [];
    for (const item of sorted) {
      if (used.has(item)) continue;
      const comp = [];
      const stack = [item];
      used.add(item);
      while (stack.length) {
        const cur = stack.pop();
        comp.push(cur);
        for (const other of sorted) {
          if (used.has(other)) continue;
          if (cur.minL <= other.maxL && other.minL <= cur.maxL) {
            used.add(other);
            stack.push(other);
          }
        }
      }
      comp.sort((a, b) => a.bary - b.bary || a.order - b.order);
      // Pack items of this overlap component into disjoint cross-axis lanes.
      const lanes = [];
      for (const c of comp) {
        let target = lanes.find((lane) => lane.items.every((o) => c.maxL < o.minL || o.maxL < c.minL));
        if (!target) {
          target = { items: [], size: 0 };
          lanes.push(target);
        }
        target.items.push(c);
        target.size = Math.max(target.size, c.crossSize);
      }
      const gap = comp.every((c) => c.kind === "node") ? NODE_GAP_CROSS : LANE_GAP;
      const compSize = lanes.reduce((s, ln) => s + ln.size, 0) + Math.max(0, lanes.length - 1) * gap;
      components.push({ lanes, gap, size: compSize });
    }
    return { size: Math.max(...components.map((c) => c.size)), components };
  };

  const buildNodeItem = (n) => ({
    kind: "node",
    node: n,
    minL: n.layer,
    maxL: n.layer,
    bary: n.bary,
    order: n.index,
    crossSize: crossSizeOf(n),
  });

  const buildGroupItem = (g) => {
    const childGroups = g.children.filter((c) => activeGroupSet.has(c.id)).map(buildGroupItem);
    const directItems = g.directNodes.map(buildNodeItem);
    const packed = packSiblings([...childGroups, ...directItems]);
    const minLabelCross = dir === "TB" ? g.labelMinW : 0;
    const crossSize = Math.max(packed.size + groupCrossPadStart + groupCrossPadEnd, minLabelCross);
    return {
      kind: "group",
      group: g,
      minL: g.minL,
      maxL: g.maxL,
      bary: g.bary,
      order: g.order,
      packed,
      crossSize,
    };
  };

  const topGroupItems = activeGroups.filter((g) => !g.parent || !activeGroupSet.has(g.parent)).map(buildGroupItem);
  const topUngroupedItems = nodes.filter((n) => !n.groupChain.some((gid) => activeGroupSet.has(gid))).map(buildNodeItem);
  const rootPacked = packSiblings([...topGroupItems, ...topUngroupedItems]);

  const placeItem = (item, bandStart, bandSize) => {
    if (item.kind === "node") {
      const n = item.node;
      const crossPos = Math.round(bandStart + (bandSize - crossSizeOf(n)) / 2);
      if (dir === "LR") {
        n.x = layerStart[n.layer];
        n.y = crossPos;
      } else {
        n.x = crossPos;
        n.y = layerStart[n.layer];
      }
      return;
    }
    const innerStart = bandStart + groupCrossPadStart;
    const innerSize = Math.max(item.packed.size, bandSize - groupCrossPadStart - groupCrossPadEnd);
    placePacked(item.packed, innerStart, innerSize);
  };

  const placePacked = (packed, start, totalSize) => {
    for (const comp of packed.components) {
      let cur = start + Math.round((totalSize - comp.size) / 2);
      for (const lane of comp.lanes) {
        for (const item of lane.items) placeItem(item, cur, lane.size);
        cur += lane.size + comp.gap;
      }
    }
  };

  placePacked(rootPacked, dir === "LR" ? MARGIN_TOP : MARGIN_X, rootPacked.size);

  // 7. Compute nested group bounding boxes bottom-up (deepest child zones first, outer parent zones wrapping children).
  const groupsByDepthDesc = [...activeGroups].sort((a, b) => b.depth - a.depth || a.order - b.order);
  const boxByGroup = new Map();
  const drawnGroups = [];

  const isAncestorOrDescendant = (aId, bId) => {
    const aAnc = ancestorsOf(aId);
    const bAnc = ancestorsOf(bId);
    return aAnc.includes(bId) || bAnc.includes(aId);
  };

  for (const g of groupsByDepthDesc) {
    const childBoxes = g.children.map((c) => boxByGroup.get(c.id)).filter(Boolean);
    const rects = [
      ...g.directNodes.map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h })),
      ...childBoxes.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
    ];
    if (!rects.length) continue;
    let minX = Math.min(...rects.map((r) => r.x)) - GRP_PAD_X;
    const minY = Math.min(...rects.map((r) => r.y)) - GRP_HEADER_H;
    let maxX = Math.max(...rects.map((r) => r.x + r.w)) + GRP_PAD_X;
    const maxY = Math.max(...rects.map((r) => r.y + r.h)) + GRP_PAD_BOTTOM;
    if (maxX - minX < g.labelMinW) {
      const grow = Math.ceil((g.labelMinW - (maxX - minX)) / 2);
      minX -= grow;
      maxX += grow;
    }
    const candidate = { id: g.id, name: g.label, tone: g.tone, depth: g.depth, x: minX, y: minY, w: maxX - minX, h: maxY - minY, members: new Set(g.allNodes) };
    const swallowsOther = nodes.some((n) => !candidate.members.has(n) && n.x + n.w > candidate.x && n.x < candidate.x + candidate.w && n.y + n.h > candidate.y && n.y < candidate.y + candidate.h);
    const overlapsSibling = drawnGroups.some((o) => !isAncestorOrDescendant(g.id, o.id) && candidate.x < o.x + o.w + 4 && candidate.x + candidate.w + 4 > o.x && candidate.y < o.y + o.h + 4 && candidate.y + candidate.h + 4 > o.y);
    if (!swallowsOther && !overlapsSibling) {
      boxByGroup.set(g.id, candidate);
      drawnGroups.push(candidate);
    }
  }
  // Paint outermost parent containers first, nested child containers on top.
  drawnGroups.sort((a, b) => a.depth - b.depth);
  const drawnGroupIds = new Set(drawnGroups.map((g) => g.id));

  // 8. Route edges with distributed connection ports, arc detours for long spans, and clean feedback lanes.
  const outByNode = new Map(nodes.map((n) => [n.id, []]));
  const inByNode = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (!e.isBack) {
      outByNode.get(e.from).push(e);
      inByNode.get(e.to).push(e);
    }
  }
  // Sort outgoing/incoming ports by opposite node's cross coordinate so edge stubs don't cross needlessly.
  for (const list of outByNode.values()) list.sort((a, b) => (dir === "LR" ? byId.get(a.to).y - byId.get(b.to).y : byId.get(a.to).x - byId.get(b.to).x));
  for (const list of inByNode.values()) list.sort((a, b) => (dir === "LR" ? byId.get(a.from).y - byId.get(b.from).y : byId.get(a.from).x - byId.get(b.from).x));

  const portRatio = (idx, total) => (total <= 1 ? 0.5 : 0.25 + (0.5 * idx) / (total - 1));

  let maxContentX = Math.max(...nodes.map((n) => n.x + n.w), ...drawnGroups.map((g) => g.x + g.w));
  let maxContentY = Math.max(...nodes.map((n) => n.y + n.h), ...drawnGroups.map((g) => g.y + g.h));
  let minContentY = Math.min(...nodes.map((n) => n.y), ...drawnGroups.map((g) => g.y));
  let minContentX = Math.min(...nodes.map((n) => n.x), ...drawnGroups.map((g) => g.x));

  let backLane = 0;
  let longTopLane = 0;
  let longBottomLane = 0;
  const placedLabels = [];

  const rectOverlaps = (a, b) => a.x < b.x + b.w + 4 && a.x + a.w + 4 > b.x && a.y < b.y + b.h + 4 && a.y + a.h + 4 > b.y;
  const segmentHitsNode = (x1, y1, x2, y2, ignoreIds) => {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    return nodes.some((n) => !ignoreIds.has(n.id) && n.x < maxX - 4 && n.x + n.w > minX + 4 && n.y < maxY + 6 && n.y + n.h > minY - 6);
  };

  const routedEdges = edges.map((e) => {
    const u = byId.get(e.from);
    const v = byId.get(e.to);
    const impact = e.isBack && e.impact === "flow" ? "loop" : e.impact;
    let d = "";
    let lx = 0;
    let ly = 0;

    if (e.from === e.to) {
      // Self-loop above the node.
      const sx = u.x + u.w * 0.35;
      const ex = u.x + u.w * 0.65;
      const topY = u.y - 34;
      d = `M ${sx} ${u.y} C ${sx} ${topY}, ${ex} ${topY}, ${ex} ${u.y}`;
      lx = u.x + u.w * 0.5;
      ly = topY - 4;
      minContentY = Math.min(minContentY, topY - 14);
    } else if (e.isBack) {
      backLane += 1;
      if (dir === "LR") {
        const laneY = maxContentY + 26 + (backLane - 1) * 32;
        const sx = u.x + u.w * 0.5;
        const sy = u.y + u.h;
        const ex = v.x + v.w * 0.5;
        const ey = v.y + v.h;
        d = `M ${sx} ${sy} C ${sx} ${laneY}, ${ex} ${laneY}, ${ex} ${ey}`;
        lx = cubicAt(sx, sx, ex, ex, 0.5);
        ly = cubicAt(sy, laneY, laneY, ey, 0.5) + 4;
        maxContentY = Math.max(maxContentY, laneY + 14);
      } else {
        const laneX = maxContentX + 34 + (backLane - 1) * 38;
        const sx = u.x + u.w;
        const sy = u.y + u.h * 0.5;
        const ex = v.x + v.w;
        const ey = v.y + v.h * 0.5;
        d = `M ${sx} ${sy} C ${laneX} ${sy}, ${laneX} ${ey}, ${ex} ${ey}`;
        lx = cubicAt(sx, laneX, laneX, ex, 0.5) + 6;
        ly = cubicAt(sy, sy, ey, ey, 0.5);
        maxContentX = Math.max(maxContentX, laneX + 54);
      }
    } else {
      const outList = outByNode.get(u.id);
      const inList = inByNode.get(v.id);
      const oi = outList.indexOf(e);
      const ii = inList.indexOf(e);
      const span = Math.abs(v.layer - u.layer);

      if (dir === "LR") {
        const sx = u.x + u.w;
        const sy = Math.round(u.y + u.h * portRatio(oi, outList.length));
        const ex = v.x;
        const ey = Math.round(v.y + v.h * portRatio(ii, inList.length));
        if (span > 1 && segmentHitsNode(sx, sy, ex, ey, new Set([u.id, v.id]))) {
          const midY = (sy + ey) / 2;
          const centerY = (minContentY + maxContentY) / 2;
          const goTop = midY <= centerY;
          const ctrlY = goTop
            ? (longTopLane += 1, minContentY - 18 - (longTopLane - 1) * 28)
            : (longBottomLane += 1, maxContentY + 24 + (longBottomLane - 1) * 28);
          const cx = (sx + ex) / 2;
          d = `M ${sx} ${sy} Q ${cx} ${ctrlY}, ${ex} ${ey}`;
          lx = quadAt(sx, cx, ex, 0.5);
          ly = quadAt(sy, ctrlY, ey, 0.5);
          if (goTop) minContentY = Math.min(minContentY, ctrlY - 14);
          else maxContentY = Math.max(maxContentY, ctrlY + 14);
        } else {
          const mx = Math.round((sx + ex) / 2);
          d = `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`;
          lx = cubicAt(sx, mx, mx, ex, 0.5);
          ly = cubicAt(sy, sy, ey, ey, 0.5);
        }
      } else {
        const sx = Math.round(u.x + u.w * portRatio(oi, outList.length));
        const sy = u.y + u.h;
        const ex = Math.round(v.x + v.w * portRatio(ii, inList.length));
        const ey = v.y;
        if (span > 1 && segmentHitsNode(sx, sy, ex, ey, new Set([u.id, v.id]))) {
          const midX = (sx + ex) / 2;
          const centerX = (minContentX + maxContentX) / 2;
          const goLeft = midX <= centerX;
          const ctrlX = goLeft
            ? (longTopLane += 1, minContentX - 24 - (longTopLane - 1) * 32)
            : (longBottomLane += 1, maxContentX + 28 + (longBottomLane - 1) * 32);
          const cy = (sy + ey) / 2;
          d = `M ${sx} ${sy} Q ${ctrlX} ${cy}, ${ex} ${ey}`;
          lx = quadAt(sx, ctrlX, ex, 0.5);
          ly = quadAt(sy, cy, ey, 0.5);
          if (goLeft) minContentX = Math.min(minContentX, ctrlX - 44);
          else maxContentX = Math.max(maxContentX, ctrlX + 44);
        } else {
          const my = Math.round((sy + ey) / 2);
          d = `M ${sx} ${sy} C ${sx} ${my}, ${ex} ${my}, ${ex} ${ey}`;
          lx = cubicAt(sx, sx, ex, ex, 0.5);
          ly = cubicAt(sy, my, my, ey, 0.5);
        }
      }
    }

    // Place edge label pill without colliding with earlier labels.
    let labelBox = null;
    if (e.labelLines.length) {
      const longest = Math.max(...e.labelLines.map((l) => l.length));
      const bw = Math.round(longest * 6.3 + 14);
      const bh = Math.round(e.labelLines.length * 13 + 8);
      let bx = Math.round(lx - bw / 2);
      let by = Math.round(ly - bh / 2);
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = { x: bx, y: by, w: bw, h: bh };
        if (!placedLabels.some((p) => rectOverlaps(candidate, p))) {
          labelBox = candidate;
          placedLabels.push(candidate);
          break;
        }
        const step = (Math.floor(attempt / 2) + 1) * (bh + 6);
        by = Math.round(ly - bh / 2) + (attempt % 2 === 0 ? -step : step);
      }
      if (!labelBox) {
        labelBox = { x: bx, y: by, w: bw, h: bh };
        placedLabels.push(labelBox);
      }
      minContentX = Math.min(minContentX, labelBox.x - 6);
      maxContentX = Math.max(maxContentX, labelBox.x + labelBox.w + 6);
      minContentY = Math.min(minContentY, labelBox.y - 6);
      maxContentY = Math.max(maxContentY, labelBox.y + labelBox.h + 6);
    }

    return { ...e, impact, d, labelBox };
  });

  // 9. Normalize SVG viewBox so negative detour coordinates shift cleanly into view.
  const padX = 20;
  const padY = 20;
  const shiftX = Math.round(padX - Math.min(MARGIN_X, minContentX));
  const shiftY = Math.round(padY - Math.min(MARGIN_TOP, minContentY));
  const viewW = Math.round(Math.max(360, maxContentX + shiftX + padX));
  const viewH = Math.round(Math.max(140, maxContentY + shiftY + MARGIN_BOTTOM));

  // 10. Build SVG defs (scoped arrow markers per impact type used).
  const usedImpacts = [...new Set(routedEdges.map((e) => e.impact))];
  const markerDefs = usedImpacts.map((imp) => {
    const meta = IMPACT_META[imp] ?? IMPACT_META.flow;
    return `<marker id="${prefix}-arr-${imp}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" style="fill: ${meta.stroke}"/></marker>`;
  }).join("");

  const groupsSvg = drawnGroups.map((g) => {
    const toneCls = g.tone && g.tone !== "neutral" ? ` dg-group-${g.tone}` : "";
    return `<g class="dg-group${toneCls}" data-dg-group="${esc(g.id)}" data-dg-depth="${g.depth}"><rect x="${g.x + shiftX}" y="${g.y + shiftY}" width="${g.w}" height="${g.h}" rx="10" class="dg-group-box"/><text x="${g.x + shiftX + 10}" y="${g.y + shiftY + 16}" class="dg-group-lbl">${esc(plain(g.name))}</text></g>`;
  }).join("");

  const edgesSvg = routedEdges.map((e) => {
    const meta = IMPACT_META[e.impact] ?? IMPACT_META.flow;
    const dash = meta.dash ? ` stroke-dasharray="${meta.dash}"` : "";
    const labelSvg = e.labelBox
      ? `<rect x="${e.labelBox.x + shiftX}" y="${e.labelBox.y + shiftY}" width="${e.labelBox.w}" height="${e.labelBox.h}" rx="5" class="dg-elbl-bg"/>`
        + e.labelLines.map((line, i) => `<text x="${e.labelBox.x + shiftX + e.labelBox.w / 2}" y="${e.labelBox.y + shiftY + 13 + i * 13}" text-anchor="middle" class="dg-elbl dg-imp-${e.impact}">${esc(line)}</text>`).join("")
      : "";
    return `<g class="dg-edge dg-imp-${e.impact}" data-from="${esc(e.from)}" data-to="${esc(e.to)}" data-impact="${esc(e.impact)}" data-label="${esc(plain(e.label ?? ""))}"><g transform="translate(${shiftX} ${shiftY})"><path d="${e.d}" class="dg-path" style="stroke: ${meta.stroke}"${dash} marker-end="url(#${prefix}-arr-${e.impact})"/></g>${labelSvg}</g>`;
  }).join("");

  const nodesSvg = nodes.map((n) => {
    const x = n.x + shiftX;
    const y = n.y + shiftY;
    const kindBadge = KIND_BADGE[n.kind] ?? "";
    const groupInline = n.groupObj && !drawnGroupIds.has(n.groupObj.id) ? plain(n.groupObj.label) : "";
    const markInfo = n.mark ? MARK_BADGE[n.mark] : null;
    const headerParts = [markInfo?.text, groupInline, kindBadge].filter(Boolean);
    const hasHeader = headerParts.length > 0;
    const headerText = headerParts.join(" · ");
    let textY = y + PAD_Y + (hasHeader ? 12 : 0);
    const headerSvg = hasHeader
      ? `<text x="${x + PAD_X}" y="${textY}" class="dg-node-kicker${markInfo ? ` mk-${markInfo.cls}` : ""}">${esc(headerText)}</text>`
      : "";
    textY = y + PAD_Y + (hasHeader ? 19 : 0) + 12;
    const labelSvg = n.labelLines.map((line, i) => `<text x="${x + PAD_X}" y="${textY + i * LABEL_LH}" class="dg-node-title">${esc(line)}</text>`).join("");
    const detailStartY = textY + (n.labelLines.length - 1) * LABEL_LH + 16;
    const detailSvg = n.detailLines.map((line, i) => `<text x="${x + PAD_X}" y="${detailStartY + i * DETAIL_LH}" class="dg-node-detail">${esc(line)}</text>`).join("");
    const classes = ["dg-node", `dg-kind-${n.kind}`, n.mark === "-" ? "dg-removed" : ""].filter(Boolean).join(" ");
    const rx = n.kind === "knob" ? 16 : n.kind === "decision" ? 6 : 8;
    return `<g class="${classes}" data-dg-node="${esc(n.id)}" data-dg-label="${esc(plain(n.label))}" tabindex="0" role="button" aria-pressed="false"><rect x="${x}" y="${y}" width="${n.w}" height="${n.h}" rx="${rx}" class="dg-box"/>${headerSvg}${labelSvg}${detailSvg}</g>`;
  }).join("");

  const legendItems = usedImpacts.map((imp) => {
    const meta = IMPACT_META[imp] ?? IMPACT_META.flow;
    const style = `border-top: 2.5px ${meta.dash ? "dashed" : "solid"} ${meta.stroke}`;
    return `<span class="dg-leg-item"><span class="dg-leg-line" style="${style}"></span>${esc(meta.label)}</span>`;
  }).join("");

  const head = diagram.title ? `<h3${diagram.id ? ` id="${diagram.id}"` : ""}>${inline(diagram.title)}</h3>` : "";
  const about = diagram.about ? `<p class="desc">${inline(diagram.about)}</p>` : "";
  const svg = `<svg class="dg-svg" viewBox="0 0 ${viewW} ${viewH}" width="${viewW}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(plain(diagram.title ?? "Impact diagram"))}"><defs>${markerDefs}</defs>${groupsSvg}${edgesSvg}${nodesSvg}</svg>`;
  const bar = `<div class="dg-bar"><div class="dg-legend">${legendItems}</div><div class="dg-bar-right"><span class="dg-hint">Click or hover a node to trace upstream causes &amp; downstream impacts</span><button type="button" class="dg-zoom" aria-label="Expand diagram">⤢ Expand</button></div></div><div class="dg-trace" hidden></div>`;
  return `${head}${about}<figure class="diagram-fig${sinceClass}" data-diagram="true"><div class="diagram-wrap">${svg}</div>${bar}${termsHtml}</figure>`;
}
