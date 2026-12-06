import { useRef, useState } from "react";
import { Download, Upload, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { actions, getState, useStore } from "../lib/store";
import { Field, Modal, PaletteSwatches, Segmented, Toggle } from "../components/ui";
import { ASPECTS } from "../components/NewProject";
import type { Project } from "../lib/types";
import { download, formatBytes } from "../lib/util";

export function SettingsScreen() {
  const settings = useStore((s) => s.settings);
  const projects = useStore((s) => s.projects);
  const exportsCount = useStore((s) => s.exports.length);
  const [confirm, setConfirm] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const used = new Blob([localStorage.getItem("creative-studio.v1") ?? ""]).size;

  const backup = () => {
    const blob = new Blob([JSON.stringify({ app: "creative-studio", version: 1, projects: getState().projects }, null, 2)], { type: "application/json" });
    download(blob, `creative-studio-backup-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const restore = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as { projects?: Project[] };
      const list = (data.projects ?? []).filter((p) => p && Array.isArray(p.scenes));
      if (!list.length) throw new Error("No projects in that file");
      list.reverse().forEach((p) => actions.importProject(p));
      toast.success(`Imported ${list.length} project${list.length > 1 ? "s" : ""}`);
    } catch (e) {
      toast.error("Couldn't import", { description: (e as Error).message });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-5 py-8 space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted mt-1">Saved in this browser.</p>
      </div>

      <section className="card p-5 space-y-5">
        <h2 className="text-sm font-semibold">You</h2>
        <Field label="Display name" hint="Used in the home greeting">
          <input className="input" value={settings.displayName} placeholder="Your name" onChange={(e) => actions.updateSettings({ displayName: e.target.value })} />
        </Field>
      </section>

      <section className="card p-5 space-y-5">
        <h2 className="text-sm font-semibold">New projects</h2>
        <Field label="Default format">
          <Segmented value={settings.defaultAspect} options={ASPECTS} onChange={(v) => actions.updateSettings({ defaultAspect: v })} />
        </Field>
        <Field label="Default palette">
          <PaletteSwatches value={settings.defaultPalette} onChange={(v) => actions.updateSettings({ defaultPalette: v ?? "auto" })} allowAuto size={28} />
        </Field>
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Reduce motion</h2>
            <p className="text-xs text-muted mt-0.5">Stops background orbs and looping previews. Your videos still animate.</p>
          </div>
          <Toggle on={settings.reduceMotion} onChange={(v) => actions.updateSettings({ reduceMotion: v })} label="Reduce motion" />
        </div>
      </section>

      <section className="card p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Data</h2>
          <p className="text-xs text-muted mt-0.5">
            {projects.length} projects · {exportsCount} exports logged · {formatBytes(used)} used
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-outline" onClick={backup}>
            <Download className="w-4 h-4" /> Back up projects
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => restore(e.target.files?.[0])} />
          <button className="btn btn-outline" onClick={() => fileRef.current?.click()}>
            <Upload className="w-4 h-4" /> Import backup
          </button>
          <button className="btn btn-ghost text-red-600 hover:bg-red-50" onClick={() => setConfirm(true)}>
            <Trash2 className="w-4 h-4" /> Reset everything
          </button>
        </div>
      </section>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset everything?"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              onClick={() => {
                actions.resetAll();
                setConfirm(false);
                toast.success("Reset to the sample projects");
              }}
            >
              Delete my projects
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">This deletes all {projects.length} projects and settings in this browser and brings back the samples. It can't be undone. Back up first if you want to keep them.</p>
      </Modal>
    </div>
  );
}
