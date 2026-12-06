import { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowUp, Download, Film, Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { LoopStage } from "../components/Stage";
import { Segmented } from "../components/ui";
import { ASPECTS } from "../components/NewProject";
import { makeScene, pickPalette, topicOf } from "../lib/generate";
import { PALETTES } from "../lib/palettes";
import { actions, useStore } from "../lib/store";
import { exportStill, exportVideo, supportedFormats } from "../lib/exporter";
import { download, hash, rng, slugify } from "../lib/util";
import type { Aspect, Project, TemplateId } from "../lib/types";

type Variant = Pick<Project, "name" | "aspect" | "palette" | "music" | "voice" | "scenes">;

const TPL: TemplateId[] = ["title", "kinetic", "split", "quote", "outro", "stat"];

function variants(prompt: string, aspect: Aspect, n: number): Variant[] {
  const r = rng(hash(prompt));
  const topic = topicOf(prompt);
  const words = prompt.trim().split(/\s+/);
  const headline = words.length <= 7 ? prompt.trim().replace(/[.!?]+$/, "") : topic;
  const sub = words.length <= 7 ? "" : prompt.trim().slice(0, 80);
  const first = pickPalette(prompt);
  const pals = [first, ...PALETTES.map((p) => p.id).filter((p) => p !== first)];
  const start = Math.floor(r() * TPL.length);
  return Array.from({ length: n }, (_, i) => {
    let template = TPL[(start + i) % TPL.length];
    if (template === "stat" && !/\d/.test(headline)) template = "title";
    return {
      name: topic,
      aspect,
      palette: pals[i % pals.length],
      music: "ambient",
      voice: "",
      scenes: [makeScene({ headline, sub, template, transition: "none", duration: template === "kinetic" ? undefined : 4 })],
    };
  });
}

export function QuickCreate() {
  const defaultAspect = useStore((s) => s.settings.defaultAspect);
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>(defaultAspect);
  const [count, setCount] = useState("4");
  const [results, setResults] = useState<Variant[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const navigate = useNavigate();

  const go = () => {
    if (!prompt.trim()) return toast.error("Type a line to animate");
    setResults(variants(prompt, aspect, parseInt(count)));
  };

  const open = (v: Variant) => {
    const p = actions.createProject(v);
    navigate(`/project/${p.id}/editor`);
  };

  const png = async (v: Variant) => {
    const blob = await exportStill({ ...v, id: "", createdAt: 0, updatedAt: 0, favorite: false }, 2.5);
    download(blob, `${slugify(v.name)}.png`);
  };

  const video = async (v: Variant, i: number) => {
    const fmt = supportedFormats()[0];
    if (!fmt) return toast.error("This browser can't record video. Try Chrome, Edge or Safari.");
    setBusy(i);
    setProgress(0);
    try {
      const blob = await exportVideo(
        { ...v, id: "", createdAt: 0, updatedAt: 0, favorite: false },
        { long: 1280, fps: 30, format: fmt, withMusic: true, onProgress: setProgress, signal: new AbortController().signal },
      );
      download(blob, `${slugify(v.name)}.${fmt.ext}`);
      toast.success("Video saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line bg-white">
        <div className="mesh">
          <i />
          <i />
          <i />
        </div>
        <div className="relative max-w-2xl mx-auto px-5 py-14 text-center">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Quick create</h1>
          <p className="text-muted mt-2">One line in, a few animated cards out. Pick one to keep.</p>
          <div className="mt-7 rounded-full bg-white/85 backdrop-blur-xl border border-line shadow-xl shadow-black/[0.04] p-1.5 pl-5 flex items-center gap-2">
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && go()}
              placeholder="Summer sale ends Sunday"
              className="flex-1 bg-transparent outline-none text-[15px] placeholder:text-faint min-w-0"
            />
            <button onClick={go} className="h-10 w-10 rounded-full bg-ink text-white flex items-center justify-center hover:bg-ink-2 shrink-0" aria-label="Create">
              <ArrowUp className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Segmented value={aspect} options={ASPECTS} onChange={setAspect} />
            <Segmented
              value={count}
              onChange={setCount}
              options={["1", "2", "3", "4"].map((n) => ({ value: n, label: `${n}×` }))}
            />
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-5 py-8">
        {results.length === 0 ? (
          <p className="text-center text-sm text-faint py-10">Your variations show up here.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {results.map((v, i) => (
              <div key={i} className="card overflow-hidden">
                <div className="bg-soft flex justify-center aspect-video overflow-hidden">
                  <div className={aspect === "16:9" ? "w-full" : aspect === "1:1" ? "h-full aspect-square" : "h-full aspect-[9/16]"}>
                    <LoopStage project={v} rounded={false} />
                  </div>
                </div>
                <div className="px-3 py-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted mr-auto pl-1 capitalize">
                    {v.scenes[0].template} · {PALETTES.find((p) => p.id === v.palette)?.name}
                  </span>
                  <button className="btn btn-ghost h-8 px-3 text-xs" onClick={() => png(v)}>
                    <Download className="w-3.5 h-3.5" /> PNG
                  </button>
                  <button className="btn btn-ghost h-8 px-3 text-xs" disabled={busy !== null} onClick={() => video(v, i)}>
                    {busy === i ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
                    {busy === i ? `${Math.round(progress * 100)}%` : "Video"}
                  </button>
                  <button className="btn btn-primary h-8 px-3 text-xs" onClick={() => open(v)}>
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
