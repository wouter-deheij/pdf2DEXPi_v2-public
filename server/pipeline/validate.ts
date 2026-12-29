/**
 * Checks a DEXPI 2.0.1 file against the standard, in two layers:
 *  - the official XML schema: document structure, id and name patterns (with the xmllint tool; where
 *    that is not installed this layer is reported as not checked);
 *  - the official metamodel (Core.xml and Plant.xml): every class, property, multiplicity, value type,
 *    enumeration value and reference.
 * Port of pid-to-kg's validate.py and metamodel.py (MIT, see reference/dexpi-2.0.1/SOURCE.md).
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../config.ts";

const DIR = path.join(ROOT, "reference", "dexpi-2.0.1");
const URIS: Record<string, string> = {
  "https://data.dexpi.org/models/2.0.1/Core.xml": "Core",
  "https://data.dexpi.org/models/2.0.1/Plant.xml": "Plant",
};
const LOCAL = "$local";
const VALUE_TYPES: Record<string, string[]> = {
  String: ["Builtin/String", "Builtin/AnyURI"],
  Double: ["Builtin/Double"],
  Integer: ["Builtin/Integer", "Builtin/UnsignedByte"],
  Boolean: ["Builtin/Boolean"],
  DateTime: ["Builtin/DateTime"],
  Undefined: ["Builtin/Undefined"],
};
const PROPERTY_KINDS: Record<string, Prop["kind"]> = { CompositionProperty: "composition", ReferenceProperty: "reference", DataProperty: "data" };
const WRITTEN_AS: Record<string, Prop["kind"]> = { Components: "composition", References: "reference", Data: "data" };

export interface Validation {
  /** null: xmllint is not on this computer, so the schema was not checked */
  schema: string[] | null;
  model: string[];
  objects: number;
}
export const validationErrors = (v: Validation) => (v.schema?.length ?? 0) + v.model.length;

interface El { tag: string; attrs: Record<string, string>; kids: El[] }
interface Prop { name: string; kind: "composition" | "reference" | "data"; lower: number; upper: number; types: string[] }
interface ClassDef { abstract: boolean; supers: string[]; props: Map<string, Prop> }
type Prefixes = Record<string, string>;

const unescape = (s: string) => s.replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[e as string]!);

/** Elements and attributes only: no check here reads text. Throws where tags do not nest. */
function parse(xml: string): El {
  const root: El = { tag: "#root", attrs: {}, kids: [] };
  const stack = [root];
  for (const m of xml.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g)) {
    if (!m[2]) continue;
    if (m[1]) {
      if (stack.length < 2 || stack.pop()!.tag !== m[2]) throw new Error(`</${m[2]}> closes nothing`);
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = unescape(a[2] ?? a[3]);
    const el: El = { tag: m[2], attrs, kids: [] };
    stack[stack.length - 1].kids.push(el);
    if (!m[4]) stack.push(el);
  }
  if (stack.length !== 1 || root.kids.length !== 1) throw new Error("no single, closed root element");
  return root.kids[0];
}

/** "/Piping.Pipe" or "Core/X" with its model in full. */
function qualify(ref: string, model: string, prefixes: Prefixes): string {
  if (ref.startsWith("/")) return model + ref;
  const k = ref.indexOf("/");
  const prefix = k < 0 ? ref : ref.slice(0, k);
  return `${prefixes[prefix] ?? prefix}/${k < 0 ? "" : ref.slice(k + 1)}`;
}
const words = (s: string | undefined) => (s ?? "").split(/\s+/).filter(Boolean);

class Metamodel {
  classes = new Map<string, ClassDef>();
  aggregates = new Map<string, Map<string, Prop>>();
  enums = new Map<string, Set<string>>();
  dataSupers = new Map<string, string[]>();
  parameters = new Set<string>();
  private allProps = new Map<string, Map<string, Prop>>();
  private allSupers = new Map<string, Set<string>>();

  constructor() {
    for (const model of ["Core", "Plant"]) {
      const root = parse(fs.readFileSync(path.join(DIR, `${model}.xml`), "utf8"));
      const prefixes: Prefixes = {};
      for (const i of root.kids.filter((k) => k.tag === "Import")) prefixes[i.attrs.prefix] = URIS[i.attrs.source] ?? i.attrs.prefix;
      this.walk(root, "", model, prefixes);
    }
  }

