/**
 * The reviewed part of the symbol library: the coarse shapes of the first version redrawn, and the
 * objects that were missing. The form follows ISO 10628-2:2012 where that has the object (its
 * registration number is recorded), else what is usual on P&IDs. Drawn here, not taken from a file.
 * Units are mm, y points down.
 */
import { addSymbol, arc, bottom, box, bowtie, ellipse, left, line, own, OWN_SYMBOLS, right, solid, symbolXml, top, TOP_FED, type ConnectionPoint, type Prim, type Pt, type Quality } from "./symbols.ts";

// ---------- composite primitives ----------
const dash = (a: Pt, b: Pt, n = 4): Prim[] =>
  Array.from({ length: n }, (_, k) => {
    const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return line(at((k + 0.2) / n), at((k + 0.8) / n));
  });
const dashCircle = (x: number, y: number, r: number, n = 8) => Array.from({ length: n }, (_, k) => arc(x, y, r, r, (k * 360) / n, ((k + 0.6) * 360) / n));
/** a vessel with dished ends between two heights */
const vessel = (x: number, w: number, y0: number, y1: number, h = 2): Prim[] => [line([x - w, y0 + h], [x - w, y1 - h]), line([x + w, y0 + h], [x + w, y1 - h]), arc(x, y0 + h, w, h, 180, 0), arc(x, y1 - h, w, h, 0, 180)];
const lying = (x0: number, x1: number, y: number, w: number, h = 2): Prim[] => [line([x0 + h, y - w], [x1 - h, y - w]), line([x0 + h, y + w], [x1 - h, y + w]), arc(x0 + h, y, h, w, 90, 270), arc(x1 - h, y, h, w, 270, 90)];
/** dished roof, conical bottom */
const coneVessel = (w: number, y0: number, y1: number, tip: number): Prim[] => [line([-w, y0 + 2], [-w, y1], [0, tip], [w, y1], [w, y0 + 2]), arc(0, y0 + 2, w, 2, 180, 0)];
const letterM = (x: number, y: number, r: number) => line([x - r * 0.45, y + r * 0.5], [x - r * 0.45, y - r * 0.5], [x, y + r * 0.1], [x + r * 0.45, y - r * 0.5], [x + r * 0.45, y + r * 0.5]);
const motor = (x: number, y: number, r = 2.2): Prim[] => [ellipse(x, y, r), letterM(x, y, r)];
/** ISO 2672, stirrer */
const blade = (x: number, y: number, w = 2.6, h = 1.2) => line([x - w, y + h], [x - w, y - h], [x + w, y + h], [x + w, y - h]);
const stirrer = (x: number, y0: number, y1: number, w?: number): Prim[] => [...motor(x, y0 - 2.2), line([x, y0], [x, y1]), blade(x, y1, w)];
/** the mixing sign of ISO X2672 and X2673 */
const mix = (x: number, y: number, w: number, h: number) => line([x - w, y - 0.2 * h], [x - w, y - h], [x + w, y + h], [x + w, y + 0.2 * h]);
const arrow = (from: Pt, to: Pt, s = 1): Prim[] => {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1]), u: Pt = [(to[0] - from[0]) / d, (to[1] - from[1]) / d], b: Pt = [to[0] - u[0] * 1.6 * s, to[1] - u[1] * 1.6 * s];
  return [line(from, b), solid(to, [b[0] - u[1] * 0.6 * s, b[1] + u[0] * 0.6 * s], [b[0] + u[1] * 0.6 * s, b[1] - u[0] * 0.6 * s])];
};
/** ISO 2037, spray nozzle: spraying down from x,y */
const spray = (x: number, y: number, s = 1.6): Prim[] => [line([x - s, y + s], [x, y], [x + s, y + s]), line([x, y], [x, y + s])];
/** ISO 2301 and 2302 */
const pump = (r = 7.5, x = 0, y = 0): Prim[] => [ellipse(x, y, r), line([x, y - r], [x + r, y], [x, y + r])];
const compressor = (r = 7.5, x = 0, y = 0): Prim[] => [ellipse(x, y, r), ...[-1, 1].map((s) => line([x - 0.5 * r, y + s * 0.866 * r], [x + 0.94 * r, y + s * 0.342 * r]))];
/** ISO X8107, burner */
const burner = (x: number, y: number, s = 1): Prim[] => [line([x - 2 * s, y], [x, y - 3 * s], [x + 2 * s, y], [x - 2 * s, y]), line([x - s, y], [x, y - 1.5 * s], [x + s, y])];
const belt = (x0: number, x1: number, y: number, r: number): Prim[] => [ellipse(x0 + r, y, r), ellipse(x1 - r, y, r), line([x0 + r, y - r], [x1 - r, y - r]), line([x0 + r, y + r], [x1 - r, y + r])];
const wave = (x0: number, x1: number, y: number, n: number, h: number) => line([x0, y], ...Array.from({ length: n }, (_, k): Pt => [x0 + ((k + 0.5) * (x1 - x0)) / n, y + (k % 2 ? h : -h)]), [x1, y]);
const smooth = (x0: number, x1: number, y: number, n: number, h: number) => line(...Array.from({ length: n * 12 + 1 }, (_, k): Pt => [x0 + (k * (x1 - x0)) / (n * 12), y - h * Math.sin((k * Math.PI) / 6)]));
const cross = (x0: number, y0: number, x1: number, y1: number) => [line([x0, y0], [x1, y1]), line([x0, y1], [x1, y0])];
const level = (x: number, y: number) => line([x - 1, y - 1.5], [x + 1, y - 1.5], [x, y], [x - 1, y - 1.5]);
const circleHX = [ellipse(0, 0, 6), line([-6, 0], [-2.5, 0], [0, -3], [0, 3], [2.5, 0], [6, 0])];
/** ISO C0046, dryer */
const dryer = line([-8, -5.5], [-6.5, -9], [6.5, -9], [8, -5.5], [8, 9], [-8, 9], [-8, -5.5]);
/** ISO groups 7 and 8: housing of a sieve or separator */
const hopper = line([-6, -8], [6, -8], [6, 3], [0, 8], [-6, 3], [-6, -8]);
/** ISO group 11: housing of a crusher and of a mill */
const crusher = [line([-9, -6], [9, -6], [5.5, 6], [-5.5, 6], [-9, -6]), line([-5.5, -6], [-5.5, 6]), line([5.5, -6], [5.5, 6])];
const mill = [line([-9, -6], [9, -6], [5.5, 6], [-5.5, 6], [-9, -6]), line([-4.5, -6], [-7.6, -1.2]), line([4.5, -6], [7.6, -1.2])];
const tubes = (x0: number, x1: number, ys: number[]) => ys.map((y) => line([x0, y], [x1, y]));
const uprights = (xs: number[], y0: number, y1: number) => xs.map((x) => line([x, y0], [x, y1]));

const EQ_LR = (r: number) => [left(-r), right(r)];
const TB = (y: number) => [top(0, -y), bottom(0, y)];
const DRY = [left(-8), right(8), ...TB(9)];
const SEP = [left(-6, -6), right(6, -6), bottom(0, 8)];
const VES = (w: number, y0: number, y1: number, x = 0) => [left(x - w, y0 + 4), bottom(x, y1)];

export interface Redrawn { bbox: [number, number, number, number]; points: ConnectionPoint[]; xml: string }
/** symbols of the reference file with a better drawing here, by id */
export const REDRAWN: Record<string, Redrawn> = {};
/** what the form of a symbol follows, by id */
export const NORM: Record<string, string> = {};
const iso = (n: string) => `ISO 10628-2:2012, ${n}`;

function redraw(id: string, norm: string | null, bbox: Redrawn["bbox"], points: ConnectionPoint[], prims: Prim[], kind: "equipment" | "piping" = "equipment") {
  REDRAWN[`${id}_SHAPE`] = { bbox, points, xml: symbolXml(`${id}_SHAPE`, kind, prims) };
  if (norm) NORM[`${id}_SHAPE`] = iso(norm);
}
function add(id: string, nl: string, en: string, group: string, classes: [string, Quality][], norm: string | null, bbox: Redrawn["bbox"], points: ConnectionPoint[], prims: Prim[], food = false) {
  addSymbol(id, nl, group, classes, bbox, points, prims, food);
  OWN_SYMBOLS[own(id)].nameEn = en;
  if (norm) NORM[own(id)] = iso(norm);
}

