import { actuatorSymbol, OWN_SYMBOLS, DIRECTED, SELF_DRIVEN, symbolForType, TOP_FED } from "./symbols.ts";
import { FIT, REDRAWN, TERMINAL, UPRIGHT } from "./symbols-iso.ts";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../config.ts";
import type { BBox, DrawingModel, Item } from "../types.ts";
import { esc } from "./xml.ts";
import type { PageRouter, RouteEnd } from "./router.ts";
import { bool, color, comps, data, dbl, dexpiId, enumRef, nn, obj, point, ref, str, stroke, type Node } from "./xmlnode.ts";

/**
 * DEXPI 2.0.1 drawing layer (Core/Diagram) placed on the positions read from the PDF.
 *
 * - equipment: library symbol stretched into the item's box, tag label above it;
 *   nozzles on the box edge facing the neighbouring element of the run;
 * - valves/components: symbol on the box centre, turned along the run;
 * - off-page connectors: in/out arrow at the box, turned along the flow;
 * - tees: a node where the branch meets the parent run;
 * - pipes: ConnectorLines between the piping nodes, orthogonal with at most one bend;
 * - instruments: ISA bubble on the box, measuring line to the sensing point, dashed signal line
 *   to the actuator of the valve they drive.
 * Coordinates: millimetres, y down, origin top-left (DEXPI 2.x). Pages are stacked vertically.
 * Symbols: reference/dexpi_symbols_2.0.1.json (DEXPI 2.0.1 reference P&ID shapes, CC BY 4.0,
 * plus FlowBite_DEXPI_v1 shapes) and two own fallbacks (generic valve, generic in-line item).
 *
 * The same drawing is also written as SVG for the web UI.
 */

// ---------- trace handed over by the DEXPI model builder ----------
export type TraceElem =
  | { kind: "nozzle"; id: string; node: string; eq: string }
  | { kind: "opc"; id: string; node: string; inlet: boolean }
  | { kind: "comp"; id: string; cls: string; n1: string; n2: string; hasNumber: boolean }
  | { kind: "tee"; id: string; nodes: [string, string, string]; at?: { page: number; p: [number, number] } }
  | { kind: "teeEnd"; id: string; node: string };
export interface TraceLine {
  id: string;
  sys: string;
  label: string;
  service: string | null;
  elems: TraceElem[];
  segments: { id: string; members: string[]; pipes: { id: string; src: string; tgt: string }[]; /** drawn pipes to an open end */ open?: { id: string; page: number; path: Pt[][] }[] }[];
}
export interface TraceInstrument {
  id: string;
  sensing: { kind: "nozzle" | "segment"; id: string } | null;
  ml: string;
  mlVia?: string; // drawn signal line (model.signal_lines) carrying it
  tap?: { page: number; at: [number, number] }; // where its drawn line meets the pipe (vector layer)
  acts: { as: string; ca: string; sl: string; valve: string; number: string; via?: string }[];
  sigs: { id: string; target: string; via?: string; inferred?: boolean }[]; // instrument → instrument SignalLineFunctions (inferred: from the loop number, not drawn)
  category: boolean;
  functions: boolean;
  number: boolean;
}
export interface DexpiTrace {
  equipment: { id: string; cls: string }[];
  lines: TraceLine[];
  nozzles: { id: string; node: string; eq: string; instrument: boolean }[];
  instruments: TraceInstrument[];
}

// ---------- symbol library ----------
interface Lib {
  license: string;
  class_symbol: Record<string, string>;
  studio: { class_symbol: Record<string, string>; aliases: Record<string, string>; dexpi_class: Record<string, string> };
  dexpi_class_symbols: Record<string, { symbol: string; quality: string }[]>;
  symbols: Record<string, { bbox: [number, number, number, number]; source: string; xml: string }>;
}
let LIB: Lib | null = null;
export { lib as symbolLibrary };
function lib(): Lib {
  if (LIB) return LIB;
  LIB = JSON.parse(fs.readFileSync(path.join(ROOT, "reference", "dexpi_symbols_2.0.1.json"), "utf8")) as Lib;
  const olive = "<AggregatedDataValue type=\"Core/Diagram.Stroke\"><Data property=\"Color\">" + color([128, 128, 0]) + "</Data><Data property=\"DashStyle\"><DataReference data=\"Core/Diagram.DashStyle.Solid\"/></Data><Data property=\"Width\"><Double>0.25</Double></Data></AggregatedDataValue>";
  const poly = (pts: [number, number][]) => `<Object type="Core/Diagram.PolyLine"><Data property="Points">${pts.map(([x, y]) => point(x, y)).join("")}</Data><Data property="Stroke">${olive}</Data></Object>`;
  const own = (name: string, prims: string[], bbox: [number, number, number, number]) => {
    LIB!.symbols[name] = {
      bbox,
      source: "pid-to-dexpi (own)",
      xml: `<Object type="Core/Diagram.Shape"><Data property="Name"><String>${name}</String></Data><Components property="Primitives">${prims.join("")}</Components><Data property="SymbolRegistrationNumber"><String>PID-TO-DEXPI:${name}</String></Data></Object>`,
    };
  };
  // ISO 10628 generic valve (bow tie) and a generic in-line item (rectangle)
  own("PID_GENERIC_VALVE_SHAPE", [poly([[-5, -2.5], [5, 2.5], [5, -2.5], [-5, 2.5], [-5, -2.5]])], [-5, -2.5, 5, 2.5]);
  own("PID_GENERIC_INLINE_SHAPE", [poly([[-4, -2], [4, -2], [4, 2], [-4, 2], [-4, -2]])], [-4, -2, 4, 2]);
  // a class that covers many kinds gets a neutral shape
  Object.assign(LIB.class_symbol, { Crusher: "STUDIO_GRINDER_SHAPE", MechanicalSeparator: "GENERIC_EQUIPMENT_SHAPE" });
  for (const [cls, symbol, quality] of FIT) {
    const key = Object.keys(LIB.dexpi_class_symbols).find((k) => k.endsWith(`.${cls}`))!;
    const list = LIB.dexpi_class_symbols[key], at = list.findIndex((x) => x.symbol === symbol);
    if (at < 0) throw new Error(`${symbol} is not listed under ${cls}`);
    if (quality) list[at].quality = quality;
    else list.splice(at, 1);
  }
  for (const [id, s] of Object.entries(OWN_SYMBOLS)) {
    LIB.symbols[id] = { bbox: s.bbox, source: "pid-to-dexpi (own)", xml: s.xml };
    for (const [cls, quality] of s.classes) {
      const key = Object.keys(LIB.dexpi_class_symbols).find((k) => k.endsWith(`.${cls}`)) ?? `Plant.${cls}`;
      (LIB.dexpi_class_symbols[key] ??= []).push({ symbol: id, quality });
    }
  }
  for (const [id, s] of Object.entries(REDRAWN)) LIB.symbols[id] = { bbox: s.bbox, source: "pid-to-dexpi (own)", xml: s.xml };
  return LIB;
}

/** The symbol for a class; `type` is what was read, and tells kinds apart that share a class. */
export function chooseSymbol(cls: string, fallback: "equipment" | "valve" | "inline", type?: string | null, description?: string | null): string {
  const L = lib();
  const byType = symbolForType(fallback, cls, type, description);
  if (byType) return byType;
  if (L.class_symbol[cls]) return L.class_symbol[cls];
  const sc0 = L.studio.dexpi_class[cls];
  const sc = sc0 ? (L.studio.aliases[sc0] ?? sc0) : null;
  if (sc && L.studio.class_symbol[sc]) return L.studio.class_symbol[sc];
  for (const [key, list] of Object.entries(L.dexpi_class_symbols)) {
    if (!key.endsWith(`.${cls}`)) continue;
    const best = list.find((x) => x.quality === "exact" || x.quality === "generiek");
    if (best && L.symbols[best.symbol]) return best.symbol;
  }
  return fallback === "equipment" ? L.class_symbol["*"] : fallback === "valve" ? "PID_GENERIC_VALVE_SHAPE" : "PID_GENERIC_INLINE_SHAPE";
}

// ---------- intermediate drawing (serialised to DEXPI XML and to SVG) ----------
type Pt = [number, number];
type RGB = [number, number, number];
interface Stroke { c: RGB; w: number; dash?: "Solid" | "Dash" }
type Frag = { attr: string; obj: string } | { lit: string };
type El =
  | { t: "use"; shape: string; p: Pt; rot: number; sx: number; sy: number }
  | { t: "text"; p: Pt; s: string; size: number; align: string; color: RGB; tpl?: Frag[] }
  | { t: "conn"; src: string; tgt: string; inner: Pt[]; stroke: Stroke }
  | { t: "poly"; pts: Pt[]; stroke: Stroke };
interface NP { id: string; kind: "piping" | "instr"; p: Pt; node?: string }
interface G { type: string; represents?: string; groups?: G[]; nodes?: NP[]; els?: El[] }

const C_LINE: RGB = [40, 40, 40], C_INSTR: RGB = [0, 128, 0], C_SIG: RGB = [0, 0, 200], C_TXT: RGB = [0, 0, 0];
const GAP = 0.05;
/** symbols where a pipe stops and picks up again at a label elsewhere on the page (a jump) */
const JUMP = new Set(["vent_drain_end", "valve_reference_arrow", "continuation_connector"]);
/** a knee over a tenth of the sheet with under 30 % of it on a drawn line is not drawn (vector pages) */
const KNEE_MAX = 0.1, KNEE_ON = 0.3;
/** a tee lies on a drawn line when it is this close to it, mm */
const CUT_NEAR = 0.5;
/** length of a polyline */
const plen = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
/** a measuring line we make up ourselves over a fiftieth of the sheet with under 20 % of it on a drawn line is not drawn (vector pages) */
const ML_MAX = 0.02, ML_ON = 0.2;

