import { useEffect, useMemo, useState } from "react";
import { api, type LibraryObject, type Part } from "../api";

type Tab = "objects" | "parts";
const KINDS: Record<Part["kind"], string> = { equipment: "Apparaten", valve: "Kleppen", component: "Leidingdelen", instrument: "Instrumenten", line: "Leidingen" };
const QUALITY: Record<LibraryObject["classes"][number]["quality"], string> = {
  exact: "past precies",
  generiek: "algemeen symbool voor deze klasse",
  specialisatie: "specifieker dan de klasse",
  benadering: "dichtstbijzijnde klasse",
};
const SIDES: Record<number, string> = { 0: "Rechts", 90: "Onder", 180: "Links", 270: "Boven" };
const STEP = 200;
const hits = (text: string, query: string) => {
  const t = text.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => t.includes(w));
};

/** The DEXPI database by itself: the objects we can draw, and every part in the drawings. */
export default function Database({ tab, chosen, onTab, onChoose, onOpen, onError }: { tab: Tab; chosen: string | null; onTab: (t: Tab) => void; onChoose: (id: string | null) => void; onOpen: (project: string) => void; onError: (e: string) => void }) {
  const [objects, setObjects] = useState<LibraryObject[] | null>(null);
  const [parts, setParts] = useState<Part[] | null>(null);
  useEffect(() => {
    const fail = (e: unknown) => onError(e instanceof Error ? e.message : String(e));
    api.objects().then(setObjects).catch(fail);
    api.parts().then(setParts).catch(fail);
  }, [onError]);

  return (
    <main className="database">
      <div className="tabs">
        <button aria-pressed={tab === "objects"} className={tab === "objects" ? "active" : ""} onClick={() => onTab("objects")}>
          Objecten {objects && <span className="badge">{objects.length}</span>}
        </button>
        <button aria-pressed={tab === "parts"} className={tab === "parts" ? "active" : ""} onClick={() => onTab("parts")}>
          In tekeningen {parts && <span className="badge">{parts.length}</span>}
        </button>
      </div>
      {tab === "objects" ? <Objects objects={objects} chosen={chosen} onChoose={onChoose} /> : <Parts parts={parts} onOpen={onOpen} />}
    </main>
  );
}

function Objects({ objects, chosen, onChoose }: { objects: LibraryObject[] | null; chosen: string | null; onChoose: (id: string | null) => void }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [food, setFood] = useState(false);
  const groups = [...new Set((objects ?? []).map((o) => o.group))];
  const shown = (objects ?? []).filter((o) => (!group || o.group === group) && (!food || o.food) && hits(`${o.name} ${o.nameEn} ${o.group} ${o.id} ${o.norm ?? ""} ${o.classes.map((c) => c.name).join(" ")}`, query));
  const object = objects?.find((o) => o.id === chosen) ?? null;
  return (
    <>
      <div className="row wrap">
        <input className="search" type="search" placeholder="Zoek op naam (NL/EN) of klasse" aria-label="Zoeken in objecten" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="auto" aria-label="Groep" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">Alle groepen</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <label className="row">
          <input type="checkbox" checked={food} onChange={(e) => setFood(e.target.checked)} /> Alleen voedselverwerking
        </label>
        <span className="small muted">{objects ? `${shown.length} objecten` : "Laden…"}</span>
      </div>
      <div className={`database-body ${object ? "with-detail" : ""}`}>
        <div className="database-list">
          {groups
            .filter((g) => shown.some((o) => o.group === g))
            .map((g) => (
              <section key={g} aria-label={g}>
                <h3>{g}</h3>
                <div className="objects">
                  {shown
                    .filter((o) => o.group === g)
                    .map((o) => (
                      <button key={o.id} className={`object ${o.id === chosen ? "active" : ""}`} aria-pressed={o.id === chosen} onClick={() => onChoose(o.id === chosen ? null : o.id)}>
                        <Symbol o={o} />
                        <span>
                          {o.name}
                          <span className="name-en" lang="en">
                            {o.nameEn}
                          </span>
                        </span>
                      </button>
                    ))}
                </div>
              </section>
            ))}
          {objects && !shown.length && <p className="muted">Niets gevonden.</p>}
        </div>
        {object && <Detail o={object} onClose={() => onChoose(null)} />}
      </div>
    </>
  );
}

/** The shape itself, from the DEXPI definition; on white, like the drawing sheet. */
function Symbol({ o, points = false }: { o: LibraryObject; points?: boolean }) {
  const [x, y, w, h] = o.box;
  const pad = Math.max(w, h) * 0.08 + 0.5;
  return (
    <svg className="symbol" viewBox={`${x - pad} ${y - pad} ${w + 2 * pad} ${h + 2 * pad}`} aria-hidden="true">
      <g dangerouslySetInnerHTML={{ __html: o.svg }} />
      {points && o.points?.map((p, i) => <circle key={i} className="connection-point" cx={p.x} cy={p.y} r={pad * 0.3} />)}
    </svg>
  );
}

