/**
 * Our own additions to the symbol library: objects that occur in real P&IDs and for which the
 * reference library has no symbol. Drawn here in the usual ISO 10628 / ISA manner, not taken from any
 * drawing. Units are mm, y points down.
 *
 * A symbol on a pipe has its pipe along the x axis, in at the left. A symbol at the end of a pipe has
 * one connection point only, at the left.
 */
export type Pt = [number, number];
export type Quality = "exact" | "generiek" | "specialisatie" | "benadering";
/** where a pipe attaches, and the direction it leaves in (degrees, 0 = right, 90 = down) */
export interface ConnectionPoint { x: number; y: number; angle: number }
export interface OwnSymbol {
  name: string;
  /** English name, where object-names-en.ts has none */
  nameEn?: string;
  group: string;
  food?: boolean;
  classes: [string, Quality][];
  bbox: [number, number, number, number];
  points: ConnectionPoint[];
  xml: string;
}

// ---------- primitives ----------
const EQUIPMENT = [128, 0, 0], PIPING = [128, 128, 0], INSTRUMENT = [0, 128, 0];
const dbl = (name: string, v: number) => `<Data property="${name}"><Double>${v}</Double></Data>`;
const point = ([x, y]: Pt) => `<AggregatedDataValue type="Core/Diagram.Point">${dbl("X", x)}${dbl("Y", y)}</AggregatedDataValue>`;
const stroke = (c: number[], w: number) =>
  `<Data property="Stroke"><AggregatedDataValue type="Core/Diagram.Stroke"><Data property="Color"><AggregatedDataValue type="Core/Diagram.Color">${["B", "G", "R"].map((n, i) => `<Data property="${n}"><Integer>${c[2 - i]}</Integer></Data>`).join("")}</AggregatedDataValue></Data><Data property="DashStyle"><DataReference data="Core/Diagram.DashStyle.Solid"/></Data>${dbl("Width", w)}</AggregatedDataValue></Data>`;
const fill = (solid: boolean) => `<Data property="FillStyle"><DataReference data="Core/Diagram.FillStyle.${solid ? "Solid" : "Transparent"}"/></Data>`;
export type Prim = (s: string) => string;
export const line = (...pts: Pt[]): Prim => (s) => `<Object type="Core/Diagram.PolyLine"><Data property="Points">${pts.map(point).join("")}</Data>${s}</Object>`;
export const solid = (...pts: Pt[]): Prim => (s) => `<Object type="Core/Diagram.Polygon">${fill(true)}<Data property="Points">${pts.map(point).join("")}</Data>${s}</Object>`;
export const box = (x0: number, y0: number, x1: number, y1: number) => line([x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]);
export const ellipse = (x: number, y: number, rx: number, ry = rx, full = false): Prim => (s) => `<Object type="Core/Diagram.Ellipse"><Data property="Center">${point([x, y])}</Data>${fill(full)}${dbl("HorizontalSemiAxis", rx)}${dbl("Rotation", 0)}${s}${dbl("VerticalSemiAxis", ry)}</Object>`;
/** clockwise from a0 to a1, degrees */
export const arc = (x: number, y: number, rx: number, ry: number, a0: number, a1: number): Prim => (s) =>
  `<Object type="Core/Diagram.EllipseArc"><Data property="Center">${point([x, y])}</Data>${dbl("EndAngle", a1)}${dbl("HorizontalSemiAxis", rx)}${dbl("Rotation", 0)}${dbl("StartAngle", a0)}${s}${dbl("VerticalSemiAxis", ry)}</Object>`;

export const left = (x: number, y = 0): ConnectionPoint => ({ x, y, angle: 180 });
export const right = (x: number, y = 0): ConnectionPoint => ({ x, y, angle: 0 });
export const top = (x: number, y: number): ConnectionPoint => ({ x, y, angle: 270 });
export const bottom = (x: number, y: number): ConnectionPoint => ({ x, y, angle: 90 });
const THROUGH = [left(-5), right(5)];
export const bowtie = line([-5, -2.5], [5, 2.5], [5, -2.5], [-5, 2.5], [-5, -2.5]);