const rg = (represents: string | undefined, groups: G[] = [], nodes: NP[] = []): G => ({ type: "Core/Diagram.RepresentationGroup", represents, groups, nodes });
const stat = (...els: El[]): G => ({ type: "Core/Diagram.Static", els });
const label = (kind: string, ...els: El[]): G => ({ type: `Plant/Diagram.${kind}`, els });
const text = (p: Pt, s: string, size: number, align = "CenterCenter", tpl?: Frag[], c: RGB = C_TXT): El => ({ t: "text", p, s, size, align, color: c, tpl });

const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const mid = (r: BBox): Pt => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
function edgeToward(r: BBox, p: Pt | null): Pt {
  const [cx, cy] = mid(r);
  if (!p) return [cx, r[3]];
  const dx = p[0] - cx, dy = p[1] - cy;
  const hw = Math.max((r[2] - r[0]) / 2, 0.5), hh = Math.max((r[3] - r[1]) / 2, 0.5);
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return [cx, r[3]];
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return [cx + dx * t, cy + dy * t];
}
/** One bend: along the longer direction first. */
function knee(a: Pt, b: Pt): Pt[] {
  if (Math.abs(a[0] - b[0]) < GAP || Math.abs(a[1] - b[1]) < GAP) return [];
  return Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [[b[0], a[1]]] : [[a[0], b[1]]];
}
/** where two polylines from (about) the same start part: the last point of `a`, walking from its start, still on `b` */
function parting(a: Pt[], b: Pt[], tol = 3): Pt | null {
  const off = (p: Pt) => {
    let best = Infinity;
    for (let k = 0; k + 1 < b.length; k++) {
      const [u, v] = [b[k], b[k + 1]];
      const dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2));
      best = Math.min(best, Math.hypot(p[0] - u[0] - t * dx, p[1] - u[1] - t * dy));
    }
    return best;
  };
  let last: Pt | null = null;
  for (let k = 0; k + 1 < a.length; k++) {
    const [u, v] = [a[k], a[k + 1]];
    const n = Math.max(1, Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) / 2));
    for (let i = 0; i <= n; i++) {
      const p: Pt = [u[0] + ((v[0] - u[0]) * i) / n, u[1] + ((v[1] - u[1]) * i) / n];
      if (off(p) > tol) return last;
      last = p;
    }
  }
  return null; // a lies wholly on b: no parting
}
const inBox = (p: Pt, b: BBox) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];

function nearestOnPath(pts: Pt[], c: Pt): Pt {
  if (pts.length === 1) return pts[0];
  let best: Pt = pts[0], bd = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [A, B] = [pts[k], pts[k + 1]];
    const L2 = (B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2;
    const t = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((c[0] - A[0]) * (B[0] - A[0]) + (c[1] - A[1]) * (B[1] - A[1])) / L2));
    const p: Pt = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
    const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
    if (d < bd) [best, bd] = [p, d];
  }
  return best;
}