function Detail({ o, onClose }: { o: LibraryObject; onClose: () => void }) {
  const exact = o.classes.some((c) => c.quality === "exact");
  return (
    <aside className="card object-detail" aria-label={o.name}>
      <div className="row between">
        <div>
          <h2>{o.name}</h2>
          <div className="small muted" lang="en">
            {o.nameEn}
          </div>
        </div>
        <button className="icon-button" onClick={onClose} aria-label="Sluiten">
          ✕
        </button>
      </div>
      <Symbol o={o} points />
      <dl>
        <dt>DEXPI-klasse</dt>
        <dd>
          {o.classes.length === 0 && "Geen klasse vastgelegd"}
          {o.classes.map((c) => (
            <div key={c.name}>
              {c.name} <span className="small muted">({QUALITY[c.quality]})</span>
            </div>
          ))}
          {o.classes.length > 0 && !exact && <div className="small muted">Dit symbool heeft geen precies passende klasse.</div>}
        </dd>
        <dt>Gebruikt in tekeningen</dt>
        <dd>{o.used ? `${o.used} keer` : "Nog niet"}</dd>
        <dt>Afmeting</dt>
        <dd>
          {o.box[2]} × {o.box[3]} mm
        </dd>
        <dt>Herkomst</dt>
        <dd>{o.origin === "dexpi" ? "Referentietekening DEXPI 2.0.1, © DEXPI e.V., CC BY 4.0" : "Eigen symbool"}</dd>
        <dt>Vorm volgens</dt>
        <dd>{o.norm ?? "Geen norm, gebruikelijke vorm op P&ID's"}</dd>
        <dt>Uitvoeringen</dt>
        <dd>
          <div>
            DEXPI <span className="small ok">aanwezig</span>
          </div>
          <div>
            Visio <span className="small muted">nog niet gemaakt</span>
          </div>
          <div>
            AutoCAD <span className="small muted">nog niet gemaakt</span>
          </div>
        </dd>
        <dt>Aansluitpunten</dt>
        <dd>
          {!o.points && "Nog niet vastgelegd"}
          {o.points?.length === 0 && "Geen, hier komt geen leiding op aan"}
          {o.points?.map((p, i) => (
            <div key={i}>
              {SIDES[p.angle] ?? `${p.angle}°`} <span className="small muted">({p.x}, {p.y} mm)</span>
            </div>
          ))}
        </dd>
        <dt>Kenmerken in DEXPI</dt>
        <dd>{o.attributes.length ? `${o.attributes.length} bij klasse ${o.classes[0]?.name ?? ""}` : "Geen"}</dd>
      </dl>
      {o.attributes.length > 0 && (
        <details>
          <summary>Kenmerken</summary>
          <ul className="attributes small">
            {o.attributes.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      )}
      <details>
        <summary>DEXPI XML</summary>
        <pre>{o.xml.replace(/></g, ">\n<")}</pre>
      </details>
    </aside>
  );
}

function Parts({ parts, onOpen }: { parts: Part[] | null; onOpen: (project: string) => void }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [project, setProject] = useState("");
  const [limit, setLimit] = useState(STEP);
  useEffect(() => setLimit(STEP), [query, kind, project]);
  const projects = useMemo(() => [...new Set((parts ?? []).map((p) => p.project))].sort(), [parts]);
  const shown = useMemo(
    () => (parts ?? []).filter((p) => (!kind || p.kind === kind) && (!project || p.project === project) && hits(`${p.tag ?? ""} ${p.id} ${p.type ?? ""} ${p.description ?? ""} ${p.dexpi_class ?? ""} ${p.size ?? ""}`, query)),
    [parts, kind, project, query],
  );
  return (
    <>
      <div className="row wrap">
        <input className="search" type="search" placeholder="Zoek op tag, soort of klasse" aria-label="Zoeken in tekeningen" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="auto" aria-label="Soort" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Alle soorten</option>
          {Object.entries(KINDS).map(([k, name]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
        </select>
        <select className="auto" aria-label="Tekening" value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="">Alle tekeningen</option>
          {projects.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <span className="small muted">{parts ? `${shown.length} onderdelen` : "Laden…"}</span>
      </div>
      <div className="table-scroll database-table">
        <table className="data">
          <thead>
            <tr>
              {["Tag", "Soort", "Type", "Omschrijving", "DEXPI-klasse", "Maat", "Tekening"].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, limit).map((p) => (
              <tr key={`${p.project}/${p.kind}/${p.id}`}>
                <td>{p.tag ?? <span className="muted">{p.id}</span>}</td>
                <td>{KINDS[p.kind]}</td>
                <td>{p.type?.replace(/_/g, " ")}</td>
                <td>{p.description}</td>
                <td>{p.dexpi_class ?? <span className="muted">geen</span>}</td>
                <td>{p.size}</td>
                <td>
                  <button className="linklike" onClick={() => onOpen(p.project)}>
                    {p.project}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length > limit && (
        <button className="database-more" onClick={() => setLimit(limit + STEP)}>
          Toon meer ({shown.length - limit} over)
        </button>
      )}
    </>
  );
}