// ======================================================================= redrawn
// ---------- vessels ----------
redraw("STUDIO_AGITATED_VESSEL", "X8006 zonder mantel", [-6, -13.4, 6, 9], VES(6, -9, 9), [...vessel(0, 6, -9, 9), ...stirrer(0, -9, 3.5)]);
redraw("STUDIO_ASEPTIC_TANK", null, [-6, -15.5, 6, 9], [...VES(6, -9, 9), top(0, -15.5)], [...vessel(0, 6, -9, 9), line([0, -9], [0, -10.5]), box(-2, -14.5, 2, -10.5), ...dash([-2, -12.5], [2, -12.5], 3), line([0, -14.5], [0, -15.5])]);
redraw("STUDIO_MEDIA_PREPARATION", null, [-6, -13.4, 6, 9], [top(-4, -12), top(4, -12), bottom(0, 9)], [...vessel(0, 6, -9, 9), ...stirrer(0, -9, 3.5), line([-4, -12], [-4, -8.5]), line([2.7, -12], [4, -10.4], [5.3, -12]), line([4, -10.4], [4, -8.5])]);
redraw("STUDIO_REACTOR_GENERIC", "X8006", [-6.4, -13.4, 6.4, 9.9], [left(-5, -5.5), left(-6.4, 5), right(6.4, -1), bottom(0, 9.9)], [...vessel(0, 5, -9, 8.4), ...stirrer(0, -9, 3.5, 2.4), line([-5, -2.5], [-6.4, -2.5], [-6.4, 6.6]), line([5, -2.5], [6.4, -2.5], [6.4, 6.6]), arc(0, 6.6, 6.4, 3.3, 0, 180)]);
redraw("STUDIO_PLUG_FLOW_REACTOR", null, [-12, -3.5, 12, 3.5], EQ_LR(12), [...lying(-12, 12, 0, 3.5), ...arrow([-9, 0], [-3, 0], 1.3), ...arrow([-2, 0], [4, 0], 1.3), ...arrow([5, 0], [10, 0], 1.3)]);
redraw("STUDIO_AIRLIFT_BIOREACTOR", null, [-5, -10, 5, 11.5], [left(-5, -6), top(0, -10), bottom(0, 11.5)], [...vessel(0, 5, -10, 10), ...uprights([-2.2, 2.2], -5.5, 5), line([0, 11.5], [0, 7.2]), line([-1.6, 7.2], [1.6, 7.2]), ...arrow([0, 4], [0, -4], 1.3), ellipse(-1, 5.8, 0.35), ellipse(0.9, 5.4, 0.35), ellipse(-1, 2.5, 0.35), ellipse(1.1, 0.8, 0.35)]);
redraw("STUDIO_PERFUSION_BIOREACTOR", null, [-9, -13.4, 12, 9], [left(-9, -5), right(12, 1), bottom(-4, 9)], [...vessel(-4, 5, -9, 9), ...stirrer(-4, -9, 3.5, 2.2), box(4.5, -3.5, 9.5, 5), ...dash([7, -3.5], [7, 5], 4), line([1, 3.5], [4.5, 3.5]), line([1, -2], [4.5, -2]), line([9.5, 1], [12, 1])]);
redraw("STUDIO_CRYSTALLIZER", null, [-6, -13.4, 6, 9], VES(6, -9, 9), [...coneVessel(6, -9, 3, 9), ...stirrer(0, -9, -0.5), ...[[-2.4, 3.4], [2.4, 3.4], [0, 5.6]].map(([x, y]) => line([x, y - 1.1], [x + 0.9, y], [x, y + 1.1], [x - 0.9, y], [x, y - 1.1]))]);
redraw("STUDIO_PRECIPITATOR", null, [-6, -9, 6, 9], [left(-6, -5), right(6, -5), bottom(0, 9)], [...coneVessel(6, -9, 3, 9), ...arrow([0, -5], [0, 2], 1.4), ...dash([-4, 5], [4, 5], 5)]);
redraw("STUDIO_FLOCCULATOR", null, [-7, -13.4, 7, 7], [left(-7, -2), right(7, -2), bottom(0, 7)], [line([-7, -7], [-7, 7], [7, 7], [7, -7]), line([-7, -5], [7, -5]), level(-4.5, -5), ...motor(0, -11.2), line([0, -9], [0, 5]), box(-3.5, 0, 3.5, 5), line([-3.5, 5], [0, 0]), line([0, 5], [3.5, 0])]);
// ---------- pumps ----------
redraw("ROTARY_DISPLACEMENT_PUMP", "8091", [-7.5, -7.5, 7.5, 7.5], EQ_LR(7.5), [...pump(), ellipse(-1, -2, 2.4), ellipse(-1, 2, 2.4)]);
redraw("STUDIO_ROTARY_LOBE_PUMP", null, [-7.5, -7.5, 7.5, 7.5], EQ_LR(7.5), [...pump(), ellipse(-1.5, -2.6, 2.8, 1.15), ellipse(-1.5, 1.6, 1.15, 2.8)]);
redraw("STUDIO_PUMP_GENERIC", "2301", [-7.5, -7.5, 7.5, 7.5], EQ_LR(7.5), pump());
redraw("STUDIO_COMPRESSOR", "2302", [-7.5, -7.5, 7.5, 7.5], EQ_LR(7.5), compressor());
redraw("STUDIO_HOMOGENIZER", null, [-13, -6, 12, 6], [left(-13), right(12)], [...pump(6, -7), line([-9, 0], [-5, 0]), line([-5, -2], [-5, 2]), line([-1, 0], [3, 0]), box(3, -3, 9, 3), line([6, 3], [6, 0.9]), solid([6, 0.2], [4.8, -1.6], [7.2, -1.6]), line([6, -1.6], [6, -6]), line([4.4, -6], [7.6, -6]), line([9, 0], [12, 0])]);
// ---------- heating and cooling ----------
redraw("STUDIO_HEAT_EXCHANGER", "X8079", [-6, -6, 6, 6], [...EQ_LR(6), ...TB(6)], circleHX);
redraw("STUDIO_HEATER", "X8079 met +", [-6, -6, 6, 6], [...EQ_LR(6), ...TB(6)], [...circleHX, line([2, -3], [4, -3]), line([3, -4], [3, -2])]);
redraw("STUDIO_COOLER", "X8079 met −", [-6, -6, 6, 6], [...EQ_LR(6), ...TB(6)], [...circleHX, line([2, -3], [4, -3])]);
redraw("STUDIO_CONDENSER", "X8079", [-6, -6, 6, 10], [...EQ_LR(6), top(0, -6), bottom(0, 10)], [...circleHX, ...arrow([0, 6], [0, 10], 1.3)]);
redraw("STUDIO_TUBULAR_HEAT_EXCHANGER", "2515", [-14, -5, 11.8, 5], [left(-14, -3), left(-14, 3), top(-9, -5), bottom(-9, 5)], [box(-12, -5, 7, -1), box(-12, 1, 7, 5), ...tubes(-14, 7, [-3.7, -2.3, 2.3, 3.7]), arc(7, 0, 4.8, 3.7, 270, 90), arc(7, 0, 3.2, 2.3, 270, 90), line([5, -1], [5, 1])]);
redraw("STUDIO_SHELL_AND_TUBE_HEAT_EXCHANGER", "2511", [-15, -5, 15, 5], [top(-13, -5), bottom(13, 5), top(9, -5), bottom(-9, 5)], [box(-15, -5, 15, 5), ...uprights([-11, 11], -5, 5), ...tubes(-11, 11, [-2.5, 0, 2.5])]);
const plates = [box(-12, -8, 12, 0), ...uprights([-4, 4], -8, 0), ...cross(-12, -8, -4, 0), ...cross(-4, -8, 4, 0), ...cross(4, -8, 12, 0)];
const holding = line([9, 0], [9, 2.5], [-9, 2.5], [-9, 5], [9, 5], [9, 7.5], [-9, 7.5], [-9, 0]);
redraw("STUDIO_PASTEURISER", null, [-12, -8, 12, 7.5], [left(-12, -6), left(-12, -2), right(12, -6), right(12, -2)], [...plates, holding]);
redraw("STUDIO_STERILISER", null, [-12, -8, 12, 7.5], [left(-12, -4), right(12, -4), top(-6, -8), top(6, -8)], [box(-12, -8, 12, 0), ...uprights([-9, 9], -8, 0), wave(-9, 9, -4, 8, 2.4), holding]);
redraw("STUDIO_VACUUM_COOLER", null, [-6, -14.5, 9, 9], [left(-6, -4), right(9, -12), bottom(0, 9)], [...vessel(0, 6, -9, 9), line([-6, 2], [6, 2]), level(-3, 2), line([0, -9], [0, -12], [4, -12]), ...compressor(2.5, 6.5, -12)]);
redraw("STUDIO_RETORT", null, [-12.5, -7, 12, 6], [top(0, -7), bottom(6, 5.5)], [line([-9, -5.5], [10, -5.5]), line([-9, 5.5], [10, 5.5]), arc(10, 0, 2, 5.5, 270, 90), ...uprights([-9, -10], -6.5, 6), arc(-10, 0, 2.5, 5.5, 90, 270), box(-6, -2.5, 7, 3.5), ...dash([-6, 0.5], [7, 0.5], 6), ...uprights([-1.7, 2.6], -2.5, 3.5), line([0, -7], [0, -5.5])]);
redraw("STUDIO_BLANCHER", null, [-14, -5, 14, 9], [top(-9, -5), right(12, 3), bottom(-6, 9), bottom(6, 9)], [line([-12, -5], [-12, 6], [12, 6], [12, -5]), line([-12, -3], [12, -3]), level(9, -3), line([-14, 1.5], [14, 1.5]), wave(-10, 10, 1.5, 8, 3), ...arrow([-6, 9], [-6, 6]), ...arrow([6, 9], [6, 6])]);
redraw("STUDIO_OVEN", null, [-12, -8, 12, 8], [left(-12), right(12), top(0, -8)], [box(-12, -8, 12, 8), ...belt(-10, 10, -1, 1.5), ...burner(-5, 7), ...burner(0, 7), ...burner(5, 7)]);
redraw("STUDIO_FRYER", null, [-11, -7, 11, 9.5], [left(-11, 1), bottom(9, 5)], [line([-11, -7], [-11, 5], [11, 5], [11, -7]), line([-11, -4], [11, -4]), level(9, -4), ...dash([-7, -5.5], [-6, 2.5], 4), ...dash([-6, 2.5], [6, 2.5], 6), ...dash([6, 2.5], [7, -5.5], 4), ...burner(-4, 9.5), ...burner(4, 9.5)]);

