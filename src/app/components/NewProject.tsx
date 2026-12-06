import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router";
import { ArrowUp, FileText, FileUp, Sparkles, Square } from "lucide-react";
import { toast } from "sonner";
import { Modal, PaletteSwatches, Segmented } from "./ui";
import { actions, useStore } from "../lib/store";
import { generateProject, PROMPT_IDEAS, scenesFromScript, topicOf, pickPalette } from "../lib/generate";
import type { Aspect } from "../lib/types";
import { cx, hash } from "../lib/util";

export type NewTab = "prompt" | "script" | "file" | "blank";

let openTab: NewTab | null = null;
const subs = new Set<() => void>();
export function openNewProject(tab: NewTab = "prompt") {
  openTab = tab;
  subs.forEach((s) => s());
}
function closeNewProject() {
  openTab = null;
  subs.forEach((s) => s());
}
function useOpenTab() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => openTab,
  );
}

export const ASPECTS: { value: Aspect; label: string }[] = [
  { value: "16:9", label: "16:9" },
  { value: "9:16", label: "9:16" },
  { value: "1:1", label: "1:1" },
];

/** Shared create logic so the home hero and the dialog behave the same. */
export function useCreate() {
  const navigate = useNavigate();
  return {
    fromPrompt(prompt: string, aspect: Aspect, palette: string) {
      const data = generateProject(prompt, { aspect, palette: palette === "auto" ? undefined : palette });
      const p = actions.createProject(data);
      toast.success(`Drafted ${p.scenes.length} scenes`, { description: "Edit any scene, then export." });
      navigate(`/project/${p.id}/editor`);
    },
    fromScript(script: string, aspect: Aspect, palette: string, name?: string) {
      const scenes = scenesFromScript(script, hash(script));
      if (!scenes.length) {
        toast.error("That script is empty");
        return;
      }
      const p = actions.createProject({
        name: name || topicOf(script.split(/[.\n]/)[0] ?? "Script"),
        aspect,
        palette: palette === "auto" ? pickPalette(script) : palette,
        music: "ambient",
        voice: "",
        scenes,
      });
      toast.success(`Made ${scenes.length} scenes from your script`);
      navigate(`/project/${p.id}/script`);
    },
    blank(aspect: Aspect) {
      const p = actions.createBlank(aspect);
      navigate(`/project/${p.id}/editor`);
    },
  };
}

export function NewProjectDialog() {
  const tabOpen = useOpenTab();
  const settings = useStore((s) => s.settings);
  const [tab, setTab] = useState<NewTab>("prompt");
  const [prompt, setPrompt] = useState("");
  const [script, setScript] = useState("");
  const [fileName, setFileName] = useState("");
  const [aspect, setAspect] = useState<Aspect>(settings.defaultAspect);
  const [palette, setPalette] = useState<string>(settings.defaultPalette);
  const create = useCreate();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (tabOpen) {
      setTab(tabOpen);
      setAspect(settings.defaultAspect);
      setPalette(settings.defaultPalette);
    }
  }, [tabOpen, settings.defaultAspect, settings.defaultPalette]);

  const close = () => {
    closeNewProject();
  };

  const submit = () => {
    if (tab === "prompt") {
      if (!prompt.trim()) return toast.error("Describe what you want to make");
      create.fromPrompt(prompt, aspect, palette);
    } else if (tab === "script" || tab === "file") {
      if (!script.trim()) return toast.error(tab === "file" ? "Choose a text file first" : "Paste a script first");
      create.fromScript(script, aspect, palette, tab === "file" ? fileName.replace(/\.[^.]+$/, "") : undefined);
    } else {
      create.blank(aspect);
    }
    setPrompt("");
    setScript("");
    setFileName("");
    close();
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 500_000) return toast.error("That file is too big. Use a plain text script under 500 KB.");
    const text = await f.text();
    setScript(text);
    setFileName(f.name);
  };

  const tabs: { id: NewTab; label: string; icon: React.ReactNode }[] = [
    { id: "prompt", label: "Prompt", icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: "script", label: "Script", icon: <FileText className="w-3.5 h-3.5" /> },
    { id: "file", label: "Import file", icon: <FileUp className="w-3.5 h-3.5" /> },
    { id: "blank", label: "Blank", icon: <Square className="w-3.5 h-3.5" /> },
  ];

  return (
    <Modal open={tabOpen !== null} onClose={close} title="New project" width="max-w-xl">
      <div className="flex gap-1 mb-5 border-b border-line -mx-6 px-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cx(
              "flex items-center gap-1.5 px-3 h-9 text-sm -mb-px border-b-2 transition-colors",
              tab === t.id ? "border-ink text-ink font-medium" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === "prompt" && (
        <div className="space-y-3">
          <textarea
            autoFocus
            className="textarea"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
            placeholder="What should the video say? A topic works, or a few sentences."
          />
          <div className="flex flex-wrap gap-1.5">
            {PROMPT_IDEAS.slice(0, 3).map((p) => (
              <button key={p} className="chip" onClick={() => setPrompt(p)}>
                {p.length > 44 ? p.slice(0, 42) + "…" : p}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "script" && (
        <div>
          <textarea
            autoFocus
            className="textarea font-[450]"
            rows={8}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder={"One line or sentence per scene.\n\nMeet Notewise.\nSpeak for ten seconds: get a clean to-do list.\n3x faster than typing.\nTry it free today."}
          />
          <p className="text-xs text-faint mt-2">Each sentence or line becomes a scene. Numbers become counters, lists become bullet scenes.</p>
        </div>
      )}

      {tab === "file" && (
        <div>
          <input ref={fileRef} type="file" accept=".txt,.md,.fountain,text/plain" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <button
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onFile(e.dataTransfer.files?.[0]);
            }}
            className="w-full rounded-2xl border border-dashed border-line-2 bg-soft/60 hover:bg-soft py-10 text-center transition-colors"
          >
            <FileUp className="w-5 h-5 mx-auto text-muted" />
            <div className="text-sm font-medium mt-2">{fileName || "Choose or drop a script file"}</div>
            <div className="text-xs text-faint mt-1">{fileName ? `${script.split(/\n/).filter(Boolean).length} lines read` : ".txt, .md or .fountain"}</div>
          </button>
        </div>
      )}

      {tab === "blank" && <p className="text-sm text-muted">Start with one empty title scene and build from there.</p>}

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <span className="label">Format</span>
          <Segmented value={aspect} options={ASPECTS} onChange={setAspect} />
        </div>
        {tab !== "blank" && (
          <div>
            <span className="label">Palette</span>
            <PaletteSwatches value={palette} onChange={(v) => setPalette(v ?? "auto")} allowAuto size={24} />
          </div>
        )}
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={close}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={submit}>
          {tab === "blank" ? "Create" : "Generate"} <ArrowUp className="w-4 h-4 rotate-45" />
        </button>
      </div>
    </Modal>
  );
}
