// Motion chart core: two measures on the axes, a third (time) animated. Pure functions that turn
// rows into one SVG string for any moment, so the video, the GIF, the poster and the page with a
// slider all draw exactly the same picture. No DOM and no dependencies: build.mjs runs this in
// Node, and the slider page has it pasted in. How to use it: ../../references/motion-chart.md.

const W400 = { " ": 278, "!": 278, "-": 333, ".": 278, ",": 278, "/": 278, ":": 278, "'": 191, "’": 222, "(": 333, ")": 333, I: 278, J: 500, M: 833, W: 944, f: 278, i: 222, j: 222, l: 222, m: 833, r: 333, t: 278, w: 722, c: 500, k: 500, s: 500, v: 500, x: 500, y: 500, z: 500, "%": 889 };
const UP = { A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, K: 667, L: 556, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, X: 667, Y: 667, Z: 611 };
/** Estimated text width in px (Helvetica metrics; bold is about 9% wider). */
export function textWidth(s, size, bold = false) {
  let w = 0;
  for (const ch of String(s)) w += W400[ch] ?? UP[ch] ?? 556;
  return (w / 1000) * size * (bold ? 1.09 : 1);
}
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f1 = (v) => String(Math.round(v * 10) / 10);
const lerp = (a, b, k) => a + (b - a) * k;
export const INK = "#111827", MUTED = "#4b5563", FAINT = "#6b7280", GRID = "#e5e7eb", FAMILY = "Helvetica, Arial, 'Liberation Sans', sans-serif";

/**
 * data: { times: [...], projectionFrom: number|null, items: [{ id, name, group, x: [], y: [], size: [] }] }
 * (arrays run along `times`; null = no value, and the bubble is then not drawn).
 * Returns a chart object: { plot(t, layout, options), tally(t), readout(t, id), values(item, t), ... }.
 */