// ---------- evaporating and drying ----------
const calandria = (x: number, y0: number, y1: number) => [box(x - 3, y0, x + 3, y1), line([x - 3, y0 + 3], [x + 3, y0 + 3]), line([x - 3, y1 - 3], [x + 3, y1 - 3]), ...uprights([x - 1.5, x, x + 1.5], y0 + 3, y1 - 3)];
redraw("STUDIO_EVAPORATOR", null, [-9, -11, 9, 10], [top(-6, -11), left(-9, -5), left(-9, 3), top(5, -9), bottom(5, 10)], [...calandria(-6, -11, 9), line([-3, 7], [1, 5]), line([-3, 8.6], [1, 7.6]), line([1, -7], [1, 6], [5, 10], [9, 6], [9, -7]), arc(5, -7, 4, 2, 180, 0)]);
redraw("STUDIO_MULTI_EFFECT_EVAPORATOR", null, [-14, -11, 14, 11], [left(-14, -3), top(11, -11), bottom(11, 11)], [...[-11, 0, 11].flatMap((x) => calandria(x, -8, 8)), line([-11, -8], [-11, -10], [-5.5, -10], [-5.5, -3], [-3, -3]), line([0, -8], [0, -10], [5.5, -10], [5.5, -3], [8, -3]), line([11, -8], [11, -11]), line([-11, 8], [-11, 10], [-4.8, 10], [-4.8, 6.5], [-3, 6.5]), line([0, 8], [0, 10], [6.2, 10], [6.2, 6.5], [8, 6.5]), line([11, 8], [11, 11])]);
redraw("STUDIO_SPRAY_DRYER", "X8042, met kegelbodem", [-8, -11, 8, 11], [top(0, -11), left(-8, -3), right(8, 2), bottom(0, 11)], [line([-8, -5.5], [-6.5, -9], [6.5, -9], [8, -5.5], [8, 3], [0, 11], [-8, 3], [-8, -5.5]), line([0, -11], [0, -7]), ...spray(0, -7, 3)]);
redraw("STUDIO_FLUID_BED_DRYER", "X8041", [-8, -9, 8, 9], DRY, [dryer, line([-8, -2], [8, -2]), ...dash([-8, 3], [8, 3], 7), ...[-6, -3, 0, 3, 6].flatMap((x, k) => [ellipse(x, k % 2 ? 0 : -0.7, 0.3, 0.3, true), ellipse(x + 1.2, k % 2 ? 1.8 : 1.4, 0.3, 0.3, true)]), ...arrow([0, 8], [0, 4])]);
redraw("STUDIO_BELT_DRYER", "X8043", [-8, -9, 8, 9], DRY, [dryer, ...belt(-5.5, 5.5, -2, 1.5)]);
redraw("STUDIO_TRAY_DRYER", "X8083", [-8, -9, 8, 9], DRY, [dryer, ...tubes(-4.5, 4.5, [-4, -1.5, 1])]);
redraw("STUDIO_FREEZE_DRYER", "X8083 met sneeuwvlok", [-8, -9, 8, 9], DRY, [dryer, ...tubes(-4.5, 4.5, [1, 3.5, 6]), ...[0, 60, 120].map((d) => { const c = 2.6 * Math.cos((d * Math.PI) / 180), s = 2.6 * Math.sin((d * Math.PI) / 180); return line([-c, -4 - s], [c, -4 + s]); })]);
// ---------- separating ----------
const CF = [top(0, -8), right(8, -5), right(8, 3)], cfBox = box(-8, -8, 8, 8);
redraw("CENTRIFUGE", "X8035", [-8, -8, 8, 10], CF, [cfBox, line([-6, -5.5], [-6, 6], [6, 6], [6, -5.5]), line([0, 6], [0, 10])]);
redraw("STUDIO_CENTRIFUGE", "X2619", [-8, -8, 8, 10], CF, [cfBox, line([-4, -5], [-6, 6], [6, 6], [4, -5]), line([0, 6], [0, 10])]);
redraw("STUDIO_DISC_STACK_CENTRIFUGE", "X8036", [-8, -8, 8, 10], CF, [cfBox, line([0, -6], [0, 10]), line([-6, -3], [0, -6], [6, -3]), line([-6, 1.5], [0, -1.5], [6, 1.5]), line([-6, 6], [6, 6])]);
redraw("STUDIO_DECANTER_CENTRIFUGE", "X8082", [-10, -8, 8, 8], [top(0, -8), right(8, -4), right(8, 4), bottom(6, 8)], [cfBox, line([6, -6], [-6, -6], [-6, 6], [6, 6]), line([-10, 0], [6, 0]), line([-4, 0], [-2, -3.6], [2, 3.6], [4, 0])]);
const filterBox = box(-6, -10, 6, 10);
redraw("FILTER", "X8116", [-6, -10, 6, 10], TB(10), [filterBox, ...dash([-6, 0], [6, 0], 4)]);
redraw("STUDIO_DEPTH_FILTER", "X8118", [-6, -10, 6, 10], TB(10), [filterBox, ...dash([-6, -6], [6, -6], 4), ...dash([-6, 6], [6, 6], 4), ...cross(-6, -6, 6, 6)]);
redraw("STUDIO_MEMBRANE_MODULE", null, [-12, -4, 12, 4], [left(-12), right(12, -1.5), bottom(-6, 4)], [box(-12, -4, 12, 4), ...dash([-12, -4], [12, 4], 9)]);
redraw("STUDIO_ROTARY_VACUUM_DRUM_FILTER", "X8120, met bak", [-8, -6.1, 9, 8], [left(-8, 1), right(9, -4), bottom(0, 8)], [line([-8, 1], [-6, 8], [6, 8], [8, 1]), ...dashCircle(0, 0.5, 5, 10), arc(0, 0.5, 6.6, 6.6, 225, 300), ellipse(0, 0.5, 1), line([4.9, -0.8], [9, -4]), line([0, 1.5], [0, 4])]);
redraw("STUDIO_PRESS", "X8056", [-9, -7, 9, 7], TB(7), [line([-5.5, -7], [5.5, -7], [9, 7], [-9, 7], [-5.5, -7]), line([-8, 3], [8, 3]), ...uprights([-5, 5], 3, 7), line([0, -7], [0, -1.5]), line([-4, -1.5], [4, -1.5])]);
redraw("PNEUMATIC_PRESS", null, [-13, -8, 13, 8], [top(0, -8), bottom(0, 8), left(-13)], [ellipse(0, 0, 13, 7), ...dash([-13, 0], [13, 0], 9), line([0, -8], [0, -7]), line([0, 7], [0, 8]), ...arrow([-5, -5], [-5, -1]), ...arrow([5, -5], [5, -1])]);
const COL = [left(-4, 1), ...TB(14)];
redraw("STUDIO_DISTILLATION_COLUMN", "X8101", [-4, -14, 4, 14], COL, [...vessel(0, 4, -14, 14), ...[-9, -5.5, -2, 3, 6.5, 10].flatMap((y) => dash([-4, y], [4, y], 3))]);
redraw("STUDIO_CHROMATOGRAPHY_COLUMN", "X8015", [-4, -14, 4, 14], TB(14), [...vessel(0, 4, -14, 14), ...dash([-4, -9], [4, -9], 3), ...dash([-4, 9], [4, 9], 3), ...cross(-4, -9, 4, 9)]);
redraw("STUDIO_LIQUID_LIQUID_EXTRACTOR", null, [-4, -18.4, 4, 14], [left(-4, -10), right(4, -11), right(4, 10), bottom(0, 14)], [...vessel(0, 4, -14, 14), ...motor(0, -16.2), line([0, -14], [0, 8.5]), ...[-7, 0, 7].map((y) => line([-2, y], [2, y])), ...[-3.5, 3.5].flatMap((y) => [line([-4, y], [-1.5, y]), line([1.5, y], [4, y])])]);
redraw("STUDIO_ACTIVATED_CARBON_ADSORBER", "X8118 met AC", [-6, -10, 6, 10], TB(10), [...vessel(0, 6, -10, 10), ...dash([-6, -5.5], [6, -5.5], 4), ...dash([-6, 5.5], [6, 5.5], 4), line([-3.8, 2.2], [-2.1, -2.2], [-0.4, 2.2]), line([-3.1, 0.6], [-1.1, 0.6]), arc(2.6, 0, 1.7, 2.2, 50, 310)]);


// ---------- mixing and size reduction ----------
redraw("AGITATOR", "2672 met motor", [-6, -19, 6, 8], [], [...motor(0, -15.5, 3.5), line([0, -12], [0, 5.5]), blade(0, 5.5, 6, 2.5)]);
redraw("ROTARY_MIXER", "X2672", [-12, -6, 10, 6], [top(-8, -6), top(-5, -6), bottom(8, 6)], [box(-10, -6, 10, 6), line([-12, 0], [10, 0]), mix(-5, 0, 3.4, 4.6), mix(5, 0, 3.4, 4.6)]);
redraw("STUDIO_MIXER", null, [-7, -6, 7, 6], [...EQ_LR(7), top(-4.5, -4)], [box(-7, -4, 7, 6), line([0, -6], [0, 2]), blade(0, 2, 4, 1.8)]);
redraw("STUDIO_HIGH_SHEAR_MIXER", null, [-6, -6, 6, 6], EQ_LR(6), [ellipse(0, 0, 6), ...dashCircle(0, 0, 4, 12), line([-2.6, 0], [2.6, 0]), line([0, -2.6], [0, 2.6]), ellipse(0, 0, 0.6, 0.6, true)]);
redraw("ROLLER_MILL", "X8053", [-9, -6, 9, 6], TB(6), [...mill, ellipse(-2.2, 0.8, 2.2), ellipse(2.2, 0.8, 2.2)]);
redraw("STUDIO_GRINDER", "X8084", [-9, -6, 9, 6], TB(6), [line([-9, -6], [9, -6], [5.5, 6], [-5.5, 6], [-9, -6]), ...cross(-3.6, -3.6, 3.6, 3.6)]);
redraw("STUDIO_EXTRUDER", "X8058", [-13, -5, 11, 5], [top(-8, -5), right(11)], [line([-11, -5], [6, -5], [9, -2], [11, -2], [11, 2], [9, 2], [6, 5], [-11, 5], [-11, -5]), line([-13, 0], [7, 0]), wave(-9, 6, 0, 5, 3.4)]);
redraw("STUDIO_CELL_DISRUPTION", null, [-9, -6, 9, 6], TB(6), [...mill, ...[[-3, 3.6], [0, 3.6], [3, 3.6], [-1.6, 1], [1.6, 1]].map(([x, y]) => ellipse(x, y, 1.3))]);
// ---------- filling, transport and cleaning ----------
const bottle = (x: number, y: number) => line([x - 0.6, y - 5], [x + 0.6, y - 5], [x + 0.6, y - 3.8], [x + 1.4, y - 3], [x + 1.4, y], [x - 1.4, y], [x - 1.4, y - 3], [x - 0.6, y - 3.8], [x - 0.6, y - 5]);
redraw("PACKAGING_MACHINE", null, [-12, -8, 12, 8], [left(-12, 4), right(12, 4)], [box(-12, -8, 12, 8), box(-8, -1, -3, 4), box(3, -1, 8, 4), line([-8, -1], [-5.5, 0.8], [-3, -1]), line([3, -1], [5.5, 0.8], [8, -1]), line([-12, 4], [12, 4]), ...arrow([-4, 6], [4, 6], 1.2)]);
redraw("STUDIO_ASEPTIC_FILLER", null, [-12, -12, 12, 9], [top(0, -12), left(-12, 6), right(12, 6)], [box(-12, -9, 12, 9), ...dash([-12, -6.5], [12, -6.5], 9), line([0, -12], [0, -4], [-7, -4], [-7, -2]), line([0, -4], [0, -2]), line([0, -4], [7, -4], [7, -2]), ...[-7, 0, 7].map((x) => bottle(x, 5)), line([-12, 5], [12, 5])]);
redraw("BELT_CONVEYOR", "3821", [-16, -3, 16, 3], [top(-13, -3), right(16)], belt(-16, 16, 0, 3));
redraw("STUDIO_WASHER", null, [-12, -10, 12, 8], [top(0, -10), left(-12, 1.5), right(12, 1.5), bottom(0, 8)], [box(-12, -8, 12, 8), line([0, -10], [0, -6]), line([-7, -4], [-7, -6], [7, -6], [7, -4]), line([0, -6], [0, -4]), ...[-7, 0, 7].flatMap((x) => spray(x, -4)), ...belt(-10, 10, 1.5, 1.5), line([-4, 5.5], [0, 8], [4, 5.5])]);
redraw("STUDIO_CIP_PACKAGE", null, [-14, -10, 14, 10], [right(14, 6), left(-14, -6)], [box(-14, -10, 14, 10), ...[-9.5, -3, 3.5].flatMap((x) => [...vessel(x, 2.4, -7, 2, 1), line([x, 2], [x, 6])]), line([-9.5, 6], [6.5, 6]), ...pump(2.5, 9, 6), line([11.5, 6], [14, 6])]);
redraw("STUDIO_CIP_SPRAY_BALL", null, [-7, -7, 7, 7], [top(0, -7)], [line([0, -7], [0, -2]), ellipse(0, 0, 2), ...[15, 52, 90, 128, 165, 205, 335].map((d) => { const c = Math.cos((d * Math.PI) / 180), s = Math.sin((d * Math.PI) / 180); return line([3 * c, 3 * s], [6.6 * c, 6.6 * s]); })]);

// ---------- valves and piping ----------
const VP = [left(-5), right(5)];
redraw("STUDIO_GATE_VALVE", "X8074", [-5, -2.5, 5, 2.5], VP, [bowtie, line([0, -2.5], [0, 2.5])], "piping");
redraw("MAGNETIC_FLOW_METER", null, [-3.5, -2.5, 3.5, 2.5], [left(-3.5), right(3.5)], [box(-3.5, -2.5, 3.5, 2.5), letterM(0, 0, 3)], "piping");