  private walk(el: El, at: string, model: string, prefixes: Prefixes) {
    const supers = (c: El) => words(c.attrs.superTypes).map((s) => qualify(s, model, prefixes));
    for (const c of el.kids) {
      const name = at ? `${at}.${c.attrs.name}` : c.attrs.name;
      const q = `${model}/${name}`;
      if (c.tag === "Package") this.walk(c, name, model, prefixes);
      else if (c.tag === "ConcreteClass" || c.tag === "AbstractClass") this.classes.set(q, { abstract: c.tag === "AbstractClass", supers: supers(c), props: this.readProps(c, model, prefixes) });
      else if (c.tag === "AggregatedDataType") {
        this.aggregates.set(q, this.readProps(c, model, prefixes));
        for (const p of c.kids.filter((k) => k.tag === "DataTypeParameter")) this.parameters.add(`${q}.${p.attrs.name}`);
      } else if (c.tag === "Enumeration" || c.tag === "AbstractDataType") {
        this.dataSupers.set(q, supers(c));
        if (c.tag === "Enumeration") this.enums.set(q, new Set(c.kids.filter((k) => k.tag === "EnumerationLiteral").map((k) => k.attrs.name)));
      }
    }
  }

  private readProps(el: El, model: string, prefixes: Prefixes) {
    const dataTypes = (e: El): string[] =>
      e.kids.flatMap((c) => {
        if (c.tag === "DataTypeReference") return [qualify(c.attrs.type, model, prefixes)];
        if (c.tag === "UnionDataType") return dataTypes(c);
        const bound = c.tag === "BoundDataType" ? c.kids.find((k) => k.tag === "DataTypeReference") : undefined;
        return bound ? [qualify(bound.attrs.type, model, prefixes)] : [];
      });
    const props = new Map<string, Prop>();
    for (const c of el.kids) {
      const kind = PROPERTY_KINDS[c.tag];
      if (!kind) continue;
      const types = kind === "data" ? dataTypes(c) : c.kids.filter((k) => k.tag === "ClassReference").map((k) => qualify(k.attrs.type, model, prefixes));
      props.set(c.attrs.name, { name: c.attrs.name, kind, lower: Number(c.attrs.lower ?? 0), upper: c.attrs.upper === undefined ? Infinity : Number(c.attrs.upper), types });
    }
    return props;
  }

  private ancestors(q: string): Set<string> {
    let seen = this.allSupers.get(q);
    if (!seen) {
      seen = new Set();
      const todo = [q];
      while (todo.length) {
        const c = todo.pop()!;
        if (!seen.has(c)) (seen.add(c), todo.push(...(this.classes.get(c)?.supers ?? [])));
      }
      this.allSupers.set(q, seen);
    }
    return seen;
  }
  isA = (q: string, target: string) => this.ancestors(q).has(target);

  props(q: string): Map<string, Prop> {
    let all = this.allProps.get(q);
    if (!all) {
      all = new Map([...this.ancestors(q)].flatMap((a) => [...(this.classes.get(a)?.props ?? [])]));
      this.allProps.set(q, all);
    }
    return all;
  }

  dataIsA(q: string, target: string): boolean {
    return q === target || (this.dataSupers.get(q) ?? []).some((s) => this.dataIsA(s, target));
  }
}
let shared: Metamodel | undefined;