const OWN: Record<string, OwnSymbol> = {};
/** the DEXPI shape of a symbol */
export function symbolXml(id: string, kind: "equipment" | "piping" | "instrument", prims: Prim[]): string {
  const s = kind === "instrument" ? stroke(INSTRUMENT, 0.25) : stroke(kind === "equipment" ? EQUIPMENT : PIPING, kind === "equipment" ? 0.3 : 0.25);
  return `<Object type="Core/Diagram.Shape"><Data property="Name"><String>${id}</String></Data><Components property="Primitives">${prims.map((p) => p(s)).join("")}</Components><Data property="SymbolRegistrationNumber"><String>PID-TO-DEXPI:${id}</String></Data></Object>`;
}
function add(id: string, name: string, group: string, classes: [string, Quality][], bbox: OwnSymbol["bbox"], points: ConnectionPoint[], prims: Prim[], food = false) {
  const full = `PID_${id}_SHAPE`;
  const kind = group === "Aandrijvingen" || id.startsWith("INST_") ? "instrument" : id === "PANEL" || !["Kleppen", "Leidingdelen", "Meten en regelen"].includes(group) ? "equipment" : "piping";
  OWN[full] = { name, group, food, classes, bbox, points, xml: symbolXml(full, kind, prims) };
}
export { add as addSymbol };

// ---------- valves ----------
const V = "Kleppen";
add("MANUAL_VALVE", "Handafsluiter", V, [["StraightwayValve", "specialisatie"]], [-5, -5, 5, 2.5], THROUGH, [bowtie, line([0, 0], [0, -5]), line([-2, -5], [2, -5])]);
add("THREE_WAY_VALVE", "Driewegklep", V, [["OperatedValve", "specialisatie"], ["StraightwayValve", "benadering"]], [-5, -2.5, 5, 5], [...THROUGH, bottom(0, 5)], [bowtie, line([0, 0], [-2.5, 5], [2.5, 5], [0, 0])]);
add("NEEDLE_VALVE", "Naaldklep", V, [["NeedleValve", "exact"]], [-5, -4.5, 5, 2.5], THROUGH, [bowtie, line([0, -4.5], [0, -2]), solid([-0.7, -2], [0.7, -2], [0, 0])]);
add("SAMPLE_VALVE", "Monsterkraan", V, [["StraightwayValve", "specialisatie"]], [-5, -5, 7, 5], [left(-5)], [bowtie, line([0, 0], [0, -5]), line([-2, -5], [2, -5]), line([5, 0], [7, 0], [7, 5])], true);
add("PRESSURE_REGULATOR", "Drukregelaar", V, [["OperatedValve", "specialisatie"]], [-5, -5.5, 5, 2.5], THROUGH, [bowtie, line([0, 0], [0, -3.5]), arc(0, -3.5, 2.5, 2, 180, 0), line([-2.5, -3.5], [2.5, -3.5]), line([2.5, -3.5], [4, -3.5], [4, -2])]);
add("DAMPER", "Regelklep voor lucht (damper)", V, [["OperatedValve", "benadering"], ["PipeFitting", "benadering"]], [-3, -3, 3, 3], [left(-3), right(3)], [box(-3, -3, 3, 3), line([-1.8, 2.2], [1.8, -2.2]), ellipse(0, 0, 0.5, 0.5, true)]);
add("AIR_RELEASE_VALVE", "Ontluchter", V, [["BreatherValve", "benadering"]], [-3, -3, 5.5, 3], [left(-3)], [ellipse(0, 0, 3), ellipse(0, 0, 1.2), line([3, 0], [5.5, 0]), line([4.3, -1], [5.5, 0], [4.3, 1])]);

add("OPERATED_VALVE", "Klep met aandrijving, klephuis onbekend", V, [["OperatedValve", "exact"]], [-5, -2.5, 5, 2.5], THROUGH, [bowtie]);

