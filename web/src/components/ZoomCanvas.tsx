import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../api";
import type { BBox } from "../../../server/types";

export interface ZoomHandle {
  /** bring a box into view, zoomed in far enough to read it */
  focus: (b: BBox) => void;
}
interface View {
  k: number; // screen px per page px
  x: number;
  y: number;
}
const MAX_K = 4;

/**
 * A page to look around on: wheel or pinch zooms at the cursor, dragging moves it. What is drawn on it
 * fills the page box, so an <svg viewBox="0 0 W H"> lines up with the page. `drag` off leaves dragging to
 * the caller (drawing a box).
 */
export default forwardRef<ZoomHandle, { W: number; H: number; drag?: boolean; children: ReactNode }>(function ZoomCanvas({ W, H, drag = true, children }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const [v, setV] = useState<View | null>(null);
  const touched = useRef(false);
  const start = useRef<{ px: number; py: number; v: View } | null>(null);
  const moved = useRef(false);

  const size = () => ({ w: box.current?.clientWidth || 1, h: box.current?.clientHeight || 1 });
  const fitK = useCallback(() => {
    const { w, h } = size();
    return Math.min(w / W, h / H);
  }, [W, H]);
  const fit = useCallback((): View => {
    const { w, h } = size(), k = fitK();
    return { k, x: (w - W * k) / 2, y: (h - H * k) / 2 };
  }, [W, H, fitK]);
  /** keep some of the page in view */
  const clamp = useCallback(
    (n: View): View => {
      const { w, h } = size(), m = 80;
      return { k: n.k, x: Math.min(w - m, Math.max(m - W * n.k, n.x)), y: Math.min(h - m, Math.max(m - H * n.k, n.y)) };
    },
    [W, H],
  );
  const zoomAt = useCallback(
    (f: number, cx: number, cy: number) => {
      touched.current = true;
      setV((o) => {
        if (!o) return o;
        const min = fitK(), k = Math.min(MAX_K, Math.max(min, o.k * f));
        if (k <= min) {
          touched.current = false;
          return fit();
        }
        return clamp({ k, x: cx - ((cx - o.x) * k) / o.k, y: cy - ((cy - o.y) * k) / o.k });
      });
    },
    [clamp, fit, fitK],
  );
  const zoomMid = (f: number) => zoomAt(f, size().w / 2, size().h / 2);

  useLayoutEffect(() => {
    touched.current = false;
    setV(fit());
    const ro = new ResizeObserver(() => setV((o) => (touched.current && o ? clamp(o) : fit())));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, [fit, clamp]);

  // not through React: its wheel listener cannot keep the page behind from scrolling
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const d = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode === 1 ? 16 : 1)));
      zoomAt(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.002)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomAt]);

  useImperativeHandle(
    ref,
    () => ({
      focus: (b) => {
        const { w, h } = size(), m = 260;
        const k = Math.max(fitK(), Math.min(0.75, w / (b[2] - b[0] + 2 * m), h / (b[3] - b[1] + 2 * m)));
        touched.current = true;
        setV(clamp({ k, x: w / 2 - ((b[0] + b[2]) / 2) * k, y: h / 2 - ((b[1] + b[3]) / 2) * k }));
      },
    }),
    [clamp, fitK],
  );

  return (
    <div
      ref={box}
      className={`zoom ${drag ? "can-drag" : ""}`}
      onPointerDown={(e) => {
        moved.current = false;
        if (drag && v && e.button === 0 && !(e.target as HTMLElement).closest(".zoom-tools")) start.current = { px: e.clientX, py: e.clientY, v };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s) return;
        if (!(e.buttons & 1)) return void (start.current = null);
        const dx = e.clientX - s.px, dy = e.clientY - s.py;
        if (!moved.current) {
          if (Math.hypot(dx, dy) < 4) return;
          moved.current = touched.current = true;
          box.current!.setPointerCapture(e.pointerId);
        }
        setV(clamp({ k: s.v.k, x: s.v.x + dx, y: s.v.y + dy }));
      }}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
      onClickCapture={(e) => {
        // the end of a drag is not a click on what lies under it
        if (moved.current) e.stopPropagation();
        moved.current = false;
      }}
    >
      {v && (
        <div className="zoom-page" style={{ left: v.x, top: v.y, width: W * v.k, height: H * v.k }}>
          {children}
        </div>
      )}
      <div className="zoom-tools">
        <button onClick={() => zoomMid(1 / 1.5)} aria-label="Uitzoomen">
          −
        </button>
        <button onClick={() => zoomMid(1.5)} aria-label="Inzoomen">
          +
        </button>
        <button
          onClick={() => {
            touched.current = false;
            setV(fit());
          }}
        >
          Hele blad
        </button>
      </div>
    </div>
  );
});

/** The page itself: the small preview at once, the full scan (text stays sharp when zoomed in) on top when loaded. */
export function PageImage({ project, page, version, faded }: { project: string; page: number; version?: string; faded?: boolean }) {
  const q = version ? `?v=${encodeURIComponent(version)}` : "";
  return (
    <div className={`page-image ${faded ? "faded" : ""}`}>
      <img draggable={false} src={api.fileUrl(project, `pages/page-${page}.preview.jpg`) + q} alt={`Pagina ${page} van de tekening`} />
      <img draggable={false} src={api.fileUrl(project, `pages/page-${page}.png`) + q} alt="" onError={(e) => (e.currentTarget.hidden = true)} />
    </div>
  );
}
