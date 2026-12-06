import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUp, FileText, FileUp, Square, Zap } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "../lib/store";
import { PROMPT_IDEAS } from "../lib/generate";
import type { Aspect } from "../lib/types";
import { ASPECTS, openNewProject, useCreate } from "../components/NewProject";
import { ProjectCard } from "../components/ProjectCard";
import { Empty, PaletteSwatches, Segmented } from "../components/ui";

export function Home() {
  const projects = useStore((s) => s.projects);
  const settings = useStore((s) => s.settings);
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>(settings.defaultAspect);
  const [palette, setPalette] = useState(settings.defaultPalette);
  const create = useCreate();
  const recent = [...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);

  const go = () => {
    if (!prompt.trim()) {
      toast.error("Describe what you want to make");
      return;
    }
    create.fromPrompt(prompt, aspect, palette);
  };

  const starts = [
    { icon: FileText, title: "Paste a script", body: "Each line becomes a scene", onClick: () => openNewProject("script") },
    { icon: FileUp, title: "Import a file", body: ".txt, .md or .fountain", onClick: () => openNewProject("file") },
    { icon: Square, title: "Blank project", body: "Start from one scene", onClick: () => openNewProject("blank") },
    { icon: Zap, title: "Quick create", body: "One animated card, fast", to: "/quick" },
  ];

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line bg-white">
        <div className="mesh">
          <i />
          <i />
          <i />
        </div>
        <div className="relative max-w-3xl mx-auto px-5 pt-16 pb-14 md:pt-24 md:pb-20 text-center">
          <p className="text-xs font-medium text-muted tracking-wide uppercase">Motion graphics studio</p>
          <h1 className="mt-3 text-4xl md:text-6xl font-bold tracking-[-0.035em] leading-[1.02]">
            {settings.displayName ? `What's next, ${settings.displayName}?` : "Make ideas move."}
          </h1>
          <p className="mt-4 text-base md:text-lg text-muted max-w-xl mx-auto">
            Describe a video. Get animated scenes you can edit, voice and export.
          </p>

          <div className="mt-8 text-left rounded-3xl bg-white/85 backdrop-blur-xl border border-line shadow-xl shadow-black/[0.04] p-2">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  go();
                }
              }}
              rows={2}
              placeholder="A launch video for a note-taking app that turns voice into tasks…"
              className="w-full resize-none bg-transparent px-4 pt-3 text-[15px] outline-none placeholder:text-faint"
            />
            <div className="flex flex-wrap items-center gap-3 px-2 pb-1">
              <Segmented value={aspect} options={ASPECTS} onChange={setAspect} />
              <div className="hidden sm:block">
                <PaletteSwatches value={palette} onChange={(v) => setPalette(v ?? "auto")} allowAuto size={22} />
              </div>
              <div className="flex-1" />
              <button onClick={go} className="h-10 w-10 rounded-full bg-ink text-white flex items-center justify-center hover:bg-ink-2 active:scale-95 transition" aria-label="Generate">
                <ArrowUp className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {PROMPT_IDEAS.map((p) => (
              <button key={p} className="chip bg-white/70" onClick={() => setPrompt(p)}>
                {p.length > 40 ? p.slice(0, 38) + "…" : p}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-5 py-10 space-y-12">
        <section>
          <h2 className="text-sm font-semibold mb-3">Start from</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {starts.map((s) => {
              const inner = (
                <div className="card p-4 h-full flex items-start gap-3 hover:bg-soft/60 hover:border-line-2 transition-colors text-left">
                  <span className="h-9 w-9 rounded-xl bg-soft flex items-center justify-center shrink-0">
                    <s.icon className="w-4 h-4 text-ink-2" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{s.title}</span>
                    <span className="block text-xs text-muted mt-0.5">{s.body}</span>
                  </span>
                </div>
              );
              return s.to ? (
                <Link key={s.title} to={s.to}>
                  {inner}
                </Link>
              ) : (
                <button key={s.title} onClick={s.onClick}>
                  {inner}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Recent projects</h2>
            {projects.length > 0 && (
              <Link to="/projects" className="text-sm text-muted hover:text-ink inline-flex items-center gap-1">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          {recent.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recent.map((p) => (
                <ProjectCard key={p.id} p={p} />
              ))}
            </div>
          ) : (
            <Empty
              title="No projects yet"
              body="Write a prompt above to make your first one."
              action={
                <button className="btn btn-primary" onClick={() => openNewProject("prompt")}>
                  New project
                </button>
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
