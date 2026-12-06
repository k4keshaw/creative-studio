import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight } from "lucide-react";
import { LoopStage } from "../components/Stage";
import { PaletteSwatches, Segmented } from "../components/ui";
import { ASPECTS } from "../components/NewProject";
import { TEMPLATE_INFO } from "../lib/render";
import { makeScene } from "../lib/generate";
import { actions } from "../lib/store";
import type { Aspect, Scene, TemplateId } from "../lib/types";

export const SAMPLE: Record<TemplateId, { headline: string; sub: string }> = {
  title: { headline: "Make ideas move", sub: "A short story told in motion" },
  kinetic: { headline: "Clear. Bold. Moving.", sub: "" },
  split: { headline: "Built for small teams", sub: "Plan, write and ship in one place" },
  stat: { headline: "3 steps", sub: "from idea to finished video" },
  list: { headline: "What's inside", sub: "Prompt to scenes, Timeline editor, Video export" },
  quote: { headline: "Simple is hard. Simple is worth it.", sub: "A note on the wall" },
  outro: { headline: "Creative Studio", sub: "Try it free" },
};

export function sampleScene(id: TemplateId): Scene {
  return makeScene({ ...SAMPLE[id], template: id, transition: "none" });
}

export function Templates() {
  const [palette, setPalette] = useState<string>("aurora");
  const [aspect, setAspect] = useState<Aspect>("16:9");
  const navigate = useNavigate();
  const previews = useMemo(
    () => TEMPLATE_INFO.map((t) => ({ info: t, project: { aspect, palette, scenes: [sampleScene(t.id)] } })),
    [palette, aspect],
  );

  const use = (id: TemplateId) => {
    const p = actions.createProject({
      name: `${TEMPLATE_INFO.find((t) => t.id === id)?.name} scene`,
      aspect,
      palette,
      music: "ambient",
      voice: "",
      scenes: [sampleScene(id)],
    });
    navigate(`/project/${p.id}/editor`);
  };

  return (
    <div className="max-w-6xl mx-auto px-5 py-8">
      <h1 className="text-2xl font-bold tracking-tight">Templates</h1>
      <p className="text-sm text-muted mt-1">Seven animated layouts. Every scene in a project uses one, and you can switch any time.</p>

      <div className="flex flex-wrap items-center gap-4 mt-6 mb-6">
        <PaletteSwatches value={palette} onChange={(v) => setPalette(v ?? "aurora")} size={26} />
        <Segmented value={aspect} options={ASPECTS} onChange={setAspect} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {previews.map(({ info, project }) => (
          <button key={info.id} onClick={() => use(info.id)} className="group text-left card overflow-hidden hover:shadow-lg hover:shadow-black/5 transition-all">
            <div className="bg-soft flex justify-center aspect-video overflow-hidden">
              <div className={aspect === "16:9" ? "w-full" : aspect === "1:1" ? "h-full aspect-square" : "h-full aspect-[9/16]"}>
                <LoopStage project={project} rounded={false} />
              </div>
            </div>
            <div className="px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">{info.name}</div>
                <div className="text-xs text-muted">{info.hint}</div>
              </div>
              <span className="text-xs font-medium text-muted group-hover:text-ink inline-flex items-center gap-1">
                Use <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
