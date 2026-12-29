/**
 * Our own additions to the symbol library: objects that occur in real P&IDs and for which the
 * reference library has no symbol. Drawn here in the usual ISO 10628 / ISA manner, not taken from any
 * drawing. Units are mm, y points down.
 *
 * A symbol on a pipe has its pipe along the x axis, in at the left. A symbol at the end of a pipe has
 * one connection point only, at the left.
 */
type Pt = [number, number];
export type Quality = "exact" | "generiek" | "specialisatie" | "benadering";
/** where a pipe attaches, and the direction it leaves in (degrees, 0 = right, 90 = down) */
export interface ConnectionPoint { x: number; y: number; angle: number }
export interface OwnSymbol {
  name: string;
  group: string;
  food?: boolean;
  classes: [string, Quality][];
  bbox: [number, number, number, number];
  points: ConnectionPoint[];
  xml: string;
}

// ---------- primitives ----------
const EQUIPMENT = [128, 0, 0], PIPING = [128, 128, 0];
const dbl = (name: string, v: number) => `<Data property="${name}"><Double>${v}</Double></Data>`;
const point = ([x, y]: Pt) => `<AggregatedDataValue type="Core/Diagram.Point">${dbl("X", x)}${dbl("Y", y)}</AggregatedDataValue>`;
const stroke = (c: number[], w: number) =>
  `<Data property="Stroke"><AggregatedDataValue type="Core/Diagram.Stroke"><Data property="Color"><AggregatedDataValue type="Core/Diagram.Color">${["B", "G", "R"].map((n, i) => `<Data property="${n}"><Integer>${c[2 - i]}</Integer></Data>`).join("")}</AggregatedDataValue></Data><Data property="DashStyle"><DataReference data="Core/Diagram.DashStyle.Solid"/></Data>${dbl("Width", w)}</AggregatedDataValue></Data>`;
const fill = (solid: boolean) => `<Data property="FillStyle"><DataReference data="Core/Diagram.FillStyle.${solid ? "Solid" : "Transparent"}"/></Data>`;
type Prim = (s: string) => string;
const line = (...pts: Pt[]): Prim => (s) => `<Object type="Core/Diagram.PolyLine"><Data property="Points">${pts.map(point).join("")}</Data>${s}</Object>`;
const solid = (...pts: Pt[]): Prim => (s) => `<Object type="Core/Diagram.Polygon">${fill(true)}<Data property="Points">${pts.map(point).join("")}</Data>${s}</Object>`;
const box = (x0: number, y0: number, x1: number, y1: number) => line([x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]);
const ellipse = (x: number, y: number, rx: number, ry = rx, full = false): Prim => (s) => `<Object type="Core/Diagram.Ellipse"><Data property="Center">${point([x, y])}</Data>${fill(full)}${dbl("HorizontalSemiAxis", rx)}${dbl("Rotation", 0)}${s}${dbl("VerticalSemiAxis", ry)}</Object>`;
/** clockwise from a0 to a1, degrees */
const arc = (x: number, y: number, rx: number, ry: number, a0: number, a1: number): Prim => (s) =>
  `<Object type="Core/Diagram.EllipseArc"><Data property="Center">${point([x, y])}</Data>${dbl("EndAngle", a1)}${dbl("HorizontalSemiAxis", rx)}${dbl("Rotation", 0)}${dbl("StartAngle", a0)}${s}${dbl("VerticalSemiAxis", ry)}</Object>`;

const left = (x: number, y = 0): ConnectionPoint => ({ x, y, angle: 180 });
const right = (x: number, y = 0): ConnectionPoint => ({ x, y, angle: 0 });
const top = (x: number, y: number): ConnectionPoint => ({ x, y, angle: 270 });
const bottom = (x: number, y: number): ConnectionPoint => ({ x, y, angle: 90 });
const THROUGH = [left(-5), right(5)];
const bowtie = line([-5, -2.5], [5, 2.5], [5, -2.5], [-5, 2.5], [-5, -2.5]);