// Seat valves, the hygienic process valves of the food industry: one chamber per pipe, a seat between
// two chambers, a plug on the seat. Drawn at rest; the stem ends where the actuator goes.
const plug = (x: number, y: number) => solid([x - 1.4, y], [x - 0.8, y - 0.8], [x + 0.8, y - 0.8], [x + 1.4, y], [x + 0.8, y + 0.8], [x - 0.8, y + 0.8]);
/** two chambers above each other, open at the seat between them */
const chambers = [line([-1.2, 0], [-3, 0], [-3, -4.5], [3, -4.5], [3, 0], [1.2, 0]), line([-3, 0], [-3, 4.5], [3, 4.5], [3, 0])];
/** in at the left to the lower chamber, out of the upper one at the right, both on the axis of the pipe */
const zPorts = [line([-6, 0], [-4.5, 0], [-4.5, 2.25], [-3, 2.25]), line([3, -2.25], [4.5, -2.25], [4.5, 0], [6, 0])];
const stem = (y: number) => line([0, y], [0, -7]);
/** two plugs on one seat, and the outlet that shows a leak from between them */
const doublePlug = [plug(0, -0.9), plug(0, 0.9), line([0, 1.7], [0, 6.5]), line([-0.8, 5.5], [0, 6.5], [0.8, 5.5])];
const DOUBLE: [string, Quality][] = [["OperatedValve", "specialisatie"]], SINGLE: [string, Quality][] = [["OperatedValve", "specialisatie"], ["StraightwayValve", "benadering"]];
add("SEAT_VALVE", "Enkelzittingklep, afsluiter", V, SINGLE, [-6, -7, 6, 4.5], [left(-6), right(6)], [...chambers, ...zPorts, plug(0, 0), stem(-0.8)], true);
add("SEAT_VALVE_CHANGEOVER", "Enkelzittingklep, wisselklep", V, SINGLE, [-6, -9, 6, 7.5], [left(-6), right(6), bottom(0, 7.5)], [
  line([-1.2, -2.25], [-3, -2.25], [-3, -6.75], [3, -6.75], [3, -2.25], [1.2, -2.25]), line([-3, -2.25], [-3, 2.25], [-1.2, 2.25]), line([3, -2.25], [3, 2.25], [1.2, 2.25]), line([-3, 2.25], [-3, 6.75], [3, 6.75], [3, 2.25]),
  line([-6, 0], [-3, 0]), line([3, -4.5], [4.5, -4.5], [4.5, 0], [6, 0]), line([0, 6.75], [0, 7.5]), plug(0, -4), plug(0, 2.25), line([0, 1.45], [0, -9])], true);
add("SEAT_VALVE_TANK", "Enkelzittingklep, tankbodem", V, SINGLE, [-6, -3, 6, 7], [top(0, -3), left(-6, 2.25)], [line([-6, -3], [-3, 0], [-1.2, 0]), line([6, -3], [3, 0], [1.2, 0]), line([-3, 0], [-3, 4.5], [3, 4.5], [3, 0]), line([-6, 2.25], [-3, 2.25]), plug(0, 0), line([0, 0.8], [0, 7])], true);
add("DOUBLE_SEAT_VALVE", "Dubbelzittingklep (mixproof)", V, DOUBLE, [-6, -7, 6, 6.5], [left(-6), right(6)], [...chambers, ...zPorts, ...doublePlug, stem(-1.7)], true);
add("DOUBLE_SEAT_VALVE_CROSS", "Dubbelzittingklep, kruisende leidingen", V, DOUBLE, [-6, -7, 6, 6.5], [left(-6, -2.25), right(6, -2.25), left(-6, 2.25), right(6, 2.25)], [...chambers, ...[-2.25, 2.25].flatMap((y) => [line([-6, y], [-3, y]), line([3, y], [6, y])]), ...doublePlug, stem(-1.7)], true);
add("DOUBLE_SEAT_VALVE_TANK", "Dubbelzittingklep, tankbodem", V, DOUBLE, [-6, -3, 6, 7], [top(0, -3), left(-6, 2.25)], [line([-6, -3], [-3, 0], [-1.2, 0]), line([6, -3], [3, 0], [1.2, 0]), line([-3, 0], [-3, 4.5], [3, 4.5], [3, 0]), line([-6, 2.25], [-3, 2.25]), plug(0, -0.9), plug(0, 0.9), line([0, 1.7], [0, 7]), line([0, 5.5], [2.5, 5.5]), line([1.7, 4.9], [2.5, 5.5], [1.7, 6.1])], true);
add("ANGLE_SEAT_VALVE", "Schuinzittingklep", V, SINGLE, [-5, -6, 5, 2.5], THROUGH, [bowtie, line([0, 0], [4, -4]), line([2.6, -5.4], [5, -3])], true);

