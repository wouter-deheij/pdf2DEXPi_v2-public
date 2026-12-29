import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { CATALOG_DB, OUTPUT_DIR } from "./config.ts";
import type { Answer, RunState } from "./types.ts";
import { validationErrors, type Validation } from "./pipeline/validate.ts";

/**
 * The DEXPI documents in the middle of the app. Everything that lists them goes through this module.
 * Today they are the project folders in output/; the functions are async so that a remote database
 * (Cloudflare D1, Supabase) can take their place without a change in the callers.
 */
export interface DexpiDocument {
  id: string;
  number: string | null;
  title: string | null;
  /** where the document came from */
  origin: "pdf" | "visio" | "autocad";
  source: string;
  updated_at: string;
  /** path below /files/<id>/ */
  xml: string;
  svg: string | null;
  bytes: number;
  /** check against the DEXPI standard: errors found, and whether the XML schema was checked too; null = not checked yet */
  check: { errors: number; schema: boolean } | null;
  counts: { equipment: number; instruments: number; valves: number; lines: number } | null;
}

const readJSON = <T,>(file: string): T | undefined => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return undefined;
  }
};

/** Every document with a DEXPI file, newest first. */
export async function listDocuments(): Promise<DexpiDocument[]> {
  const docs: DexpiDocument[] = [];
  for (const d of fs.readdirSync(OUTPUT_DIR, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = path.join(OUTPUT_DIR, d.name);
    const xml = `${d.name}.dexpi.xml`;
    const stat = fs.statSync(path.join(dir, xml), { throwIfNoEntry: false });
    if (!stat) continue;
    const answer = readJSON<Answer>(path.join(dir, "drawing.answer.json"));
    const svg = `${d.name}.dexpi.svg`;
    const validation = readJSON<{ validation?: Validation }>(path.join(dir, "dexpi_report.json"))?.validation;
    docs.push({
      id: d.name,
      number: answer?.drawing_number ?? null,
      title: answer?.drawing_title ?? null,
      origin: "pdf",
      source: readJSON<RunState>(path.join(dir, "run.json"))?.source ?? "",
      updated_at: stat.mtime.toISOString(),
      xml,
      svg: fs.existsSync(path.join(dir, svg)) ? svg : null,
      bytes: stat.size,
      check: validation ? { errors: validationErrors(validation), schema: Boolean(validation.schema) } : null,
      counts: answer ? { equipment: answer.equipment_count, instruments: answer.instrument_count, valves: answer.valve_count, lines: answer.line_count } : null,
    });
  }
  return docs.sort((a, b) => b.updated_at.localeCompare(a.updated_at) || a.id.localeCompare(b.id));
}

/** One part of a drawing: an apparatus, valve, piping component, instrument or pipe. */
export interface Part {
  project: string;
  id: string;
  kind: "equipment" | "valve" | "component" | "instrument" | "line";
  tag: string | null;
  type: string | null;
  description: string | null;
  dexpi_class: string | null;
  size: string | null;
}
const PARTS: [Part["kind"], string][] = [
  ["equipment", "select project, id, tag, type, coalesce(description, service) as description, dexpi_class, null as size from equipment"],
  ["valve", "select project, id, tag, type, service as description, dexpi_class, size from valves"],
  ["component", "select project, id, tag, type, service as description, dexpi_class, size from piping_components"],
  ["instrument", "select project, id, tag, type, function as description, 'ProcessInstrumentationFunction' as dexpi_class, null as size from instruments"],
  ["line", "select project, id, line_id as tag, null as type, service as description, 'PipingNetworkSegment' as dexpi_class, size from lines"],
];

/** Every part of every drawing, from the catalogue over all projects. */
export async function listParts(): Promise<Part[]> {
  if (!fs.existsSync(CATALOG_DB)) return [];
  const db = new DatabaseSync(CATALOG_DB, { readOnly: true });
  try {
    const present = new Set(db.prepare("select name from sqlite_master where type = 'table'").all().map((r) => String(r.name)));
    return PARTS.filter(([, sql]) => present.has(/from (\w+)$/.exec(sql)![1])).flatMap(([kind, sql]) => (db.prepare(sql).all() as unknown as Omit<Part, "kind">[]).map((r) => ({ ...r, kind })));
  } finally {
    db.close();
  }
}