// ======================================================================= added
const T = "Tanks en vaten", P = "Pompen en compressoren", H = "Verwarmen en koelen", D = "Indampen en drogen", S = "Scheiden en filteren", M = "Mengen en verkleinen", L = "Vullen, transport en reiniging", V = "Kleppen", C = "Leidingdelen", I = "Meten en regelen", A = "Aandrijvingen";
add("BOILER", "Stoomketel", "Steam boiler", "Verwarmen en koelen", [["Boiler", "exact"]], "2532 met X8107", [-9, -8, 9, 8], [top(0, -8), left(-9, -2), bottom(6, 8)], [box(-9, -5, 9, 8), arc(0, -5, 3.5, 3, 180, 0), ...burner(0, 7, 1.4)]);
add("CYCLONE", "Cycloon", "Cyclone", "Scheiden en filteren", [["MechanicalSeparator", "specialisatie"], ["Separator", "specialisatie"], ["Vessel", "benadering"]], null, [-5, -10, 5, 10], [left(-5, -5), top(0, -10), bottom(0, 10)], [line([-5, -7], [5, -7], [5, -1], [1, 10], [-1, 10], [-5, -1], [-5, -7]), ...uprights([-1.5, 1.5], -10, -4), line([-1.5, -10], [1.5, -10])], true);
add("SIEVE", "Zeef", "Sieve", "Scheiden en filteren", [["Sieve", "exact"]], "X8123", [-6, -8, 6, 8], [top(0, -8), right(6, 1), bottom(0, 8)], [hopper, ...dash([-6, -8], [6, 3], 6)], true);
add("CONTAINER", "Container", "Container", L, [["TransportableContainer", "exact"]], "C0001", [-10, -5, 10, 5], [top(0, -5)], [box(-10, -5, 10, 5), ...[[-10, -5], [8.2, -5], [-10, 3.2], [8.2, 3.2]].map(([x, y]) => box(x, y, x + 1.8, y + 1.8)), ...cross(-8.2, -3.2, 8.2, 3.2)], true);
add("DIAPHRAGM_VALVE", "Membraanklep", "Diaphragm valve", V, [["StraightwayValve", "specialisatie"], ["OperatedValve", "specialisatie"]], null, [-5, -3.6, 5, 2.5], VP, [bowtie, arc(0, -1.25, 2.5, 2.35, 180, 0)], true);
add("ROTARY_VALVE", "Celradsluis (roterende sluis)", "Rotary valve (airlock)", V, [["OperatedValve", "specialisatie"], ["Feeder", "specialisatie"]], "X8067", [-4, -4, 4, 4], [left(-4), right(4)], [ellipse(0, 0, 4), ...[0, 60, 120].map((d) => { const c = 4 * Math.cos((d * Math.PI) / 180), s = 4 * Math.sin((d * Math.PI) / 180); return line([-c, -s], [c, s]); }), ellipse(0, 0, 0.6, 0.6, true)], true);
add("SAFETY_VALVE", "Veiligheidsklep, recht", "Safety valve, straight", V, [["SpringLoadedGlobeSafetyValve", "exact"]], "X2124", [-5, -8, 5, 2.5], VP, [bowtie, ellipse(0, 0, 1.2, 1.2, true), line([0, 0], [0, -3], [-1.5, -3.6], [1.5, -4.8], [-1.5, -6], [1.5, -7.2], [0, -8]), solid([3, -2.2], [3.5, -2.2], [3.5, 2.2], [3, 2.2])]);
add("STEAM_TRAP", "Condenspot", "Steam trap", C, [["SteamTrap", "exact"]], "2181", [-3, -3, 3, 3], [left(-3), right(3)], [ellipse(0, 0, 3), solid(...Array.from({ length: 25 }, (_, k): Pt => { const a = ((-45 + k * 7.5) * Math.PI) / 180; return [3 * Math.cos(a), 3 * Math.sin(a)]; }))]);
add("SILENCER", "Geluiddemper", "Silencer", C, [["Silencer", "exact"]], "2033", [-5, -3, 5, 3], VP, [box(-5, -3, 5, 3), ...uprights([-2.5, 2.5], -0.5, 3), line([0, -3], [0, 0.5])]);
// ---------- vessels ----------
add("TANK_FLAT", "Tank met vlak dak en vlakke bodem", "Tank, flat roof and bottom", T, [["Tank", "exact"], ["Vessel", "specialisatie"]], "301", [-6, -9, 6, 9], VES(6, -9, 9).concat(top(0, -9)), [box(-6, -9, 6, 9)]);
add("TANK_OPEN", "Open tank", "Open tank", T, [["Tank", "specialisatie"]], "2061", [-7, -5, 7, 5], [left(-7, 2), bottom(0, 5)], [line([-7, -5], [-7, 5], [7, 5], [7, -5])]);
add("TANK_CONE_ROOF", "Opslagtank met kegeldak", "Storage tank, conical roof", T, [["Tank", "specialisatie"]], "X2063", [-7, -8.5, 7, 7], [top(0, -8.5), left(-7, 5)], [line([-7, 7], [-7, -6.5], [0, -8.5], [7, -6.5], [7, 7], [-7, 7])]);
add("TANK_DOME_ROOF", "Opslagtank met bol dak", "Storage tank, dished roof", T, [["Tank", "specialisatie"]], "X8200", [-7, -9, 7, 7], [left(-7, -4), bottom(0, 7)], [line([-7, -6.5], [-7, 7], [7, 7], [7, -6.5]), arc(0, -6.5, 7, 2.5, 180, 0)]);
add("TANK_FLOATING_ROOF", "Opslagtank met drijvend dak", "Storage tank, floating roof", T, [["Tank", "specialisatie"]], null, [-7, -7, 7, 7], [left(-7, 4), bottom(0, 7)], [line([-7, -7], [-7, 7], [7, 7], [7, -7]), box(-6, -3, 6, -1.6)]);
add("VESSEL_CONE_BOTTOM", "Tank met kegelbodem", "Vessel, dished roof and conical bottom", T, [["Vessel", "specialisatie"], ["Tank", "specialisatie"]], "X8008", [-6, -10, 6, 10], [left(-6, -6), top(0, -10), bottom(0, 10)], coneVessel(6, -10, 4, 10), true);
add("VESSEL_HORIZONTAL", "Liggend vat met bolle bodems", "Horizontal vessel, dished ends", T, [["Vessel", "specialisatie"], ["PressureVessel", "specialisatie"], ["Tank", "specialisatie"]], "2062, liggend", [-15, -6, 15, 6], [top(-8, -6), bottom(8, 6), right(15)], lying(-15, 15, 0, 6, 3));
add("VESSEL_JACKETED", "Vat met koel- of verwarmingsmantel", "Jacketed vessel", T, [["Vessel", "specialisatie"], ["Tank", "specialisatie"]], "X2069", [-7.5, -10, 7.5, 10], [left(-7.5, 4), right(7.5, -4), ...TB(10)], [...vessel(0, 6, -10, 10), line([-6, -6], [-7.5, -6], [-7.5, 6], [-6, 6]), line([6, -6], [7.5, -6], [7.5, 6], [6, 6])], true);
add("VESSEL_COIL", "Vat met spiraal", "Vessel with internal coil", T, [["Vessel", "specialisatie"], ["Tank", "specialisatie"]], null, [-6, -10, 8, 10], [right(8, -4), right(8, 6), ...TB(10)], [...vessel(0, 6, -10, 10), line([8, -4], [-3, -4], [3, -2], [-3, 0], [3, 2], [-3, 4], [3, 6], [8, 6])]);
add("VESSEL_INSULATED", "Geïsoleerd vat", "Insulated vessel", T, [["Vessel", "specialisatie"], ["Tank", "specialisatie"]], "X8098", [-7.5, -10, 7.5, 10], TB(10), [...vessel(0, 6, -10, 10), ...[-1, 1].flatMap((s) => [line([s * 7.5, -7], [s * 7.5, 7]), ...[-6, -4, -2, 0, 2, 4, 6].map((y) => line([s * 6, y + 1], [s * 7.5, y - 1]))])], true);
add("VESSEL_SPHERE", "Boltank", "Spherical vessel", T, [["PressureVessel", "specialisatie"], ["Vessel", "specialisatie"]], "X8010", [-7, -7, 7, 9], [top(0, -7), bottom(0, 7)], [ellipse(0, 0, 7), line([-7, 0], [-7, 9], [-5.6, 9], [-5.6, 4.2]), line([7, 0], [7, 9], [5.6, 9], [5.6, 4.2])]);
add("GAS_HOLDER", "Gashouder", "Gas holder", T, [["Tank", "specialisatie"]], null, [-8, -9, 8, 7], [left(-8, 4), bottom(0, 7)], [line([-8, -2], [-8, 7], [8, 7], [8, -2]), line([-6, 4.5], [-6, -7], [6, -7], [6, 4.5]), arc(0, -7, 6, 2, 180, 0), line([-8, 1], [8, 1])]);
add("DRUM", "Vat (drum)", "Barrel or drum", L, [["TransportableContainer", "specialisatie"]], "2067", [-3.5, -5.5, 3.5, 5.5], [top(0, -5.5)], [box(-3.5, -5.5, 3.5, 5.5), ...tubes(-3.5, 3.5, [-4, 4])], true);
add("IBC", "IBC", "IBC", L, [["TransportableContainer", "specialisatie"]], null, [-6, -8, 7.5, 7], [top(0, -8), right(7.5, 3.5)], [box(-6, -6.5, 6, 4.5), box(-1.2, -8, 1.2, -6.5), ...uprights([-2, 2], -6.5, 4.5), ...tubes(-6, 6, [-2.8, 0.9]), box(-6, 4.5, 6, 5.5), box(-5.5, 5.5, -3.5, 7), box(-1, 5.5, 1, 7), box(3.5, 5.5, 5.5, 7), line([6, 3.5], [7.5, 3.5])], true);
// ---------- columns ----------
add("COLUMN_FIXED_BED", "Kolom of reactor met vast bed", "Column or reactor with fixed bed", S, [["ProcessColumn", "specialisatie"]], "X8016", [-4, -14, 4, 14], COL, [...vessel(0, 4, -14, 14), ...[-9.5, -2.5, 2.5, 9.5].flatMap((y) => dash([-4, y], [4, y], 3)), ...cross(-4, -9.5, 4, -2.5), ...cross(-4, 2.5, 4, 9.5)]);
add("COLUMN_TRAY_PACKED", "Kolom met schotels en pakking", "Column with trays and packing", S, [["ProcessColumn", "specialisatie"]], null, [-4, -14, 4, 14], [left(-4, 0), ...TB(14)], [...vessel(0, 4, -14, 14), ...[-10, -2].flatMap((y) => dash([-4, y], [4, y], 3)), ...cross(-4, -10, 4, -2), ...[2.5, 5.5, 8.5].flatMap((y) => dash([-4, y], [4, y], 3))]);
add("COLUMN_FLUID_BED", "Kolom of reactor met wervelbed", "Column or reactor with fluidized bed", S, [["ProcessColumn", "specialisatie"]], "X8014", [-4, -14, 4, 14], TB(14), [...vessel(0, 4, -14, 14), ...dash([-4, 7], [4, 7], 5), ...[-3, -0.5, 2, 4.5].flatMap((y, k) => [-2.6, 0, 2.6].map((x) => ellipse(x + (k % 2 ? 0.7 : -0.4), y, 0.3, 0.3, true)))]);
add("SCRUBBER", "Gaswasser", "Spray scrubber", S, [["ScrubbingSeparator", "exact"]], "X2621", [-6, -10, 6, 8], [top(0, -10), left(-6, 1), right(6, -6), bottom(0, 8)], [hopper, line([0, -10], [0, -7]), ...spray(0, -7, 2.4)]);
// ---------- heating and cooling ----------
add("HX_U_TUBE", "Pijpenbundelwarmtewisselaar, U-pijpen", "Shell and tube heat exchanger, U-tubes", H, [["TubularHeatExchanger", "specialisatie"]], "2513", [-15, -5, 15, 5], [top(-13, -5), bottom(-13, 5), top(-8, -5), bottom(12, 5)], [box(-15, -5, 15, 5), line([-11, -5], [-11, 5]), line([-15, 0], [-11, 0]), ...tubes(-11, 8, [-3, 3]), arc(8, 0, 3, 3, 270, 90)]);
add("HX_COIL", "Warmtewisselaar met spiraalbuis", "Heat exchanger, coiled tube", H, [["HeatExchanger", "specialisatie"], ["TubularHeatExchanger", "specialisatie"]], "2514", [-15, -5, 15, 5], [top(-13, -5), bottom(13, 5), top(8, -5), bottom(-8, 5)], [box(-15, -5, 15, 5), ...uprights([-11, 11], -5, 5), wave(-11, 11, 0, 8, 2.8)]);
add("HX_SPIRAL", "Spiraalwarmtewisselaar", "Spiral heat exchanger", H, [["HeatExchanger", "specialisatie"]], "2517", [-7, -7, 7, 7], [...EQ_LR(7), ...TB(7)], [box(-7, -7, 7, 7), ...[1.6, 3.4, 5.2].map((r) => ellipse(0, 0, r))]);
add("HX_SCRAPED", "Schraapwarmtewisselaar", "Scraped surface heat exchanger", H, [["HeatExchanger", "specialisatie"]], null, [-16.4, -5, 12, 5], [bottom(-8, 5), top(9, -5), top(-5, -5), bottom(6, 5)], [box(-12, -5, 12, 5), ...tubes(-12, 12, [-3.4, 3.4]), ...motor(-14.2, 0), line([-12, 0], [10, 0]), ...[-7, 0, 7].flatMap((x) => [line([x, 0], [x - 1.5, -3.4]), line([x, 0], [x + 1.5, 3.4])])], true);
add("AIR_COOLER", "Luchtgekoelde warmtewisselaar met ventilator", "Air-cooled heat exchanger with fan", H, [["AirCoolingSystem", "exact"], ["HeatExchanger", "specialisatie"]], "X2505", [-7, -8, 7, 8], [left(-7, 5.5), right(7, 5.5)], [box(-7, -8, 7, 8), ...compressor(3.6, 0, -2.5), line([-7, 5.5], [7, 5.5]), ...uprights([-4.5, -3, -1.5, 0, 1.5, 3, 4.5], 4.3, 6.7)]);
add("REBOILER", "Ketelverdamper (reboiler)", "Kettle reboiler", D, [["TubularHeatExchanger", "specialisatie"]], "X8131", [-12, -7, 12, 5], [left(-12, -1.2), left(-12, 3), top(6, -7), bottom(8, 5)], [line([-12, -3.5], [-5, -3.5], [-1, -7], [12, -7], [12, 5], [-12, 5], [-12, -3.5]), line([-9, -3.5], [-9, 5]), line([-12, 0.9], [-9, 0.9]), ...tubes(-9, 6, [-1.2, 3]), arc(6, 0.9, 2.1, 2.1, 270, 90), ...dash([-4, -3.5], [12, -3.5], 6)]);
add("THIN_FILM_EVAPORATOR", "Dunnefilmverdamper", "Thin-film evaporator", D, [["ThinFilmEvaporator", "exact"]], "X8133", [-6, -13.4, 6, 10], [left(-6, -6), right(6, -6), bottom(0, 10)], [line([-6, -8], [6, -8], [6, 4], [0, 10], [-6, 4], [-6, -8]), ...motor(0, -11.2), line([0, -9], [0, -4]), box(-2.6, -4, 2.6, 3), ...uprights([-4.2, 4.2], -5, 4)], true);
add("COOLING_TOWER", "Koeltoren", "Cooling tower", H, [["CoolingTower", "exact"], ["WetCoolingTower", "exact"], ["DryCoolingTower", "generiek"]], "X8114", [-9, -10, 9, 9], [left(-6.9, -1), right(9, 7.5)], [line([-9, 6], [-4.5, -10], [4.5, -10], [9, 6]), box(-9, 6, 9, 9), ...compressor(2.2, 0, -6.6), line([-6.9, -1.5], [0, -1.5]), ...spray(0, -1.5, 2.4)]);
add("FURNACE", "Fornuis of gestookte verhitter", "Furnace or fired heater", H, [["Furnace", "exact"], ["Heater", "specialisatie"]], "X8106 met spiraal", [-10, -11, 10, 8], [left(-10, -2), right(10, -2), top(0, -11)], [box(-8, -8, 8, 8), box(-2, -11, 2, -8), line([-10, -2], [-6, -2]), wave(-6, 6, -2, 6, 2), line([6, -2], [10, -2]), ...burner(-4, 7), ...burner(0, 7), ...burner(4, 7)]);
add("ELECTRIC_HEATER", "Elektrische verhitter", "Electric heater", H, [["ElectricHeater", "exact"]], "X8132", [-10, -6, 7, 6], [top(2.5, -6), bottom(2.5, 6)], [box(-2, -6, 7, 6), box(-10, -4.5, -5, 4.5), line([-6.5, -1.6], [-8.3, -1.6], [-8.3, 1.6], [-6.5, 1.6]), line([-8.3, 0], [-6.9, 0]), ...[-3.2, 0, 3.2].flatMap((y) => [line([-5, y], [-0.3, y]), box(-0.3, y - 0.8, 5.3, y + 0.8), ...uprights([1.1, 2.5, 3.9], y - 0.8, y + 0.8)])]);
add("STEAM_INJECTOR", "Stoominjector", "Steam injector", H, [["Heater", "benadering"], ["InLineMixer", "specialisatie"]], "C0093", [-6, -2, 6, 5], [left(-6), right(6), bottom(-2.5, 5)], [line([-6, 0], [-5, 0]), box(-5, -2, 0, 2), line([0, 0], [4, -2], [4, 2], [0, 0]), line([4, 0], [6, 0]), ...arrow([-2.5, 5], [-2.5, 2])], true);
add("HOLDING_TUBE", "Heethoudbuis", "Holding tube", H, [["TubularHeatExchanger", "benadering"], ["HeatExchanger", "benadering"]], null, [-10, -5, 7.7, 5], [left(-10, -5), left(-10, 5)], [line([-10, -5], [6, -5]), arc(6, -3.33, 1.67, 1.67, 270, 90), line([6, -1.67], [-6, -1.67]), arc(-6, 0, 1.67, 1.67, 90, 270), line([-6, 1.67], [6, 1.67]), arc(6, 3.33, 1.67, 1.67, 270, 90), line([6, 5], [-10, 5])], true);
// ---------- pumps and compressors ----------
const PP = EQ_LR(7.5), R75: Redrawn["bbox"] = [-7.5, -7.5, 7.5, 7.5];
add("PUMP_SCREW", "Schroefpomp (dubbele schroef)", "Screw pump (twin screw)", P, [["RotaryPump", "specialisatie"]], "8092", R75, PP, [...pump(), wave(-4.5, 3, -1.2, 6, 1), wave(-4.5, 3, 1.2, 6, 1)], true);
add("PUMP_PROGRESSIVE_CAVITY", "Excentrische wormpomp (mono)", "Progressive cavity pump", P, [["RotaryPump", "specialisatie"]], "8093", R75, PP, [...pump(), smooth(-4.5, 3, 0, 1.5, 1.7)], true);
add("PUMP_DIAPHRAGM", "Membraanpomp", "Diaphragm pump", P, [["ReciprocatingPump", "specialisatie"], ["Pump", "specialisatie"]], "X8095", R75, PP, [...pump(), arc(3.75, 0, 7.6, 8.7, 120.4, 239.6)]);
add("PUMP_PERISTALTIC", "Slangenpomp", "Peristaltic (hose) pump", P, [["RotaryPump", "specialisatie"]], null, R75, PP, [...pump(), arc(-0.8, 0, 3.6, 3.6, 90, 270), line([-2.6, 0], [1, 0]), ellipse(-3.1, 0, 0.8), ellipse(1.5, 0, 0.8)], true);
add("PUMP_DOSING", "Doseerpomp", "Metering pump", P, [["Pump", "specialisatie"]], "2301 met regelpijl", [-7.5, -8.5, 8.5, 7.5], PP, [...pump(), ...arrow([-7, 7], [8.5, -8.5], 1.4)], true);
add("PUMP_JET", "Straalpomp (ejecteur)", "Jet pump (ejector)", P, [["EjectorPump", "exact"]], "X8096", R75, [...PP, bottom(0, 7.5)], [...pump(), arc(0, -10.5, 8, 8, 44.6, 135.4), arc(0, 10.5, 8, 8, 224.6, 315.4)]);
add("PUMP_SUBMERSIBLE", "Dompelpomp", "Submersible pump", P, [["CentrifugalPump", "specialisatie"]], null, [-6, -15.5, 9, 6], [left(-6), top(9, -15)], [...pump(6), ...motor(0, -10.5, 2.4), line([0, -8.1], [0, -6]), line([6, 0], [9, 0], [9, -15]), line([-6, -14], [6, -14]), level(-4, -14)]);
add("VACUUM_PUMP", "Vloeistofringvacuümpomp", "Liquid ring vacuum pump", P, [["RotaryCompressor", "specialisatie"], ["Compressor", "specialisatie"]], "X8162", R75, PP, [...compressor(), ellipse(0, 0, 1.6), ...[0, 60, 120, 180, 240, 300].map((d) => { const c = Math.cos((d * Math.PI) / 180), s = Math.sin((d * Math.PI) / 180); return line([1.6 * c, 1.6 * s], [3.2 * c, 3.2 * s]); })], true);
add("COMPRESSOR_CENTRIFUGAL", "Centrifugaalcompressor", "Centrifugal compressor", P, [["CentrifugalCompressor", "exact"]], "X8179", R75, PP, [...compressor(), line([-7.5, 0], [7.5, 0])]);
add("COMPRESSOR_PISTON", "Zuigercompressor", "Reciprocating compressor", P, [["ReciprocatingCompressor", "exact"]], "X8097", R75, PP, [...compressor(), line([-3.5, 0], [2, 0]), line([2, -2.4], [2, 2.4])]);
add("COMPRESSOR_SCREW", "Schroefcompressor", "Screw compressor", P, [["RotaryCompressor", "exact"]], "X8161", R75, PP, [...compressor(), wave(-4, 4, -1.2, 6, 1), wave(-4, 4, 1.2, 6, 1)]);
add("TURBINE", "Turbine", "Turbine", P, [["Turbine", "exact"], ["SteamTurbine", "generiek"], ["GasTurbine", "generiek"]], "2571", [-4, -6, 4, 6], [left(-4), right(4)], [line([-4, -3], [4, -6], [4, 6], [-4, 3], [-4, -3])]);
// ---------- separating ----------
add("FILTER_PRESS", "Filterpers", "Filter press", S, [["LiquidFilter", "specialisatie"]], "X2611", [-10, -6, 10, 6], [left(-10, -4), right(10, 4), bottom(0, 6)], [box(-10, -6, 10, 6), ...[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].flatMap((x, k) => (k % 2 ? [line([x, -5], [x, 5])] : dash([x, -6], [x, 6], 4)))], true);
add("FILTER_CARTRIDGE", "Kaarsen-, patronen- of zakkenfilter (vloeistof)", "Cartridge, candle or bag filter (liquid)", S, [["LiquidFilter", "specialisatie"]], "X8117", [-6, -10, 6, 10], [left(-6, -7), right(6, -7), ...TB(10)], [filterBox, line([-6, -4], [-2, -4]), line([2, -4], [6, -4]), ...dash([-2, -4], [-2, 4], 4), ...dash([2, -4], [2, 4], 4), ...dash([-2, 4], [2, 4], 2)], true);
add("FILTER_GAS", "Gasfilter, algemeen", "Gas filter, general", S, [["GasFilter", "exact"]], "X8122", [-6, -10, 6, 10], [left(-6), ...TB(10)], [filterBox, ...dash([-6, -6], [6, -6], 4), ...dash([-6, 4], [0, 10], 3), ...dash([0, 10], [6, 4], 3)]);
add("FILTER_BAG", "Doekenfilter (stofafscheider)", "Bag filter (dust collector)", S, [["GasFilter", "specialisatie"]], "X8022", [-6, -10, 6, 10], [left(-6, 0), right(6, -8), ...TB(10)], [filterBox, line([-6, -4], [-2, -4]), line([2, -4], [6, -4]), ...dash([-2, -4], [-2, 3], 3), ...dash([2, -4], [2, 3], 3), ...dash([-2, 3], [2, 3], 2), ...dash([-6, 4], [0, 10], 3), ...dash([0, 10], [6, 4], 3)], true);
add("FILTER_HEPA", "HEPA-filter", "HEPA filter", S, [["GasFilter", "specialisatie"]], "X8024", [-6, -10, 6, 10], [left(-6), ...TB(10)], [filterBox, ...dash([-6, -6], [6, -6], 4), ...dash([-6, 4], [0, 10], 3), ...dash([0, 10], [6, 4], 3), line([-4.6, -1.5], [-4.6, 1.5]), line([-3, -1.5], [-3, 1.5]), line([-4.6, 0], [-3, 0]), line([-0.4, -1.5], [-2, -1.5], [-2, 1.5], [-0.4, 1.5]), line([-2, 0], [-0.8, 0]), line([0.6, 1.5], [0.6, -1.5], [2, -1.5], [2, 0], [0.6, 0]), line([2.9, 1.5], [3.7, -1.5], [4.6, 1.5]), line([3.2, 0.5], [4.3, 0.5])], true);
add("ION_EXCHANGER", "Ionenwisselaar (ontharder)", "Ion exchanger (softener)", S, [["LiquidFilter", "specialisatie"]], "X8020", [-6, -10, 6, 10], TB(10), [filterBox, ...dash([-6, -6], [6, -6], 4), ...dash([-6, 6], [6, 6], 4), line([-3.6, -1.6], [-3.6, 1.6]), ellipse(-0.6, 0, 1.4, 1.6), line([2, 1.6], [2, -1.6], [4, 1.6], [4, -1.6])]);
add("UV_UNIT", "UV-desinfectie", "UV disinfection unit", S, [["Filter", "benadering"]], null, [-10, -4, 10, 4], [left(-10), right(10)], [...lying(-10, 10, 0, 4, 1.5), box(-7, -0.8, 7, 0.8), ...[-5, 0, 5].flatMap((x) => [line([x, -1.6], [x, -2.9]), line([x, 1.6], [x, 2.9])])], true);
add("HYDROCYCLONE", "Hydrocycloon", "Hydrocyclone", S, [["MechanicalSeparator", "specialisatie"]], null, [-3.5, -11, 3.5, 11], [left(-3.5, -7), top(0, -11), bottom(0, 11)], [line([-3.5, -9], [3.5, -9], [3.5, -5], [0.7, 11], [-0.7, 11], [-3.5, -5], [-3.5, -9]), line([0, -11], [0, -5])]);
add("KNOCKOUT_DRUM", "Vloeistofafscheider met demister", "Knock-out drum with demister", S, [["GravitationalSeparator", "specialisatie"], ["Vessel", "specialisatie"]], null, [-6, -12, 6, 12], [left(-6, 0), ...TB(12)], [...vessel(0, 6, -12, 12), ...tubes(-6, 6, [-7.5, -5]), ...[-5, -3, -1, 1, 3].map((x) => line([x, -5], [x + 2, -7.5]))]);
add("SETTLER", "Bezinker (zwaartekrachtscheider)", "Gravity separator, settler", S, [["GravitationalSeparator", "exact"]], "X8031", [-6, -8, 6, 8], SEP, [hopper, ...arrow([0, -6], [0, 2], 1.4)]);
add("SEPARATOR_THREE_PHASE", "Driefasenscheider", "Three-phase separator", S, [["GravitationalSeparator", "specialisatie"]], null, [-15, -6, 15, 6], [left(-15), top(0, -6), bottom(-5, 6), bottom(10, 6)], [...lying(-15, 15, 0, 6, 3), line([6, 5.9], [6, -1.5]), line([-14.8, -1.5], [14.8, -1.5]), line([-14.6, 2], [6, 2]), level(-9, -1.5)]);
add("SEPARATOR_ELECTROSTATIC", "Elektrostatisch filter", "Electrostatic precipitator", S, [["ElectricalSeparator", "exact"]], "X8125", [-6, -8, 6, 8], SEP, [hopper, line([-3.6, -1], [-0.8, -1]), line([-0.8, -3], [-0.8, 1]), line([0.8, -3], [0.8, 1]), line([0.8, -1], [3.6, -1])]);
add("SEPARATOR_MAGNETIC", "Magneetafscheider", "Magnetic separator", S, [["ElectricalSeparator", "benadering"], ["Separator", "specialisatie"]], "X8127", [-6, -8, 6, 8], SEP, [hopper, line([2.2, -3], [-1.8, -3], [-1.8, 1], [2.2, 1], [2.2, -0.2], [-0.5, -0.2], [-0.5, -1.8], [2.2, -1.8], [2.2, -3])], true);
add("METAL_DETECTOR", "Metaaldetector", "Metal detector", S, [], null, [-9, -6, 9, 6], [left(-9, 2), right(9, 2)], [box(-4, -6, 4, 6), line([-9, 2], [9, 2]), box(-2, -2, 2, 2), line([1.5, -3], [2.6, -4.4]), line([0, -3], [0, -4.6]), line([-1.5, -3], [-2.6, -4.4])], true);
add("SIEVE_VIBRATING", "Trilzeef", "Vibrating sieve", S, [["VibratingSieve", "exact"]], "X2605", [-6, -8, 6, 8], [top(0, -8), right(6, 1), bottom(0, 8)], [hopper, ...dash([-6, -8], [6, 3], 6), ...arrow([0, -3.8], [3.4, -0.7]), ...arrow([4.4, -2.2], [1, -5.3])], true);
// ---------- drying, size reduction, mixing ----------
add("DRYER", "Droger, algemeen", "Dryer, general", D, [["Dryer", "exact"], ["ConvectionDryer", "generiek"]], "C0046", [-8, -9, 8, 9], DRY, [dryer]);
add("DRYER_DRUM", "Trommeldroger", "Rotary drum dryer", D, [["Dryer", "specialisatie"], ["HeatedSurfaceDryer", "specialisatie"]], "X8044", [-8, -9, 8, 9], DRY, [dryer, ellipse(0, -0.5, 4), arc(0, -0.5, 5.6, 5.6, 230, 310)], true);
add("CRUSHER_JAW", "Kaakbreker", "Jaw crusher", M, [["Crusher", "specialisatie"]], "X8047", [-9, -6, 9, 6], TB(6), [...crusher, line([-5.5, 0], [0.8, 0]), ellipse(2.6, 0, 1.8)]);
add("CRUSHER_ROLLER", "Walsenbreker", "Roller crusher", M, [["Crusher", "specialisatie"]], "X8048", [-9, -6, 9, 6], TB(6), [...crusher, ellipse(-2, 0, 2), ellipse(2, 0, 2)]);
add("MILL_HAMMER", "Hamermolen", "Hammer mill", M, [["Mill", "specialisatie"]], "X8050", [-9, -6, 9, 6], TB(6), [...mill, ...cross(-2.6, -1.8, 2.6, 3.4), ...[[-2.6, -1.8, 1, -1], [2.6, 3.4, 1, -1], [-2.6, 3.4, 1, 1], [2.6, -1.8, 1, 1]].map(([x, y, a, b]) => line([x - a, y - b], [x + a, y + b]))], true);
add("KNEADER", "Kneder", "Kneader", M, [["Kneader", "exact"]], "X8134", [-11, -6, 9, 6], [top(-6, -6), top(-3, -6), bottom(6, 6)], [box(-9, -6, 9, 6), line([-11, 0], [-6, 0], [-2.5, -2.4], [3, 2.6], [6.5, 0], [9, 0])], true);
// ---------- transport ----------
add("CONVEYOR_SCREW", "Schroeftransporteur", "Screw conveyor", L, [["StationaryTransportSystem", "specialisatie"], ["Conveyor", "specialisatie"]], "8063", [-17, -5, 15, 5], [top(-13, -5), bottom(13, 5)], [box(-15, -5, 15, 5), line([-17, 0], [15, 0]), wave(-11, 11, 0, 6, 3.6)], true);
add("CONVEYOR_VIBRATING", "Triltransporteur", "Vibrating conveyor", L, [["StationaryTransportSystem", "specialisatie"], ["Conveyor", "specialisatie"], ["Feeder", "specialisatie"]], "X8064", [-13, -4, 13, 4], [top(-11, -4), bottom(11, 4)], [box(-13, -4, 13, 4), ...arrow([-3, -1.2], [3, -1.2]), ...arrow([3, 1.2], [-3, 1.2])], true);
add("CONVEYOR_ROLLER", "Rollenbaan", "Roller conveyor", L, [["StationaryTransportSystem", "specialisatie"], ["Conveyor", "specialisatie"]], "X8142", [-15, -1.8, 15, 1.8], [left(-15), right(15)], [box(-15, 0, 15, 1.6), ...[-11, -5.5, 0, 5.5, 11].map((x) => ellipse(x, 0, 1.8))]);
add("BUCKET_ELEVATOR", "Bekerelevator", "Bucket elevator", L, [["StationaryTransportSystem", "specialisatie"], ["Conveyor", "specialisatie"]], "X8065", [-7, -12, 7, 12], [left(-7, 7), right(7, -6)], [box(-7, -12, 7, 12), ellipse(0, -8, 2), ellipse(0, 8, 2), ...uprights([-2, 2], -8, 8), ...[-6, -2, 2, 6].flatMap((y) => [line([-2, y], [-4.6, y], [-4.6, y + 1.8], [-2, y + 2.6]), line([2, y], [4.6, y], [4.6, y - 1.8], [2, y - 2.6])])], true);
add("PALLETIZER", "Palletiseermachine", "Palletizer", L, [["PackagingSystem", "specialisatie"]], "X8145", [-7, -8, 7, 8], [left(-7, 2), right(7, 2)], [box(-7, -8, 7, 8), ...[-5, -2.8, -0.6].flatMap((y, r) => [box(-5, y, 5, y + 2.2), ...uprights(r % 2 ? [-1.7, 1.7] : [-3.3, 0, 3.3], y, y + 2.2)]), line([-5.5, 2.2], [5.5, 2.2]), ...arrow([4.5, 5], [-4.5, 5], 1.2)], true);
// ---------- valves ----------
const VB: Redrawn["bbox"] = [-5, -2.5, 5, 2.5];
add("PLUG_VALVE", "Plugkraan", "Plug valve", V, [["PlugValve", "exact"]], null, VB, VP, [bowtie, box(-1.3, -2, 1.3, 2)]);
add("ANGLE_VALVE", "Haakse afsluiter", "Angle valve", V, [["AngleValve", "exact"], ["AnglePlugValve", "generiek"], ["AngleBallValve", "generiek"]], "2102", [-5, -2.5, 2.5, 5], [left(-5), bottom(0, 5)], [line([0, 0], [-5, -2.5], [-5, 2.5], [0, 0], [-2.5, 5], [2.5, 5], [0, 0])]);
add("ANGLE_GLOBE_VALVE", "Haakse klepafsluiter", "Angle globe valve", V, [["AngleGlobeValve", "exact"]], "X8069", [-5, -2.5, 2.5, 5], [left(-5), bottom(0, 5)], [line([0, 0], [-5, -2.5], [-5, 2.5], [0, 0], [-2.5, 5], [2.5, 5], [0, 0]), ellipse(0, 0, 1.2, 1.2, true)]);
add("THREE_WAY_BALL_VALVE", "Driewegkogelkraan", "Three-way ball valve", V, [["OperatedValve", "specialisatie"], ["BallValve", "specialisatie"]], "X8073", [-5, -2.5, 5, 5], [...VP, bottom(0, 5)], [ellipse(0, 0, 2), line([-1.8, -0.9], [-5, -2.5], [-5, 2.5], [-1.8, 0.9]), line([1.8, -0.9], [5, -2.5], [5, 2.5], [1.8, 0.9]), line([-0.9, 1.8], [-2.5, 5], [2.5, 5], [0.9, 1.8])], true);
add("FOUR_WAY_VALVE", "Vierwegklep", "Four-way valve", V, [["OperatedValve", "specialisatie"]], null, [-5, -5, 5, 5], [...VP, top(0, -5), bottom(0, 5)], [bowtie, line([0, 0], [-2.5, 5], [2.5, 5], [0, 0], [-2.5, -5], [2.5, -5], [0, 0])]);
add("CHECK_VALVE_GLOBE", "Terugslagklep, klepmodel", "Globe check valve", V, [["GlobeCheckValve", "exact"]], "X2113", [-5.9, -3.4, 5, 2.5], VP, [bowtie, ellipse(0, 0, 1.2, 1.2, true), ellipse(-5, -2.5, 0.9, 0.9, true)]);
add("BREATHER_VALVE", "Ademventiel (over- en onderdruk)", "Breather valve (pressure and vacuum)", V, [["BreatherValve", "exact"]], "X8088", [-5.9, -3.4, 5.9, 3.4], VP, [bowtie, ellipse(-5, -2.5, 0.9, 0.9, true), ellipse(5, 2.5, 0.9, 0.9, true)], true);
add("FLOAT_VALVE", "Vlotterklep", "Float valve", V, [["OperatedValve", "specialisatie"]], null, [-5, -2.5, 9.5, 7], VP, [bowtie, line([0, 0], [8, 5.5]), ellipse(8, 5.5, 1.5)]);
add("PINCH_VALVE", "Knijpklep", "Pinch valve", V, [["OperatedValve", "specialisatie"]], null, VB, VP, [line([-5, -2.5], [-5, 2.5]), line([5, -2.5], [5, 2.5]), arc(0, -2.5, 5, 1.8, 0, 180), arc(0, 2.5, 5, 1.8, 180, 0)], true);
add("KNIFE_GATE_VALVE", "Plaatafsluiter (messchuif)", "Knife gate valve", V, [["GateValve", "specialisatie"]], null, [-5, -5, 5, 2.5], VP, [bowtie, line([-0.8, -5], [0.8, -5], [0.8, 1.6], [0, 2.5], [-0.8, 1.6], [-0.8, -5])]);
add("RUPTURE_DISC", "Breekplaat", "Rupture disc", V, [["RuptureDisc", "exact"]], "X8080", [-1.75, -3.5, 1.75, 3.5], [left(-1.75), right(1.75)], [box(-1.75, -3.5, 1.75, 3.5), line([-0.8, -3.5], [-0.8, -2]), arc(-0.8, 0, 1.6, 2, 270, 90), line([-0.8, 2], [-0.8, 3.5])]);
add("FLAME_ARRESTOR", "Vlamdover", "Flame arrestor", V, [["FlameArrestor", "exact"]], "2036", [-1.75, -3.5, 1.75, 3.5], [left(-1.75), right(1.75)], [box(-1.75, -3.5, 1.75, 3.5), line([0, -3.5], [0, 3.5]), ...tubes(-1.75, 1.75, [-1.75, 0, 1.75])]);
// ---------- piping ----------
add("REDUCER_ECCENTRIC", "Verloopstuk, excentrisch", "Reducer, eccentric", C, [["PipeReducer", "specialisatie"]], null, [-5, -2.5, 5, 2.5], [left(-5), right(5, 1)], [line([-5, -2.5], [5, -0.5], [5, 2.5], [-5, 2.5], [-5, -2.5])], true);
add("SPECTACLE_BLIND", "Brilflens, open stand", "Spectacle blind, open", C, [["PipeFitting", "benadering"]], "2045", [-1.5, -6, 1.5, 1.5], [left(-1.5), right(1.5)], [ellipse(0, 0, 1.5), ellipse(0, -3, 1.5, 1.5, true), line([0, -4.5], [0, -6])]);
add("SPADE", "Steekschijf, dicht", "Spade (blind disc)", C, [["PipeFitting", "benadering"]], "C0097", [-1.5, -6, 1.5, 1.5], [left(-1.5), right(1.5)], [ellipse(0, 0, 1.5, 1.5, true), line([0, -1.5], [0, -6])]);
add("STRAINER_BASKET", "Zeef in leiding (korfzeef)", "Strainer (basket type)", C, [["Strainer", "specialisatie"]], "X8090", [-2, -4, 2, 4], [left(-2), right(2)], [box(-2, -4, 2, 4), ...dash([-2, -4], [2, 4], 4)]);
add("STRAINER_CONE", "Kegelzeef", "Conical strainer", C, [["Strainer", "specialisatie"]], "X8150", [-2, -4, 2, 4], [left(-2), right(2)], [box(-2, -4, 2, 4), ...dash([-2, -4], [2, 0], 3), ...dash([2, 0], [-2, 4], 3)]);
add("STATIC_MIXER", "Statische menger", "Static mixer", M, [["StaticMixer", "exact"], ["InLineMixer", "exact"]], "X2673, langwerpig", [-12, -2.5, 12, 2.5], EQ_LR(12), [box(-12, -2.5, 12, 2.5), ...[-7.5, 0, 7.5].map((x) => mix(x, 0, 2.4, 1.8))], true);
add("SWING_PANEL", "Omschakelpaneel met zwenkbochten", "Flow plate (swing-bend panel)", C, [["PipingNetworkSystem", "benadering"]], null, [-8, -8, 8, 8], [top(0, -8), bottom(-5, 8), bottom(0, 8), bottom(5, 8)], [box(-8, -6, 8, 6), line([0, -8], [0, -3.8]), ...[[0, -3], [-5, 3], [0, 3], [5, 3]].map(([x, y]) => ellipse(x, y, 0.8)), ...[-5, 0, 5].map((x) => line([x, 3.8], [x, 8])), line([-0.4, -2.3], [-4.6, 2.3]), line([0.35, -2.5], [-3.9, 2.6])], true);
add("PIPE_JACKETED", "Leiding met mantel", "Jacketed pipe", C, [], "X409", [-8, -2, 8, 2], [left(-8), right(8)], [line([-8, 0], [8, 0]), box(-6, -2, 6, 2)], true);
add("PIPE_TRACED", "Leiding met tracing", "Traced pipe", C, [], "C0106", [-8, -1.5, 8, 0], [left(-8), right(8)], [line([-8, 0], [8, 0]), line([-7, -1.5], [-2.5, -1.5]), line([-1.5, -1.5], [-0.8, -1.5]), line([0.8, -1.5], [1.5, -1.5]), line([2.5, -1.5], [7, -1.5])], true);
add("SIPHON", "Sifon (waterslot)", "Siphon (water seal)", C, [["PipeFitting", "benadering"]], "2038", [-4, -3, 4, 4], [left(-4, -3), right(4, 0)], [line([-4, -3], [-1, -3], [-1, 4], [1, 4], [1, 0], [4, 0])]);
add("VENT_ATMOSPHERE", "Afblaas naar buitenlucht", "Vent to atmosphere", C, [["VentLine", "specialisatie"], ["EquipmentVent", "generiek"]], "2039", [0, -3, 7, 3], [left(0)], [line([0, 0], [5, 0]), line([4, -3], [7, 0], [4, 3])]);
// ---------- measuring and control ----------
const bubble = ellipse(0, 0, 5.5), IF: [string, Quality][] = [["ProcessInstrumentationFunction", "specialisatie"]], IB: Redrawn["bbox"] = [-5.5, -5.5, 5.5, 5.5], IP = [...EQ_LR(5.5), ...TB(5.5)];
add("INST_BEHIND_PANEL", "Instrument achter paneel", "Instrument behind panel", I, IF, null, IB, IP, [bubble, ...dash([-5.5, 0], [5.5, 0], 5)]);
add("INST_SHARED_FIELD", "Procesbesturing (DCS), in het veld", "Shared display and control (DCS), field", I, IF, null, IB, IP, [bubble, box(-5.5, -5.5, 5.5, 5.5)]);
add("INST_SHARED_CENTRAL", "Procesbesturing (DCS), in de regelkamer", "Shared display and control (DCS), control room", I, IF, null, IB, IP, [bubble, box(-5.5, -5.5, 5.5, 5.5), line([-5.5, 0], [5.5, 0])]);
add("INST_COMPUTER", "Computerfunctie", "Computer function", I, IF, null, [-5.5, -4.76, 5.5, 4.76], [...EQ_LR(5.5), ...TB(4.76)], [line([-5.5, 0], [-2.75, -4.76], [2.75, -4.76], [5.5, 0], [2.75, 4.76], [-2.75, 4.76], [-5.5, 0]), line([-5.5, 0], [5.5, 0])]);
add("INST_PLC", "PLC-functie", "PLC function", I, IF, null, IB, IP, [box(-5.5, -5.5, 5.5, 5.5), line([0, -5.5], [5.5, 0], [0, 5.5], [-5.5, 0], [0, -5.5]), line([-5.5, 0], [5.5, 0])]);
add("FLOW_TURBINE", "Turbineflowmeter", "Turbine flow meter", I, [["TurbineFlowMeter", "exact"]], null, [-3.5, -2.5, 3.5, 2.5], [left(-3.5), right(3.5)], [box(-3.5, -2.5, 3.5, 2.5), line([-3.5, 0], [3.5, 0]), ellipse(0, -1.1, 0.6, 1.1), ellipse(0, 1.1, 0.6, 1.1)]);
add("FLOW_VENTURI", "Venturibuis", "Venturi tube", I, [["VenturiTube", "exact"]], null, [-6, -2.5, 6, 2.5], [left(-6), right(6)], [line([-6, -2.5], [-1.5, -0.8], [6, -2.5], [6, 2.5], [-1.5, 0.8], [-6, 2.5], [-6, -2.5])]);
add("FLOW_NOZZLE", "Meetflens (flowmeting)", "Orifice plate (flow measurement)", I, [["VolumeFlowMeasuringElement", "specialisatie"], ["FlowMeasuringElement", "specialisatie"]], null, [-3, -4, 3, 3], [left(-3), right(3)], [line([-3, 0], [3, 0]), line([0, -3], [0, -0.6]), line([0, 0.6], [0, 3]), ...uprights([-1, 1], -4, 0)]);
add("LEVEL_GLASS", "Peilglas", "Level gauge glass", I, [], null, [-1.5, -8, 1.5, 8], TB(8), [box(-1.5, -6, 1.5, 6), line([0, -8], [0, -6]), line([0, 6], [0, 8]), line([-1.5, 0], [1.5, 0]), line([-0.8, -1.2], [0.8, -1.2], [0, 0], [-0.8, -1.2])]);
add("THERMOWELL", "Beschermbuis voor temperatuuropnemer", "Thermowell", I, [], null, [-2, -3, 2, 5], [top(0, -3)], [line([0, -3], [0, -1.5]), line([-2, -1.5], [2, -1.5]), line([-0.7, -1.5], [-0.7, 4.3]), line([0.7, -1.5], [0.7, 4.3]), arc(0, 4.3, 0.7, 0.7, 0, 180)], true);
// ---------- actuators ----------
const ACT: [string, Quality][] = [["ControlledActuator", "benadering"]], ON = [bottom(0, 0)];
add("ACTUATOR_HANDWHEEL", "Handwiel", "Handwheel", A, ACT, null, [-3.5, -7, 3.5, 0], ON, [line([0, 0], [0, -5]), line([-3.5, -5], [3.5, -5]), arc(0, -5, 3.5, 2, 180, 0)]);
add("ACTUATOR_LEVER", "Handhefboom", "Hand lever", A, ACT, null, [-1, -7, 6, 0], ON, [line([0, 0], [0, -4]), line([-1, -3.6], [6, -7])]);
add("ACTUATOR_SPRING", "Veer", "Spring", A, ACT, null, [-1.8, -9, 1.8, 0], ON, [line([0, 0], [0, -1.5], [-1.8, -2.4], [1.8, -4], [-1.8, -5.6], [1.8, -7.2], [0, -8], [0, -9]), line([-1.8, -9], [1.8, -9])]);