// ---------- actuators ----------
// on the middle of the valve body at 0,0, standing up; as large as the ISA diaphragm actuator of the library
const A = "Aandrijvingen", ACT: [string, Quality][] = [["ControlledActuator", "specialisatie"]], ON_BODY = [bottom(0, 0)];
const cylinder = [box(-3, -9, 3, -4.5), line([-3, -6.7], [3, -6.7])];
add("ACTUATOR_MOTOR", "Motoraandrijving", A, ACT, [-2.5, -9, 2.5, 0], ON_BODY, [line([0, 0], [0, -4]), ellipse(0, -6.5, 2.5), line([-1.1, -5.3], [-1.1, -7.7], [0, -6.2], [1.1, -7.7], [1.1, -5.3])]);
add("ACTUATOR_SOLENOID", "Magneetspoel", A, ACT, [-2.3, -9, 2.3, 0], ON_BODY, [line([0, 0], [0, -4.4]), box(-2.3, -9, 2.3, -4.4), line([1, -7.6], [0.6, -8.1], [-0.6, -8.1], [-1, -7.6], [-0.7, -7], [0.7, -6.4], [1, -5.8], [0.6, -5.3], [-0.6, -5.3], [-1, -5.8])]);
add("ACTUATOR_CYLINDER", "Cilinderaandrijving", A, ACT, [-3, -9, 3, 0], ON_BODY, [line([0, 0], [0, -6.7]), ...cylinder]);
add("ACTUATOR_CYLINDER_SPRING", "Cilinderaandrijving met veerretour", A, ACT, [-3, -12.5, 3, 0], ON_BODY, [line([0, 0], [0, -6.7]), ...cylinder, line([0, -9], [-1.5, -9.6], [1.5, -10.4], [-1.5, -11.2], [1.5, -12], [0, -12.5])]);
add("POSITIONER", "Klepstandsteller", A, [["Positioner", "exact"]], [-2, -2, 4, 2], [left(-2), right(4)], [box(-2, -2, 2, 2), line([-0.8, 1.2], [-0.8, -1.2], [0.4, -1.2], [0.8, -0.7], [0.8, -0.3], [0.4, 0.1], [-0.8, 0.1]), line([2, 0], [4, 0])]);
add("LIMIT_SWITCHES", "Eindschakelaars (open en dicht)", A, [], [-4.5, -2, 4.5, 2], [bottom(0, 2)], [line([-4.5, 0], [-2.5, 0]), line([-2.5, 0], [-0.7, -1.4]), line([-0.7, 0], [0.7, 0]), line([0.7, 0], [2.5, -1.4]), line([2.5, 0], [4.5, 0]), line([0, 0], [0, 2])]);

