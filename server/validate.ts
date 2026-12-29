/**
 * Check stored DEXPI files against the official DEXPI 2.0.1 schema and metamodel. Changes nothing.
 * Usage: npm run validate [-- project | file.xml ...]   (no arguments = all projects; -v lists every error)
 * Exit code 1 when a file has errors or the schema could not be checked.
 */
import fs from "node:fs";
import path from "node:path";
import { OUTPUT_DIR } from "./config.ts";
import { validateDexpi, validationErrors } from "./pipeline/validate.ts";

const args = process.argv.slice(2);
const verbose = args.includes("-v");
const names = args.filter((a) => a !== "-v");
const stored = (p: string) => path.join(OUTPUT_DIR, p, `${p}.dexpi.xml`);
const files = names.length ? names.map((n) => (n.endsWith(".xml") ? n : stored(n))) : fs.readdirSync(OUTPUT_DIR).map(stored).filter((f) => fs.existsSync(f));
let bad = 0, unchecked = 0;
for (const f of files) {
  const v = validateDexpi(fs.readFileSync(f, "utf8"));
  const n = validationErrors(v);
  if (n) bad++;
  if (!v.schema) unchecked++;
  console.log(`${n ? "✗" : "✓"} ${path.basename(f)}: schema ${v.schema ? `${v.schema.length} errors` : "not checked"}, model ${v.model.length} errors, ${v.objects} objects`);
  const all = [...(v.schema ?? []), ...v.model];
  for (const e of verbose ? all : all.slice(0, 3)) console.log(`    ${e}`);
}
if (unchecked) console.log("The schema was not checked: xmllint is not installed (Linux: apt install libxml2-utils).");
console.log(`${files.length - bad} of ${files.length} files valid`);
process.exit(bad || unchecked ? 1 : 0);
