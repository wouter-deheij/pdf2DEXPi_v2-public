import { listParts } from "./store.ts";
import { chooseSymbol, shapeSvg, symbolLibrary } from "./pipeline/diagram.ts";
import { equipmentClass, pipingClass } from "./pipeline/dexpi.ts";
import { OWN_SYMBOLS, type ConnectionPoint } from "./pipeline/symbols.ts";
import { classAttributes } from "./pipeline/validate.ts";

/**
 * The object library: every symbol we can put on a drawing, with its DEXPI class. Read from
 * reference/dexpi_symbols_2.0.1.json and pipeline/symbols.ts, the same source the DEXPI drawings are made from.
 */
export interface LibraryObject {
  id: string;
  name: string;
  group: string;
  /** typical of food processing */
  food: boolean;
  classes: { name: string; quality: "exact" | "generiek" | "specialisatie" | "benadering" }[];
  origin: "dexpi" | "fts";
  /** drawn size in mm: x, y, width, height */
  box: [number, number, number, number];
  svg: string;
  xml: string;
  /** where pipes attach; null = not recorded yet */
  points: ConnectionPoint[] | null;
  /** attributes DEXPI has for its first class */
  attributes: string[];
  /** parts in the drawings that get this symbol */
  used: number;
}

const GROUPS: [string, Record<string, string>][] = [
  ["Tanks en vaten", {
    VESSEL_WITH_DISHED_HEADS: "Tank of vat met bolle bodems", STUDIO_AGITATED_VESSEL: "Roertank", STUDIO_ASEPTIC_TANK: "Aseptische tank", STUDIO_MEDIA_PREPARATION: "Mediabereidingstank",
    STUDIO_REACTOR_GENERIC: "Reactor", STUDIO_PLUG_FLOW_REACTOR: "Propstroomreactor", STUDIO_AIRLIFT_BIOREACTOR: "Airlift-bioreactor", STUDIO_PERFUSION_BIOREACTOR: "Perfusiebioreactor",
    STUDIO_CRYSTALLIZER: "Kristallisator", STUDIO_PRECIPITATOR: "Precipitatievat", STUDIO_FLOCCULATOR: "Flocculator",
  }],
  ["Pompen en compressoren", {
    CENTRIFUGAL_PUMP: "Centrifugaalpomp", RECIPROCATING_PUMP: "Plunjerpomp", ROTARY_DISPLACEMENT_PUMP: "Roterende verdringerpomp", STUDIO_ROTARY_LOBE_PUMP: "Lobbenpomp",
    STUDIO_POSITIVE_DISPLACEMENT_PUMP: "Verdringerpomp", STUDIO_PUMP_GENERIC: "Pomp, algemeen", STUDIO_COMPRESSOR: "Compressor",
  }],
  ["Verwarmen en koelen", {
    PLATE_TYPE_HEAT_EXCHANGER: "Platenwarmtewisselaar", FLOATING_HEAD_TUBE_BUNDLE_HEAT_EXCHANGER: "Buizenwarmtewisselaar, zwevende kop", STUDIO_TUBULAR_HEAT_EXCHANGER: "Buizenwarmtewisselaar",
    STUDIO_SHELL_AND_TUBE_HEAT_EXCHANGER: "Mantel-buiswarmtewisselaar", STUDIO_HEAT_EXCHANGER: "Warmtewisselaar, algemeen", STUDIO_HEATER: "Verhitter", STUDIO_COOLER: "Koeler", STUDIO_VACUUM_COOLER: "Vacuümkoeler",
    STUDIO_CONDENSER: "Condensor", STUDIO_PASTEURISER: "Pasteur", STUDIO_STERILISER: "Sterilisator", STUDIO_RETORT: "Autoclaaf (retort)", STUDIO_BLANCHER: "Blancheur", STUDIO_OVEN: "Oven", STUDIO_FRYER: "Frituur",
  }],
  ["Indampen en drogen", {
    STUDIO_EVAPORATOR: "Indamper", STUDIO_MULTI_EFFECT_EVAPORATOR: "Meertrapsindamper", STUDIO_SPRAY_DRYER: "Sproeidroger", STUDIO_FLUID_BED_DRYER: "Wervelbeddroger", STUDIO_BELT_DRYER: "Banddroger",
    STUDIO_TRAY_DRYER: "Etagedroger", STUDIO_FREEZE_DRYER: "Vriesdroger",
  }],
  ["Scheiden en filteren", {
    CENTRIFUGE: "Centrifuge met trommel", STUDIO_CENTRIFUGE: "Centrifuge, algemeen", STUDIO_DISC_STACK_CENTRIFUGE: "Schotelcentrifuge", STUDIO_DECANTER_CENTRIFUGE: "Decanteercentrifuge", FILTER: "Filter",
    STUDIO_DEPTH_FILTER: "Dieptefilter", STUDIO_MEMBRANE_MODULE: "Membraanmodule", STUDIO_ROTARY_VACUUM_DRUM_FILTER: "Vacuümtrommelfilter", STUDIO_PRESS: "Pers", PNEUMATIC_PRESS: "Pneumatische pers",
    STUDIO_DISTILLATION_COLUMN: "Destillatiekolom", STUDIO_CHROMATOGRAPHY_COLUMN: "Chromatografiekolom", STUDIO_LIQUID_LIQUID_EXTRACTOR: "Vloeistof-vloeistofextractor", STUDIO_ACTIVATED_CARBON_ADSORBER: "Actiefkoolfilter",
  }],
  ["Mengen en verkleinen", {
    AGITATOR: "Roerwerk", ROTARY_MIXER: "Roterende menger", STUDIO_MIXER: "Menger", STUDIO_HIGH_SHEAR_MIXER: "High-shear-menger", STUDIO_HOMOGENIZER: "Homogenisator", ROLLER_MILL: "Walsenmolen",
    STUDIO_GRINDER: "Maalmachine", STUDIO_EXTRUDER: "Extruder", STUDIO_CELL_DISRUPTION: "Celbreker",
  }],
  ["Vullen, transport en reiniging", {
    PACKAGING_MACHINE: "Verpakkingsmachine", STUDIO_ASEPTIC_FILLER: "Aseptische vuller", BELT_CONVEYOR: "Transportband", STUDIO_WASHER: "Wasmachine", STUDIO_CIP_PACKAGE: "CIP-installatie", STUDIO_CIP_SPRAY_BALL: "CIP-sproeibol",
  }],
  ["Kleppen", {
    BALL_VALVE: "Kogelkraan", STUDIO_BALL_VALVE: "Kogelkraan, variant", BUTTERFLY_VALVE: "Vlinderklep", STUDIO_BUTTERFLY_VALVE: "Vlinderklep, variant", GLOBE_VALVE: "Klepafsluiter", STUDIO_GATE_VALVE: "Schuifafsluiter",
    SWING_CHECK_VALVE: "Terugslagklep, scharnierend", STUDIO_CHECK_VALVE: "Terugslagklep", ANGLE_SAFETY_VALVE_SPRING_LOADED: "Veiligheidsklep, veerbelast", STUDIO_MIXPROOF_VALVE: "Mixproof-klep", PID_GENERIC_VALVE: "Klep, algemeen",
  }],
  ["Leidingdelen", {
    REDUCER_GENERAL: "Verloopstuk", STUDIO_PIPE_REDUCER: "Verloopstuk, variant", T_TYPE_CONNECTION: "T-stuk", STUDIO_PIPE_BRANCH: "Aftakking", BLIND_COVER: "Blindflens", STUDIO_BLIND_FLANGE: "Blindflens, variant",
    NOZZLE: "Aansluitstomp", MANHOLE: "Mangat", PIPING_INSULATED: "Isolatie", SLOPE: "Afschot", DIRECTION_OF_FLOW_SHAPE_FOR_PRIMARY_SEGMENT: "Stroomrichting, hoofdleiding", DIRECTION_OF_FLOW_SHAPE_FOR_SECONDARY_SEGMENT: "Stroomrichting, nevenleiding",
    ARROW_FOR_INLET_OF_ESSENTIAL_SUBSTANCES: "Verwijzing van andere tekening", ARROW_FOR_OUTLET_OF_ESSENTIAL_SUBSTANCES: "Verwijzing naar andere tekening", STUDIO_OFF_PAGE_CONNECTOR: "Verwijzing, variant", PID_GENERIC_INLINE: "Leidingdeel, algemeen",
  }],
  ["Meten en regelen", {
    MAGNETIC_FLOW_METER: "Magnetische flowmeter", CORIOLIS_FLOW_METER: "Coriolis-flowmeter", ISA_BUBBLE_FIELD: "Instrument in het veld", ISA_BUBBLE_CENTRAL: "Instrument in de regelkamer", ISA_BUBBLE_AUXILIARY: "Instrument op lokaal paneel",
    INSTRUMENTATION_BUBBLE_SHAPE_FIELD: "Instrument in het veld, DEXPI-vorm", INSTRUMENTATION_BUBBLE_SHAPE_CENTRAL: "Instrument in de regelkamer, DEXPI-vorm", CONTROLLED_ACTUATOR: "Aandrijving", ISA_DIAPHRAGM_ACTUATOR: "Membraanaandrijving",
  }],
  ["Overig", { GENERIC_EQUIPMENT: "Apparaat, algemeen" }],
];
const FOOD = new Set(
  ["ASEPTIC_TANK", "PASTEURISER", "STERILISER", "RETORT", "BLANCHER", "OVEN", "FRYER", "SPRAY_DRYER", "FREEZE_DRYER", "HOMOGENIZER", "HIGH_SHEAR_MIXER", "ROTARY_LOBE_PUMP", "ASEPTIC_FILLER", "CIP_PACKAGE", "CIP_SPRAY_BALL", "MIXPROOF_VALVE", "DISC_STACK_CENTRIFUGE", "DECANTER_CENTRIFUGE", "MEMBRANE_MODULE", "EVAPORATOR", "MULTI_EFFECT_EVAPORATOR", "EXTRUDER", "WASHER", "VACUUM_COOLER"].map((n) => `STUDIO_${n}_SHAPE`),
);
/** symbols the drawings use without a class of their own in the library */
const OWN_CLASS: Record<string, string> = { PID_GENERIC_VALVE_SHAPE: "OperatedValve", PID_GENERIC_INLINE_SHAPE: "" };