export function motionChart(data, spec) {
  const { times, items } = data;
  const colour = Object.fromEntries(spec.groups.map((g) => [g.name, g.color]));
  for (const it of items) if (!(it.group in colour)) throw new Error(`group "${it.group}" (${it.name}) has no colour in spec.groups`);
  const last = times.length - 1;
  const at = (t) => {
    if (t <= times[0]) return [0, 0, 0];
    if (t >= times[last]) return [last, last, 0];
    let i = 0;
    while (times[i + 1] <= t) i++;
    return [i, i + 1, (t - times[i]) / (times[i + 1] - times[i])];
  };
  const val = (arr, [i, j, k]) => (arr[i] == null || (k > 0 && arr[j] == null) ? null : k > 0 ? lerp(arr[i], arr[j], k) : arr[i]);
  const values = (it, t) => { const p = at(t); return { x: val(it.x, p), y: val(it.y, p), size: val(it.size, p) }; };

  /** Share of total size inside each zone at the whole time step containing t (never interpolated). */
  const tallies = new Map();
  function tally(t) {
    const [i, j, k] = at(t);
    const n = k > 0.999 ? j : i;
    if (!tallies.has(n)) {
      let all = 0;
      const sums = (spec.zones ?? []).map(() => 0);
      for (const it of items) {
        const s = it.size[n];
        if (s == null || it.x[n] == null || it.y[n] == null) continue;
        all += s;
        (spec.zones ?? []).forEach((z, m) => { if (inZone(z, it.x[n], it.y[n])) sums[m] += s; });
      }
      tallies.set(n, sums.map((s) => (100 * s) / all));
    }
    return tallies.get(n);
  }

  /** One thing's own numbers at the whole time step containing t: spec.readout, for a story about it. */
  function readout(t, id) {
    if (!spec.readout) return null;
    const ro = spec.readout, find = (name) => {
      const f = items.find((d) => d.name === name || d.id === name);
      if (!f) throw new Error(`readout: no item called "${name}"`);
      return f;
    };
    const chosen = items.find((d) => d.id === id), main = chosen ?? find(ro.item);
    const [i, j, k] = at(t), n = k > 0.999 ? j : i;
    // ro.with: more items to follow; a row can name its own item; ro.picked: the rows for an item the reader taps
    const rows = chosen ? ro.picked ?? ro.rows.filter((r) => !r.item) : ro.rows;
    return { id: main.id, ids: chosen ? [main.id] : [main, ...(ro.with ?? []).map(find)].map((d) => d.id), name: chosen ? main.name : ro.name ?? main.name, rows: rows.map((r) => [r, chosen || !r.item ? main : find(r.item)]).map(([r, it]) => ({ ...r, num: it[r.field][n] == null ? "–" : `${r.prefix ?? ""}${(it[r.field][n] / (r.divide ?? 1)).toFixed(r.decimals ?? 0)}${r.suffix ?? ""}` })) };
  }

  const log = { x: spec.x.scale === "log", y: spec.y.scale === "log" };
  const scale = (dom, a, b, isLog) => {
    const g = isLog ? Math.log : (v) => v;
    return (v) => a + ((g(v) - g(dom[0])) / (g(dom[1]) - g(dom[0]))) * (b - a);
  };
  const maxSize = Math.max(...items.flatMap((it) => it.size.filter((v) => v != null)));

  // Label positions: settled once per time step by a small deterministic relaxation (stay near your
  // bubble, off the other labels, inside the plot), then interpolated, so labels glide, never jump.
  const cache = new Map();
  function labelTrack(L) {
    const key = `${L.w}x${L.h}x${L.top}x${L.bottom}x${L.t.label}`;
    if (cache.has(key)) return cache.get(key);
    const { X, Y, R, t: T } = scales(L);
    const box = { l: L.left + 2, r: L.w - L.right - 2, t: L.top + 2, b: L.h - L.bottom - 2 };
    const labs = Object.entries(spec.labels ?? {}).map(([name, o]) => {
      const it = items.find((d) => d.name === name || d.id === name);
      if (!it) throw new Error(`labels: no item called "${name}"`);
      const text = o.text ?? name;
      return { it, text, side: (n) => (typeof o.side === "object" ? Object.entries(o.side).filter(([from]) => +from <= times[n]).pop()?.[1] : o.side) ?? "right", w: textWidth(text, T.label, true), h: T.label, pos: [] };
    });
    const gap = T.label * 0.35;
    // Two names in each other's way move apart up and down. One that sits on its own bubble holds its
    // place, and the other goes the way its own side points.
    const give = (p, q) => (p.held === q.held ? 0.5 : p.held ? 0.05 : 0.95);
    const way = { top: -1, bottom: 1 };
    const apart = (p, q, s) => (p.held && !q.held && way[q.side] ? -way[q.side] : q.held && !p.held && way[p.side] ? way[p.side] : s);
    let prev = null;
    for (let n = 0; n <= last; n++) {
      const P = labs.map(({ it, side, w, h }) => {
        if (it.x[n] == null) return null;
        const px = X(it.x[n]), py = Y(it.y[n]), r = R(it.size[n]);
        const d = { right: [r + gap + w / 2, 0], left: [-r - gap - w / 2, 0], top: [0, -r - gap - h / 2], bottom: [0, r + gap + h / 2], center: [0, 0] }[side(n)];
        return { px, py, r, held: side(n) === "center", side: side(n), ix: px + d[0], iy: py + d[1], x: 0, y: 0 };
      });
      P.forEach((p, i) => { if (p) { const q = prev?.[i]; p.x = q ? p.ix + (q.x - q.ix) : p.ix; p.y = q ? p.iy + (q.y - q.iy) : p.iy; } });
      for (let k = 0; k < 60; k++) {
        P.forEach((p) => { if (p) { p.x += (p.ix - p.x) * 0.12; p.y += (p.iy - p.y) * 0.12; } });
        for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) {
          const p = P[i], q = P[j];
          if (!p || !q || i === j) continue;
          if (i < j) {
            const ox = (labs[i].w + labs[j].w) / 2 + gap - Math.abs(p.x - q.x), oy = (labs[i].h + labs[j].h) / 2 + gap * 0.6 - Math.abs(p.y - q.y);
            if (ox > 0 && oy > 0) {
              const s = apart(p, q, p.y < q.y || (p.y === q.y && i < j) ? -1 : 1);
              const share = give(p, q);
              p.y += s * oy * share; q.y -= s * oy * (1 - share);
            }
          }
          if (p.held) continue;
          // off the other labelled bubbles
          const cx = Math.max(p.x - labs[i].w / 2, Math.min(q.px, p.x + labs[i].w / 2)), cy = Math.max(p.y - labs[i].h / 2, Math.min(q.py, p.y + labs[i].h / 2));
          const dx = cx - q.px, dy = cy - q.py, dist = Math.hypot(dx, dy) || 0.01, need = q.r + 2 - dist;
          if (need > 0) { p.x += (dx / dist) * need * 0.35; p.y += (dy / dist) * need * 0.35 + (Math.abs(dy) < 0.5 ? need * 0.2 : 0); }
        }
        P.forEach((p, i) => { if (p) { p.x = Math.max(box.l + labs[i].w / 2, Math.min(box.r - labs[i].w / 2, p.x)); p.y = Math.max(box.t + labs[i].h / 2, Math.min(box.b - labs[i].h / 2, p.y)); } });
      }
      labs.forEach((l, i) => l.pos.push(P[i] && [P[i].x - P[i].px, P[i].y - P[i].py]));
      prev = P;
    }
    // a light running mean takes out year-to-year jitter
    for (const l of labs) {
      const raw = l.pos;
      l.pos = raw.map((p, n) => {
        if (!p) return null;
        const near = [-3, -2, -1, 0, 1, 2, 3].map((d) => raw[n + d]).filter(Boolean);
        return [near.reduce((s, v) => s + v[0], 0) / near.length, near.reduce((s, v) => s + v[1], 0) / near.length];
      });
    }
    // last pass: the mean can push two names together again, so part them once more, up and down
    for (let n = 0; n <= last; n++) for (let k = 0; k < 12; k++) for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
      const a = labs[i], b = labs[j], p = a.pos[n], q = b.pos[n];
      if (!p || !q) continue;
      const ax = X(a.it.x[n]) + p[0], ay = Y(a.it.y[n]) + p[1], bx = X(b.it.x[n]) + q[0], by = Y(b.it.y[n]) + q[1];
      const oy = (a.h + b.h) / 2 + gap * 0.3 - Math.abs(ay - by);
      if ((a.w + b.w) / 2 + gap - Math.abs(ax - bx) > 0 && oy > 0) { const sa = { side: a.side(n), held: a.side(n) === "center" }, sb = { side: b.side(n), held: b.side(n) === "center" }, s = apart(sa, sb, ay < by ? -1 : 1), share = give(sa, sb); p[1] += s * oy * share; q[1] -= s * oy * (1 - share); }
    }
    cache.set(key, labs);
    return labs;
  }

  function scales(L) {
    const X = scale(spec.x.domain, L.left, L.w - L.right, log.x), Y = scale(spec.y.domain, L.h - L.bottom, L.top, log.y);
    const side = Math.min(L.w - L.left - L.right, L.h - L.top - L.bottom);
    const rMax = side * (spec.size?.maxRadius ?? 0.085), rMin = side * (spec.size?.minRadius ?? 0.0035);
    return { X, Y, R: (s) => Math.max(rMin, rMax * Math.sqrt(s / maxSize)), t: L.t };
  }

  /**
   * One frame. L: { w, h, left, right, top, bottom, t: { tick, label, axis, zone } } in px, where
   * top/bottom/left/right are the plot's margins; opts.trail: ids that leave a line behind them;
   * opts.pinned: extra ids to name. Returns the inside of the <svg> (no root element).
   */
  function plot(t, L, { trail = [], pinned = [] } = {}) {
    const { X, Y, R } = scales(L), T = L.t, p = at(t), out = [];
    const x0 = L.left, x1 = L.w - L.right, y0 = L.h - L.bottom, y1 = L.top;
    const projected = data.projectionFrom != null && t >= data.projectionFrom - 0.001;
    for (const z of spec.zones ?? []) {
      const a = X(z.x?.[0] ?? spec.x.domain[0]), b = X(z.x?.[1] ?? spec.x.domain[1]), c = Y(z.y?.[1] ?? spec.y.domain[1]), d = Y(z.y?.[0] ?? spec.y.domain[0]);
      out.push(`<rect aria-label="faint band" x="${f1(a)}" y="${f1(c)}" width="${f1(b - a)}" height="${f1(d - c)}" fill="${z.fill ?? "#f3f4f6"}"/>`);
    }
    for (const v of spec.y.ticks) out.push(`<line aria-label="y-grid" x1="${x0}" x2="${x1}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="${v === 0 ? INK : GRID}"/><text x="${x0 - T.tick * 0.45}" y="${f1(Y(v) + T.tick * 0.35)}" font-size="${T.tick}" text-anchor="end" fill="${FAINT}">${tick(spec.y, v)}</text>`);
    for (const v of spec.x.ticks) out.push(`<line aria-label="x-grid" x1="${f1(X(v))}" x2="${f1(X(v))}" y1="${y1}" y2="${y0}" stroke="${GRID}"/><text x="${f1(X(v))}" y="${f1(y0 + T.tick * 1.25)}" font-size="${T.tick}" text-anchor="middle" fill="${FAINT}">${tick(spec.x, v)}</text>`);
    out.push(`<text x="${f1((x0 + x1) / 2)}" y="${f1(y0 + T.tick * 1.35 + T.axis * 1.2)}" font-size="${T.axis}" text-anchor="middle" fill="${MUTED}">${esc(spec.x.label)}</text>`);
    out.push(`<text x="${x0}" y="${f1(y1 - T.axis * 0.55)}" font-size="${T.axis}" fill="${MUTED}">${esc(spec.y.label)}</text>`);
    for (const r of spec.lines ?? []) {
      const y = f1(Y(r.y));
      out.push(`<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="#8b929d" stroke-width="${f1(T.tick / 14)}" stroke-dasharray="${f1(T.tick * 0.35)},${f1(T.tick * 0.3)}"/><text x="${x0 + T.tick * 0.4}" y="${f1(Y(r.y) + T.tick * 1.1)}" font-size="${T.tick}" fill="${FAINT}">${esc(r.label)}</text>`);
    }
    (spec.zones ?? []).forEach((z) => {
      // the name sits in the zone's top-left or bottom-right corner, or beside it with an arrow
      const beside = z.at === "left-of", b = z.at === "bottom-right" || beside, u = T.zone;
      const edge = X(z.x?.[0] ?? spec.x.domain[0]);
      const tx = beside ? edge - u * 1.7 : b ? X(z.x?.[1] ?? spec.x.domain[1]) - u * 0.4 : edge + u * 0.4;
      const ty = b ? Y(z.y?.[0] ?? spec.y.domain[0]) - u * 0.55 : Y(z.y?.[1] ?? spec.y.domain[1]) + u * 1.15;
      out.push(`<text x="${f1(tx)}" y="${f1(ty)}" font-size="${u}" font-weight="700" text-anchor="${b ? "end" : "start"}" fill="${MUTED}">${esc(z.name)}</text>`);
      if (beside) out.push(`<path d="M${f1(tx + u * 0.35)} ${f1(ty - u * 0.35)}h${f1(u)}m${f1(-u * 0.35)} ${f1(-u * 0.3)}l${f1(u * 0.35)} ${f1(u * 0.3)}l${f1(-u * 0.35)} ${f1(u * 0.3)}" fill="none" stroke="${MUTED}" stroke-width="${f1(u / 11)}"/>`);
    });
    const stars = [spec.readout?.item, ...(spec.readout?.with ?? [])], first = (d) => stars.includes(d.it.name) || stars.includes(d.it.id); // the story's own items are drawn on top
    const draw = items.map((it) => ({ it, x: val(it.x, p), y: val(it.y, p), s: val(it.size, p) })).filter((d) => d.x != null && d.y != null && d.s != null).sort((a, b) => first(a) - first(b) || b.s - a.s);
    const sw = f1(Math.max(0.75, T.tick / 18));
    for (const id of trail) {
      const it = items.find((d) => d.id === id);
      if (!it) continue;
      const pts = [];
      for (let n = 0; n <= last && times[n] <= t; n++) if (it.x[n] != null) pts.push(`${f1(X(it.x[n]))},${f1(Y(it.y[n]))}`);
      const v = values(it, t);
      if (v.x != null) pts.push(`${f1(X(v.x))},${f1(Y(v.y))}`);
      out.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${colour[it.group]}" stroke-width="${f1(T.tick / 7)}" stroke-linejoin="round" opacity="0.55"/>`);
    }
    // estimates are solid, projections are outlines
    for (const d of draw) out.push(`<circle data-id="${esc(d.it.id)}" cx="${f1(X(d.x))}" cy="${f1(Y(d.y))}" r="${f1(R(d.s))}" fill="${colour[d.it.group]}" ${projected ? `fill-opacity="0.18" stroke="${colour[d.it.group]}" stroke-width="${f1(sw * 1.3)}"` : `fill-opacity="0.82" stroke="#fff" stroke-width="${sw}"`}/>`);
    const [i, j, k] = p;
    const name = (x, y, text, size) => `<text x="${f1(x)}" y="${f1(y + size * 0.35)}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${INK}" stroke="#fff" stroke-width="${f1(size * 0.22)}" stroke-linejoin="round" paint-order="stroke">${esc(text)}</text>`;
    const labels = labelTrack(L), named = new Set(labels.map((l) => l.it.id));
    for (const l of labels) {
      if (!l.pos[i] || (k > 0 && !l.pos[j])) continue;
      const v = values(l.it, t);
      if (v.x == null || v.y == null || v.size == null) continue;
      const px = X(v.x), py = Y(v.y), r = R(v.size);
      const to = l.pos[j] ?? l.pos[i], lx = px + lerp(l.pos[i][0], to[0], k), ly = py + lerp(l.pos[i][1], to[1], k);
      const ex = Math.max(lx - l.w / 2, Math.min(px, lx + l.w / 2)), ey = Math.max(ly - l.h * 0.45, Math.min(py, ly + l.h * 0.45));
      const dist = Math.hypot(ex - px, ey - py);
      if (dist > r + T.label * 0.6) { const ux = (ex - px) / dist, uy = (ey - py) / dist; out.push(`<line x1="${f1(px + ux * r)}" y1="${f1(py + uy * r)}" x2="${f1(ex - ux * 3)}" y2="${f1(ey - uy * 3)}" stroke="${FAINT}" stroke-width="${f1(T.tick / 14)}"/>`); }
      out.push(name(lx, ly, l.text, T.label));
    }
    for (const id of pinned) {
      const it = items.find((d) => d.id === id);
      if (!it || named.has(id)) continue;
      const v = values(it, t);
      if (v.x == null) continue;
      const w = textWidth(it.name, T.label, true);
      out.push(name(Math.max(x0 + w / 2, Math.min(x1 - w / 2, X(v.x))), Math.max(y1 + T.label, Y(v.y) - R(v.size) - T.label * 0.7), it.name, T.label));
    }
    return out.join("");
  }
  const tick = (axis, v) => esc(axis.format === "thousands" ? v.toLocaleString("en-US") : String(v));

  /** Coloured key, one line, starting at x. Wraps to nothing: check it fits. */
  function key(x, y, size) {
    let cx = x;
    return spec.groups.map((g) => { const s = `<circle cx="${f1(cx + size * 0.35)}" cy="${f1(y - size * 0.35)}" r="${f1(size * 0.35)}" fill="${g.color}"/><text x="${f1(cx + size * 0.95)}" y="${f1(y)}" font-size="${size}" fill="${MUTED}">${esc(g.name)}</text>`; cx += size * 1.65 + textWidth(g.name, size); return s; }).join("");
  }
  return { plot, tally, readout, values, scales, key, at, isProjected: (t) => data.projectionFrom != null && t >= data.projectionFrom - 0.001 };
}