const OWN: Record<string, OwnSymbol> = {};
function add(id: string, name: string, group: string, classes: [string, Quality][], bbox: OwnSymbol["bbox"], points: ConnectionPoint[], prims: Prim[], food = false) {
  const full = `PID_${id}_SHAPE`;
  const eq = id === "PANEL" || !["Kleppen", "Leidingdelen", "Meten en regelen"].includes(group);
  const s = stroke(eq ? EQUIPMENT : PIPING, eq ? 0.3 : 0.25);
  OWN[full] = {
    name, group, food, classes, bbox, points,
    xml: `<Object type="Core/Diagram.Shape"><Data property="Name"><String>${full}</String></Data><Components property="Primitives">${prims.map((p) => p(s)).join("")}</Components><Data property="SymbolRegistrationNumber"><String>PID-TO-DEXPI:${full}</String></Data></Object>`,
  };
}

// ---------- valves ----------
const V = "Kleppen";
add("MANUAL_VALVE", "Handafsluiter", V, [["StraightwayValve", "specialisatie"]], [-5, -5, 5, 2.5], THROUGH, [bowtie, line([0, 0], [0, -5]), line([-2, -5], [2, -5])]);
add("DIAPHRAGM_VALVE", "Membraanklep", V, [["StraightwayValve", "specialisatie"], ["OperatedValve", "specialisatie"]], [-5, -4.5, 5, 2.5], THROUGH, [bowtie, line([0, 0], [0, -2.5]), arc(0, -2.5, 2.5, 2, 180, 0), line([-2.5, -2.5], [2.5, -2.5])], true);
add("THREE_WAY_VALVE", "Driewegklep", V, [["OperatedValve", "specialisatie"], ["StraightwayValve", "benadering"]], [-5, -2.5, 5, 5], [...THROUGH, bottom(0, 5)], [bowtie, line([0, 0], [-2.5, 5], [2.5, 5], [0, 0])]);
add("NEEDLE_VALVE", "Naaldklep", V, [["NeedleValve", "exact"]], [-5, -4.5, 5, 2.5], THROUGH, [bowtie, line([0, -4.5], [0, -2]), solid([-0.7, -2], [0.7, -2], [0, 0])]);
add("SAMPLE_VALVE", "Monsterkraan", V, [["StraightwayValve", "specialisatie"]], [-5, -5, 7, 5], [left(-5)], [bowtie, line([0, 0], [0, -5]), line([-2, -5], [2, -5]), line([5, 0], [7, 0], [7, 5])], true);
add("PRESSURE_REGULATOR", "Drukregelaar", V, [["OperatedValve", "specialisatie"]], [-5, -5.5, 5, 2.5], THROUGH, [bowtie, line([0, 0], [0, -3.5]), arc(0, -3.5, 2.5, 2, 180, 0), line([-2.5, -3.5], [2.5, -3.5]), line([2.5, -3.5], [4, -3.5], [4, -2])]);
add("ROTARY_VALVE", "Sluisklep (roterend)", V, [["OperatedValve", "specialisatie"]], [-4, -4, 4, 4], [left(-4), right(4)], [ellipse(0, 0, 4), line([-2.83, -2.83], [2.83, 2.83]), line([-2.83, 2.83], [2.83, -2.83])], true);
add("DAMPER", "Luchtklep", V, [["OperatedValve", "benadering"], ["PipeFitting", "benadering"]], [-3, -3, 3, 3], [left(-3), right(3)], [box(-3, -3, 3, 3), line([-1.8, 2.2], [1.8, -2.2]), ellipse(0, 0, 0.5, 0.5, true)]);
add("AIR_RELEASE_VALVE", "Ontluchter", V, [["BreatherValve", "exact"]], [-3, -3, 5.5, 3], [left(-3)], [ellipse(0, 0, 3), ellipse(0, 0, 1.2), line([3, 0], [5.5, 0]), line([4.3, -1], [5.5, 0], [4.3, 1])]);
add("SAFETY_VALVE", "Veiligheidsklep, recht", V, [["SpringLoadedGlobeSafetyValve", "exact"]], [-5, -8, 5, 2.5], THROUGH, [bowtie, line([0, 0], [0, -3], [-1.5, -3.6], [1.5, -4.8], [-1.5, -6], [1.5, -7.2], [0, -8])]);