export function buildDiagram(model: DrawingModel, trace: DexpiTrace, routers?: Map<number, PageRouter>) {
  const L = lib();
  const notes: string[] = [];
  const MM = 25.4 / (model.dpi || 200);
  const pageOff = new Map<number, number>();
  let y = 0, W = 0;
  for (const p of [...model.pages].sort((a, b) => a.n - b.n)) {
    pageOff.set(p.n, y);
    y += p.px[1] * MM + 10;
    W = Math.max(W, p.px[0] * MM);
  }
  const H = Math.max(y - 10, 10);
  const items = new Map(model.items.map((i) => [i.id, i]));
  const rect = (it: Item | undefined): BBox | null => {
    if (!it) return null;
    const o = pageOff.get(it.page) ?? 0;
    return [it.bbox[0] * MM, it.bbox[1] * MM + o, it.bbox[2] * MM, it.bbox[3] * MM + o];
  };
  const toMM = (page: number, q: [number, number]): Pt => [q[0] * MM, q[1] * MM + (pageOff.get(page) ?? 0)];
  const pageOfMM = (q: Pt) => [...pageOff].filter(([, o]) => q[1] >= o - 1).sort((x, y) => y[1] - x[1])[0]?.[0];
  const toPx = (q: Pt): { page: number; p: Pt } | null => {
    const page = pageOfMM(q);
    return page === undefined ? null : { page, p: [q[0] / MM, (q[1] - pageOff.get(page)!) / MM] };
  };
  // exact routes from the PDF's vector geometry (vector layer), keyed by the two items they join
  // (more than one when several pipes are drawn between them: each run takes the next)
  const routes = new Map<string, NonNullable<DrawingModel["pipe_routes"]>>();
  for (const r of model.pipe_routes ?? []) routes.set([r.a, r.b].sort().join("|"), [...(routes.get([r.a, r.b].sort().join("|")) ?? []), r]);
  const nodeItem = new Map<string, string>();
  for (const l of trace.lines)
    for (const e of l.elems) {
      if (e.kind === "comp") { nodeItem.set(e.n1, e.id); nodeItem.set(e.n2, e.id); }
      else if (e.kind === "nozzle") nodeItem.set(e.node, e.eq);
      else if (e.kind === "opc") nodeItem.set(e.node, e.id);
    }
  const routeInner = (src: string, tgt: string): Pt[] | null => {
    const a = nodeItem.get(src), b = nodeItem.get(tgt);
    if (!a || !b || a === b) return null;
    const rs = routes.get([a, b].sort().join("|"));
    const r = rs && rs.length > 1 ? rs.shift() : rs?.[0];
    if (!r) return null;
    const pts = (r.a === a ? r.pts : [...r.pts].reverse()).map((q) => toMM(r.page, q));
    return pts.length >= 2 ? pts : null;
  };
  // drawn signal lines: each is drawn once, by the first conveying function it carries
  const sigLines = new Map((model.signal_lines ?? []).map((l) => [l.id, l]));
  const sigDrawn = new Set<string>();
  const sigEls = (via: string | undefined): El[] | null => {
    const sl = via ? sigLines.get(via) : undefined;
    if (!sl) return null;
    if (sigDrawn.has(sl.id)) return [];
    sigDrawn.add(sl.id);
    const st: Stroke = { c: C_SIG, w: 0.18, dash: sl.type === "electrical" || sl.type === "software" ? "Dash" : "Solid" };
    return sl.path.filter((pl) => pl.length >= 2).map((pl) => ({ t: "poly" as const, pts: pl.map((q) => toMM(sl.page, q)), stroke: st }));
  };
  let routed = 0, pipesDrawn = 0, partlyRouted = 0, sigRouted = 0, jumps = 0, longKnees = 0, longMl = 0;
  const kneeWhy = new Map<string, number>();
  const usedShapes = new Set<string>();
  const use = (shape: string, p: Pt, rot = 0, sx = 1, sy = sx): El => (usedShapes.add(shape), { t: "use", shape, p, rot: ((rot % 360) + 360) % 360, sx, sy });
  const fit = (shape: string, r: BBox, rot = 0): El => {
    const [x0, y0, x1, y1] = L.symbols[shape].bbox;
    const w = r[2] - r[0], h = r[3] - r[1], quarter = rot % 180 !== 0;
    const sx = Math.max(Math.min((quarter ? h : w) / Math.max(x1 - x0, 1e-3), 8), 0.05);
    const sy = Math.max(Math.min((quarter ? w : h) / Math.max(y1 - y0, 1e-3), 8), 0.05);
    const c = mid(r), mx = (sx * (x0 + x1)) / 2, my = (sy * (y0 + y1)) / 2;
    const cos = Math.round(Math.cos((rot * Math.PI) / 180)), sin = Math.round(Math.sin((rot * Math.PI) / 180));
    return use(shape, [c[0] - (mx * cos - my * sin), c[1] - (mx * sin + my * cos)], rot, sx, sy);
  };
  /** Which way a pump or fan delivers, as a turn of its symbol: from the sides its pipes join it; 0 where those do not agree. */
  const delivery = (it: Item): number => {
    const c = [(it.bbox[0] + it.bbox[2]) / 2, (it.bbox[1] + it.bbox[3]) / 2], half = [(it.bbox[2] - it.bbox[0]) / 2, (it.bbox[3] - it.bbox[1]) / 2];
    const side = (end: "from" | "to"): number | null => {
      const turns = new Set<number>();
      for (const l of model.lines.filter((l) => l[end].ref === it.id)) {
        const next = end === "from" ? l.components[0] ?? l.to.ref : l.components[l.components.length - 1] ?? l.from.ref;
        const joining = (model.pipe_routes ?? []).filter((r) => r.pts.length && ((r.a === it.id && r.b === next) || (r.b === it.id && r.a === next)));
        const near = next ? items.get(next) : undefined;
        if (!joining.length && near && near.page === it.page) {
          // no drawn pipe found: the part next to it, when that is close by and plainly to one side
          const du = (near.bbox[0] + near.bbox[2]) / 2 - c[0], dv = (near.bbox[1] + near.bbox[3]) / 2 - c[1];
          const [far, less] = [Math.max(Math.abs(du), Math.abs(dv)), Math.min(Math.abs(du), Math.abs(dv))], size = Math.min(...half);
          if (far > size && far < 8 * size && far > 2 * less) turns.add(Math.abs(du) > Math.abs(dv) ? (du > 0 ? 0 : 180) : dv > 0 ? 90 : 270);
        }
        for (const r of joining) {
          const p = r.a === it.id ? r.pts[0] : r.pts[r.pts.length - 1];
          const u = (p[0] - c[0]) / half[0], v = (p[1] - c[1]) / half[1];
          if (Math.max(Math.abs(u), Math.abs(v)) < 0.6 || Math.abs(Math.abs(u) - Math.abs(v)) < 0.3) continue; // inside the symbol, or at a corner
          turns.add(Math.abs(u) > Math.abs(v) ? (u > 0 ? 0 : 180) : v > 0 ? 90 : 270);
        }
      }
      return turns.size === 1 ? [...turns][0] : null;
    };
    const out = side("from"), suction = side("to");
    if (out === null && suction === null) return 0;
    if (suction === null) return out! % 180 === 0 ? out! : 0;
    const away = (suction + 180) % 360;
    if (out === null) return away % 180 === 0 ? away : 0;
    if (out === suction) return 0;
    // sucks from one side and delivers up or down: a centrifugal pump is drawn along its suction
    return out === away || out % 180 === 0 ? out : away;
  };

  /** a pipe along the drawn lines of the PDF where no single net joins its ends (page router, vector pages) */
  const routeEnd = (node: string, pos: Pt): { page: number; end: RouteEnd } | null => {
    const id = nodeItem.get(node);
    const it = id ? items.get(id) : undefined;
    if (it) return { page: it.page, end: { box: it.bbox } };
    const t = toPx(pos);
    return t ? { page: t.page, end: { p: t.p } } : null;
  };
  const drawnRoute = (src: string, tgt: string, a: Pt, b: Pt): Pt[] | null => {
    if (!routers?.size) return null;
    const ea = routeEnd(src, a), eb = routeEnd(tgt, b);
    if (!ea || !eb || ea.page !== eb.page) return null;
    const rt = routers.get(ea.page);
    const pts = rt?.route(ea.end, eb.end);
    if (!pts && rt) kneeWhy.set(rt.why, (kneeWhy.get(rt.why) ?? 0) + 1);
    if (pts && rt?.why === "partial") partlyRouted++;
    return pts && pts.length >= 1 ? pts.map((q) => toMM(ea.page, q)) : null;
  };

  /**
   * A pipe that ends at a tee: the drawn line between the symbols on either side of the tee, cut
   * where the tee sits. Only when that line passes both ends of the pipe.
   */
  const wholeRoutes = new Map<string, Pt[] | null>();
  const cutRoute = (l: TraceLine, src: string, tgt: string, a: Pt, b: Pt): Pt[] | null => {
    const at = (n: string) => l.elems.findIndex((e) => (e.kind === "tee" ? e.nodes.includes(n) : e.kind === "comp" ? e.n1 === n || e.n2 === n : e.node === n));
    let i = at(src), j = at(tgt);
    if (i < 0 || j < 0 || i >= j || (l.elems[i].kind !== "tee" && l.elems[j].kind !== "tee")) return null;
    while (i >= 0 && l.elems[i].kind === "tee") i--;
    while (j < l.elems.length && l.elems[j].kind === "tee") j++;
    // a symbol, or the point where the run ends on another run
    const stop = (e: TraceElem | undefined): { id: string; page: number; end: RouteEnd } | null => {
      const it = e && elemItem(e);
      if (it) return { id: it.id, page: it.page, end: { box: it.bbox } };
      const pos = e?.kind === "teeEnd" ? nodePos.get(e.node) : undefined;
      const t = pos && toPx(pos);
      return t ? { id: `${l.id}@${Math.round(t.p[0])},${Math.round(t.p[1])}`, page: t.page, end: { p: t.p } } : null;
    };
    const A = stop(l.elems[i]), B = stop(l.elems[j]);
    if (!A || !B || A.page !== B.page || A.id === B.id) return null;
    const key = `${A.id}|${B.id}`;
    if (!wholeRoutes.has(key)) {
      const rs = routes.get([A.id, B.id].sort().join("|"));
      const pts = rs?.length === 1 ? (rs[0].a === A.id ? rs[0].pts : [...rs[0].pts].reverse()) : routers?.get(A.page)?.route(A.end, B.end);
      const partial = !rs?.length && routers?.get(A.page)?.why === "partial";
      wholeRoutes.set(key, pts && pts.length >= 2 && !partial ? pts.map((q) => toMM(A.page, q)) : null);
    }
    const way = wholeRoutes.get(key);
    if (!way) return null;
    // distance along the way of the point on it nearest to q; a symbol's own end may lie off it
    const along = (q: Pt, free: boolean, side: number): number | null => {
      if (free) return side;
      let s = 0, best = Infinity, d = 0;
      for (let k = 1; k < way.length; k++) {
        const m = nearestOnPath([way[k - 1], way[k]], q), h = Math.hypot(m[0] - q[0], m[1] - q[1]);
        if (h < best) [best, d] = [h, s + Math.hypot(m[0] - way[k - 1][0], m[1] - way[k - 1][1])];
        s += Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
      }
      return best <= CUT_NEAR ? d : null;
    };
    const s0 = along(a, l.elems[at(src)].kind !== "tee", 0), s1 = along(b, l.elems[at(tgt)].kind !== "tee", plen(way));
    if (s0 == null || s1 == null || s0 >= s1) return null;
    const inner: Pt[] = [];
    let s = 0;
    way.forEach((q, k) => {
      if (k) s += Math.hypot(q[0] - way[k - 1][0], q[1] - way[k - 1][1]);
      if (s >= s0 && s <= s1) inner.push(q);
    });
    return inner;
  };

  // ---- 1. centres of the elements of every run
  const centre = new Map<TraceElem, Pt | null>();
  const elemCentre = (e: TraceElem): Pt | null => {
    if (e.kind === "nozzle") { const r = rect(items.get(e.eq)); return r ? mid(r) : null; }
    if (e.kind === "opc" || e.kind === "comp") { const r = rect(items.get(e.id)); return r ? mid(r) : null; }
    return null;
  };
  for (const l of trace.lines) for (const e of l.elems) centre.set(e, elemCentre(e));
  const known = (l: TraceLine, k: number, step: number) => {
    for (let j = k + step; j >= 0 && j < l.elems.length; j += step) {
      const c = centre.get(l.elems[j]);
      if (c) return c;
    }
    return null;
  };

  // ---- 2. tees: where the branch meets the parent run
  const teePos = new Map<string, Pt>();
  let teesDrawn = 0;
  const knownElem = (l: TraceLine, k: number, step: number): TraceElem | null => {
    for (let j = k + step; j >= 0 && j < l.elems.length; j += step) if (centre.get(l.elems[j])) return l.elems[j];
    return null;
  };
  const elemItem = (e: TraceElem): Item | undefined => (e.kind === "nozzle" ? items.get(e.eq) : e.kind === "opc" || e.kind === "comp" ? items.get(e.id) : undefined);
  for (const l of trace.lines)
    l.elems.forEach((e, k) => {
      if (e.kind !== "tee") return;
      // the junction is known from the drawn lines (a pipe added from the vector layer)
      if (e.at) {
        teePos.set(e.id, toMM(e.at.page, e.at.p));
        teesDrawn++;
        return;
      }
      const A = known(l, k, -1), B = known(l, k, 1);
      let C: Pt | null = null;
      for (const b of trace.lines) {
        const j = b.elems.findIndex((x) => x.kind === "teeEnd" && x.id === e.id);
        if (j >= 0) C = known(b, j, j === 0 ? 1 : -1);
      }
      // on the drawing: the drawn run between the two neighbours, and where the drawn branch meets it
      const ea = knownElem(l, k, -1), eb = knownElem(l, k, 1);
      let ec: TraceElem | null = null;
      for (const b of trace.lines) {
        const j = b.elems.findIndex((x) => x.kind === "teeEnd" && x.id === e.id);
        if (j >= 0) ec = knownElem(b, j, j === 0 ? 1 : -1);
      }
      const ia = ea && elemItem(ea), ib = eb && elemItem(eb), ic = ec && elemItem(ec);
      const R = ia && routers?.get(ia.page);
      if (R && ia && ib && ic && ib.page === ia.page && ic.page === ia.page) {
        const run = R.route({ box: ia.bbox }, { box: ib.bbox });
        const m = run && R.meet({ box: ic.bbox }, run);
        if (m) {
          teePos.set(e.id, toMM(ia.page, m));
          teesDrawn++;
          return;
        }
        // no drawn run between the neighbours: follow the branch to each of them; the tee is where the two routes part
        const toA = R.route({ box: ic.bbox }, { box: ia.bbox }), toB = R.route({ box: ic.bbox }, { box: ib.bbox });
        const fork = toA && toB && parting(toA, toB);
        if (fork && !inBox(fork, ic.bbox)) {
          teePos.set(e.id, toMM(ia.page, fork));
          teesDrawn++;
          return;
        }
      }
      const path = A && B ? [A, ...knee(A, B), B] : A ? [A] : B ? [B] : null;
      let p = path ? (C ? nearestOnPath(path, C) : path.length > 1 ? nearestOnPath(path, [(path[0][0] + path.at(-1)![0]) / 2, (path[0][1] + path.at(-1)![1]) / 2]) : path[0]) : C;
      // the tee ends a run (one neighbour on it): it lies on the drawn route from the branch to that neighbour
      const one = ia && !ib ? ia : ib && !ia ? ib : null;
      const R1 = one && routers?.get(one.page);
      if (p && one && ic && R1 && ic.page === one.page) {
        const rr = R1.route({ box: ic.bbox }, { box: one.bbox });
        // a route that is part guess may stop well short of the neighbour, at another line's end: no tee there
        const short = (q: Pt) => Math.hypot(Math.max(one.bbox[0] - q[0], 0, q[0] - one.bbox[2]), Math.max(one.bbox[1] - q[1], 0, q[1] - one.bbox[3]));
        const arrives = rr && (R1.why !== "partial" || rr.some((q) => short(q) <= 0.01 * (W / MM)));
        const g = toPx(p);
        if (rr && arrives && rr.length >= 2 && g && g.page === one.page) {
          p = toMM(one.page, nearestOnPath(rr, g.p));
          teesDrawn++;
        }
      }
      if (p) teePos.set(e.id, p);
      else notes.push(`${e.id}: no position known for this tee; drawn at the origin.`);
    });
  for (const l of trace.lines) for (const e of l.elems) if ((e.kind === "tee" || e.kind === "teeEnd") && teePos.has(e.id)) centre.set(e, teePos.get(e.id)!);

  // ---- 3. piping node positions
  /**
   * Where the drawn pipe runs through a symbol: along x or y, and on which line. The read box of a valve
   * holds its actuator too, so its middle is not on the pipe. Null where the two sides do not agree.
   */
  const seatOn = (l: TraceLine, k: number, id: string): { horizontal: boolean; at: number } | null => {
    const it = items.get(id)!;
    const R = routers?.get(it.page);
    const found: { horizontal: boolean; at: number }[] = [];
    for (const step of [-1, 1]) {
      const nb = knownElem(l, k, step);
      if (!nb) continue;
      const other = elemItem(nb);
      const rs = other && routes.get([id, other.id].sort().join("|"));
      const pt = other ? null : toPx(centre.get(nb)!);
      if ((other ?? pt)?.page !== it.page || other?.id === id) continue;
      let pts = rs?.length === 1 ? (rs[0].a === id ? rs[0].pts : [...rs[0].pts].reverse()) : null;
      if (!pts && R) {
        pts = R.route({ box: it.bbox }, other ? { box: other.bbox } : { p: pt!.p });
        if (R.why === "partial") pts = null;
      }
      if (!pts || pts.length < 2) continue;
      const [p, q] = pts;
      const dx = Math.abs(q[0] - p[0]), dy = Math.abs(q[1] - p[1]);
      const horizontal = dx > dy, b = it.bbox;
      const at = horizontal ? p[1] : p[0];
      // a line along the edge of the box passes the symbol, it does not run through its body
      const [lo, hi] = horizontal ? [b[1], b[3]] : [b[0], b[2]];
      const edge = 0.2 * Math.min(b[2] - b[0], b[3] - b[1]);
      if (Math.min(dx, dy) > 0.1 * Math.max(dx, dy) || at < lo + edge || at > hi - edge) continue;
      found.push({ horizontal, at });
    }
    if (!found.length) return null;
    const [f, g] = found, size = Math.max(it.bbox[2] - it.bbox[0], it.bbox[3] - it.bbox[1]);
    if (g && (g.horizontal !== f.horizontal || Math.abs(g.at - f.at) > 0.1 * size)) return null;
    const mm = toMM(it.page, f.horizontal ? [it.bbox[0], f.at] : [f.at, it.bbox[1]]);
    return { horizontal: f.horizontal, at: f.horizontal ? mm[1] : mm[0] };
  };
  /** what stands on a component's body: turn from upright, distance it reaches from the pipe (mm) */
  const standing = new Map<string, { turn: number; reach: number }>();
  /** the actuator of a valve, on the side where the drawing has it */
  const actuatorOn = (id: string, vertical: boolean) => {
    const s = standing.get(id);
    const turn = s?.turn ?? (vertical ? 270 : 0);
    return { turn, scale: s ? Math.max(0.3, Math.min(0.8, s.reach / 9)) : 0.35 };
  };
  const nodePos = new Map<string, Pt>();
  const compDir = new Map<string, Pt>(); // unit vector along the run
  const stubs = new Set(model.lines.filter((l) => l.stub).map((l) => l.id));
  const stubTees = new Set(trace.lines.filter((l) => stubs.has(l.id)).flatMap((l) => l.elems.flatMap((e) => (e.kind === "teeEnd" ? [e.id] : []))));
  for (const l of trace.lines)
    l.elems.forEach((e, k) => {
      const c = centre.get(e) ?? [0, 0];
      if (e.kind === "nozzle") {
        // a valve on a short branch does not move the nozzle of the pipe: aim past its tee
        const step = k === 0 ? 1 : -1;
        let past = k;
        while (stubTees.has((l.elems[past + step] as { id?: string } | undefined)?.id ?? "") && l.elems[past + step].kind === "tee") past += step;
        const nb = known(l, past, step) ?? known(l, k, step);
        // where the pipe was followed to on the drawing, else the side toward the neighbour
        const next = l.elems[k === 0 ? 1 : k - 1];
        const way = next?.kind === "comp" ? model.lines.find((x) => x.id === l.id)?.drawn?.find((x) => x.a === next.id && x.b === e.eq) : undefined;
        nodePos.set(e.node, way ? toMM(way.page, way.pts[way.pts.length - 1]) : edgeToward(rect(items.get(e.eq))!, nb));
      } else if (e.kind === "opc" || e.kind === "teeEnd") {
        nodePos.set(e.node, c);
      } else if (e.kind === "tee") {
        for (const n of e.nodes) nodePos.set(n, c);
      } else {
        const seat = seatOn(l, k, e.id);
        const prev = known(l, k, -1) ?? c, next = known(l, k, 1) ?? c;
        const dx = next[0] - prev[0], dy = next[1] - prev[1];
        let u: Pt = Math.abs(dx) >= Math.abs(dy) ? [1, 0] : [0, 1];
        if ((u[0] && dx < 0) || (u[1] && dy < 0)) u = [-u[0], -u[1]];
        const r = rect(items.get(e.id))!;
        // alone on its run: along the longer side of the drawn symbol
        if (!dx && !dy && r[3] - r[1] > r[2] - r[0]) u = [0, 1];
        let size = Math.max(r[2] - r[0], r[3] - r[1]);
        let c0 = c;
        if (seat) {
          const h = seat.horizontal;
          if (h !== (u[0] !== 0)) u = h ? [(dx || 1) < 0 ? -1 : 1, 0] : [0, (dy || 1) < 0 ? -1 : 1];
          c0 = h ? [c[0], seat.at] : [seat.at, c[1]];
          size = h ? r[2] - r[0] : r[3] - r[1];
          // the rest of the drawn symbol (actuator, handwheel) stands on the side where the box goes on
          const over = (h ? c[1] : c[0]) - seat.at, across = h ? r[3] - r[1] : r[2] - r[0];
          if (Math.abs(over) > 0.12 * across) standing.set(e.id, { turn: h ? (over < 0 ? 0 : 180) : over > 0 ? 90 : 270, reach: Math.abs(over) + across / 2 });
        }
        const len = Math.max(2.5, Math.min(8, size));
        nodePos.set(e.n1, [c0[0] - (u[0] * len) / 2, c0[1] - (u[1] * len) / 2]);
        nodePos.set(e.n2, [c0[0] + (u[0] * len) / 2, c0[1] + (u[1] * len) / 2]);
        compDir.set(e.id, u);
      }
    });
  const placed = new Set<string>();
  const driven = new Set(trace.instruments.flatMap((i) => i.acts.map((a) => a.valve)));
  const pnp = (node: string): G[] => {
    if (placed.has(node) || !nodePos.has(node)) return [];
    placed.add(node);
    return [rg(node, [], [{ id: `${node}.pos`, kind: "piping", p: nodePos.get(node)!, node }])];
  };

  // ---- 4. instruments: sensing points (needed by segments and nozzles)
  const segPath = new Map<string, Pt[][]>();
  for (const l of trace.lines)
    for (const s of l.segments)
      segPath.set(s.id, s.pipes.filter((p) => nodePos.has(p.src) && nodePos.has(p.tgt)).map((p) => { const a = nodePos.get(p.src)!, b = nodePos.get(p.tgt)!; return [a, ...knee(a, b), b]; }));
  // the legs at each jump arrow: the drawn one runs into it, the jump goes on from it to a label far off
  const jumpOf = (n: string) => { const id = nodeItem.get(n); return id && JUMP.has(items.get(id)?.type ?? "") ? id : null; };
  const legLen = (p: { src: string; tgt: string }) => { const a = nodePos.get(p.src), b = nodePos.get(p.tgt); return a && b ? Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) : null; };
  const jumpLegs = new Map<string, number[]>();
  for (const l of trace.lines)
    for (const s of l.segments)
      for (const p of s.pipes) {
        const d = legLen(p);
        if (d == null) continue;
        for (const id of new Set([jumpOf(p.src), jumpOf(p.tgt)])) if (id) jumpLegs.set(id, [...(jumpLegs.get(id) ?? []), d]);
      }
  /** the jump itself: a long leg (a tenth of the sheet), clearly longer than the other leg at its arrow
   * (a lone leg may be drawn all the way) */
  const isJump = (p: { src: string; tgt: string }) => {
    const d = legLen(p);
    return d != null && d >= 0.1 * W && [p.src, p.tgt].some((n) => { const id = jumpOf(n); return !!id && (jumpLegs.get(id) ?? []).some((o) => o < 0.5 * d); });
  };
  const segSensing = new Map<string, NP[]>();
  const nozzleSensing = new Map<string, NP>();
  const sensePos = new Map<string, { id: string; p: Pt }>();
  for (const ins of trace.instruments) {
    const r = rect(items.get(ins.id));
    if (!r || !ins.sensing) continue;
    // the drawn tap point when the vector layer found one, else the bubble: nearest point on the pipe
    const c = ins.tap ? toMM(ins.tap.page, ins.tap.at) : mid(r);
    if (ins.sensing.kind === "segment") {
      const paths = segPath.get(ins.sensing.id) ?? [];
      if (!paths.length) continue;
      let best: Pt | null = null, bd = Infinity;
      for (const p of paths) { const q = nearestOnPath(p, c); const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < bd) [best, bd] = [q, d]; }
      const np: NP = { id: `${ins.id}.spos`, kind: "instr", p: best! };
      segSensing.set(ins.sensing.id, [...(segSensing.get(ins.sensing.id) ?? []), np]);
      sensePos.set(ins.id, { id: np.id, p: np.p });
    } else {
      const nz = trace.nozzles.find((n) => n.id === ins.sensing!.id);
      const er = nz ? rect(items.get(nz.eq)) : null;
      if (!nz || !er) continue;
      const p = nodePos.get(nz.node) ?? edgeToward(er, c);
      nodePos.set(nz.node, p);
      const np: NP = { id: `${nz.id}.ipos`, kind: "instr", p };
      nozzleSensing.set(nz.id, np);
      sensePos.set(ins.id, { id: np.id, p });
    }
  }

  // ---- 5. equipment
  const groups: G[] = [];
  for (const it of model.items.filter((i) => i.category === "equipment")) {
    const r = rect(it)!;
    const cls = trace.equipment.find((e) => e.id === it.id)?.cls ?? "*";
    const shape = chooseSymbol(cls, "equipment", it.type);
    const g: G[] = [
      stat(fit(shape, r, DIRECTED.has(shape) ? delivery(it) : 0)),
      // untagged equipment: show what it is (the TagName attribute holds an internal id)
      label("EquipmentTagNameLabel", it.tag ? text([mid(r)[0], r[1] - 0.8], it.tag, 2.0, "CenterBottom", [{ attr: "TagName", obj: it.id }]) : text([mid(r)[0], r[1] - 0.8], short(it.description ?? it.type, 22), 1.6, "CenterBottom")),
    ];
    for (const nz of trace.nozzles.filter((n) => n.eq === it.id)) {
      if (!nodePos.has(nz.node)) nodePos.set(nz.node, [mid(r)[0], r[3]]);
      const s = nozzleSensing.get(nz.id);
      g.push(rg(nz.id, pnp(nz.node), s ? [s] : []));
    }
    groups.push(rg(it.id, g));
  }

  // ---- 6. runs
  for (const l of trace.lines) {
    const byId = new Map(l.elems.map((e) => [e.kind === "teeEnd" ? `end:${e.id}` : e.id, e]));
    const segGroups: G[] = [];
    l.segments.forEach((s, si) => {
      const g: G[] = [];
      for (const m of s.members) {
        const e = byId.get(m);
        if (!e) continue;
        if (e.kind === "comp") {
          const it = items.get(e.id)!;
          const a = nodePos.get(e.n1)!, b = nodePos.get(e.n2)!;
          const c: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          const u = compDir.get(e.id) ?? [1, 0];
          const shape = chooseSymbol(e.cls, it.category === "valve" ? "valve" : "inline", it.type, it.description);
          const [x0, y0, x1, y1] = L.symbols[shape].bbox;
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          let sc = len / Math.max(x1 - x0, 1);
          let rot = (u[0] ? 0 : 90) + (u[0] < 0 || u[1] < 0 ? 180 : 0);
          const actuator = actuatorSymbol(shape, it);
          const act = actuatorOn(e.id, u[1] !== 0);
          if (UPRIGHT.has(shape)) rot = standing.has(e.id) || actuator ? act.turn : rot % 180;
          let at = c;
          if (TERMINAL.has(shape)) {
            // the pipe ends in it: its one connection point goes on the end of the pipe, facing it
            const k = l.elems.indexOf(e);
            const atStart = !known(l, k, -1) && !!known(l, k, 1);
            const alone = !known(l, k, -1) && !known(l, k, 1);
            const top = TOP_FED.has(shape);
            sc = len / Math.max(top ? y1 - y0 : Math.max(x1 - x0, y1 - y0), 1);
            // on no pipe: as gravity has it, a funnel or spray down, a vent up
            const down: Pt = [0, shape === "PID_VENT_SHAPE" ? -1 : 1];
            if (alone) rot = down[1] * 90;
            rot += (atStart ? 180 : 0) - (top ? 90 : 0);
            const r = (rot * Math.PI) / 180, [ex, ey] = top ? [0, y0 * sc] : [x0 * sc, 0];
            const end: Pt = alone ? [c[0], c[1] - (down[1] * len) / 2] : atStart ? b : a;
            at = [end[0] - (ex * Math.cos(r) - ey * Math.sin(r)), end[1] - (ex * Math.sin(r) + ey * Math.cos(r))];
          }
          const sub: G[] = [...pnp(e.n1), ...pnp(e.n2), stat(use(shape, at, rot, sc))];
          // one that an instrument drives is drawn with its actuating system
          if (actuator && !driven.has(e.id)) sub.push(stat(use(actuator, c, act.turn, act.scale)));
          if (it.tag) {
            // clear of a handwheel or bonnet, which stands above the pipe, or right of it
            const up = u[1] ? 90 : 0;
            const top = Math.max(UPRIGHT.has(shape) && rot === up ? -y0 * sc : 0, (actuator || driven.has(e.id)) && act.turn === up ? 9 * act.scale : 0);
            const lp: Pt = u[1] ? [c[0] + Math.max(2.4, top + 0.6), c[1]] : [c[0], c[1] - Math.max(2.6, top + 1)];
            sub.push(label("ValveLabel", text(lp, it.tag, 1.3, u[1] ? "LeftCenter" : "CenterCenter", e.hasNumber ? [{ attr: "PipingComponentNumber", obj: e.id }] : undefined)));
          }
          g.push(rg(e.id, sub));
        } else if (e.kind === "tee") {
          g.push(rg(e.id, e.nodes.flatMap(pnp)));
        } else if (e.kind === "opc") {
          const it = items.get(e.id)!;
          const p = nodePos.get(e.node)!;
          const k = l.elems.indexOf(e);
          const nb = known(l, k, k === 0 ? 1 : -1) ?? [p[0] + 1, p[1]];
          const flow: Pt = e.inlet ? [nb[0] - p[0], nb[1] - p[1]] : [p[0] - nb[0], p[1] - nb[1]];
          const rot = Math.abs(flow[0]) + Math.abs(flow[1]) > GAP ? Math.round((Math.atan2(flow[1], flow[0]) * 180) / Math.PI / 90) * 90 : 0;
          const shape = e.inlet ? "ARROW_FOR_INLET_OF_ESSENTIAL_SUBSTANCES_SHAPE" : "ARROW_FOR_OUTLET_OF_ESSENTIAL_SUBSTANCES_SHAPE";
          let desc = [it.description, it.service].filter(Boolean).join(" — ");
          desc = short(desc, 24);
          // a drain into a funnel is read as a connector: draw the funnel the page shows
          const funnel = !e.inlet && /funnel|tundish/i.test(it.type);
          const sub: G[] = [...pnp(e.node), stat(funnel ? use("PID_DRAIN_FUNNEL_SHAPE", p, rot, 0.56) : use(shape, p, rot, 0.45))];
          if (it.tag) sub.push(label("OffPageConnectorNumberLabel", text([p[0], p[1] - 3.2], it.tag, 1.6, "CenterCenter", [{ attr: "PipeConnectorNumber", obj: e.id }])));
          if (desc) sub.push(label("OffPageConnectorDescriptionLabel", text([p[0], p[1] + 3.4], desc, 1.2)));
          g.push(rg(e.id, sub));
        }
      }
      for (const p of s.pipes) {
        const a = nodePos.get(p.src), b = nodePos.get(p.tgt);
        if (!a || !b) { notes.push(`${p.id}: an end has no position; pipe not drawn.`); continue; }
        pipesDrawn++;
        let exact = routeInner(p.src, p.tgt);
        if (!exact) {
          const direct = drawnRoute(p.src, p.tgt, a, b);
          const page = routeEnd(p.src, a)?.page;
          exact = direct && routers?.get(page!)?.why !== "partial" ? direct : (cutRoute(l, p.src, p.tgt, a, b) ?? direct);
        }
        if (exact) routed++;
        // a pipe out of a jump arrow (it ends in a triangle and goes on at its label elsewhere on the
        // page): the PDF draws no line between the two, so neither does the diagram, only the drawn
        // stretch from the other end up to the label; the connection stays in the model
        else if (routers?.size && isJump(p)) {
          jumps++;
          pipesDrawn--;
          const [far, jmp] = jumpOf(p.src) ? [p.tgt, p.src] : [p.src, p.tgt];
          const ef = routeEnd(far, nodePos.get(far)!), ej = routeEnd(jmp, nodePos.get(jmp)!);
          const st = ef && ej && ef.page === ej.page && !jumpOf(far) ? routers.get(ef.page)?.stub(ef.end, ej.end) : null;
          if (st) g.push(rg(p.id, [stat({ t: "poly", pts: st.map((q) => toMM(ef!.page, q)), stroke: { c: C_LINE, w: 0.35 } })]));
          continue;
        }
        // no drawn line joins the ends: of the two knees take the one more on the drawn lines; a long
        // knee mostly off them would cross the sheet where the PDF has no line, so then only the
        // drawn stretches leaving each end toward the other are drawn
        let inner = exact;
        if (!inner && routers?.size) {
          const ea = routeEnd(p.src, a), eb = routeEnd(p.tgt, b);
          const R = ea && eb && ea.page === eb.page ? routers.get(ea.page) : undefined;
          if (R) {
            const off = pageOff.get(ea!.page) ?? 0;
            const px = (q: Pt): Pt => [q[0] / MM, (q[1] - off) / MM];
            // on a drawn line (a few px; a 1 mm tolerance did worse); thin and dashed lines count too (the model has some runs the
            // drawing shows as signal lines)
            const onAny = (q: Pt[]) => Math.max(R.onDrawn(q), R.signal?.onDrawn(q) ?? 0);
            const ks = [knee(a, b), knee(b, a)].map((k) => ({ k, on: onAny([a, ...k, b].map(px)) })).sort((x, y) => y.on - x.on);
            inner = ks[0].k;
            const on = ks[0].on;
            if ((legLen(p) ?? 0) >= KNEE_MAX * W && on < KNEE_ON) {
              longKnees++;
              pipesDrawn--;
              const parts = [R.stub(ea!.end, eb!.end), R.stub(eb!.end, ea!.end)].filter((x): x is Pt[] => !!x);
              if (parts.length) g.push(rg(p.id, parts.map((st) => stat({ t: "poly", pts: st.map((q) => toMM(ea!.page, q)), stroke: { c: C_LINE, w: 0.35 } }))));
              continue;
            }
          }
        }
        g.push(rg(p.id, [stat({ t: "conn", src: `${p.src}.pos`, tgt: `${p.tgt}.pos`, inner: inner ?? knee(a, b), stroke: { c: C_LINE, w: 0.35 } })]));
      }
      // a pipe that ends in the open: the line as drawn
      for (const o of s.open ?? []) {
        pipesDrawn++;
        routed++;
        g.push(rg(o.id, o.path.filter((pl) => pl.length >= 2).map((pl) => stat({ t: "poly", pts: pl.map((q) => toMM(o.page, q)), stroke: { c: C_LINE, w: 0.35 } }))));
      }
      const groupsOut: G[] = [];
      if (si === 0) {
        const path = segPath.get(s.id)?.[0];
        if (path?.length) {
          const [A, B] = [path[0], path[1] ?? path[0]];
          groupsOut.push(label("PipingNetworkSystemLabel", text([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 0.8], l.label, 1.3, "CenterBottom", [{ attr: "LineNumber", obj: l.sys }])));
        }
      }
      segGroups.push(...groupsOut, rg(s.id, g, segSensing.get(s.id) ?? []));
    });
    groups.push(rg(l.sys, segGroups));
  }

  // ---- 7. instrumentation
  /** a signal between a control panel and another symbol: along the drawn line to the panel's frame, else the shortest way there */
  const panelLine = (a: string, b: string): Pt[] | null => {
    const [ia, ib] = [items.get(a), items.get(b)];
    const R = ia && ib && ia.page === ib.page ? routers?.get(ia.page) : undefined;
    const [fa, fb] = [R?.panels?.get(a), R?.panels?.get(b)];
    if (!ia || !ib || !fa === !fb) return null;
    const f = (fa ?? fb)!.box, o = (fa ? ib : ia).bbox;
    const c: Pt = [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2];
    const e: Pt = [Math.max(f[0], Math.min(f[2], c[0])), Math.max(f[1], Math.min(f[3], c[1]))];
    const near = Math.abs(e[0] - c[0]) + Math.abs(e[1] - c[1]);
    const path = R!.signal?.route({ box: o }, { box: f }) ?? null;
    if (path && path.length >= 2 && plen(path) <= 1.4 * near + 0.03 * (W / MM)) return path;
    const from: Pt = e[1] < o[1] ? [c[0], o[1]] : e[1] > o[3] ? [c[0], o[3]] : [e[0] < c[0] ? o[0] : o[2], c[1]];
    return e[0] === from[0] || e[1] === from[1] ? [from, e] : [from, [from[0], e[1]], e];
  };
  let panelDrawn = 0;
  for (const ins of trace.instruments) {
    const it = items.get(ins.id);
    const r = rect(it);
    if (!it || !r) continue;
    const c = mid(r);
    const dia = Math.max(3, Math.min(14, Math.min(r[2] - r[0], r[3] - r[1])));
    const sc = dia / 11, R = 5.5 * sc;
    const ports: Record<string, Pt> = { top: [c[0], c[1] - R], bottom: [c[0], c[1] + R], left: [c[0] - R, c[1]], right: [c[0] + R, c[1]] };
    const letters = (it.type || "").toUpperCase();
    const tplA: Frag[] = [...(ins.category ? [{ attr: "ProcessInstrumentationFunctionCategory", obj: ins.id }] : []), ...(ins.functions ? [{ attr: "ProcessInstrumentationFunctions", obj: ins.id }] : [])];
    const g: G[] = [
      stat(use("ISA_BUBBLE_FIELD_SHAPE", c, 0, sc)),
      label(
        "ProcessInstrumentationFunctionLabel",
        text([c[0], c[1] - R * 0.35], letters, Math.max(1, R * 0.5), "CenterCenter", tplA.length ? tplA : undefined, C_TXT),
        text([c[0], c[1] + R * 0.4], it.loop ?? "", Math.max(1, R * 0.45), "CenterCenter", ins.number ? [{ attr: "ProcessInstrumentationFunctionNumber", obj: ins.id }] : undefined, C_TXT),
      ),
    ];
    const portToward = (p: Pt) => {
      const dx = p[0] - c[0], dy = p[1] - c[1];
      return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top";
    };
    // a control panel: its frame as drawn, open where the panel goes on on another sheet
    const panel = routers?.get(it.page)?.panels?.get(ins.id);
    if (panel) {
      const [x0, y0, x1, y1] = panel.box;
      const line = (...pts: Pt[]) => stat({ t: "poly", pts: pts.map((q) => toMM(it.page, q)), stroke: { c: C_SIG, w: 0.18, dash: "Dash" } });
      g.push(line([x0, y0], [x1, y0]), line([x0, y1], [x1, y1]));
      if (panel.left) g.push(line([x0, y0], [x0, y1]));
      if (panel.right) g.push(line([x1, y0], [x1, y1]));
    }
    const sp = sensePos.get(ins.id);
    if (sp) {
      const port = portToward(sp.p);
      const pp = ports[port];
      const inner: Pt[] = Math.abs(pp[0] - sp.p[0]) < GAP || Math.abs(pp[1] - sp.p[1]) < GAP ? [] : port === "left" || port === "right" ? [[sp.p[0], pp[1]]] : [[pp[0], sp.p[1]]];
      const drawn = sigEls(ins.mlVia);
      if (drawn) g.push(rg(ins.ml, drawn.length ? [stat(...drawn)] : []));
      else {
        const conn = (): El => ({ t: "conn", src: sp.id, tgt: `${ins.id}.${port}`, inner, stroke: { c: C_INSTR, w: 0.18 } });
        const R = routers?.get(it.page);
        // a measuring line of our own making, long and hardly on a drawn line: the PDF joins the bubble elsewhere
        // (a summing block, a motor, a valve's signal line). Drawn only as far as a drawn line leaves the bubble toward it.
        const pl = [sp.p, ...inner, pp];
        const len = pl.slice(1).reduce((s, q, i) => s + Math.abs(q[0] - pl[i][0]) + Math.abs(q[1] - pl[i][1]), 0);
        const off = pageOff.get(it.page) ?? 0;
        const px = pl.map((q): Pt => [q[0] / MM, (q[1] - off) / MM]);
        // the leg along the pipe it measures lies on that pipe's own line: no sign that the measuring line is drawn
        const own = ins.sensing?.kind === "segment" ? (segPath.get(ins.sensing.id) ?? []) : [];
        const m0: Pt = [(pl[0][0] + pl[1][0]) / 2, (pl[0][1] + pl[1][1]) / 2];
        const alongPipe = pl.length > 2 && own.some((q) => { const n = nearestOnPath(q, m0); return Math.hypot(n[0] - m0[0], n[1] - m0[1]) < GAP; });
        const judged = alongPipe ? px.slice(1) : px;
        // what is left may run over another pipe: that line is drawn for the pipe
        const m1: Pt = [(pl[1][0] + (pl[2] ?? pl[1])[0]) / 2, (pl[1][1] + (pl[2] ?? pl[1])[1]) / 2];
        const overPipe = alongPipe && [...segPath.values()].flat().some((q) => { const n = nearestOnPath(q, m1); return Math.hypot(n[0] - m1[0], n[1] - m1[1]) < GAP; });
        if (R && len >= ML_MAX * W && (overPipe || Math.max(R.onDrawn(judged), R.signal?.onDrawn(judged) ?? 0) < ML_ON)) {
          longMl++;
          const from = { box: it.bbox }, to = { p: px[0] };
          const st = [R.stub(from, to), R.signal?.stub(from, to) ?? null].filter((x): x is Pt[] => !!x).sort((x, y) => plen(y) - plen(x))[0];
          g.push(rg(ins.ml, st ? [stat({ t: "poly", pts: st.map((q) => toMM(it.page, q)), stroke: { c: C_INSTR, w: 0.18 } })] : []));
        } else g.push(rg(ins.ml, [stat(conn())]));
      }
    }
    for (const s of ins.sigs) {
      const drawn = sigEls(s.via);
      if (drawn) {
        g.push(rg(s.id, drawn.length ? [stat(...drawn)] : []));
        continue;
      }
      // a link inferred from the loop number has no line on the drawing: kept in DEXPI, not drawn
      if (s.inferred) {
        g.push(rg(s.id, []));
        continue;
      }
      // to or from a control panel: the line ends at the panel's drawn frame, not at its tag
      const toEdge = panelLine(ins.id, s.target);
      if (toEdge) {
        panelDrawn++;
        g.push(rg(s.id, [stat({ t: "poly", pts: toEdge.map((q) => toMM(it.page, q)), stroke: { c: C_SIG, w: 0.18, dash: "Dash" } })]));
        continue;
      }
      const tr = rect(items.get(s.target));
      if (!tr) continue;
      const tc = mid(tr);
      const port = portToward(tc), pp = ports[port];
      const back = Math.abs(tc[0] - c[0]) >= Math.abs(tc[1] - c[1]) ? (tc[0] > c[0] ? "left" : "right") : tc[1] > c[1] ? "top" : "bottom";
      const tdia = Math.max(3, Math.min(14, Math.min(tr[2] - tr[0], tr[3] - tr[1])));
      const tR = (5.5 * tdia) / 11;
      const tp: Pt = back === "left" ? [tc[0] - tR, tc[1]] : back === "right" ? [tc[0] + tR, tc[1]] : back === "top" ? [tc[0], tc[1] - tR] : [tc[0], tc[1] + tR];
      // a signal the model saw but no drawn signal line was linked to: along the thin and dashed drawn lines (the rest as a knee)
      const ti = items.get(s.target)!, SR = routers?.get(it.page)?.signal;
      let sr = SR && ti.page === it.page ? SR.route({ box: it.bbox }, { box: ti.bbox }) : null;
      // else along a solid line between instruments, also where it is broken off for something drawn across it; only a full route
      const WR = routers?.get(it.page)?.wires;
      if (!sr && WR && ti.page === it.page) {
        const w = WR.route({ box: it.bbox }, { box: ti.bbox });
        if (w && WR.why !== "partial") sr = w;
      }
      const along = sr && sr.length >= 2 ? sr.map((q) => toMM(it.page, q)) : null;
      if (along) sigRouted++;
      g.push(rg(s.id, [stat({ t: "conn", src: `${ins.id}.${port}`, tgt: `${s.target}.${back}`, inner: along ?? knee(pp, tp), stroke: { c: C_SIG, w: 0.18, dash: "Dash" } })]));
    }
    for (const a of ins.acts) {
      const v = trace.lines.flatMap((l) => l.elems).find((e) => e.kind === "comp" && e.id === a.valve) as Extract<TraceElem, { kind: "comp" }> | undefined;
      if (!v || !nodePos.has(v.n1)) continue;
      const n1 = nodePos.get(v.n1)!, n2 = nodePos.get(v.n2)!;
      const vc: Pt = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2];
      const horiz = Math.abs(n2[0] - n1[0]) >= Math.abs(n2[1] - n1[1]);
      const { turn, scale } = actuatorOn(a.valve, !horiz);
      const valve = items.get(a.valve)!;
      const body = chooseSymbol(v.cls, "valve", valve.type, valve.description);
      // a body that shows its own drive gets no second one
      const shape = SELF_DRIVEN.has(body) ? null : actuatorSymbol(body, valve) ?? "ISA_DIAPHRAGM_ACTUATOR_SHAPE";
      const h = 9 * scale - 0.15;
      const top: Pt = turn === 0 ? [vc[0], vc[1] - h] : turn === 180 ? [vc[0], vc[1] + h] : turn === 90 ? [vc[0] + h, vc[1]] : [vc[0] - h, vc[1]];
      const port = portToward(top);
      const pp = ports[port];
      const inner: Pt[] = Math.abs(pp[0] - top[0]) < GAP || Math.abs(pp[1] - top[1]) < GAP ? [] : port === "left" || port === "right" ? [[top[0], pp[1]]] : [[pp[0], top[1]]];
      let drawn = sigEls(a.via);
      const toEdge = drawn ? null : panelLine(ins.id, a.valve);
      if (toEdge) {
        panelDrawn++;
        drawn = [{ t: "poly", pts: toEdge.map((q) => toMM(it.page, q)), stroke: { c: C_SIG, w: 0.18, dash: "Dash" } }];
      }
      g.push(rg(a.sl, drawn ? (drawn.length ? [stat(...drawn)] : []) : [stat({ t: "conn", src: `${ins.id}.${port}`, tgt: `${a.as}.act`, inner, stroke: { c: C_SIG, w: 0.18, dash: "Dash" } })]));
      groups.push(
        rg(a.as, [
          label("ActuatingSystemNumberLabel", text([top[0] + 1.5, top[1] - 1], a.number, 1.1, "LeftCenter", [{ attr: "ActuatingSystemNumber", obj: a.as }])),
          rg(a.ca, shape ? [stat(use(shape, vc, turn, scale))] : [], [{ id: `${a.as}.act`, kind: "instr", p: top }]),
        ]),
      );
    }
    groups.push(rg(ins.id, g, Object.entries(ports).map(([k, p]) => ({ id: `${ins.id}.${k}`, kind: "instr" as const, p }))));
  }

  // drawn signal lines that carry no recorded signal: kept as plain graphics
  const loose: El[] = [];
  for (const sl of sigLines.values()) if (!sigDrawn.has(sl.id)) loose.push(...(sigEls(sl.id) ?? []));
  if (loose.length) groups.push(stat(...loose));
  if (routes.size || routers?.size) notes.push(`${routed} of ${pipesDrawn} pipes drawn along their PDF route (${partlyRouted} of them partly: the drawn line followed as far as it goes, the rest as a knee), ${teesDrawn} tees where the drawn branch meets its run;${jumps ? ` ${jumps} pipes across a jump arrow left undrawn, as in the PDF;` : ""}${longKnees ? ` ${longKnees} long unrouted pipes drawn only where the drawn line leaves their ends;` : ""}${longMl ? ` ${longMl} long made-up measuring lines drawn only where a drawn line leaves the bubble;` : ""} ${sigDrawn.size} drawn signal lines, ${sigRouted} signals along thin drawn lines.${panelDrawn ? ` ${panelDrawn} signals drawn to the frame of their control panel.` : ""}${kneeWhy.size ? ` Not routed: ${[...kneeWhy].map(([k, v]) => `${k} ${v}`).join(", ")}.` : ""}`);

  // ---- 8. frame and provenance
  const m = 3;
  const tb = model.title_block;
  groups.push({ type: "Core/Diagram.Border", els: [{ t: "poly", pts: [[m, m], [W - m, m], [W - m, H - m], [m, H - m], [m, m]], stroke: { c: [0, 0, 0], w: 0.35 } }] });
  groups.push({
    type: "Core/Diagram.Label",
    els: [text([m + 2, H - m - 2], `${tb.drawing_number ?? model.document} — digitised from PDF by pid-to-dexpi; positions from the source PDF; symbols DEXPI 2.0.1 reference (CC BY 4.0) / FlowBite. Draft — engineer review required.`, 1.8, "LeftBottom")],
  });

  return { groups, W, H, usedShapes, notes, name: tb.drawing_number ?? model.document };
}

