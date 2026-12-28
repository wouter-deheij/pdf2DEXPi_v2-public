import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type DrawingModel, type Overlay, type Review } from "../api";
import type { ReviewPoint } from "../../../server/pipeline/review";
import type { Item } from "../../../server/types";
import ZoomCanvas, { PageImage, type ZoomHandle } from "./ZoomCanvas";

const CATS = [
  ["equipment", "Apparatuur"],
  ["instrument", "Instrumenten"],
  ["valve", "Kleppen"],
  ["piping_component", "Componenten"],
  ["off_page", "Off-page"],
] as const;
const LAYERS = [
  ["pdf", "PDF"],
  ["both", "PDF + DEXPI"],
  ["dexpi", "DEXPI"],
  ["diff", "Afwijkingen"],
] as const;
type Layer = (typeof LAYERS)[number][0];
const KINDS: Record<ReviewPoint["kind"], { label: string; help: string }> = {
  open_point: { label: "Open punt", help: "Klopt de lezing zoals die is, of moet er iets anders?" },
  invented: { label: "Niet op de PDF", help: "Wij tekenen hier een lijn die niet op de PDF ligt. Klopt de verbinding toch, kies dan Klopt." },
  missed: { label: "Gemiste lijn", help: "Is dit een leiding of signaal? Kies Moet anders. Is het iets anders, zoals een kader of een as? Kies Klopt." },
  own: { label: "Eigen punt", help: "Beschrijf wat hier anders moet." },
};
const pct = (x: number | null | undefined) => (x === null || x === undefined ? "—" : `${(x * 100).toFixed(1)}%`);

interface Props {
  project: string;
  model: DrawingModel;
  overlay: Overlay | null;
  files: { path: string; bytes: number }[];
  /** changes when the project's files were made again */
  version: string;
  running: boolean;
  onStarted: () => void;
  onOpen: (n: number) => void;
}

