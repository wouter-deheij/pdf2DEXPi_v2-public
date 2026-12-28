import fs from "node:fs";
import path from "node:path";
import type { Ambiguity, BBox, DrawingModel, Line } from "../types.ts";
import { normTag } from "./merge.ts";

/**
 * Checking a reading on the drawing: the points to look at, each with its place, and what the engineer
 * decided. Decisions are kept in review.json next to the run they are about, so they stay with that run.
 */

export interface Decision {
  /** ok: right as it is; fix: must change, `note` says how */
  status: "ok" | "fix";
  note: string;
  at: string;
  /** number of the correction run that looked at it */
  sent?: number;
}
export interface ReviewPoint {
  id: string;
  kind: "open_point" | "missed" | "invented" | "own";
  title: string;
  text: string;
  page: number | null;
  bbox: BBox | null;
  items: string[];
}
type Miss = { page: number; bbox: BBox; length: number; touches: string[] };
type Extra = { page: number; bbox: BBox; length: number; kind: string; id: string | null };

const FILE = "review.json";
/** shorter deviations are not worth a look (same limit as a correction uses) */
const MIN_PX = 150;

const readJSON = <T,>(file: string): T | undefined => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return undefined;
  }
};

/** Ids that stay the same when the DEXPI drawing is made again. */
export const reviewId = {
  // a correction adds what it saw to the text of a point it leaves open
  open: (a: Ambiguity) => `open:${a.tag}:${a.issue.split(" — correction")[0]}`,
  missed: (m: Pick<Miss, "page" | "bbox">) => `missed:${m.page}:${m.bbox.map(Math.round).join(",")}`,
  invented: (e: Pick<Extra, "page" | "id" | "kind">) => `invented:${e.page}:${e.kind}:${e.id}`,
  item: (id: string) => `item:${id}`,
  itemOf: (id: string) => (id.startsWith("item:") ? id.slice(5) : null),
};

export const readDecisions = (dir: string): Record<string, Decision> => readJSON<{ decisions: Record<string, Decision> }>(path.join(dir, FILE))?.decisions ?? {};
const write = (dir: string, decisions: Record<string, Decision>) => fs.writeFileSync(path.join(dir, FILE), JSON.stringify({ decisions }, null, 2));

export const hasMarked = (dir: string) => Object.values(readDecisions(dir)).some((d) => d.status === "fix" && !d.sent);

export function decide(dir: string, id: string, status: Decision["status"] | null, note: string) {
  const all = readDecisions(dir);
  if (status) all[id] = { status, note, at: new Date().toISOString() };
  else delete all[id];
  write(dir, all);
  return all;
}

/** A correction run looked at these: they no longer wait for one. */
export function markSent(dir: string, ids: string[], run: number) {
  if (!ids.length) return;
  const all = readDecisions(dir);
  for (const id of ids) if (all[id]) all[id].sent = run;
  write(dir, all);
}

/** Which items a tag, a run id or a piece of text is about. */
export function itemFinder(model: DrawingModel) {
  const ids = new Set(model.items.map((i) => i.id));
  const lines = new Map(model.lines.map((l) => [l.id, l]));
  const byTag = new Map<string, string[]>();
  for (const i of model.items) {
    const k = normTag(i.tag);
    if (k) byTag.set(k, [...(byTag.get(k) ?? []), i.id]);
  }
  const one = (t: string) => (ids.has(t) ? [t] : (byTag.get(normTag(t) ?? "") ?? []));
  const ofLine = (l: Line) => [l.from.ref, l.to.ref, ...l.components].filter((x): x is string => Boolean(x && ids.has(x)));
  return {
    about: (tag: string) => (!ids.has(tag) && lines.has(tag) ? ofLine(lines.get(tag)!) : one(tag)),
    named: (text: string) => [...text.matchAll(/[A-Za-z0-9][A-Za-z0-9_.\-/]*[0-9][A-Za-z0-9_.\-/]*/g)].flatMap((m) => one(m[0])),
    /** "Printed at about (607, 3019) px on page 1": a tag found on the sheet that no item has */
    printedAt: (text: string): { page: number; b: BBox } | null => {
      const m = /\((\d+), (\d+)\) px on page (\d+)/.exec(text);
      return m ? { page: Number(m[3]), b: [Number(m[1]) - 60, Number(m[2]) - 40, Number(m[1]) + 60, Number(m[2]) + 40] } : null;
    },
  };
}

/** Everything there is to check on the drawing, with the decisions made so far. */
export function reviewPoints(dir: string, model: DrawingModel): { points: ReviewPoint[]; decisions: Record<string, Decision> } {
  const decisions = readDecisions(dir);
  const items = new Map(model.items.map((i) => [i.id, i]));
  const find = itemFinder(model);
  const name = (id: string) => items.get(id)?.tag ?? id;
  const place = (ids: string[]): { page: number; bbox: BBox } | null => {
    const its = ids.map((id) => items.get(id)!).filter(Boolean);
    if (!its.length) return null;
    const on = its.filter((i) => i.page === its[0].page).map((i) => i.bbox);
    return { page: its[0].page, bbox: [Math.min(...on.map((b) => b[0])), Math.min(...on.map((b) => b[1])), Math.max(...on.map((b) => b[2])), Math.max(...on.map((b) => b[3]))] };
  };
  const points: ReviewPoint[] = [];
  const add = (p: ReviewPoint) => void (points.some((x) => x.id === p.id) || points.push(p));

  for (const a of model.ambiguities) {
    const own = [...new Set(find.about(a.tag))], printed = find.printedAt(a.issue);
    const its = own.length ? own : printed ? [] : [...new Set(find.named(a.issue))].slice(0, 8);
    // a tag printed elsewhere on the sheet: that spot, not the item it looks like
    const at = printed ? { page: printed.page, bbox: printed.b } : its.length ? place(its) : null;
    add({ id: reviewId.open(a), kind: "open_point", title: name(a.tag), text: a.issue, page: at?.page ?? null, bbox: at?.bbox ?? null, items: its });
  }
  const ov = readJSON<{ vector: boolean; misses: Miss[]; extras: Extra[] }>(path.join(dir, "overlay.json"));
  if (ov?.vector) {
    for (const e of ov.extras) {
      if (e.length < MIN_PX || !e.id) continue;
      const base = e.id.split(".")[0];
      add({ id: reviewId.invented(e), kind: "invented", title: name(base), text: `${e.length} px van deze ${{ pipe: "leiding", signal: "signaallijn", instrument: "instrumentlijn" }[e.kind] ?? "lijn"} ligt niet op een getekende lijn.`, page: e.page, bbox: e.bbox, items: items.has(base) ? [base] : find.about(base) });
    }
    for (const m of ov.misses) {
      if (m.length < MIN_PX) continue;
      const its = m.touches.filter((t) => items.has(t));
      add({ id: reviewId.missed(m), kind: "missed", title: its.length ? its.map(name).join(", ") : "Lijn zonder symbool", text: `${m.length} px getekende lijn die wij niet gebruiken.`, page: m.page, bbox: m.bbox, items: its });
    }
  }
  for (const id of Object.keys(decisions)) {
    const item = items.get(reviewId.itemOf(id) ?? "");
    if (item) add({ id, kind: "own", title: name(item.id), text: item.description ?? item.type, page: item.page, bbox: item.bbox, items: [item.id] });
  }
  return { points, decisions };
}