/** symbols whose drawing follows the standard, in symbols.ts and in the reference file under another number */
for (const [id, n] of Object.entries({ PID_THREE_WAY_VALVE: "2103", PID_NEEDLE_VALVE: "X8076", PID_OPERATED_VALVE: "2101", PID_GENERIC_VALVE: "2101", PID_SIGHT_GLASS: "2034", PID_DRAIN_FUNNEL: "2040", PID_MOTOR: "C0082", PID_FAN: "X8164", PID_SILO: "2064" })) NORM[`${id}_SHAPE`] = iso(n);

/** where pipes attach on the symbols of the DEXPI reference drawing */
export const REFERENCE_POINTS: Record<string, ConnectionPoint[]> = Object.fromEntries(
  Object.entries({
    VESSEL_WITH_DISHED_HEADS: [top(0, -15), left(-10, -10), bottom(0, 15)], CENTRIFUGAL_PUMP: PP, RECIPROCATING_PUMP: PP,
    BALL_VALVE: VP, GLOBE_VALVE: VP, BUTTERFLY_VALVE: VP, SWING_CHECK_VALVE: VP, STUDIO_CHECK_VALVE: EQ_LR(7), ANGLE_SAFETY_VALVE_SPRING_LOADED: [bottom(0, 5), right(5)],
    REDUCER_GENERAL: VP, PID_GENERIC_VALVE: VP, PID_GENERIC_INLINE: EQ_LR(4), T_TYPE_CONNECTION: [left(-10), right(10), top(0, -10)], BLIND_COVER: [left(0)], NOZZLE: [left(0), right(5)],
    PLATE_TYPE_HEAT_EXCHANGER: [top(-12.5, -5), top(12.5, -5), bottom(-12.5, 5), bottom(12.5, 5)], CORIOLIS_FLOW_METER: EQ_LR(3.5), ISA_BUBBLE_FIELD: IP, ISA_BUBBLE_CENTRAL: IP, ISA_BUBBLE_AUXILIARY: IP,
    ISA_DIAPHRAGM_ACTUATOR: ON, CONTROLLED_ACTUATOR: [left(0)], FLOATING_HEAD_TUBE_BUNDLE_HEAT_EXCHANGER: [top(-15, -5), bottom(-15, 5), top(-9, -5), bottom(9, 5)],
    ARROW_FOR_INLET_OF_ESSENTIAL_SUBSTANCES: [right(0)], ARROW_FOR_OUTLET_OF_ESSENTIAL_SUBSTANCES: [left(0)], GENERIC_EQUIPMENT: [...EQ_LR(10), ...TB(8)],
    MANHOLE: [], PIPING_INSULATED: [], SLOPE: [], DIRECTION_OF_FLOW_SHAPE_FOR_PRIMARY_SEGMENT: [], DIRECTION_OF_FLOW_SHAPE_FOR_SECONDARY_SEGMENT: [],
    INSTRUMENTATION_BUBBLE_SHAPE_FIELD: [...EQ_LR(6.75), ...TB(3.75)], INSTRUMENTATION_BUBBLE_SHAPE_CENTRAL: [...EQ_LR(6.75), ...TB(3.75)],
  }).map(([id, p]) => [/_SHAPE/.test(id) ? id : `${id}_SHAPE`, p]),
);

