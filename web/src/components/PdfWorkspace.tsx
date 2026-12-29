import { useCallback, useEffect, useState } from "react";
import { api, type ProjectSummary } from "../api";
import NewRun from "./NewRun";
import ProjectView from "./ProjectView";

/** PDF → DEXPI: start a run on a drawing, follow it and check the result. */
export default function PdfWorkspace({ selected, onSelect, onError }: { selected: string | null; onSelect: (p: string) => void; onError: (e: string) => void }) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  const refresh = useCallback(() => {
    api.projects().then(setProjects).catch((e) => onError(String(e.message ?? e)));
  }, [onError]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  return (
    <div className="layout">
      <aside className="sidebar">
        <NewRun
          onStarted={(p) => {
            refresh();
            onSelect(p);
          }}
        />
        <h3 className="section-title">Projecten</h3>
        {projects.length === 0 && <p className="muted small">Nog geen projecten in output/.</p>}
        <ul className="projects">
          {projects.map((p) => (
            <li key={p.project} className={p.project === selected ? "active" : ""} onClick={() => onSelect(p.project)}>
              <div className="row between">
                <strong className="ellipsis">{p.answer?.drawing_number ?? p.project}</strong>
                <StatusDot status={p.status} />
              </div>
              <div className="small muted ellipsis">{p.answer?.drawing_title ?? p.source}</div>
              {p.answer && (
                <div className="small muted">
                  {p.answer.equipment_count} eq · {p.answer.instrument_count} instr · {p.answer.valve_count} kleppen · {p.answer.line_count} lijnen
                </div>
              )}
            </li>
          ))}
        </ul>
      </aside>
      <main className="main">
        {selected ? (
          <ProjectView key={selected} project={selected} onChange={refresh} />
        ) : (
          <div className="empty">
            <h2>Kies een P&amp;ID</h2>
            <p className="muted">
              Start links een run op een PDF uit <code>input/</code> of upload een nieuwe tekening. De pipeline leest de tekening in tegels met Claude,
              controleert het resultaat, volgt de leidingen en schrijft per project naar <code>output/&lt;project&gt;/</code>: DEXPI-XML, CSV-tabellen,
              een SQLite-database en het antwoord in de vaste vorm.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export function StatusDot({ status }: { status: string }) {
  const label = { running: "bezig", done: "klaar", failed: "mislukt", unknown: "?" }[status] ?? status;
  return <span className={`status status-${status}`}>{label}</span>;
}
