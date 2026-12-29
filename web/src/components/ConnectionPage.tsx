import { api, type DexpiDocument } from "../api";
import { routeName, type Connection } from "../connections";

/** The page of a route that is not built yet: what it will do, and for which DEXPI file. */
export default function ConnectionPage({ c, documents, chosen, onChoose }: { c: Connection; documents: DexpiDocument[] | null; chosen: string | null; onChoose: (id: string) => void }) {
  const doc = documents?.find((d) => d.id === chosen) ?? null;
  return (
    <main className="route">
      <div className="row wrap">
        <span className={`mark mark-${c.app}`}>{c.mark}</span>
        <h2>{routeName(c)}</h2>
        <span className="status status-unknown">nog niet gebouwd</span>
      </div>
      {c.direction === "out" && (
        <label className="route-pick">
          <span>DEXPI-bestand</span>
          <select value={doc?.id ?? ""} onChange={(e) => onChoose(e.target.value)}>
            <option value="" disabled>
              Kies een bestand
            </option>
            {(documents ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.title ? `${d.title} (${d.id})` : d.id}
              </option>
            ))}
          </select>
        </label>
      )}
      <h3>Zo gaat het werken</h3>
      <ol>
        {c.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <h3>Goed om te weten</h3>
      <ul>
        {c.limits.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      {c.direction === "out" && doc?.svg && (
        <figure className="dexpi-preview">
          <img src={api.fileUrl(doc.id, doc.svg)} alt={`DEXPI-tekening van ${doc.title ?? doc.id}`} />
          <figcaption className="small muted">De tekening die wordt omgezet</figcaption>
        </figure>
      )}
    </main>
  );
}