// ---------- piping components ----------
const C = "Leidingdelen";
add("DRAIN_FUNNEL", "Afvoertrechter", C, [["Funnel", "exact"]], [0, -4, 8, 4], [left(0)], [line([0, -4], [5, 0], [0, 4]), line([5, 0], [8, 0])]);
add("HOSE", "Slang", C, [["Hose", "exact"]], [-6, -2, 6, 2], [left(-6), right(6)], [line([-6, -2], [-6, 2]), line([6, -2], [6, 2]), ...[-4.5, 1.5].map((x) => arc(x, 0, 1.5, 1.5, 180, 0)), ...[-1.5, 4.5].map((x) => arc(x, 0, 1.5, 1.5, 0, 180))]);
add("HOSE_CONNECTION", "Slangkoppeling", C, [["Hose", "benadering"], ["PipeFitting", "benadering"]], [0, -2.5, 4, 2.5], [left(0)], [line([0, 0], [2, 0]), line([2, -2.5], [2, 2.5]), line([4, -2.5], [2, -2.5]), line([4, 2.5], [2, 2.5])], true);
add("STEAM_TRAP", "Condenspot", C, [["SteamTrap", "exact"]], [-3, -3, 3, 3], [left(-3), right(3)], [box(-3, -3, 3, 3), solid([-3, 3], [3, -3], [3, 3])]);
add("SIGHT_GLASS", "Kijkglas", C, [["SightGlass", "exact"], ["IlluminatedSightGlass", "generiek"]], [-5, -2.5, 5, 2.5], THROUGH, [box(-5, -2.5, 5, 2.5), ellipse(0, 0, 1.8)], true);
add("COMPENSATOR", "Compensator", C, [["Compensator", "exact"]], [-4, -2.5, 4, 2.5], [left(-4), right(4)], [line([-4, -2.5], [-4, 2.5]), line([4, -2.5], [4, 2.5]), line([-4, -1.2], [-2.4, -2.2], [-0.8, -1.2], [0.8, -2.2], [2.4, -1.2], [4, -2.2]), line([-4, 1.2], [-2.4, 2.2], [-0.8, 1.2], [0.8, 2.2], [2.4, 1.2], [4, 2.2])]);
add("ORIFICE", "Restrictie", C, [["RestrictionOrifice", "exact"]], [-2, -3, 2, 3], [left(-2), right(2)], [line([-2, 0], [2, 0]), line([-0.6, -3], [-0.6, -0.8]), line([0.6, -3], [0.6, -0.8]), line([-0.6, 0.8], [-0.6, 3]), line([0.6, 0.8], [0.6, 3])]);
add("STRAINER", "Vuilvanger (Y-zeef)", C, [["Strainer", "exact"]], [-5, -2, 5, 4.2], THROUGH, [line([-5, 0], [5, 0]), line([-5, -2], [-5, 2]), line([5, -2], [5, 2]), line([-2.5, 0], [1, 3.5]), line([0, 0], [2.25, 2.25]), line([0.3, 4.2], [3, 1.5])]);
add("FLANGE_PAIR", "Flensverbinding", C, [["FlangedConnection", "exact"], ["Flange", "generiek"]], [-2.5, -2.5, 2.5, 2.5], [left(-2.5), right(2.5)], [line([-2.5, 0], [-0.5, 0]), line([0.5, 0], [2.5, 0]), line([-0.5, -2.5], [-0.5, 2.5]), line([0.5, -2.5], [0.5, 2.5])]);
add("CLAMP", "Clampverbinding (tri-clamp)", C, [["ClampedFlangeCoupling", "exact"]], [-2.5, -3, 2.5, 3], [left(-2.5), right(2.5)], [line([-2.5, 0], [-0.5, 0]), line([0.5, 0], [2.5, 0]), line([-0.5, -2], [-0.5, 2]), line([0.5, -2], [0.5, 2]), box(-1.2, -3, 1.2, -2), box(-1.2, 2, 1.2, 3)], true);
add("SPOOL", "Passtuk", C, [["PipeFitting", "benadering"]], [-5, -2, 5, 2], THROUGH, [line([-5, 0], [5, 0]), line([-5, -2], [-5, 2]), line([-4, -2], [-4, 2]), line([4, -2], [4, 2]), line([5, -2], [5, 2])]);
add("SPRAY_NOZZLE", "Sproeier", C, [["PipeFitting", "benadering"]], [0, -4, 7, 4], [left(0)], [line([0, 0], [1.5, 0]), line([1.5, -1], [3, -2], [3, 2], [1.5, 1], [1.5, -1]), line([4, -2], [7, -4]), line([4, 0], [7, 0]), line([4, 2], [7, 4])], true);
add("VENT", "Ontluchting (zwanenhals)", C, [["VentLine", "exact"]], [0, -1, 7, 4], [left(0)], [line([0, 0], [4, 0]), arc(4, 1.5, 1.5, 1.5, 270, 90), line([4, 3], [3, 3]), line([3, 2], [3, 4])]);
add("SILENCER", "Geluiddemper", C, [["Silencer", "exact"]], [-5, -2.5, 5, 2.5], THROUGH, [box(-5, -2.5, 5, 2.5), ...[-3, 0, 3].flatMap((x) => [line([x, -2.5], [x, -1]), line([x, 1], [x, 2.5])])]);
add("DIAPHRAGM_SEAL", "Membraanafdichting", C, [["PipeFitting", "benadering"]], [-3, -3, 3, 3], [left(-3), right(3)], [line([-3, 0], [-1, 0]), line([1, 0], [3, 0]), box(-1, -3, 1, 3), line([0, -3], [0, 3])], true);
add("ROTAMETER", "Vlotterflowmeter", "Meten en regelen", [["VariableAreaFlowMeter", "exact"]], [-5, -2.5, 5, 2.5], THROUGH, [line([-5, -1], [5, -2.5], [5, 2.5], [-5, 1], [-5, -1]), solid([-1, 0], [1, -1.4], [1, 1.4])]);

