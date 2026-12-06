import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { useProject } from "./ProjectLayout";
import { Player, type PlayerHandle } from "../components/Player";
import { Stage } from "../components/Stage";
import { Field, Menu, PaletteSwatches, Range, Segmented } from "../components/ui";
import { ASPECTS } from "../components/NewProject";
import { TEMPLATE_INFO, sceneStart } from "../lib/render";
import { makeScene } from "../lib/generate";
import { useVoices, speak, stopSpeaking, speechSupported } from "../lib/voice";
import { sampleScene } from "./Templates";
import type { Music, Scene, TemplateId, Transition } from "../lib/types";
import { cx, uid } from "../lib/util";

export function EditorScreen() {
  const { project, update, updateScene } = useProject();
  const player = useRef<PlayerHandle>(null);
  const [selId, setSelId] = useState(project.scenes[0]?.id);
  const [tab, setTab] = useState<"scene" | "project">("scene");
  const selIndex = Math.max(0, project.scenes.findIndex((s) => s.id === selId));
  const scene = project.scenes[selIndex];

  useEffect(() => {
    if (!project.scenes.some((s) => s.id === selId)) setSelId(project.scenes[0]?.id);
  }, [project.scenes, selId]);

  const onSceneChange = useCallback((i: number) => setSelId(project.scenes[i]?.id), [project.scenes]);

  const select = (i: number) => {
    setSelId(project.scenes[i].id);
    player.current?.seek(sceneStart(project, i) + 0.001);
  };

  const addScene = (template: TemplateId = "title", at = selIndex + 1) => {
    const s = { ...sampleScene(template), headline: template === "outro" ? project.name : sampleScene(template).headline, transition: "fade" as Transition };
    update((p) => {
      const scenes = [...p.scenes];
      scenes.splice(at, 0, s);
      return { scenes };
    });
    setSelId(s.id);
    setTimeout(() => player.current?.seek(sceneStart({ scenes: [...project.scenes.slice(0, at), s] }, at) + 0.001), 0);
  };

  const duplicate = (i: number) => {
    const s = { ...project.scenes[i], id: uid("s_") };
    update((p) => {
      const scenes = [...p.scenes];
      scenes.splice(i + 1, 0, s);
      return { scenes };
    });
    setSelId(s.id);
  };

  const remove = (i: number) => {
    if (project.scenes.length <= 1) {
      toast.error("A project needs at least one scene");
      return;
    }
    update((p) => ({ scenes: p.scenes.filter((_, j) => j !== i) }));
    toast("Scene deleted", { description: "Press Ctrl+Z to bring it back." });
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= project.scenes.length) return;
    update((p) => {
      const scenes = [...p.scenes];
      [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
      return { scenes };
    });
  };

  // Delete key removes the selected scene when nothing is focused
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
      if (e.key === "Delete") remove(selIndex);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicate(selIndex);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <div className="h-full flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
      {/* scene list */}
      <aside className="lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-line bg-white flex flex-col min-h-0 max-h-48 lg:max-h-none">
        <div className="h-11 px-4 flex items-center justify-between border-b border-line">
          <span className="text-xs font-semibold">Scenes · {project.scenes.length}</span>
          <Menu
            items={TEMPLATE_INFO.map((t) => ({ label: t.name, onClick: () => addScene(t.id) }))}
            trigger={
              <button className="btn-icon h-7 w-7" aria-label="Add scene" title="Add scene">
                <Plus className="w-4 h-4" />
              </button>
            }
          />
        </div>
        <div className="flex-1 overflow-auto p-2 flex lg:flex-col gap-2">
          {project.scenes.map((s, i) => (
            <SceneItem
              key={s.id}
              s={s}
              i={i}
              project={project}
              selected={i === selIndex}
              onClick={() => select(i)}
              onUp={() => move(i, -1)}
              onDown={() => move(i, 1)}
              onDuplicate={() => duplicate(i)}
              onDelete={() => remove(i)}
              last={i === project.scenes.length - 1}
            />
          ))}
        </div>
      </aside>

      {/* player */}
      <section className="flex-1 min-w-0 min-h-[420px] flex flex-col">
        <Player
          ref={player}
          project={project}
          selectedIndex={selIndex}
          onSceneChange={onSceneChange}
          onResize={(i, d) => updateScene(project.scenes[i].id, { duration: d })}
          onAddScene={() => addScene("title", project.scenes.length)}
        />
      </section>

      {/* inspector */}
      <aside className="lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-line bg-white flex flex-col min-h-0">
        <div className="h-11 px-3 flex items-center border-b border-line">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "scene", label: `Scene ${selIndex + 1}` },
              { value: "project", label: "Project" },
            ]}
          />
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {tab === "scene" && scene && <SceneInspector key={scene.id} scene={scene} index={selIndex} update={(patch) => updateScene(scene.id, patch)} />}
          {tab === "project" && <ProjectInspector />}
        </div>
      </aside>
    </div>
  );
}