// ---------- piping components ----------
const C = "Leidingdelen";
add("DRAIN_FUNNEL", "Afvoertrechter", C, [["Funnel", "exact"]], [0, -4, 8, 4], [left(0)], [line([0, -4], [5, 0], [0, 4]), line([5, 0], [8, 0])]);
add("HOSE", "Slang", C, [["Hose", "exact"]], [-6, -2, 6, 2], [left(-6), right(6)], [line([-6, -2], [-6, 2]), line([6, -2], [6, 2]), ...[-4.5, 1.5].map((x) => arc(x, 0, 1.5, 1.5, 180, 0)), ...[-1.5, 4.5].map((x) => arc(x, 0, 1.5, 1.5, 0, 180))]);
add("HOSE_CONNECTION", "Slangkoppeling", C, [["PipeCoupling", "specialisatie"], ["Hose", "benadering"], ["PipeFitting", "benadering"]], [0, -2.5, 4, 2.5], [left(0)], [line([0, 0], [2, 0]), line([2, -2.5], [2, 2.5]), line([4, -2.5], [2, -2.5]), line([4, 2.5], [2, 2.5])], true);
add("SIGHT_GLASS", "Kijkglas", C, [["SightGlass", "exact"], ["IlluminatedSightGlass", "generiek"]], [-5, -2.5, 5, 2.5], THROUGH, [box(-5, -2.5, 5, 2.5), ellipse(0, 0, 1.8)], true);
add("COMPENSATOR", "Compensator", C, [["Compensator", "exact"]], [-4, -2.5, 4, 2.5], [left(-4), right(4)], [line([-4, -2.5], [-4, 2.5]), line([4, -2.5], [4, 2.5]), line([-4, -1.2], [-2.4, -2.2], [-0.8, -1.2], [0.8, -2.2], [2.4, -1.2], [4, -2.2]), line([-4, 1.2], [-2.4, 2.2], [-0.8, 1.2], [0.8, 2.2], [2.4, 1.2], [4, 2.2])]);
add("ORIFICE", "Restrictie", C, [["RestrictionOrifice", "exact"]], [-2, -3, 2, 3], [left(-2), right(2)], [line([-2, 0], [2, 0]), line([-0.6, -3], [-0.6, -0.8]), line([0.6, -3], [0.6, -0.8]), line([-0.6, 0.8], [-0.6, 3]), line([0.6, 0.8], [0.6, 3])]);
add("STRAINER", "Y-zeef (vuilvanger)", C, [["Strainer", "exact"]], [-5, -2, 5, 4.2], THROUGH, [line([-5, 0], [5, 0]), line([-5, -2], [-5, 2]), line([5, -2], [5, 2]), line([-2.5, 0], [1, 3.5]), line([0, 0], [2.25, 2.25]), line([0.3, 4.2], [3, 1.5])]);
add("FLANGE_PAIR", "Flensverbinding", C, [["FlangedConnection", "exact"], ["Flange", "generiek"]], [-2.5, -2.5, 2.5, 2.5], [left(-2.5), right(2.5)], [line([-2.5, 0], [-0.5, 0]), line([0.5, 0], [2.5, 0]), line([-0.5, -2.5], [-0.5, 2.5]), line([0.5, -2.5], [0.5, 2.5])]);
add("CLAMP", "Clampverbinding (tri-clamp)", C, [["ClampedFlangeCoupling", "exact"]], [-2.5, -3, 2.5, 3], [left(-2.5), right(2.5)], [line([-2.5, 0], [-0.5, 0]), line([0.5, 0], [2.5, 0]), line([-0.5, -2], [-0.5, 2]), line([0.5, -2], [0.5, 2]), box(-1.2, -3, 1.2, -2), box(-1.2, 2, 1.2, 3)], true);
add("SPOOL", "Passtuk", C, [["PipeFitting", "benadering"]], [-5, -2, 5, 2], THROUGH, [line([-5, 0], [5, 0]), line([-5, -2], [-5, 2]), line([-4, -2], [-4, 2]), line([4, -2], [4, 2]), line([5, -2], [5, 2])]);
add("SPRAY_NOZZLE", "Sproeier", C, [["SprayNozzle", "exact"], ["PipeFitting", "benadering"]], [0, -4, 7, 4], [left(0)], [line([0, 0], [1.5, 0]), line([1.5, -1], [3, -2], [3, 2], [1.5, 1], [1.5, -1]), line([4, -2], [7, -4]), line([4, 0], [7, 0]), line([4, 2], [7, 4])], true);
add("VENT", "Ontluchting (zwanenhals)", C, [["VentLine", "exact"]], [0, -1, 7, 4], [left(0)], [line([0, 0], [4, 0]), arc(4, 1.5, 1.5, 1.5, 270, 90), line([4, 3], [3, 3]), line([3, 2], [3, 4])]);
add("DIAPHRAGM_SEAL", "Membraanafdichting", C, [["PipeFitting", "benadering"]], [-3, -3, 3, 3], [left(-3), right(3)], [line([-3, 0], [-1, 0]), line([1, 0], [3, 0]), box(-1, -3, 1, 3), line([0, -3], [0, 3])], true);
add("ROTAMETER", "Vlotterflowmeter", "Meten en regelen", [["VariableAreaFlowMeter", "exact"]], [-5, -2.5, 5, 2.5], THROUGH, [line([-5, -1], [5, -2.5], [5, 2.5], [-5, 1], [-5, -1]), solid([-1, 0], [1, -1.4], [1, 1.4])]);