/** second drawings of an object that is already in the library; not offered as an object */
export const SUPERSEDED = new Set(["STUDIO_BALL_VALVE", "STUDIO_BUTTERFLY_VALVE", "STUDIO_PIPE_REDUCER", "STUDIO_PIPE_BRANCH", "STUDIO_BLIND_FLANGE", "STUDIO_OFF_PAGE_CONNECTOR", "STUDIO_MIXPROOF_VALVE", "STUDIO_POSITIVE_DISPLACEMENT_PUMP"].map((n) => `${n}_SHAPE`));

/** corrections to how well a symbol of the reference file fits a class; null takes it off the class */
export const FIT: [cls: string, symbol: string, quality: Quality | null][] = [
  ["Crusher", "ROLLER_MILL_SHAPE", null], ["Mill", "ROLLER_MILL_SHAPE", "specialisatie"], ["Grinder", "ROLLER_MILL_SHAPE", "benadering"], ["Mill", "STUDIO_GRINDER_SHAPE", "generiek"],
  ["StaticMixer", "STUDIO_MIXER_SHAPE", null], ["HeatExchanger", "STUDIO_COOLER_SHAPE", "specialisatie"], ["HeatExchanger", "STUDIO_CONDENSER_SHAPE", "specialisatie"], ["AirCoolingSystem", "STUDIO_COOLER_SHAPE", null],
  ["GasFilter", "FILTER_SHAPE", null], ["SedimentalCentrifuge", "STUDIO_DISC_STACK_CENTRIFUGE_SHAPE", "specialisatie"], ["SedimentalCentrifuge", "STUDIO_DECANTER_CENTRIFUGE_SHAPE", "specialisatie"],
  ["HeatExchanger", "STUDIO_TUBULAR_HEAT_EXCHANGER_SHAPE", "specialisatie"], ["HeatExchanger", "FLOATING_HEAD_TUBE_BUNDLE_HEAT_EXCHANGER_SHAPE", "specialisatie"], ["TubularHeatExchanger", "FLOATING_HEAD_TUBE_BUNDLE_HEAT_EXCHANGER_SHAPE", "specialisatie"],
  ["TubularHeatExchanger", "STUDIO_TUBULAR_HEAT_EXCHANGER_SHAPE", "specialisatie"], ["TubularHeatExchanger", "STUDIO_SHELL_AND_TUBE_HEAT_EXCHANGER_SHAPE", "exact"], ["LiquidFilter", "STUDIO_DEPTH_FILTER_SHAPE", "specialisatie"], ["Filter", "STUDIO_DEPTH_FILTER_SHAPE", "specialisatie"],
  ["LiquidFilter", "FILTER_SHAPE", "exact"], ["LiquidFilter", "STUDIO_MEMBRANE_MODULE_SHAPE", "specialisatie"], ["LiquidFilter", "STUDIO_ROTARY_VACUUM_DRUM_FILTER_SHAPE", "specialisatie"], ["ConvectionDryer", "STUDIO_SPRAY_DRYER_SHAPE", "specialisatie"],
  ["ConvectionDryer", "STUDIO_FLUID_BED_DRYER_SHAPE", "specialisatie"], ["ConvectionDryer", "STUDIO_BELT_DRYER_SHAPE", "specialisatie"], ["ConvectionDryer", "STUDIO_TRAY_DRYER_SHAPE", "specialisatie"], ["Dryer", "STUDIO_FREEZE_DRYER_SHAPE", "specialisatie"],
  ["Vessel", "STUDIO_AGITATED_VESSEL_SHAPE", "specialisatie"], ["Tank", "STUDIO_AGITATED_VESSEL_SHAPE", "specialisatie"], ["ThinFilmEvaporator", "STUDIO_MULTI_EFFECT_EVAPORATOR_SHAPE", "benadering"],
];

/** valves with something on top (a handwheel, a bonnet), alike at both ends: never drawn upside down */
export const UPRIGHT = new Set(Object.entries(OWN_SYMBOLS).filter(([id, s]) => s.group === "Kleppen" && s.points.some((p) => p.angle === 0) && id !== "PID_ROTARY_VALVE_SHAPE").map(([id]) => id));
/** symbols a pipe ends in */
export const TERMINAL = new Set([...Object.entries(OWN_SYMBOLS).filter(([, s]) => s.points.length === 1 && s.points[0].angle === 180).map(([id]) => id), ...TOP_FED, "BLIND_COVER_SHAPE"]);