// ---------- equipment ----------
const T = "Tanks en vaten", L = "Vullen, transport en reiniging", P = "Pompen en compressoren";
add("SILO", "Silo of trechterbunker", T, [["Silo", "exact"], ["Vessel", "benadering"]], [-6, -10, 6, 10], [top(0, -10), bottom(0, 10)], [line([-6, -10], [6, -10], [6, 3], [1, 10], [-1, 10], [-6, 3], [-6, -10]), line([-6, 3], [6, 3])], true);
add("SUMP", "Put of open bak", T, [["Tank", "specialisatie"]], [-10, -6, 10, 6], [top(-7, -6), right(10, 4)], [line([-10, -6], [-10, 6], [10, 6], [10, -6]), line([-10, -3], [10, -3]), line([-1, -4.5], [1, -4.5], [0, -3], [-1, -4.5])]);
add("CONTAINER", "Container", L, [["TransportableContainer", "exact"]], [-8, -5, 8, 5], [top(0, -5)], [box(-8, -5, 8, 3), ...[-4, 0, 4].map((x) => line([x, -5], [x, 3])), ellipse(-5, 4, 1), ellipse(5, 4, 1)], true);
add("TANK_TRUCK", "Tankwagen", L, [["TransportableContainer", "specialisatie"]], [-12, -5, 12, 5], [bottom(-9, 3)], [line([-10, -5], [4, -5]), line([-10, 3], [4, 3]), arc(-10, -1, 2, 4, 90, 270), arc(4, -1, 2, 4, 270, 90), line([7, 3], [7, -3], [10, -3], [12, 0], [12, 3], [7, 3]), ellipse(-7, 4, 1), ellipse(-4, 4, 1), ellipse(9.5, 4, 1)], true);
add("BIG_BAG", "Big bag", L, [["TransportableContainer", "specialisatie"]], [-5, -7, 5, 7], [bottom(0, 7)], [line([-5, -4], [5, -4], [5, 4], [1, 5.5], [1, 7], [-1, 7], [-1, 5.5], [-5, 4], [-5, -4]), arc(-3.5, -4, 1.5, 3, 180, 0), arc(3.5, -4, 1.5, 3, 180, 0)], true);
add("BOTTLE", "Fles of can", L, [["TransportableContainer", "specialisatie"]], [-3, -7, 3, 7], [top(0, -7)], [line([-1, -7], [1, -7], [1, -4], [3, -2], [3, 7], [-3, 7], [-3, -2], [-1, -4], [-1, -7]), line([-1, -5.5], [1, -5.5])]);
add("MOTOR", "Motor", P, [["Motor", "exact"]], [-5, -5, 5, 5], [], [ellipse(0, 0, 5), line([-2, 2.5], [-2, -2.5], [0, 0.5], [2, -2.5], [2, 2.5])]);
add("FAN", "Ventilator", P, [["Fan", "exact"]], [-7, -7, 7, 7], [left(-7), right(7)], [ellipse(0, 0, 7), line([-3.5, -6.06], [6.6, -2.3]), line([-3.5, 6.06], [6.6, 2.3]), ellipse(0, -1.6, 0.8, 1.6), ellipse(0, 1.6, 0.8, 1.6)]);
add("BLOWER", "Blower", P, [["Blower", "exact"]], [-6, -6, 7, 6], [left(-6), right(7, -4)], [ellipse(0, 0, 6), line([0, -6], [7, -6], [7, -2], [5.65, -2]), ellipse(0, 0, 2), line([0, -2], [0, -4.5]), line([1.73, 1], [3.9, 2.25]), line([-1.73, 1], [-3.9, 2.25])]);
add("BOILER", "Stoomketel", "Verwarmen en koelen", [["Boiler", "exact"]], [-9, -7, 9, 7], [top(3, -7), left(-9, -2)], [box(-9, -7, 9, 7), line([-9, -3], [9, -3]), line([-2.5, 6], [-3, 3], [-1.2, 4], [0, 0], [1.2, 4], [3, 3], [2.5, 6], [-2.5, 6])]);
add("CYCLONE", "Cycloon", "Scheiden en filteren", [["Separator", "specialisatie"], ["Vessel", "benadering"]], [-5, -10, 5, 10], [left(-5, -5), top(0, -10), bottom(0, 10)], [line([-5, -7], [5, -7], [5, -1], [1, 10], [-1, 10], [-5, -1], [-5, -7]), line([-5, -1], [5, -1]), line([-1.5, -10], [-1.5, -4]), line([1.5, -10], [1.5, -4])], true);
add("SIEVE", "Zeef", "Scheiden en filteren", [["Sieve", "exact"]], [-8, -5, 8, 5], [top(-6, -5), bottom(-6, 5), right(8, 3)], [box(-8, -5, 8, 5), ...[0, 1, 2, 3, 4].map((k) => line([-8 + k * 3.4, -3 + k * 1.1], [-6 + k * 3.4, -2.35 + k * 1.1]))], true);
add("WEIGHER", "Weeg- of doseerapparaat", L, [["Weigher", "exact"]], [-7, -6, 7, 6], [top(0, -6), bottom(0, 6)], [line([-7, -6], [7, -6], [3, 1], [-3, 1], [-7, -6]), box(-7, 3, 7, 6), line([-4, 1], [-4, 3]), line([4, 1], [4, 3]), line([1.2, 3.7], [-1.2, 3.7], [0, 4.5], [-1.2, 5.3], [1.2, 5.3])], true);
add("PANEL", "Schakelkast of paneel", "Meten en regelen", [], [-6, -8, 6, 8], [], [box(-6, -8, 6, 8), line([-6, -4], [6, -4]), line([4, 1], [4, 3]), line([0.8, -7.4], [-0.8, -5.9], [0.8, -5.9], [-0.8, -4.5])]);

