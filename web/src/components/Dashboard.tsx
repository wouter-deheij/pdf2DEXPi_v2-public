import { useState } from "react";
import { api, type DexpiDocument } from "../api";
import { CONNECTIONS, routeName, type Connection } from "../connections";

/** DEXPI in the middle; the routes in on the left, the routes out on the right. */
export default function Dashboard({
  documents,
  chosen,
  onChoose,
  onOpen,
  onConnection,
  onDatabase,
}: {
  documents: DexpiDocument[] | null;
  chosen: string | null;
  onChoose: (id: string) => void;
  onOpen: (id: string) => void;
  onConnection: (c: Connection) => void;
  onDatabase: () => void;
}) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (documents ?? []).filter((d) => {
    const text = `${d.id} ${d.number ?? ""} ${d.title ?? ""}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const doc = documents?.find((d) => d.id === chosen) ?? null;

  return (
    <main className="hub">
      <section className="hub-side" aria-labelledby="hub-in">
        <h2 id="hub-in">Naar DEXPI</h2>
        <p className="muted small">Een bestaande tekening omzetten</p>
        {CONNECTIONS.filter((c) => c.direction === "in").map((c) => (
          <Tile key={c.app} c={c} onClick={() => onConnection(c)} />
        ))}
      </section>

      <section className="hub-center" aria-labelledby="hub-docs">
        <div className="row between wrap">
          <h2 id="hub-docs">
            DEXPI-bestanden {documents && <span className="badge">{documents.length}</span>}
          </h2>
          <div className="row wrap">
            <button onClick={onDatabase}>DEXPI-database</button>
            <input className="search" type="search" placeholder="Zoeken" aria-label="Zoeken in DEXPI-bestanden" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <ul className="docs">
          {shown.map((d) => (
            <li key={d.id} className={d.id === chosen ? "active" : ""}>
              <button className="doc-pick" aria-pressed={d.id === chosen} onClick={() => onChoose(d.id)}>
                <strong className="ellipsis">{d.title ?? d.id}</strong>
                <CheckBadge check={d.check} />
                <span className="small muted ellipsis">{d.number ? `${d.number} · ${d.id}` : d.id}</span>
                {d.counts && (
                  <span className="small muted">
                    {d.counts.equipment} apparaten · {d.counts.instruments} instrumenten · {d.counts.valves} kleppen · {d.counts.lines} leidingen
                  </span>
                )}
              </button>
              <span className="doc-actions">
                <button onClick={() => onOpen(d.id)}>Openen</button>
                <a href={api.fileUrl(d.id, d.xml)} download>
                  XML
                </a>
              </span>
            </li>
          ))}
          {!documents && <li className="docs-note muted">Laden…</li>}
          {documents?.length === 0 && <li className="docs-note muted">Nog geen DEXPI-bestanden. Begin links met een PDF.</li>}
          {documents && documents.length > 0 && shown.length === 0 && <li className="docs-note muted">Niets gevonden voor “{query}”.</li>}
        </ul>
      </section>

      <section className="hub-side" aria-labelledby="hub-out">
        <h2 id="hub-out">Vanuit DEXPI</h2>
        <p className="muted small ellipsis" title={doc?.id}>
          {doc ? `Gekozen: ${doc.title ?? doc.id}` : "Kies eerst een bestand in het midden"}
        </p>
        {CONNECTIONS.filter((c) => c.direction === "out").map((c) => (
          <Tile key={c.app} c={c} onClick={() => onConnection(c)} />
        ))}
      </section>
    </main>
  );
}

function CheckBadge({ check }: { check: DexpiDocument["check"] }) {
  if (!check) return <span className="small muted">Nog niet gecontroleerd</span>;
  if (check.errors) return <span className="small bad">{check.errors} DEXPI-fouten</span>;
  return <span className={`small ${check.schema ? "ok" : "muted"}`}>{check.schema ? "Geldig DEXPI 2.0.1" : "Klassen kloppen; schema niet gecontroleerd"}</span>;
}

function Tile({ c, onClick }: { c: Connection; onClick: () => void }) {
  return (
    <button className={`tile ${c.ready ? "ready" : ""}`} onClick={onClick}>
      <span className={`mark mark-${c.app}`}>{c.mark}</span>
      <span className="tile-text">
        <strong>{routeName(c)}</strong>
        <span className="small muted">{c.summary}</span>
        <span className={`small ${c.ready ? "ok" : "muted"}`}>{c.ready ? "Werkt" : "Nog niet gebouwd"}</span>
      </span>
    </button>
  );
}
