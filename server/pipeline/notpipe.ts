import type { BBox } from "../types.ts";
import type { Seg, VectorPage } from "./vector.ts";

/**
 * Solid strokes of a page that are certainly no process line, for the overlay score:
 *  - outlines: a closed shape drawn in one go (off-page flag, label box, tank wall, arrowhead), or in
 *    a few strokes around one item. A pipe is sometimes drawn there and back as a closed shape too:
 *    that shape has (almost) no width, and stays a pipe;
 *  - zone frames: dash-dot lines of solid pieces that together enclose a part of the sheet (a skid
 *    or package boundary). A dash-dot line that encloses nothing can be a pipe (traced, steam) and stays.
 */
type Pt = [number, number];

const len = (s: Seg) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);

/** The key of a stroke in whole pixels, direction ignored — net paths are kept in whole pixels. */
export const strokeKey = (a: Pt, b: Pt) => {
  const p = `${Math.round(a[0])},${Math.round(a[1])}`, q = `${Math.round(b[0])},${Math.round(b[1])}`;
  return p < q ? `${p}|${q}` : `${q}|${p}`;
};

const boxOf = (ss: Seg[]): BBox => {
  const xs = ss.flatMap((s) => [s.a[0], s.b[0]]), ys = ss.flatMap((s) => [s.a[1], s.b[1]]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const overlap = (a: BBox, b: BBox) => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - w * h);
};

/** Closed outlines; `minWidth` is the mean width (px) below which a closed shape is a line drawn there and back. */
function outlines(vp: VectorPage, items: BBox[], minWidth: number): Seg[] {
  const filled = new Set(vp.solids.map((s) => s[0].map(Math.round).join()));
  const meets = (p: Pt, q: Pt) => Math.abs(p[0] - q[0]) < 0.6 && Math.abs(p[1] - q[1]) < 0.6;
  const wide = (ss: Seg[]) => {
    const area = Math.abs(ss.reduce((t, s) => t + s.a[0] * s.b[1] - s.b[0] * s.a[1], 0)) / 2;
    return (2 * area) / ss.reduce((t, s) => t + len(s), 0) > minWidth;
  };
  const out: Seg[] = [];
  let run: Seg[] = [];
  for (const s of vp.segs) {
    const last = run[run.length - 1];
    if (s.hop || s.dash) {
      run = [];
      continue;
    }
    if (last && (!meets(last.b, s.a) || Math.abs(last.w - s.w) > 0.1)) run = [];
    run.push(s);
    const start = run.findIndex((q, i) => run.length - i >= 3 && meets(q.a, s.b));
    if (start < 0) continue;
    const loop = run.slice(start);
    run = [];
    if (filled.has(loop[0].a.map(Math.round).join()) || !wide(loop)) continue;
    // several strokes that happen to close may be pipes around a bypass: only when it is an item's own outline
    if (loop.every((q) => q.path === loop[0].path) || items.some((b) => overlap(boxOf(loop), b) >= 0.4)) out.push(...loop);
  }
  return out;
}

interface Chain { horiz: boolean; c: number; lo: number; hi: number; segs: Seg[] }

/** Rows of solid pieces in which long and short ones take turns (-·-·, -··-··), with small gaps. */
function dashDotChains(vp: VectorPage, W: number): Chain[] {
  const out: Chain[] = [];
  for (const horiz of [true, false]) {
    const ax = horiz ? 0 : 1, cr = horiz ? 1 : 0;
    const pieces = vp.segs
      .filter((s) => !s.curve && !s.dash && !s.hop && Math.abs(s.a[cr] - s.b[cr]) < 0.8)
      .map((s) => ({ s, c: (s.a[cr] + s.b[cr]) / 2, lo: Math.min(s.a[ax], s.b[ax]), hi: Math.max(s.a[ax], s.b[ax]) }))
      .sort((p, q) => p.c - q.c || p.lo - q.lo);
    for (let i = 0; i < pieces.length; ) {
      let j = i + 1;
      while (j < pieces.length && pieces[j].c - pieces[i].c < 1.2) j++;
      const row = pieces.slice(i, j).sort((p, q) => p.lo - q.lo);
      i = j;
      let chain: typeof row = [];
      const flush = () => {
        const ls = chain.map((p) => p.hi - p.lo), max = Math.max(0, ...ls);
        const short = ls.map((l) => l <= 0.3 * max), long = ls.filter((l) => l >= 0.4 * max).length;
        const n = short.filter(Boolean).length;
        const turns = short.filter((x, k) => k > 0 && x !== short[k - 1]).length;
        if (chain.length >= 6 && n >= 3 && long >= 3 && n + long >= 0.8 * ls.length && turns >= 0.5 * (ls.length - 1))
          out.push({ horiz, c: chain[0].c, lo: chain[0].lo, hi: chain[chain.length - 1].hi, segs: chain.map((p) => p.s) });
        chain = [];
      };
      for (const p of row) {
        const last = chain[chain.length - 1];
        const gap = last ? p.lo - last.hi : 0;
        if (last && (gap <= 0.5 || gap > 0.006 * W || Math.abs(p.s.w - last.s.w) > 0.5)) flush();
        chain.push(p);
      }
      flush();
    }
  }
  return out;
}

/** Dash-dot chains that meet and together enclose a part of the sheet: all four sides at least half drawn. One list of strokes per frame. */
export function zoneFrames(vp: VectorPage, W: number): Seg[][] {
  const chains = dashDotChains(vp, W);
  const near = 0.012 * W; // a corner may be open, a crossing pipe may break the line
  const rect = (c: Chain): BBox => (c.horiz ? [c.lo, c.c, c.hi, c.c] : [c.c, c.lo, c.c, c.hi]);
  const group = chains.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (let i = 0; i < chains.length; i++)
    for (let j = 0; j < i; j++) {
      const a = rect(chains[i]), b = rect(chains[j]);
      if (Math.max(a[0], b[0]) - Math.min(a[2], b[2]) <= near && Math.max(a[1], b[1]) - Math.min(a[3], b[3]) <= near) group[find(i)] = find(j);
    }
  const out: Seg[][] = [];
  for (const g of new Set(chains.map((_, i) => find(i)))) {
    const cs = chains.filter((_, i) => find(i) === g);
    const [x0, y0, x1, y1] = boxOf(cs.flatMap((c) => c.segs));
    if (x1 - x0 < 0.03 * W || y1 - y0 < 0.03 * W) continue;
    const side = (horiz: boolean, at: number) => cs.filter((c) => c.horiz === horiz && Math.abs(c.c - at) < 4).reduce((t, c) => t + c.hi - c.lo, 0);
    if (Math.min(side(true, y0), side(true, y1)) >= 0.5 * (x1 - x0) && Math.min(side(false, x0), side(false, x1)) >= 0.5 * (y1 - y0)) out.push(cs.flatMap((c) => c.segs));
  }
  return out;
}

/** The strokes of the page that are no process line. `items`: the item boxes, `px`: pixels per mm. */
export const notPipeStrokes = (vp: VectorPage, W: number, items: BBox[], px: number): Set<Seg> => new Set([...outlines(vp, items, px), ...zoneFrames(vp, W).flat()]);