// ---------- serialisation: DEXPI XML ----------
function elXml(e: El): Node {
  if (e.t === "use")
    return obj("Core/Diagram.ShapeUsage", null, [bool("IsMirrored", false), data("Position", point(...e.p)), dbl("Rotation", e.rot), dbl("ScaleX", e.sx), dbl("ScaleY", e.sy), ref("Shape", `SYM.${e.shape}`)!]);
  if (e.t === "text") {
    const frags = (e.tpl ?? []).map((f) =>
      "attr" in f
        ? obj("Core/Diagram.AttributeRepresentation", null, [str("AttributeName", f.attr)!, enumRef("Type", "Core/Diagram.AttributeRepresentationType.Value"), ref("Object", f.obj)!])
        : obj("Core/Diagram.LiteralText", null, [str("Text", f.lit)!]),
    );
    return obj("Core/Diagram.Text", null, nn([
      enumRef("Alignment", `Core/Diagram.TextAlignment.${e.align}`),
      data("Color", color(e.color)),
      str("Font", "Arial"),
      data("Position", point(...e.p)),
      dbl("Rotation", 0),
      dbl("Size", e.size),
      frags.length ? comps("Template", [obj("Core/Diagram.TextTemplate", null, [comps("Fragments", frags)!])]) : null,
      `<Data property="Text"><String>${esc(e.s)}</String></Data>`,
    ]));
  }
  if (e.t === "conn")
    return obj("Core/Diagram.ConnectorLine", null, nn([
      e.inner.length ? data("InnerPoints", ...e.inner.map((p) => point(...p))) : null,
      data("Stroke", stroke(e.stroke.c, e.stroke.w, e.stroke.dash)),
      ref("Source", e.src), ref("Target", e.tgt),
    ]));
  return obj("Core/Diagram.PolyLine", null, [data("Points", ...e.pts.map((p) => point(...p))), data("Stroke", stroke(e.stroke.c, e.stroke.w, e.stroke.dash))]);
}
function npXml(n: NP): Node {
  return n.kind === "piping"
    ? obj("Plant/Diagram.PipingNodePosition", n.id, nn([data("Position", point(...n.p)), ref("Node", n.node)]))
    : obj("Plant/Diagram.InstrumentationNodePosition", n.id, [data("Position", point(...n.p))]);
}
function gXml(g: G): Node {
  if (g.type === "Core/Diagram.RepresentationGroup")
    return obj(g.type, null, nn([comps("Groups", (g.groups ?? []).map(gXml)), comps("NodePositions", (g.nodes ?? []).map(npXml)), ref("Represents", g.represents)]));
  return obj(g.type, null, nn([comps("Elements", (g.els ?? []).map(elXml))]));
}