function SceneItem({
  s,
  i,
  project,
  selected,
  onClick,
  onUp,
  onDown,
  onDuplicate,
  onDelete,
  last,
}: {
  s: Scene;
  i: number;
  project: { aspect: "16:9" | "9:16" | "1:1"; palette: string };
  selected: boolean;
  onClick: () => void;
  onUp: () => void;
  onDown: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  last: boolean;
}) {
  const one = useMemo(() => ({ aspect: project.aspect, palette: project.palette, scenes: [{ ...s, transition: "none" as Transition }] }), [s, project.aspect, project.palette]);
  return (
    <div
      onClick={onClick}
      className={cx(
        "group relative shrink-0 w-40 lg:w-auto rounded-xl p-1.5 cursor-pointer border transition-colors",
        selected ? "border-ink/80 bg-soft" : "border-transparent hover:bg-soft",
      )}
    >
      <div className="rounded-lg overflow-hidden bg-soft-2 aspect-video flex justify-center">
        <div className={project.aspect === "16:9" ? "w-full" : project.aspect === "1:1" ? "h-full aspect-square" : "h-full aspect-[9/16]"}>
          <Stage project={one} time={Math.min(s.duration - 0.05, 2.2)} rounded={false} maxPixels={360} />
        </div>
      </div>
      <div className="flex items-center gap-1.5 mt-1.5 px-0.5">
        <span className="text-[10px] font-semibold text-muted tabular-nums">{i + 1}</span>
        <span className="text-xs font-medium truncate flex-1">{s.headline || "Untitled"}</span>
        <span className="text-[10px] text-faint tabular-nums">{s.duration.toFixed(1)}s</span>
      </div>
      <div className="absolute top-2.5 right-2.5 hidden group-hover:flex gap-0.5 bg-white/95 rounded-full shadow-sm p-0.5" onClick={(e) => e.stopPropagation()}>
        <button className="btn-icon h-6 w-6" onClick={onUp} disabled={i === 0} aria-label="Move up" title="Move up">
          <ArrowUp className="w-3 h-3" />
        </button>
        <button className="btn-icon h-6 w-6" onClick={onDown} disabled={last} aria-label="Move down" title="Move down">
          <ArrowDown className="w-3 h-3" />
        </button>
        <button className="btn-icon h-6 w-6" onClick={onDuplicate} aria-label="Duplicate" title="Duplicate (Ctrl+D)">
          <Copy className="w-3 h-3" />
        </button>
        <button className="btn-icon h-6 w-6 hover:text-red-600" onClick={onDelete} aria-label="Delete" title="Delete (Del)">
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

function SceneInspector({ scene, index, update }: { scene: Scene; index: number; update: (p: Partial<Scene>) => void }) {
  const subHint: Record<TemplateId, string> = {
    title: "Shown under the headline",
    kinetic: "Small line at the bottom",
    split: "Shown under the headline",
    stat: "Label under the number",
    list: "Separate points with commas",
    quote: "Who said it",
    outro: "Button text, like a URL",
  };
  return (
    <>
      <Field label="Layout">
        <div className="grid grid-cols-4 gap-1.5">
          {TEMPLATE_INFO.map((t) => (
            <button
              key={t.id}
              title={t.hint}
              onClick={() => update({ template: t.id })}
              className={cx(
                "h-8 rounded-lg text-[11px] font-medium border transition-colors",
                scene.template === t.id ? "bg-ink text-white border-ink" : "border-line-2 text-ink-2 hover:bg-soft",
              )}
            >
              {t.name}
            </button>
          ))}
        </div>
      </Field>
      <Field label={scene.template === "stat" ? "Number" : scene.template === "quote" ? "Quote" : "Headline"} hint={scene.template === "stat" ? "Digits count up, like 42% or 3x" : undefined}>
        <textarea className="textarea" rows={2} value={scene.headline} onChange={(e) => update({ headline: e.target.value })} />
      </Field>
      <Field label={scene.template === "list" ? "Points" : "Subline"} hint={subHint[scene.template]}>
        <textarea className="textarea" rows={2} value={scene.sub} onChange={(e) => update({ sub: e.target.value })} />
      </Field>
      <Field label="Voiceover line" hint="Read aloud in voice preview">
        <textarea className="textarea" rows={2} value={scene.script} onChange={(e) => update({ script: e.target.value })} />
      </Field>
      <Field label="Length" hint={`${scene.duration.toFixed(1)}s`}>
        <Range value={scene.duration} min={1} max={12} step={0.1} onChange={(v) => update({ duration: v })} />
      </Field>
      <Field label="Text size" hint={`${Math.round(scene.textScale * 100)}%`}>
        <Range value={scene.textScale} min={0.6} max={1.6} step={0.05} onChange={(v) => update({ textScale: v })} />
      </Field>
      <Field label="Transition in" hint={index === 0 ? "First scene has none" : undefined}>
        <Segmented
          value={scene.transition}
          onChange={(v) => update({ transition: v })}
          options={[
            { value: "none", label: "Cut" },
            { value: "fade", label: "Fade" },
            { value: "slide", label: "Slide" },
            { value: "zoom", label: "Zoom" },
          ]}
        />
      </Field>
      <Field label="Palette">
        <PaletteSwatches value={scene.palette} onChange={(v) => update({ palette: v })} allowInherit size={26} />
      </Field>
    </>
  );
}

function ProjectInspector() {
  const { project, update } = useProject();
  const voices = useVoices();
  const english = voices.filter((v) => /^en/i.test(v.lang));
  const list = english.length ? english : voices;
  return (
    <>
      <Field label="Format">
        <Segmented value={project.aspect} options={ASPECTS} onChange={(v) => update({ aspect: v })} />
      </Field>
      <Field label="Palette" hint="Scenes can override it">
        <PaletteSwatches value={project.palette} onChange={(v) => v && update({ palette: v })} size={28} />
      </Field>
      <Field label="Music">
        <Segmented
          value={project.music}
          onChange={(v: Music) => update({ music: v })}
          options={[
            { value: "none", label: "None" },
            { value: "ambient", label: "Ambient" },
            { value: "pulse", label: "Pulse" },
          ]}
        />
        <p className="text-[11px] text-faint mt-1.5">Generated in the browser and mixed into your export.</p>
      </Field>
      <Field label="Voice" hint="Preview only">
        {speechSupported ? (
          <div className="flex gap-2">
            <select className="input h-9 text-xs" value={project.voice} onChange={(e) => update({ voice: e.target.value })}>
              <option value="">System default</option>
              {list.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name}
                </option>
              ))}
            </select>
            <button
              className="btn btn-outline h-9 px-3 shrink-0"
              onClick={() => {
                stopSpeaking();
                speak(project.scenes[0]?.script || project.name, project.voice);
              }}
              title="Test voice"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <p className="text-xs text-muted">This browser has no speech voices.</p>
        )}
        <p className="text-[11px] text-faint mt-1.5">Turn on the mic button under the player to hear each scene read aloud.</p>
      </Field>
      <div className="pt-2 border-t border-line">
        <button
          className="btn btn-outline w-full"
          onClick={() =>
            update((p) => ({
              scenes: [...p.scenes, makeScene({ headline: p.name, sub: "Learn more", template: "outro" })],
            }))
          }
        >
          <Plus className="w-4 h-4" /> Add an outro scene
        </button>
      </div>
    </>
  );
}
