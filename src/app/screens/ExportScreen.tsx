import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, Film, ImageDown, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useProject } from "./ProjectLayout";
import { Stage } from "../components/Stage";
import { Field, Range, Segmented, Toggle } from "../components/ui";
import { aspectSize, projectDuration } from "../lib/render";
import { exportStill, exportVideo, supportedFormats } from "../lib/exporter";
import { shareUrl } from "../lib/share";
import { actions, useStore } from "../lib/store";
import { download, formatBytes, formatTime, slugify, timeAgo } from "../lib/util";

export function ExportScreen() {
  const { project } = useProject();
  const formats = useMemo(() => supportedFormats(), []);
  const [fmt, setFmt] = useState(formats[0]?.ext ?? "webm");
  const [res, setRes] = useState<"720" | "1080">("1080");
  const [fps, setFps] = useState<"30" | "60">("30");
  const [music, setMusic] = useState(project.music !== "none");
  const [stillT, setStillT] = useState(1.5);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; blob: Blob; name: string } | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const allExports = useStore((s) => s.exports);
  const history = useMemo(() => allExports.filter((e) => e.projectId === project.id), [allExports, project.id]);
  const dur = projectDuration(project);
  const [W, H] = aspectSize(project.aspect, res === "1080" ? 1920 : 1280);

  useEffect(() => {
    let live = true;
    shareUrl(project).then((u) => live && setLink(u));
    return () => {
      live = false;
    };
  }, [project]);

  useEffect(() => () => {
    abort.current?.abort();
  }, []);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const run = async () => {
    const format = formats.find((f) => f.ext === fmt);
    if (!format) return toast.error("This browser can't record video. Try Chrome, Edge or Safari.");
    setResult(null);
    setProgress(0);
    abort.current = new AbortController();
    try {
      const blob = await exportVideo(project, {
        long: res === "1080" ? 1920 : 1280,
        fps: parseInt(fps),
        format,
        withMusic: music,
        onProgress: setProgress,
        signal: abort.current.signal,
      });
      const name = `${slugify(project.name)}-${res}p.${format.ext}`;
      setResult({ url: URL.createObjectURL(blob), blob, name });
      download(blob, name);
      actions.addExport({ projectId: project.id, name, format: format.label, resolution: `${W}×${H}`, size: blob.size });
      toast.success("Export finished", { description: `${name} · ${formatBytes(blob.size)}` });
    } catch (e) {
      if ((e as Error).name === "AbortError") toast("Export cancelled");
      else toast.error("Export failed", { description: (e as Error).message });
    } finally {
      setProgress(null);
    }
  };

  const still = async () => {
    const blob = await exportStill(project, stillT, res === "1080" ? 1920 : 1280);
    download(blob, `${slugify(project.name)}-${stillT.toFixed(1)}s.png`);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt("Copy this link", link);
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 grid lg:grid-cols-[1fr_380px] gap-6">
        <div className="space-y-4">
          <div className="card p-3">
            {result ? (
              <video src={result.url} controls autoPlay className="w-full rounded-xl bg-black" style={{ aspectRatio: `${W}/${H}`, maxHeight: "65vh" }} />
            ) : (
              <div className="flex justify-center">
                <div className={project.aspect === "16:9" ? "w-full" : project.aspect === "1:1" ? "w-full max-w-md" : "w-full max-w-xs"}>
                  <Stage project={project} time={stillT} />
                </div>
              </div>
            )}
            <div className="flex items-center justify-between px-1 pt-3 text-xs text-muted">
              <span>
                {result ? `${result.name} · ${formatBytes(result.blob.size)}` : `Frame at ${stillT.toFixed(1)}s`}
              </span>
              <span>
                {project.scenes.length} scenes · {formatTime(dur)}
              </span>
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">Share link</h2>
              <span className="text-[11px] text-faint">The whole project lives in the link. Nothing is uploaded.</span>
            </div>
            <div className="flex gap-2">
              <input readOnly className="input h-9 text-xs text-muted" value={link} onFocus={(e) => e.target.select()} aria-label="Share link" />
              <button className="btn btn-outline h-9 px-3 shrink-0" onClick={copy}>
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied" : "Copy"}
              </button>
              <a className="btn btn-ghost h-9 px-3 shrink-0" href={link} target="_blank" rel="noreferrer" aria-label="Open share page">
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>

          {history.length > 0 && (
            <div className="card p-5">
              <h2 className="text-sm font-semibold mb-2">Exports</h2>
              <ul className="divide-y divide-line">
                {history.map((h) => (
                  <li key={h.id} className="py-2 flex items-center gap-3 text-xs">
                    <Film className="w-3.5 h-3.5 text-muted" />
                    <span className="font-medium truncate flex-1">{h.name}</span>
                    <span className="text-muted">{h.resolution}</span>
                    <span className="text-muted w-14 text-right">{formatBytes(h.size)}</span>
                    <span className="text-faint w-16 text-right">{timeAgo(h.at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-5 space-y-5">
            <h2 className="text-sm font-semibold">Video</h2>
            <Field label="Format" hint={formats.length ? undefined : "Not supported in this browser"}>
              <Segmented value={fmt} onChange={setFmt} options={formats.map((f) => ({ value: f.ext, label: f.label }))} />
            </Field>
            <Field label="Resolution" hint={`${W}×${H}`}>
              <Segmented
                value={res}
                onChange={setRes}
                options={[
                  { value: "720", label: "720p" },
                  { value: "1080", label: "1080p" },
                ]}
              />
            </Field>
            <Field label="Frame rate">
              <Segmented
                value={fps}
                onChange={setFps}
                options={[
                  { value: "30", label: "30 fps" },
                  { value: "60", label: "60 fps" },
                ]}
              />
            </Field>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">Include music</div>
                <div className="text-xs text-muted">{project.music === "none" ? "No music set. Pick one in the editor." : `${project.music[0].toUpperCase()}${project.music.slice(1)} track`}</div>
              </div>
              <Toggle on={music && project.music !== "none"} onChange={setMusic} label="Include music" />
            </div>

            {progress === null ? (
              <button className="btn btn-primary w-full h-10" onClick={run} disabled={!formats.length}>
                <Download className="w-4 h-4" /> Export video
              </button>
            ) : (
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Recording {Math.round(progress * 100)}%
                  </span>
                  <button className="text-muted hover:text-ink inline-flex items-center gap-1" onClick={() => abort.current?.abort()}>
                    <X className="w-3.5 h-3.5" /> Cancel
                  </button>
                </div>
                <div className="h-2 rounded-full bg-soft-2 overflow-hidden">
                  <div className="h-full rounded-full transition-[width]" style={{ width: `${progress * 100}%`, background: "linear-gradient(90deg,#7aa7ff,#c79bff,#ffb38a)" }} />
                </div>
                <p className="text-[11px] text-faint mt-2">Exports record in real time ({formatTime(dur)}). Keep this tab open and visible.</p>
              </div>
            )}
            {result && (
              <button className="btn btn-outline w-full" onClick={() => download(result.blob, result.name)}>
                <Download className="w-4 h-4" /> Download again
              </button>
            )}
          </div>

          <div className="card p-5 space-y-4">
            <h2 className="text-sm font-semibold">Still image</h2>
            <Field label="Frame" hint={`${stillT.toFixed(1)}s`}>
              <Range value={stillT} min={0} max={Math.max(0.1, dur - 0.05)} step={0.05} onChange={(v) => {
                setResult(null);
                setStillT(v);
              }} />
            </Field>
            <button className="btn btn-outline w-full" onClick={still}>
              <ImageDown className="w-4 h-4" /> Download PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