export function inZone(z, x, y) {
  return x >= (z.x?.[0] ?? -Infinity) && x < (z.x?.[1] ?? Infinity) && y >= (z.y?.[0] ?? -Infinity) && y < (z.y?.[1] ?? Infinity);
}

/** The portrait card for X and other feeds (1080 x 1350): title, key, chart, tallies, year, source. */
export function card(chart, spec, t, { signature = "" } = {}) {
  const w = 1080, h = 1350, m = 44;
  const L = { w, h, left: m + 40, right: m, top: 262, bottom: 400, t: { tick: 30, label: 36, axis: 30, zone: 32 } };
  const year = Math.floor(t + 1e-6), projected = chart.isProjected(t), pct = chart.tally(t);
  const own = chart.readout(t);
  const rows = (own ? own.rows.map((r) => ({ num: r.num, lines: r.lines })) : (spec.zones ?? []).map((z, i) => ({ num: percent(pct[i]), lines: z.tally ?? [z.name] }))).map(({ num, lines }, i) => {
    const y = 1092 + i * 84;
    return `<text x="${m + 132}" y="${y}" font-size="66" font-weight="700" text-anchor="end" fill="${INK}">${num}</text><text x="${m + 152}" y="${y - 27}" font-size="30" fill="${MUTED}">${esc(lines[0])}</text><text x="${m + 152}" y="${y + 5}" font-size="30" fill="${MUTED}">${esc(lines[1] ?? "")}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${FAMILY}"><rect width="${w}" height="${h}" fill="#fff"/>`
    + `<text x="${m}" y="86" font-size="${fit(spec.title, 60, w - 2 * m)}" font-weight="700" fill="${INK}">${esc(spec.title)}</text>`
    + `<text x="${m}" y="136" font-size="32" fill="${MUTED}">${esc(spec.subtitle)}</text>${chart.key(m, 190, 32)}`
    + chart.plot(t, L, { trail: own?.ids ?? [] }) + rows
    + `<text x="${w - m}" y="1186" font-size="184" font-weight="700" text-anchor="end" letter-spacing="-5" fill="${INK}">${year}</text>`
    + (projected ? `<text x="${w - m}" y="1222" font-size="32" text-anchor="end" fill="${MUTED}">UN projection</text>` : "")
    + `<line x1="${m}" x2="${w - m}" y1="1242" y2="1242" stroke="${GRID}" stroke-width="2"/><text x="${m}" y="1290" font-size="26" fill="${FAINT}">${esc(spec.source)}</text>${signature}</svg>`;
}
const fit = (s, size, max) => Math.min(size, Math.floor((size * max) / textWidth(s, size, true)));
/** Whole per cent; "under 1%" is written <1%. */
export const percent = (v) => (v > 0 && v < 1 ? "&lt;1%" : `${Math.round(v)}%`);