/** Every object of the file against its class in the metamodel. */
function checkModel(root: El): { errors: string[]; objects: number } {
  const mm = (shared ??= new Metamodel());
  const errors: string[] = [];
  const prefixes: Prefixes = {};
  for (const i of root.kids.filter((k) => k.tag === "Import")) {
    if (URIS[i.attrs.source]) prefixes[i.attrs.prefix] = URIS[i.attrs.source];
    else errors.push(`import '${i.attrs.prefix}' has unknown source ${i.attrs.source}`);
  }
  const q = (ref: string | undefined) => qualify(ref ?? "", LOCAL, prefixes);

  const objects: El[] = [];
  const collect = (e: El) => { if (e.tag === "Object") objects.push(e); e.kids.forEach(collect); };
  collect(root);
  const byId = new Map<string, El>();
  for (const o of objects) {
    if (!o.attrs.id) continue;
    if (byId.has(o.attrs.id)) errors.push(`duplicate object id '${o.attrs.id}'`);
    byId.set(o.attrs.id, o);
  }

  const counts = (props: Map<string, Prop>, found: Map<string, number>, where: string) => {
    for (const p of props.values()) {
      const n = found.get(p.name) ?? 0;
      if (n < p.lower) errors.push(`${where}: '${p.name}' needs at least ${p.lower} value(s), found ${n}`);
      if (n > p.upper) errors.push(`${where}: '${p.name}' allows at most ${p.upper} value(s), found ${n}`);
    }
  };
  const target = (where: string, p: Prop, o: El) => {
    if (!p.types.some((t) => mm.isA(q(o.attrs.type), t))) errors.push(`${where}: '${p.name}' cannot hold a ${o.attrs.type}`);
  };
  const idRef = (where: string, p: Prop, ref: string | undefined) => {
    const o = byId.get((ref ?? "").replace(/^#/, ""));
    if (o) target(where, p, o);
    else errors.push(`${where}: '${p.name}' points to missing object '${ref}'`);
  };
  const value = (where: string, p: Prop, v: El) => {
    if (p.types.some((t) => mm.parameters.has(t))) return; // generic parameter, bound by the quantity around it
    if (VALUE_TYPES[v.tag]) {
      if (!VALUE_TYPES[v.tag].some((t) => p.types.includes(t))) errors.push(`${where}: '${p.name}' cannot hold a ${v.tag} value`);
    } else if (v.tag === "DataReference") {
      const full = q(v.attrs.data), dot = full.lastIndexOf(".");
      const type = full.slice(0, dot);
      if (!mm.enums.get(type)?.has(full.slice(dot + 1))) errors.push(`${where}: '${p.name}' has unknown enumeration value ${v.attrs.data}`);
      else if (!p.types.some((t) => mm.dataIsA(type, t))) errors.push(`${where}: '${p.name}' cannot hold ${v.attrs.data}`);
    } else if (v.tag === "AggregatedDataValue") {
      const type = q(v.attrs.type), fields = mm.aggregates.get(type);
      if (!fields || !p.types.includes(type)) return void errors.push(`${where}: '${p.name}' cannot hold aggregated type ${v.attrs.type}`);
      const found = new Map<string, number>();
      for (const d of v.kids) {
        const f = fields.get(d.attrs.property);
        if (!f) { errors.push(`${where}: ${v.attrs.type} has no field '${d.attrs.property}'`); continue; }
        found.set(f.name, (found.get(f.name) ?? 0) + d.kids.length);
        for (const x of d.kids) value(where, f, x);
      }
      counts(fields, found, `${where} ${v.attrs.type}`);
    }
  };

  for (const o of objects) {
    const type = q(o.attrs.type), cls = mm.classes.get(type);
    const where = `${o.attrs.type}#${o.attrs.id ?? "?"}`;
    if (!cls) { errors.push(`${where}: class does not exist`); continue; }
    if (cls.abstract) errors.push(`${where}: class is abstract`);
    const props = mm.props(type);
    const found = new Map<string, number>();
    for (const c of o.kids) {
      const p = props.get(c.attrs.property);
      if (!p) { errors.push(`${where}: class has no property '${c.attrs.property}'`); continue; }
      if (WRITTEN_AS[c.tag] !== p.kind) { errors.push(`${where}: '${p.name}' is a ${p.kind} property, written as ${c.tag}`); continue; }
      const refs = c.tag === "References" ? words(c.attrs.objects) : null;
      found.set(p.name, (found.get(p.name) ?? 0) + (refs ?? c.kids).length);
      if (refs) for (const r of refs) idRef(where, p, r);
      else for (const k of c.kids) {
        if (c.tag === "Data") value(where, p, k);
        else if (k.tag === "Object") target(where, p, k);
        else idRef(where, p, k.attrs.object);
      }
    }
    counts(props, found, where);
  }
  return { errors, objects: objects.length };
}

/** The official schema, by xmllint (part of macOS; libxml2-utils on Linux). */
function checkSchema(xml: string): string[] | null {
  const r = spawnSync("xmllint", ["--noout", "--nonet", "--schema", path.join(DIR, "DEXPI_XML_Schema.xsd"), "-"], { input: xml, encoding: "utf8", maxBuffer: 1 << 28 });
  if ((r.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") return null;
  if (r.status === 0) return [];
  const lines = (r.stderr ?? "").split("\n").filter((l) => /error/.test(l)).map((l) => l.replace(/^-:(\d+): /, "line $1: "));
  return lines.length ? lines : [`xmllint stopped: ${r.error?.message ?? r.stderr?.trim() ?? r.status}`];
}

/** The data attributes the standard gives a class of the Plant model, its own and inherited. */
export function classAttributes(cls: string): string[] {
  const mm = (shared ??= new Metamodel());
  const q = [...mm.classes.keys()].find((k) => k.startsWith("Plant/") && k.endsWith(`.${cls}`));
  return q ? [...mm.props(q).values()].filter((p) => p.kind === "data").map((p) => p.name).sort() : [];
}

export function validateDexpi(xml: string, schema = true): Validation {
  const s = schema ? checkSchema(xml) : null;
  try {
    const { errors, objects } = checkModel(parse(xml));
    return { schema: s, model: errors, objects };
  } catch (e) {
    return { schema: s, model: [`not readable as XML: ${(e as Error).message}`], objects: 0 };
  }
}
