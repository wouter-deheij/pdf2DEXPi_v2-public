import { useCallback, useEffect, useState } from "react";
import { api, type DexpiDocument } from "./api";
import { findConnection, routeName, type Connection } from "./connections";
import ConnectionPage from "./components/ConnectionPage";
import Database from "./components/Database";
import Dashboard from "./components/Dashboard";
import PdfWorkspace from "./components/PdfWorkspace";
import SuiteHeader from "./components/SuiteHeader";

/** ?p=<project> opens a drawing in PDF → DEXPI, ?app=<app>&dir=<in|out> a route, ?view=database the DEXPI database, nothing the dashboard; ?d= is the chosen DEXPI file. */
const readUrl = () => new URLSearchParams(location.search);

export default function App() {
  const [url, setUrl] = useState(readUrl);
  const [documents, setDocuments] = useState<DexpiDocument[] | null>(null);
  const [health, setHealth] = useState<{ model: string; api_key: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const go = useCallback((params: Record<string, string | null>, replace = false) => {
    const next = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
    const q = next.toString();
    history[replace ? "replaceState" : "pushState"](null, "", q ? `?${q}` : location.pathname);
    setUrl(next);
  }, []);

  const project = url.get("p");
  const chosen = url.get("d");
  const connection = project ? findConnection("pdf", "in") : findConnection(url.get("app"), url.get("dir"));
  const database = !connection && url.get("view") === "database";
  const inPdf = connection?.app === "pdf" && connection.direction === "in";

  useEffect(() => {
    const back = () => setUrl(readUrl());
    addEventListener("popstate", back);
    api.health().then(setHealth).catch(() => setError("Server niet bereikbaar — draait `npm run dev`?"));
    return () => removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    if (inPdf) return;
    const load = () => api.documents().then(setDocuments).catch((e) => setError(String(e.message ?? e)));
    load();
    addEventListener("focus", load);
    return () => removeEventListener("focus", load);
  }, [inPdf]);

  const open = (c: Connection) => go({ app: c.app, dir: c.direction, d: chosen });

  return (
    <div className="app">
      <SuiteHeader
        onHome={() => go({ d: chosen ?? project })}
        onDatabase={() => go({ view: "database" })}
        page={database ? "database" : connection ? null : "dashboard"}
        actions={
          inPdf && health ? (
            <span className="small muted header-status">
              <span>{health.model} · </span>API-sleutel {health.api_key ? <span className="ok">gevonden</span> : <span className="bad">ontbreekt</span>}
            </span>
          ) : null
        }
      >
        {connection || database ? (
          <>
            <button className="linklike" onClick={() => go({ d: chosen ?? project })}>
              Dashboard
            </button>
            <span className="muted">/</span>
            <strong className="ellipsis">{connection ? routeName(connection) : "DEXPI-database"}</strong>
          </>
        ) : (
          <strong>Dashboard</strong>
        )}
      </SuiteHeader>
      {error && (
        <div className="banner" onClick={() => setError(null)}>
          {error}
        </div>
      )}
      {database ? (
        <Database
          tab={url.get("tab") === "parts" ? "parts" : "objects"}
          chosen={url.get("o")}
          onTab={(tab) => go({ view: "database", tab: tab === "parts" ? tab : null })}
          onChoose={(o) => go({ view: "database", o }, true)}
          onOpen={(p) => go({ p })}
          onError={setError}
        />
      ) : !connection ? (
        <Dashboard documents={documents} chosen={chosen} onChoose={(d) => go({ d }, true)} onOpen={(p) => go({ p })} onConnection={open} onDatabase={() => go({ view: "database" })} />
      ) : inPdf ? (
        <PdfWorkspace selected={project} onSelect={(p) => go({ p }, true)} onError={setError} />
      ) : (
        <ConnectionPage c={connection} documents={documents} chosen={chosen} onChoose={(d) => go({ app: connection.app, dir: connection.direction, d }, true)} />
      )}
    </div>
  );
}