export async function listObjects(): Promise<LibraryObject[]> {
  const L = symbolLibrary();
  const classes = new Map<string, LibraryObject["classes"]>();
  for (const [cls, list] of Object.entries(L.dexpi_class_symbols))
    if (cls !== "*") for (const x of list) classes.set(x.symbol, [...(classes.get(x.symbol) ?? []), { name: cls.split(".").pop()!, quality: x.quality as LibraryObject["classes"][number]["quality"] }]);
  const used = new Map<string, number>();
  for (const p of await listParts()) {
    if (p.kind !== "equipment" && p.kind !== "valve" && p.kind !== "component") continue;
    const item = { type: p.type ?? "", description: p.description, dexpi_class: p.dexpi_class, category: p.kind === "component" ? ("piping_component" as const) : p.kind };
    const s = chooseSymbol(p.kind === "equipment" ? equipmentClass(item) : pipingClass(item), p.kind === "component" ? "inline" : p.kind, p.type);
    used.set(s, (used.get(s) ?? 0) + 1);
  }
  const place = new Map<string, { group: string; name: string; order: number }>();
  let order = 0;
  for (const [group, names] of GROUPS) for (const [key, name] of Object.entries(names)) place.set(key, { group, name, order: order++ });
  // our own symbols close their group
  for (const [id, s] of Object.entries(OWN_SYMBOLS)) place.set(id, { group: s.group, name: s.name, order: Math.max(...[...place.values()].filter((p) => p.group === s.group).map((p) => p.order)) + 0.001 });
  const placeOf = (id: string) => place.get(id) ?? place.get(id.replace(/_SHAPE$/, "")) ?? { group: "Overig", name: id.replace(/_SHAPE$/, "").replace(/_/g, " ").toLowerCase(), order: 1e6 };
  return Object.entries(L.symbols)
    .map(([id, s]) => {
      const [x0, y0, x1, y1] = s.bbox;
      const own = OWN_CLASS[id];
      return {
        id,
        name: placeOf(id).name,
        group: placeOf(id).group,
        food: FOOD.has(id) || Boolean(OWN_SYMBOLS[id]?.food),
        classes: classes.get(id) ?? (own ? [{ name: own, quality: "generiek" as const }] : []),
        origin: s.source.startsWith("DEXPI") ? ("dexpi" as const) : ("fts" as const),
        box: [x0, y0, x1 - x0, y1 - y0] as [number, number, number, number],
        svg: shapeSvg(s.xml),
        xml: s.xml,
        points: OWN_SYMBOLS[id]?.points ?? null,
        attributes: classAttributes(classes.get(id)?.[0]?.name ?? own ?? ""),
        used: used.get(id) ?? 0,
      };
    })
    .sort((a, b) => placeOf(a.id).order - placeOf(b.id).order);
}