/** Check the reading on the drawing: walk the doubtful points, say per point whether it is right, and have the wrong ones read again. */
export default function ReviewView({ project, model, overlay, files, version, running, onStarted, onOpen }: Props) {
  const [review, setReview] = useState<Review | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [page, setPage] = useState(model.pages[0]?.n ?? 1);
  const [layer, setLayer] = useState<Layer>("pdf");
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(CATS.map(([c]) => [c, true])));
  const [kind, setKind] = useState<"all" | ReviewPoint["kind"]>("all");
  const [todo, setTodo] = useState(true);
  const [q, setQ] = useState("");
  const [selPoint, setSelPoint] = useState<string | null>(null);
  const [selItem, setSelItem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<ZoomHandle>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    api.review(project).then(setReview).catch((e) => setErr(e.message));
  }, [project, version]);

  const p = model.pages.find((x) => x.n === page) ?? model.pages[0];
  const [W, H] = p.px;
  const has = (f: string) => files.some((x) => x.path === f);
  const svg = `${project}.dexpi.svg`, png = `overlay-p${p.n}.png`;
  const can: Record<Layer, boolean> = { pdf: true, both: has(svg), dexpi: has(svg), diff: Boolean(overlay?.vector) && has(png) };

  const points = review?.points ?? [];
  const dec = review?.decisions ?? {};
  // a point a correction looked at and that is still here must be judged again
  const judged = (id: string) => Boolean(dec[id] && !dec[id].sent);
  const open = points.filter((x) => !judged(x.id)).length;
  const marked = points.filter((x) => dec[x.id]?.status === "fix" && !dec[x.id].sent).length;
  useEffect(() => {
    if (review) onOpen(open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, review]);

  const shown = points.filter((x) => (kind === "all" || x.kind === kind) && (!todo || x.id === selPoint || !judged(x.id) || dec[x.id].status === "fix"));
  const point = points.find((x) => x.id === selPoint) ?? null;
  const item = model.items.find((i) => i.id === selItem) ?? null;
  const items = useMemo(
    () => model.items.filter((i) => i.page === p.n && on[i.category] && (!q || `${i.tag ?? ""} ${i.type} ${i.description ?? ""} ${i.id}`.toLowerCase().includes(q.toLowerCase()))),
    [model, p.n, on, q],
  );

  const goTo = useCallback((pg: number, b: [number, number, number, number]) => {
    setPage(pg);
    // after the other page is shown
    requestAnimationFrame(() => requestAnimationFrame(() => canvas.current?.focus(b)));
  }, []);
  const pick = (x: ReviewPoint) => {
    setSelPoint(x.id);
    setSelItem(null);
    if (x.page && x.bbox) goTo(x.page, x.bbox);
  };
  useEffect(() => {
    list.current?.querySelector(".active")?.scrollIntoView({ block: "nearest" });
  }, [selPoint]);

  const save = async (id: string, status: "ok" | "fix" | null, note = "") => {
    try {
      const { decisions } = await api.decide(project, id, status, note);
      setErr(null);
      // an own point exists only through its decision
      if (id.startsWith("item:")) setReview(await api.review(project));
      else setReview((r) => r && { ...r, decisions });
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const next = () => {
    const at = shown.findIndex((x) => x.id === selPoint);
    const n = [...shown.slice(at + 1), ...shown.slice(0, Math.max(0, at))].find((x) => !judged(x.id));
    if (n) pick(n);
  };
  const right = () => {
    if (!point || running || (point.kind === "own" && !dec[point.id]?.sent)) return;
    save(point.id, "ok");
    next();
  };
  const wrong = () => {
    if (point && point.page && !running && !(judged(point.id) && dec[point.id].status === "fix")) save(point.id, "fix", dec[point.id]?.note);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, select, textarea")) return;
      const k = e.key.toLowerCase();
      if (k === "k") right();
      else if (k === "m") {
        e.preventDefault(); // not into the remark field that appears
        wrong();
      } else if (k === "n") next();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const correct = async () => {
    if (!confirm(`${marked} ${marked === 1 ? "punt" : "punten"} opnieuw laten bekijken door het model? Dit zijn betaalde aanroepen: één per plek op de tekening, hooguit 10 plekken per keer.`)) return;
    setBusy(true);
    try {
      await api.correct(project, "", true);
      onStarted();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // the DEXPI drawing puts the pages under each other, 10 mm apart
  const mm = 25.4 / (model.dpi || 200);
  const pages = [...model.pages].sort((a, b) => a.n - b.n);
  const above = pages.filter((x) => x.n < p.n).reduce((s, x) => s + x.px[1] * mm + 10, 0);
  const svgW = Math.max(...pages.map((x) => x.px[0]));

  return (
    <div className="review">
      <div className="review-main">
        <div className="toolbar row wrap">
          <div className="segments" role="group" aria-label="Laag">
            {LAYERS.map(([l, label]) => (
              <button key={l} className={layer === l ? "active" : ""} aria-pressed={layer === l} disabled={!can[l]} title={can[l] ? undefined : "Niet beschikbaar voor deze tekening"} onClick={() => setLayer(l)}>
                {label}
              </button>
            ))}
          </div>
          {model.pages.length > 1 && (
            <select className="auto" value={page} onChange={(e) => setPage(Number(e.target.value))} aria-label="Pagina">
              {model.pages.map((x) => (
                <option key={x.n} value={x.n}>
                  Pagina {x.n}
                </option>
              ))}
            </select>
          )}
          {CATS.map(([c, label]) => (
            <label key={c} className={`chip cat-${c}`}>
              <input type="checkbox" checked={on[c]} onChange={(e) => setOn({ ...on, [c]: e.target.checked })} />
              {label}
            </label>
          ))}
          <input className="search" placeholder="Zoek tag…" aria-label="Zoek tag" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && items[0] && (setSelItem(items[0].id), setSelPoint(null), goTo(items[0].page, items[0].bbox))} />
        </div>
        <ZoomCanvas ref={canvas} W={W} H={H}>
          {layer !== "dexpi" && layer !== "diff" && <PageImage project={project} page={p.n} version={version} faded={layer === "both"} />}
          {(layer === "dexpi" || layer === "both") && can.dexpi && (
            <div className={`dexpi-layer ${layer === "both" ? "blend" : ""}`}>
              <img draggable={false} style={{ width: `${(svgW / W) * 100}%`, top: `${(-above / (H * mm)) * 100}%` }} src={`${api.fileUrl(project, svg)}?v=${encodeURIComponent(version)}`} alt="DEXPI-tekening" />
            </div>
          )}
          {layer === "diff" && can.diff && <img className="fill" draggable={false} src={`${api.fileUrl(project, png)}?v=${encodeURIComponent(version)}`} alt="Afwijkingen tussen de DEXPI-tekening en de PDF" />}
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            {items.map((i) => (
              <g
                key={i.id}
                className={`box cat-${i.category} ${selItem === i.id ? "sel" : ""} ${i.confidence < 0.7 ? "low" : ""}`}
                onClick={() => {
                  setSelItem(i.id);
                  setSelPoint(null);
                }}
              >
                <rect x={i.bbox[0]} y={i.bbox[1]} width={Math.max(8, i.bbox[2] - i.bbox[0])} height={Math.max(8, i.bbox[3] - i.bbox[1])} />
                <title>{`${i.tag ?? "(geen tag)"} · ${i.type} · ${i.confidence}`}</title>
              </g>
            ))}
            {point?.bbox && point.page === p.n && <rect className="point-mark" x={point.bbox[0] - 14} y={point.bbox[1] - 14} width={point.bbox[2] - point.bbox[0] + 28} height={point.bbox[3] - point.bbox[1] + 28} rx={10} />}
          </svg>
        </ZoomCanvas>
        {layer === "diff" && (
          <div className="legend small">
            <span><i style={{ background: "#18a058" }} /> onze lijn ligt op de PDF ({pct(overlay?.precision)})</span>
            <span><i style={{ background: "#e5332a" }} /> onze lijn, niet op de PDF</span>
            <span><i style={{ background: "#1f6fff" }} /> wel op de PDF, niet door ons getekend (leiding gevolgd {pct(overlay?.pipeRecall)}, signaal {pct(overlay?.signalRecall)})</span>
          </div>
        )}
      </div>

      <aside className="review-side">
        {item && <ItemCard item={item} model={model} marked={Boolean(dec[`item:${item.id}`])} disabled={running} onMark={async () => { await save(`item:${item.id}`, "fix"); setKind("all"); setSelItem(null); setSelPoint(`item:${item.id}`); }} onClose={() => setSelItem(null)} />}
        <div className="row between">
          <strong>Te controleren</strong>
          <span className="small muted">
            {points.length - open} van {points.length} bekeken
          </span>
        </div>
        <div className="progress">
          <div style={{ width: `${points.length ? ((points.length - open) / points.length) * 100 : 100}%` }} />
        </div>
        <div className="row">
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Soort punt">
            <option value="all">Alle soorten</option>
            {(Object.keys(KINDS) as ReviewPoint["kind"][]).map((k) => (
              <option key={k} value={k}>
                {KINDS[k].label} ({points.filter((x) => x.kind === k).length})
              </option>
            ))}
          </select>
          <button onClick={next} disabled={!open} title="Sneltoets N">
            Volgende
          </button>
        </div>
        <label className="small row">
          <input type="checkbox" checked={todo} onChange={(e) => setTodo(e.target.checked)} /> Verberg wat klaar is
        </label>
        {err && <div className="bad small" role="alert">{err}</div>}
        <ul className="points" ref={list}>
          {shown.map((x) => {
            const d = dec[x.id], active = x.id === selPoint;
            return (
              <li key={x.id} className={`${active ? "active" : ""} kind-${x.kind}`}>
                <button className="point-head" onClick={() => pick(x)} aria-expanded={active}>
                  <span className="row between">
                    <strong className="ellipsis">{x.title}</strong>
                    {d ? <span className={`pill st-${d.status === "ok" ? "ok" : "rejected"}`}>{d.status === "ok" ? "Klopt" : d.sent ? `Bekeken in run ${d.sent}` : "Moet anders"}</span> : <span className="small muted nowrap">{KINDS[x.kind].label}</span>}
                  </span>
                  <span className={`small muted ${active ? "" : "clip"}`}>{x.text}</span>
                </button>
                {active && (
                  <div className="point-body">
                    <p className="small">{x.page ? KINDS[x.kind].help : "Dit punt heeft geen vaste plek op de tekening. Beschrijf een correctie bij Runs."}</p>
                    <div className="row wrap">
                      {(x.kind !== "own" || d?.sent) && (
                        <button className="ok" disabled={running} onClick={right} title="Sneltoets K">
                          ✓ Klopt (K)
                        </button>
                      )}
                      {(x.kind !== "own" || d?.sent) && (
                        <button className="bad" disabled={running || !x.page || (d?.status === "fix" && !d.sent)} onClick={() => save(x.id, "fix", d?.note)} title="Sneltoets M">
                          ✗ Moet anders (M)
                        </button>
                      )}
                      {d && (
                        <button disabled={running} onClick={() => save(x.id, null)}>
                          {x.kind === "own" ? "Verwijderen" : "Terugzetten"}
                        </button>
                      )}
                    </div>
                    {d?.status === "fix" && !d.sent && <Note key={x.id} value={d.note} disabled={running} onSave={(n) => save(x.id, "fix", n)} />}
                    {d?.sent && d.note && <p className="small muted">Opmerking: {d.note}</p>}
                  </div>
                )}
              </li>
            );
          })}
          {review && !shown.length && <li className="done small muted">{points.length ? "Alles in deze lijst is bekeken." : "Er zijn geen punten om te controleren."} Klik een symbool op de tekening om zelf iets aan te merken.</li>}
        </ul>
        <button className="primary" disabled={!marked || busy || running} onClick={correct}>
          {running ? "Er loopt al een run…" : marked ? `${marked} ${marked === 1 ? "punt" : "punten"} laten corrigeren` : "Nog niets aangemerkt"}
        </button>
      </aside>
    </div>
  );
}

/** What must change, saved while typing pauses and when leaving the field. */
function Note({ value, disabled, onSave }: { value: string; disabled: boolean; onSave: (n: string) => void }) {
  const [t, setT] = useState(value);
  const last = useRef(value), now = useRef(value), save = useRef(onSave);
  save.current = onSave;
  const flush = useCallback(() => {
    if (now.current === last.current) return;
    last.current = now.current;
    save.current(now.current);
  }, []);
  useEffect(() => {
    const h = setTimeout(flush, 600);
    return () => clearTimeout(h);
  }, [t, flush]);
  useEffect(() => flush, [flush]); // another point was picked
  return (
    <label className="small muted note">
      Wat moet er anders?
      <textarea autoFocus rows={3} disabled={disabled} value={t} placeholder="Bijvoorbeeld: dit is een vlinderklep, tag BFV-210" onChange={(e) => setT((now.current = e.target.value))} onBlur={flush} />
    </label>
  );
}

function ItemCard({ item, model, marked, disabled, onMark, onClose }: { item: Item; model: DrawingModel; marked: boolean; disabled: boolean; onMark: () => void; onClose: () => void }) {
  const line = model.lines.find((l) => l.components.includes(item.id));
  const rows = [
    ["type", item.type],
    ["DEXPI-klasse", item.dexpi_class],
    ["omschrijving", item.description],
    ["service", item.service],
    ["maat", item.size],
    ["leiding", line?.line_id ?? line?.id ?? item.line_ref],
    ["aandrijving", item.actuator],
    ["lus", item.loop],
    ["zekerheid", item.confidence],
    ["notitie", item.note],
    ["id", item.id],
  ] as const;
  return (
    <div className="card inspector item-card">
      <div className="row between">
        <h4>{item.tag ?? <span className="muted">(geen tag)</span>}</h4>
        <button className="mini" onClick={onClose} aria-label="Sluiten">
          ✕
        </button>
      </div>
      <dl>
        {rows
          .filter(([, v]) => v !== null && v !== undefined && v !== "")
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{String(v)}</dd>
            </div>
          ))}
      </dl>
      <button disabled={marked || disabled} onClick={onMark}>
        {marked ? "Staat in de lijst" : "Hier klopt iets niet"}
      </button>
    </div>
  );
}