// ---------- equipment ----------
const T = "Tanks en vaten", L = "Vullen, transport en reiniging", P = "Pompen en compressoren";
add("SILO", "Silo of trechterbunker", T, [["Silo", "exact"], ["Vessel", "benadering"]], [-6, -10, 6, 10], [top(0, -10), bottom(0, 10)], [line([-6, -10], [6, -10], [6, 3], [1, 10], [-1, 10], [-6, 3], [-6, -10]), line([-6, 3], [6, 3])], true);
add("SUMP", "Put of open bak", T, [["Tank", "specialisatie"]], [-10, -6, 10, 6], [top(-7, -6), right(10, 4)], [line([-10, -6], [-10, 6], [10, 6], [10, -6]), line([-10, -3], [10, -3]), line([-1, -4.5], [1, -4.5], [0, -3], [-1, -4.5])]);
add("TANK_TRUCK", "Tankwagen", L, [["MobileTransportSystem", "specialisatie"], ["TransportableContainer", "benadering"]], [-12, -5, 12, 5], [bottom(-9, 3)], [line([-10, -5], [4, -5]), line([-10, 3], [4, 3]), arc(-10, -1, 2, 4, 90, 270), arc(4, -1, 2, 4, 270, 90), line([7, 3], [7, -3], [10, -3], [12, 0], [12, 3], [7, 3]), ellipse(-7, 4, 1), ellipse(-4, 4, 1), ellipse(9.5, 4, 1)], true);
add("BIG_BAG", "Big bag", L, [["TransportableContainer", "specialisatie"]], [-5, -7, 5, 7], [bottom(0, 7)], [line([-5, -4], [5, -4], [5, 4], [1, 5.5], [1, 7], [-1, 7], [-1, 5.5], [-5, 4], [-5, -4]), arc(-3.5, -4, 1.5, 3, 180, 0), arc(3.5, -4, 1.5, 3, 180, 0)], true);
add("BOTTLE", "Fles of can", L, [["TransportableContainer", "specialisatie"]], [-3, -7, 3, 7], [top(0, -7)], [line([-1, -7], [1, -7], [1, -4], [3, -2], [3, 7], [-3, 7], [-3, -2], [-1, -4], [-1, -7]), line([-1, -5.5], [1, -5.5])]);
add("MOTOR", "Motor", P, [["Motor", "exact"]], [-5, -5, 5, 5], [], [ellipse(0, 0, 5), line([-2, 2.5], [-2, -2.5], [0, 0.5], [2, -2.5], [2, 2.5])]);
add("FAN", "Ventilator", P, [["Fan", "exact"]], [-7, -7, 7, 7], [left(-7), right(7)], [ellipse(0, 0, 7), line([-3.5, -6.06], [6.6, -2.3]), line([-3.5, 6.06], [6.6, 2.3]), ellipse(0, -1.6, 0.8, 1.6), ellipse(0, 1.6, 0.8, 1.6)]);
add("BLOWER", "Blower", P, [["Blower", "exact"]], [-6, -6, 7, 6], [left(-6), right(7, -4)], [ellipse(0, 0, 6), line([0, -6], [7, -6], [7, -2], [5.65, -2]), ellipse(0, 0, 2), line([0, -2], [0, -4.5]), line([1.73, 1], [3.9, 2.25]), line([-1.73, 1], [-3.9, 2.25])]);
add("WEIGHER", "Weeg- of doseerapparaat", L, [["Weigher", "exact"]], [-7, -6, 7, 6], [top(0, -6), bottom(0, 6)], [line([-7, -6], [7, -6], [3, 1], [-3, 1], [-7, -6]), box(-7, 3, 7, 6), line([-4, 1], [-4, 3]), line([4, 1], [4, 3]), line([1.2, 3.7], [-1.2, 3.7], [0, 4.5], [-1.2, 5.3], [1.2, 5.3])], true);
add("PANEL", "Schakelkast of paneel", "Meten en regelen", [], [-6, -8, 6, 8], [], [box(-6, -8, 6, 8), line([-6, -4], [6, -4]), line([4, 1], [4, 3]), line([0.8, -7.4], [-0.8, -5.9], [0.8, -5.9], [-0.8, -4.5])]);

export const OWN_SYMBOLS = OWN;