export function diagramXml(d: ReturnType<typeof buildDiagram>) {
  const L = lib();
  const diagram = obj("Core/Diagram.Diagram", null, nn([
    data("BackgroundColor", color([255, 255, 255])),
    comps("Groups", d.groups.map(gXml)),
    dbl("MaxX", d.W), dbl("MaxY", d.H), dbl("MinX", 0), dbl("MinY", 0),
    str("Name", d.name),
    ref("Represents", "PlantModel1"),
  ]));
  const shapes = [...d.usedShapes].sort().map((s) => L.symbols[s].xml.replace('<Object type="Core/Diagram.Shape">', `<Object id="${dexpiId(`SYM.${s}`)}" type="Core/Diagram.Shape">`));
  const catalogue = obj("Core/Diagram.ShapeCatalogue", null, nn([
    str("Name", `pid-to-dexpi symbols — ${L.license}`),
    comps("Shapes", shapes),
  ]));
  return { diagram, catalogue };
}

// ---------- serialisation: SVG preview ----------
interface X { tag: string; attrs: Record<string, string>; kids: X[]; text: string }
function parseXml(s: string): X {
  const root: X = { tag: "#root", attrs: {}, kids: [], text: "" };
  const stack = [root];
  for (const m of s.matchAll(/<(\/?)([\w:.]+)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g)) {
    const top = stack[stack.length - 1];
    if (m[5] !== undefined) { top.text += m[5]; continue; }
    if (m[1]) { stack.pop(); continue; }
    const attrs: Record<string, string> = {};
    for (const a of m[3].matchAll(/([\w:.-]+)="([^"]*)"/g)) attrs[a[1]] = a[2];
    const x: X = { tag: m[2], attrs, kids: [], text: "" };
    top.kids.push(x);
    if (!m[4]) stack.push(x);
  }
  return root;
}
const prop = (x: X, name: string) => x.kids.find((k) => k.tag === "Data" && k.attrs.property === name);
const numOf = (x: X | undefined) => Number(x?.kids[0]?.text ?? 0);
const ptOf = (agg: X): Pt => [numOf(prop(agg, "X")), numOf(prop(agg, "Y"))];
function strokeOf(x: X) {
  const s = prop(x, "Stroke")?.kids[0];
  if (!s) return { c: "#000", w: 0.25, dash: "" };
  const c = prop(s, "Color")?.kids[0];
  const rgb = c ? [numOf(prop(c, "R")), numOf(prop(c, "G")), numOf(prop(c, "B"))] : [0, 0, 0];
  const dash = prop(s, "DashStyle")?.kids[0]?.attrs.data ?? "";
  return { c: `rgb(${rgb.join(",")})`, w: numOf(prop(s, "Width")) || 0.25, dash: dash && !dash.endsWith(".Solid") ? ' stroke-dasharray="1.2 0.6"' : "" };
}
export function shapeSvg(xml: string): string {
  const shape = parseXml(xml).kids[0];
  const prims = shape.kids.find((k) => k.tag === "Components" && k.attrs.property === "Primitives")?.kids ?? [];
  const out: string[] = [];
  for (const p of prims) {
    const st = strokeOf(p);
    const fill = prop(p, "FillStyle")?.kids[0]?.attrs.data?.endsWith("Solid") ? st.c : "none";
    const attrs = `stroke="${st.c}" stroke-width="${st.w}" fill="${fill}"${st.dash}`;
    const type = p.attrs.type;
    if (type === "Core/Diagram.PolyLine" || type === "Core/Diagram.Polygon") {
      const pts = (prop(p, "Points")?.kids ?? []).map(ptOf);
      out.push(`<${type.endsWith("Polygon") ? "polygon" : "polyline"} points="${pts.map((q) => q.join(",")).join(" ")}" ${attrs}/>`);
    } else if (type === "Core/Diagram.Ellipse" || type === "Core/Diagram.EllipseArc") {
      const [cx, cy] = ptOf(prop(p, "Center")!.kids[0]);
      const rx = numOf(prop(p, "HorizontalSemiAxis")), ry = numOf(prop(p, "VerticalSemiAxis"));
      const rot = numOf(prop(p, "Rotation"));
      if (type === "Core/Diagram.Ellipse") out.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" ${attrs}/>`);
      else {
        let a0 = numOf(prop(p, "StartAngle")), a1 = numOf(prop(p, "EndAngle"));
        if (a1 < a0) a1 += 360;
        const pts: string[] = [];
        for (let k = 0; k <= 24; k++) {
          const a = ((a0 + ((a1 - a0) * k) / 24) * Math.PI) / 180;
          pts.push(`${(cx + rx * Math.cos(a)).toFixed(3)},${(cy + ry * Math.sin(a)).toFixed(3)}`);
        }
        out.push(`<polyline points="${pts.join(" ")}" transform="rotate(${rot} ${cx} ${cy})" ${attrs}/>`);
      }
    }
  }
  return out.join("");
}