export const OWN_SYMBOLS = OWN;

/** valves with something on top (a handwheel, a bonnet), alike at both ends: never drawn upside down */
export const UPRIGHT = new Set(Object.entries(OWN).filter(([id, s]) => s.group === "Kleppen" && s.points.some((p) => p.angle === 0) && id !== "PID_ROTARY_VALVE_SHAPE").map(([id]) => id));

/** symbols fed from above in the library: on a pipe they turn a quarter */
export const TOP_FED = new Set(["STUDIO_CIP_SPRAY_BALL_SHAPE"]);
/** symbols a pipe ends in */
export const TERMINAL = new Set([...Object.entries(OWN).filter(([, s]) => s.points.length === 1 && s.points[0].angle === 180).map(([id]) => id), ...TOP_FED, "BLIND_COVER_SHAPE"]);

const own = (n: string) => `PID_${n}_SHAPE`;
/** what was read as the type says more than a class that covers many kinds: classes it may refine, type, symbol */
const RULES: [kind: "equipment" | "valve" | "inline", classes: RegExp, type: RegExp, symbol: string][] = [
  ["valve", /^(Straightway|Operated)Valve$/, /three.?way|diverter/, own("THREE_WAY_VALVE")],
  ["valve", /^(Straightway|Operated)Valve$/, /diaphragm(?!_act)/, own("DIAPHRAGM_VALVE")],
  ["valve", /^StraightwayValve$/, /sample/, own("SAMPLE_VALVE")],
  ["valve", /^OperatedValve$/, /regulator/, own("PRESSURE_REGULATOR")],
  ["valve", /^OperatedValve$/, /rotary/, own("ROTARY_VALVE")],
  ["valve", /^OperatedValve$/, /damper|louver/, own("DAMPER")],
  ["valve", /^(Straightway|Operated)Valve$/, /air_release|vent_valve/, own("AIR_RELEASE_VALVE")],
  ["valve", /^OperatedValve$/, /relief|safety/, own("SAFETY_VALVE")],
  ["valve", /^OperatedValve$/, /butterfly/, "BUTTERFLY_VALVE_SHAPE"],
  ["valve", /^OperatedValve$/, /ball/, "BALL_VALVE_SHAPE"],
  ["valve", /^StraightwayValve$/, /manual|hand|^hv$/, own("MANUAL_VALVE")],
  ["inline", /^PipeFitting$/, /spray_ball/, "STUDIO_CIP_SPRAY_BALL_SHAPE"],
  ["inline", /^PipeFitting$/, /spray|atomi[sz]er/, own("SPRAY_NOZZLE")],
  ["inline", /^(PipeFitting|Hose|OperatedValve)$/, /hose_(connection|coupling)/, own("HOSE_CONNECTION")],
  ["inline", /^PipeFitting$/, /diaphragm_seal/, own("DIAPHRAGM_SEAL")],
  ["inline", /^PipeFitting$/, /damper/, own("DAMPER")],
  ["inline", /^(PipeFitting|RestrictionOrifice)$/, /spool/, own("SPOOL")],
  ["inline", /^Compensator$/, /flange/, own("FLANGE_PAIR")],
  ["equipment", /^TransportableContainer$/, /truck/, own("TANK_TRUCK")],
  ["equipment", /^TransportableContainer$/, /sack|bag/, own("BIG_BAG")],
  ["equipment", /^TransportableContainer$/, /bottle|can$/, own("BOTTLE")],
  ["equipment", /^(Vessel|Silo)$/, /hopper/, own("SILO")],
  ["equipment", /^(Vessel|Separator)$/, /cyclone/, own("CYCLONE")],
  ["equipment", /^Tank$/, /sump/, own("SUMP")],
  ["equipment", /^Dryer$/, /fluid_bed/, "STUDIO_FLUID_BED_DRYER_SHAPE"],
  ["equipment", /^Vessel$/, /panel|starter|enclosure|cabinet|^vcp$/, own("PANEL")],
];
export const symbolForType = (kind: "equipment" | "valve" | "inline", cls: string, type: string | null | undefined): string | null => {
  const t = (type ?? "").toLowerCase();
  return RULES.find(([k, c, re]) => k === kind && c.test(cls) && re.test(t))?.[3] ?? null;
};
