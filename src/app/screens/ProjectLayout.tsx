import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useOutletContext, useParams } from "react-router";
import { ArrowLeft, Download, Link2, Redo2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { actions, useStore } from "../lib/store";
import { shareUrl } from "../lib/share";
import type { Project, Scene } from "../lib/types";
import { cx } from "../lib/util";
import { Empty, Orb } from "../components/ui";
import { stopSpeaking } from "../lib/voice";

export interface ProjectCtx {
  project: Project;
  update: (patch: Partial<Project> | ((p: Project) => Partial<Project>)) => void;
  updateScene: (id: string, patch: Partial<Scene>) => void;
}

export function useProject() {
  return useOutletContext<ProjectCtx>();
}

type Snapshot = Pick<Project, "name" | "aspect" | "palette" | "music" | "voice" | "scenes">;
const snap = (p: Project): Snapshot => ({ name: p.name, aspect: p.aspect, palette: p.palette, music: p.music, voice: p.voice, scenes: p.scenes });

export function ProjectLayout() {
  const { projectId } = useParams();
  const project = useStore((s) => s.projects.find((p) => p.id === projectId));
  const hist = useRef<{ past: Snapshot[]; future: Snapshot[]; lastAt: number }>({ past: [], future: [], lastAt: 0 });
  const [, bump] = useState(0);
  const latest = useRef(project);
  latest.current = project;

  useEffect(() => {
    hist.current = { past: [], future: [], lastAt: 0 };
    bump((x) => x + 1);
    return () => stopSpeaking();
  }, [projectId]);

  const update = useCallback<ProjectCtx["update"]>(
    (patch) => {
      const cur = latest.current;
      if (!cur) return;
      const now = Date.now();
      const h = hist.current;
      if (now - h.lastAt > 700) {
        h.past.push(snap(cur));
        if (h.past.length > 100) h.past.shift();
        bump((x) => x + 1);
      }
      h.future = [];
      h.lastAt = now;
      actions.updateProject(cur.id, patch);
    },
    [],
  );

  const updateScene = useCallback<ProjectCtx["updateScene"]>(
    (id, patch) => update((p) => ({ scenes: p.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
    [update],
  );

  const undo = useCallback(() => {
    const cur = latest.current;
    const h = hist.current;
    if (!cur || !h.past.length) return;
    h.future.push(snap(cur));
    actions.updateProject(cur.id, h.past.pop()!);
    h.lastAt = 0;
    bump((x) => x + 1);
  }, []);

  const redo = useCallback(() => {
    const cur = latest.current;
    const h = hist.current;
    if (!cur || !h.future.length) return;
    h.past.push(snap(cur));
    actions.updateProject(cur.id, h.future.pop()!);
    h.lastAt = 0;
    bump((x) => x + 1);
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" && e.key.toLowerCase() !== "y") return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return; // let fields undo their own text
      e.preventDefault();
      if (e.key.toLowerCase() === "y" || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [undo, redo]);

  if (!project) {
    return (
      <div className="max-w-md mx-auto px-5 py-24">
        <Empty
          title="Project not found"
          body="It may have been deleted, or it was made in another browser."
          action={
            <Link to="/projects" className="btn btn-primary">
              Back to projects
            </Link>
          }
        />
      </div>
    );
  }

  const copyShare = async () => {
    const url = await shareUrl(project);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied", { description: "Anyone with the link can watch and remix it." });
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  const tabs = [
    { to: "script", label: "Script" },
    { to: "editor", label: "Editor" },
    { to: "export", label: "Export" },
  ];

  return (
    <div className="h-full flex flex-col bg-canvas">
      <header className="h-14 shrink-0 border-b border-line bg-white flex items-center gap-2 px-3 md:px-4">
        <Link to="/projects" className="btn-icon" aria-label="Back to projects">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <Orb size={18} />
        <input
          value={project.name}
          onChange={(e) => update({ name: e.target.value })}
          onBlur={(e) => !e.target.value.trim() && update({ name: "Untitled project" })}
          className="min-w-0 w-40 md:w-64 bg-transparent text-sm font-semibold rounded-lg px-2 h-8 outline-none hover:bg-soft focus:bg-soft"
          aria-label="Project name"
        />
        <div className="flex-1 flex justify-center">
          <nav className="seg">
            {tabs.map((t) => (
              <NavLink key={t.to} to={t.to} className={({ isActive }) => cx("h-7 px-3 md:px-4 rounded-full text-xs font-medium inline-flex items-center transition-all", isActive ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")}>
                {t.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <button className="btn-icon hidden sm:inline-flex" onClick={undo} disabled={!hist.current.past.length} title="Undo (Ctrl+Z)" aria-label="Undo">
          <Undo2 className="w-4 h-4" />
        </button>
        <button className="btn-icon hidden sm:inline-flex" onClick={redo} disabled={!hist.current.future.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
          <Redo2 className="w-4 h-4" />
        </button>
        <button className="btn btn-outline h-8 px-3 hidden sm:inline-flex" onClick={copyShare}>
          <Link2 className="w-3.5 h-3.5" /> Share
        </button>
        <Link to="export" className="btn btn-primary h-8 px-3">
          <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
        </Link>
      </header>
      <div className="flex-1 min-h-0">
        <Outlet context={{ project, update, updateScene } satisfies ProjectCtx} />
      </div>
    </div>
  );
}