/** pumps, fans and compressors that point the way they deliver */
export const DIRECTED = new Set(
  ["CENTRIFUGAL_PUMP", "RECIPROCATING_PUMP", "ROTARY_DISPLACEMENT_PUMP", "STUDIO_ROTARY_LOBE_PUMP", "STUDIO_PUMP_GENERIC", "STUDIO_COMPRESSOR", ...["FAN", "PUMP_SCREW", "PUMP_PROGRESSIVE_CAVITY", "PUMP_DIAPHRAGM", "PUMP_PERISTALTIC", "PUMP_DOSING", "PUMP_JET", "VACUUM_PUMP", "COMPRESSOR_CENTRIFUGAL", "COMPRESSOR_PISTON", "COMPRESSOR_SCREW"].map((n) => `PID_${n}`)].map((n) => `${n}_SHAPE`),
);
/** symbols fed from above in the library: on a pipe they turn a quarter */
export const TOP_FED = new Set(["STUDIO_CIP_SPRAY_BALL_SHAPE"]);
export const own = (n: string) => `PID_${n}_SHAPE`;
/** kinds of seat valve, also told by the description: drawings often only show "on/off valve" */
const SEAT: [RegExp, string][] = [
  [/angle.?seat|slanted.?seat/, own("ANGLE_SEAT_VALVE")],
  [/double.?seat|mix.?proof/, own("DOUBLE_SEAT_VALVE")],
  [/seat.*change.?over|change.?over.*seat/, own("SEAT_VALVE_CHANGEOVER")],
  [/single.?seat|^seat_valve/, own("SEAT_VALVE")],
];
/** what was read as the type says more than a class that covers many kinds: classes it may refine, type, symbol */
const RULES: [kind: "equipment" | "valve" | "inline", classes: RegExp, type: RegExp, symbol: string][] = [
  ["valve", /^(Straightway|Operated|Ball)Valve$/, /three.?way.*ball|ball.*three.?way/, own("THREE_WAY_BALL_VALVE")],
  ["valve", /^(Straightway|Operated)Valve$/, /four.?way/, own("FOUR_WAY_VALVE")],
  ["valve", /^(Straightway|Operated)Valve$/, /pinch/, own("PINCH_VALVE")],
  ["valve", /^(Straightway|Operated)Valve$/, /float_?valve/, own("FLOAT_VALVE")],
  ["valve", /^(Straightway|Operated|Gate)Valve$/, /knife/, own("KNIFE_GATE_VALVE")],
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
  ["inline", /^PipeReducer$/, /eccentric/, own("REDUCER_ECCENTRIC")],
  ["inline", /^Strainer$/, /basket/, own("STRAINER_BASKET")],
  ["inline", /^Strainer$/, /cone|conical/, own("STRAINER_CONE")],
  ["inline", /^(PipeFitting|LineBlind)$/, /spectacle/, own("SPECTACLE_BLIND")],
  ["inline", /^(PipeFitting|LineBlind|BlindFlange)$/, /spade/, own("SPADE")],
  ["inline", /^(PipeFitting|Heater)$/, /steam_inject/, own("STEAM_INJECTOR")],
  ["equipment", /Pump$/, /lobe/, "STUDIO_ROTARY_LOBE_PUMP_SHAPE"],
  ["equipment", /Pump$/, /progress|mono|eccentric_screw/, own("PUMP_PROGRESSIVE_CAVITY")],
  ["equipment", /Pump$/, /screw/, own("PUMP_SCREW")],
  ["equipment", /Pump$/, /diaphragm|membrane/, own("PUMP_DIAPHRAGM")],
  ["equipment", /Pump$/, /peristaltic|hose/, own("PUMP_PERISTALTIC")],
  ["equipment", /Pump$/, /dosing|metering/, own("PUMP_DOSING")],
  ["equipment", /Pump$/, /submers/, own("PUMP_SUBMERSIBLE")],
  ["equipment", /Pump$/, /vacuum/, own("VACUUM_PUMP")],
  ["equipment", /HeatExchanger$/, /scraped/, own("HX_SCRAPED")],
  ["equipment", /HeatExchanger$/, /spiral/, own("HX_SPIRAL")],
  ["equipment", /HeatExchanger$/, /holding/, own("HOLDING_TUBE")],
  ["equipment", /^(Vessel|Tank|PressureVessel)$/, /jacket/, own("VESSEL_JACKETED")],
  ["equipment", /^(Vessel|Tank|PressureVessel)$/, /horizontal/, own("VESSEL_HORIZONTAL")],
  ["equipment", /Conveyor$|TransportSystem$/, /screw|auger/, own("CONVEYOR_SCREW")],
  ["equipment", /Conveyor$|TransportSystem$/, /vibrat/, own("CONVEYOR_VIBRATING")],
  ["equipment", /Conveyor$|TransportSystem$/, /roller/, own("CONVEYOR_ROLLER")],
  ["equipment", /Conveyor$|TransportSystem$/, /bucket/, own("BUCKET_ELEVATOR")],
  ["equipment", /^MechanicalSeparator$/, /press/, "PNEUMATIC_PRESS_SHAPE"],
  ["equipment", /Separator$/, /hydro_?cyclone/, own("HYDROCYCLONE")],
  ["equipment", /^Mill$/, /hammer/, own("MILL_HAMMER")],
  ["equipment", /^TransportableContainer$/, /ibc/, own("IBC")],
  ["equipment", /^TransportableContainer$/, /drum|barrel/, own("DRUM")],
  ["equipment", /^TransportableContainer$/, /truck/, own("TANK_TRUCK")],
  ["equipment", /^TransportableContainer$/, /sack|bag/, own("BIG_BAG")],
  ["equipment", /^TransportableContainer$/, /bottle|can$/, own("BOTTLE")],
  ["equipment", /^(Vessel|Silo)$/, /hopper/, own("SILO")],
  ["equipment", /^(Vessel|Separator)$/, /cyclone/, own("CYCLONE")],
  ["equipment", /^Tank$/, /sump/, own("SUMP")],
  ["equipment", /^Dryer$/, /fluid_bed/, "STUDIO_FLUID_BED_DRYER_SHAPE"],
  ["equipment", /^Vessel$/, /panel|starter|enclosure|cabinet|^vcp$/, own("PANEL")],
];
export const symbolForType = (kind: "equipment" | "valve" | "inline", cls: string, type: string | null | undefined, description?: string | null): string | null => {
  const t = (type ?? "").toLowerCase();
  if (kind === "valve" && /^(Straightway|Operated)Valve$/.test(cls)) {
    const seat = SEAT.find(([re]) => re.test(`${t} ${(description ?? "").toLowerCase()}`));
    if (seat) return seat[1];
  }
  const rule = RULES.find(([k, c, re]) => k === kind && c.test(cls) && re.test(t));
  if (rule) return rule[3];
  // the class says there is an actuator, not what the body is; a globe body only where one was read
  return cls === "OperatedValve" && kind !== "equipment" && !/globe/.test(`${t} ${(description ?? "").toLowerCase()}`) ? own("OPERATED_VALVE") : null;
};

/** these show their own drive */
export const SELF_DRIVEN = new Set(["ANGLE_SEAT_VALVE", "PRESSURE_REGULATOR", "SAFETY_VALVE", "AIR_RELEASE_VALVE"].map(own));
/** The actuator to draw on a valve; null where it has none (a hand valve, one worked by its own pressure). */
export function actuatorSymbol(symbol: string, it: { type: string; actuator: string | null; description: string | null }): string | null {
  const a = (it.actuator ?? "").toLowerCase(), t = `${it.type} ${it.description ?? ""}`.toLowerCase();
  if (!a || /manual|self/.test(a) || SELF_DRIVEN.has(symbol)) return null;
  if (/electric|motor/.test(a)) return own("ACTUATOR_MOTOR");
  if (/solenoid/.test(a)) return own("ACTUATOR_SOLENOID");
  if (/piston|cylinder/.test(t) || /hydraulic/.test(a)) return own("ACTUATOR_CYLINDER");
  // drawings put a diaphragm on valves that regulate and a cylinder on those that open and close
  return /control|regulat|diaphragm_actuated|diaphragm actuator/.test(t) ? "ISA_DIAPHRAGM_ACTUATOR_SHAPE" : own("ACTUATOR_CYLINDER");
}