const ANCHOR: Record<string, [string, string]> = {
  Left: ["start", ""], Center: ["middle", ""], Right: ["end", ""],
};
export function diagramSvg(d: ReturnType<typeof buildDiagram>) {
  const L = lib();
  const pos = new Map<string, Pt>();
  const walkPos = (g: G) => { for (const n of g.nodes ?? []) pos.set(n.id, n.p); (g.groups ?? []).forEach(walkPos); };
  d.groups.forEach(walkPos);
  const body: string[] = [];
  const rgb = (c: RGB) => `rgb(${c.join(",")})`;
  const walk = (g: G, rep?: string) => {
    const r = g.represents ?? rep;
    for (const e of g.els ?? []) {
      if (e.t === "use") body.push(`<use href="#${e.shape}" transform="translate(${e.p[0].toFixed(3)} ${e.p[1].toFixed(3)}) rotate(${e.rot}) scale(${e.sx.toFixed(4)} ${e.sy.toFixed(4)})"${r ? ` data-id="${esc(r)}"` : ""}/>`);
      else if (e.t === "text") {
        const m = e.align.match(/^(Left|Center|Right)(Top|Center|Bottom)$/) ?? ["", "Center", "Center"];
        const base = m[2] === "Top" ? "hanging" : m[2] === "Center" ? "central" : "alphabetic";
        body.push(`<text x="${e.p[0].toFixed(3)}" y="${e.p[1].toFixed(3)}" font-size="${e.size.toFixed(2)}" text-anchor="${ANCHOR[m[1]][0]}" dominant-baseline="${base}" fill="${rgb(e.color)}">${esc(e.s)}</text>`);
      } else if (e.t === "conn") {
        const a = pos.get(e.src), b = pos.get(e.tgt);
        if (!a || !b) continue;
        const pts = [a, ...e.inner, b].map((q) => `${q[0].toFixed(3)},${q[1].toFixed(3)}`).join(" ");
        body.push(`<polyline points="${pts}" fill="none" stroke="${rgb(e.stroke.c)}" stroke-width="${e.stroke.w}"${e.stroke.dash === "Dash" ? ' stroke-dasharray="1.2 0.6"' : ""}${r ? ` data-id="${esc(r)}"` : ""}/>`);
      } else body.push(`<polyline points="${e.pts.map((q) => `${q[0].toFixed(3)},${q[1].toFixed(3)}`).join(" ")}" fill="none" stroke="${rgb(e.stroke.c)}" stroke-width="${e.stroke.w}"${e.stroke.dash === "Dash" ? ' stroke-dasharray="1.2 0.6"' : ""}${r ? ` data-id="${esc(r)}"` : ""}/>`);
    }
    for (const c of g.groups ?? []) walk(c, r);
  };
  d.groups.forEach((g) => walk(g));
  const defs = [...d.usedShapes].map((s) => `<g id="${s}">${shapeSvg(L.symbols[s].xml)}</g>`).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.W.toFixed(1)} ${d.H.toFixed(1)}" width="${d.W.toFixed(1)}mm" height="${d.H.toFixed(1)}mm" font-family="Arial, sans-serif">
<rect width="100%" height="100%" fill="#fff"/>
<defs>
${defs}
</defs>
${body.join("\n")}
</svg>
`;
}
