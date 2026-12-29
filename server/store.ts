import fs from "node:fs";
import path from "node:path";
import { OUTPUT_DIR } from "./config.ts";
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
