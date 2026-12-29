import { useEffect, useRef, type ReactNode } from "react";
import { useTheme } from "../theme";

const SUITE = "https://fts-suite.nl";
/** The apps of the FTS Engineering Suite, in the order of its own menu. */
const APPS: [string, string][] = [
  ["FlowBite", "/workspace"],
  ["BioFlow", "/bioflow"],
  ["PackBite", "/packbite"],
  ["WareBite", "/warebite"],
  ["DrawBite", "/drawbite"],
  ["ProjectBite", "/projectbite"],
  ["CostStack", "/coststack"],
  ["FTS DEXPI Studio", "/ftsdexpi"],
];

const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const FLOW = "M3 3h8v8H3zM13 13h8v8h-8zM7 11v4a2 2 0 0 0 2 2h4";
const CHEVRON = "m6 9 6 6 6-6";
const SUN = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4";
const MOON = "M20.9 13.5A9 9 0 1 1 10.5 3.1a7 7 0 0 0 10.4 10.4";

/** The bar every FTS Suite app has: logo, app menu, what is open, and actions on the right. */
export default function SuiteHeader({ onHome, onDatabase, page, children, actions }: { onHome: () => void; onDatabase: () => void; page: "dashboard" | "database" | null; children: ReactNode; actions?: ReactNode }) {
  const [theme, toggleTheme] = useTheme();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const m = menu.current;
      if (!m?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !m.contains(e.target as Node)) m.open = false;
    };
    addEventListener("pointerdown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", close);
    };
  }, []);

  return (
    <header className="suite-header" aria-label="FTS-werkruimte">
      <a className="suite-logo" href={SUITE} aria-label="FTS Engineering Suite, startpagina" />
      <details className="suite-apps" ref={menu}>
        <summary aria-label="App kiezen">
          <span className="suite-app-icon">
            <Icon d={FLOW} size={18} />
          </span>
          <strong>DEXPI</strong>
          <Icon d={CHEVRON} size={13} />
        </summary>
        <nav aria-label="FTS Suite">
          <small>FTS ENGINEERING SUITE</small>
          {([["dashboard", "DEXPI-dashboard", onHome], ["database", "DEXPI-database", onDatabase]] as const).map(([key, name, open]) => (
            <button
              key={key}
              aria-current={page === key ? "page" : undefined}
              onClick={() => {
                if (menu.current) menu.current.open = false;
                open();
              }}
            >
              {name}
            </button>
          ))}
          <hr />
          {APPS.map(([name, href]) => (
            <a key={href} href={SUITE + href}>
              {name}
            </a>
          ))}
        </nav>
      </details>
      <div className="suite-document">{children}</div>
      <div className="suite-actions">
        {actions}
        <button className="icon-button" onClick={toggleTheme} aria-label={theme === "dark" ? "Licht thema" : "Donker thema"} title={theme === "dark" ? "Licht thema" : "Donker thema"}>
          <Icon d={theme === "dark" ? SUN : MOON} />
        </button>
      </div>
    </header>
  );
}
