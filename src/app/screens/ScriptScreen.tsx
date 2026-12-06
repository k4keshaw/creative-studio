import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowUp, Copy, Plus, Square, Trash2, Volume2, Wand2, Play } from "lucide-react";
import { toast } from "sonner";
import { useProject } from "./ProjectLayout";
import { LoopStage } from "../components/Stage";
import { Modal } from "../components/ui";
import { TEMPLATE_INFO } from "../lib/render";
import { makeScene, scenesFromScript, splitHeadline } from "../lib/generate";
import { speak, stopSpeaking, speechSupported, useVoices } from "../lib/voice";
import type { Scene, TemplateId } from "../lib/types";
import { cx, hash, uid } from "../lib/util";

export function ScriptScreen() {
  const { project, update, updateScene } = useProject();
  const voices = useVoices();
  const [sel, setSel] = useState(project.scenes[0]?.id);
  const [reading, setReading] = useState<number | null>(null);
  const [rebuild, setRebuild] = useState(false);
  const [draft, setDraft] = useState("");
  const stopFlag = useRef(false);
  const selScene = project.scenes.find((s) => s.id === sel) ?? project.scenes[0];
  const preview = useMemo(() => ({ aspect: project.aspect, palette: project.palette, scenes: selScene ? [{ ...selScene, transition: "none" as const }] : [] }), [selScene, project.aspect, project.palette]);
  const words = project.scenes.reduce((a, s) => a + s.script.split(/\s+/).filter(Boolean).length, 0);

  useEffect(() => () => stopSpeaking(), []);

  const readAll = (from = 0) => {
    stopSpeaking();
    stopFlag.current = false;
    const next = (i: number) => {
      if (stopFlag.current || i >= project.scenes.length) {
        setReading(null);
        return;
      }
      setReading(i);
      setSel(project.scenes[i].id);
      speak(project.scenes[i].script, project.voice, () => next(i + 1));
    };
    next(from);
  };
  const stopReading = () => {
    stopFlag.current = true;
    stopSpeaking();
    setReading(null);
  };

  const add = (after: number) => {
    const s = makeScene({ headline: "New scene", sub: "", template: "title", script: "" });
    update((p) => {
      const scenes = [...p.scenes];
      scenes.splice(after + 1, 0, s);
      return { scenes };
    });
    setSel(s.id);
  };
  const move = (i: number, d: -1 | 1) =>
    update((p) => {
      const j = i + d;
      if (j < 0 || j >= p.scenes.length) return {};
      const scenes = [...p.scenes];
      [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
      return { scenes };
    });
  const remove = (i: number) => {
    if (project.scenes.length <= 1) return toast.error("A project needs at least one scene");
    update((p) => ({ scenes: p.scenes.filter((_, j) => j !== i) }));
  };

  const applyRebuild = () => {
    const scenes = scenesFromScript(draft, hash(draft));
    if (!scenes.length) return toast.error("The script is empty");
    update({ scenes });
    setSel(scenes[0].id);
    setRebuild(false);
    toast.success(`Rebuilt into ${scenes.length} scenes`, { description: "Ctrl+Z undoes it." });
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 grid lg:grid-cols-[1fr_360px] gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <div className="mr-auto">
              <h1 className="text-lg font-semibold tracking-tight">Script</h1>
              <p className="text-xs text-muted">
                {project.scenes.length} scenes · {words} words · about {Math.max(1, Math.round(words / 2.6))}s read aloud
              </p>
            </div>
            <button
              className="btn btn-outline h-8 px-3"
              onClick={() => {
                setDraft(project.scenes.map((s) => s.script).join("\n"));
                setRebuild(true);
              }}
            >
              <Wand2 className="w-3.5 h-3.5" /> Rebuild from text
            </button>
            {speechSupported &&
              (reading === null ? (
                <button className="btn btn-primary h-8 px-3" onClick={() => readAll(0)}>
                  <Volume2 className="w-3.5 h-3.5" /> Read aloud
                </button>
              ) : (
                <button className="btn btn-primary h-8 px-3" onClick={stopReading}>
                  <Square className="w-3 h-3 fill-white" /> Stop
                </button>
              ))}
          </div>

          {speechSupported && (
            <div className="card px-4 py-3 mb-4 flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-muted">Voice</span>
              <select className="input h-8 text-xs w-auto flex-1 min-w-40" value={project.voice} onChange={(e) => update({ voice: e.target.value })}>
                <option value="">System default</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-faint">Uses your device's voices for previews.</span>
            </div>
          )}

          <ol className="space-y-3">
            {project.scenes.map((s, i) => (
              <ScriptCard
                key={s.id}
                s={s}
                i={i}
                total={project.scenes.length}
                selected={s.id === selScene?.id}
                reading={reading === i}
                onFocus={() => setSel(s.id)}
                onChange={(patch) => updateScene(s.id, patch)}
                onUp={() => move(i, -1)}
                onDown={() => move(i, 1)}
                onAdd={() => add(i)}
                onDuplicate={() =>
                  update((p) => {
                    const scenes = [...p.scenes];
                    scenes.splice(i + 1, 0, { ...s, id: uid("s_") });
                    return { scenes };
                  })
                }
                onDelete={() => remove(i)}
                onPlay={() => readAll(i)}
              />
            ))}
          </ol>
          <button className="mt-3 w-full h-12 rounded-2xl border border-dashed border-line-2 text-sm text-muted hover:text-ink hover:bg-white transition-colors inline-flex items-center justify-center gap-2" onClick={() => add(project.scenes.length - 1)}>
            <Plus className="w-4 h-4" /> Add scene
          </button>
        </div>

        <div className="lg:sticky lg:top-6 h-fit space-y-3">
          <div className="card p-3">
            <div className="flex justify-center bg-soft rounded-xl overflow-hidden aspect-video">
              <div className={project.aspect === "16:9" ? "w-full" : project.aspect === "1:1" ? "h-full aspect-square" : "h-full aspect-[9/16]"}>
                {preview.scenes.length > 0 && <LoopStage project={preview} rounded={false} />}
              </div>
            </div>
            <p className="text-xs text-muted mt-2.5 px-1">
              Scene {project.scenes.findIndex((s) => s.id === selScene?.id) + 1} preview. Click a card to see it here.
            </p>
          </div>
          <Link to="../editor" relative="path" className="btn btn-primary w-full">
            Open in editor
          </Link>
        </div>
      </div>

      <Modal
        open={rebuild}
        onClose={() => setRebuild(false)}
        title="Rebuild from text"
        width="max-w-2xl"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setRebuild(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={applyRebuild}>
              Replace scenes
            </button>
          </>
        }
      >
        <p className="text-sm text-muted mb-3">Paste or edit the full script. Each line or sentence becomes a scene, with a layout picked from its shape. This replaces the current scenes.</p>
        <textarea className="textarea" rows={12} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
      </Modal>
    </div>
  );
}

function ScriptCard({
  s,
  i,
  total,
  selected,
  reading,
  onFocus,
  onChange,
  onUp,
  onDown,
  onAdd,
  onDuplicate,
  onDelete,
  onPlay,
}: {
  s: Scene;
  i: number;
  total: number;
  selected: boolean;
  reading: boolean;
  onFocus: () => void;
  onChange: (p: Partial<Scene>) => void;
  onUp: () => void;
  onDown: () => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onPlay: () => void;
}) {
  return (
    <li
      onFocusCapture={onFocus}
      onClick={onFocus}
      className={cx(
        "card p-4 transition-all",
        selected && "border-ink/40 shadow-lg shadow-black/[0.04]",
        reading && "ring-4 ring-blue-200",
      )}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="h-6 min-w-6 px-1.5 rounded-full bg-soft-2 text-[11px] font-semibold flex items-center justify-center tabular-nums">{i + 1}</span>
        <select
          className="h-7 rounded-full border border-line-2 bg-white px-2.5 text-xs font-medium outline-none"
          value={s.template}
          onChange={(e) => onChange({ template: e.target.value as TemplateId })}
          aria-label="Layout"
        >
          {TEMPLATE_INFO.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted">
          <input
            type="number"
            min={1}
            max={15}
            step={0.5}
            value={s.duration}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!isNaN(v)) onChange({ duration: Math.min(15, Math.max(1, v)) });
            }}
            className="w-14 h-7 rounded-full border border-line-2 px-2 text-xs text-ink outline-none tabular-nums"
          />
          s
        </label>
        <div className="flex-1" />
        {speechSupported && (
          <button className="btn-icon h-7 w-7" onClick={onPlay} title="Read from here" aria-label="Read from here">
            <Play className="w-3.5 h-3.5" />
          </button>
        )}
        <button className="btn-icon h-7 w-7" onClick={onUp} disabled={i === 0} aria-label="Move up">
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button className="btn-icon h-7 w-7" onClick={onDown} disabled={i === total - 1} aria-label="Move down">
          <ArrowDown className="w-3.5 h-3.5" />
        </button>
        <button className="btn-icon h-7 w-7" onClick={onDuplicate} aria-label="Duplicate">
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button className="btn-icon h-7 w-7" onClick={onAdd} aria-label="Add scene after">
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button className="btn-icon h-7 w-7 hover:text-red-600" onClick={onDelete} aria-label="Delete">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <textarea
        className="w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-faint"
        rows={2}
        placeholder="What the voiceover says in this scene"
        value={s.script}
        onChange={(e) => onChange({ script: e.target.value })}
      />
      <div className="grid sm:grid-cols-2 gap-2 mt-2">
        <input className="input h-9" placeholder="On-screen headline" value={s.headline} onChange={(e) => onChange({ headline: e.target.value })} />
        <input className="input h-9" placeholder={s.template === "list" ? "Points, separated by commas" : "Subline"} value={s.sub} onChange={(e) => onChange({ sub: e.target.value })} />
      </div>
      <button
        className="mt-2 text-[11px] text-muted hover:text-ink inline-flex items-center gap-1"
        onClick={() => {
          const [h, sub] = splitHeadline(s.script);
          if (!h) return;
          onChange({ headline: h, sub });
        }}
      >
        <Wand2 className="w-3 h-3" /> Use the voiceover line as on-screen text
      </button>
    </li>
  );
}
