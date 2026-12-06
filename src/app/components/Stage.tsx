import { useEffect, useRef, useState } from "react";
import type { Project } from "../lib/types";
import { aspectRatio, projectDuration, renderFrame } from "../lib/render";
import { useStore } from "../lib/store";

type StageProject = Pick<Project, "aspect" | "palette" | "scenes">;

let fontsReady = false;
const fontWaiters = new Set<() => void>();
document.fonts?.ready.then(() => {
  fontsReady = true;
  fontWaiters.forEach((f) => f());
});

/** Draws a project at a given time onto a crisp, responsive canvas. */
export function Stage({
  project,
  time,
  className = "",
  rounded = true,
  maxPixels = 1600,
}: {
  project: StageProject;
  time: number;
  className?: string;
  rounded?: boolean;
  maxPixels?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [, bump] = useState(0);

  useEffect(() => {
    if (fontsReady) return;
    const f = () => bump((x) => x + 1);
    fontWaiters.add(f);
    return () => void fontWaiters.delete(f);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let w = e.contentRect.width * dpr;
      let h = e.contentRect.height * dpr;
      const k = Math.min(1, maxPixels / Math.max(w, h));
      w = Math.round(w * k);
      h = Math.round(h * k);
      setSize((s) => (s[0] === w && s[1] === h ? s : [w, h]));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxPixels]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !size[0]) return;
    if (el.width !== size[0]) el.width = size[0];
    if (el.height !== size[1]) el.height = size[1];
    const ctx = el.getContext("2d");
    if (ctx) renderFrame(ctx, project, time, size[0], size[1]);
  });

  return (
    <canvas
      ref={ref}
      className={`block w-full bg-soft ${rounded ? "rounded-xl" : ""} ${className}`}
      style={{ aspectRatio: String(aspectRatio(project.aspect)) }}
    />
  );
}

/** Still at rest, plays on hover. */
export function LiveThumb({ project, className = "" }: { project: StageProject; className?: string }) {
  const [t, setT] = useState(1.4);
  const [hover, setHover] = useState(false);
  const reduce = useStore((s) => s.settings.reduceMotion);
  useEffect(() => {
    if (!hover || reduce) return;
    let raf = 0;
    const start = performance.now() - t * 1000;
    const dur = Math.max(0.1, projectDuration(project));
    const loop = () => {
      setT(((performance.now() - start) / 1000) % dur);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hover, reduce, project]);
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} className={className}>
      <Stage project={project} time={t} rounded={false} maxPixels={720} />
    </div>
  );
}

/** Loops a project forever (used for template and quick-create cards). */
export function LoopStage({ project, className = "", rounded = true }: { project: StageProject; className?: string; rounded?: boolean }) {
  const [t, setT] = useState(0);
  const reduce = useStore((s) => s.settings.reduceMotion);
  useEffect(() => {
    if (reduce) {
      setT(1.6);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const dur = Math.max(0.1, projectDuration(project) + 0.6);
    const loop = () => {
      setT(((performance.now() - start) / 1000) % dur);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [project, reduce]);
  return <Stage project={project} time={t} className={className} rounded={rounded} maxPixels={900} />;
}
