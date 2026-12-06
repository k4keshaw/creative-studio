import type { Project } from "./types";
import { aspectSize, projectDuration, renderFrame } from "./render";
import { startMusic } from "./music";

export interface VideoFormat {
  mime: string;
  ext: "mp4" | "webm";
  label: string;
}

export function supportedFormats(): VideoFormat[] {
  if (typeof MediaRecorder === "undefined") return [];
  const all: VideoFormat[] = [
    { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4", label: "MP4" },
    { mime: "video/mp4", ext: "mp4", label: "MP4" },
    { mime: "video/webm;codecs=vp9,opus", ext: "webm", label: "WebM" },
    { mime: "video/webm;codecs=vp8,opus", ext: "webm", label: "WebM" },
    { mime: "video/webm", ext: "webm", label: "WebM" },
  ];
  const out: VideoFormat[] = [];
  for (const f of all) {
    if (MediaRecorder.isTypeSupported(f.mime) && !out.some((o) => o.ext === f.ext)) out.push(f);
  }
  return out;
}

export async function exportVideo(
  project: Project,
  opts: {
    long: number;
    fps: number;
    format: VideoFormat;
    withMusic: boolean;
    onProgress: (k: number) => void;
    signal: AbortSignal;
  },
): Promise<Blob> {
  const [W, H] = aspectSize(project.aspect, opts.long);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  await document.fonts?.ready;
  renderFrame(ctx, project, 0, W, H);

  const stream = canvas.captureStream(opts.fps);
  let ac: AudioContext | null = null;
  let music: ReturnType<typeof startMusic> = null;
  if (opts.withMusic && project.music !== "none") {
    ac = new AudioContext();
    await ac.resume();
    const dest = ac.createMediaStreamDestination();
    music = startMusic(project.music, ac, dest, 0, 1);
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  }

  const rec = new MediaRecorder(stream, {
    mimeType: opts.format.mime,
    videoBitsPerSecond: opts.long >= 1920 ? 10_000_000 : 6_000_000,
  });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((res) => (rec.onstop = () => res()));

  const dur = projectDuration(project);
  rec.start(250);
  const start = performance.now();
  await new Promise<void>((resolve, reject) => {
    const step = () => {
      if (opts.signal.aborted) {
        reject(new DOMException("Export cancelled", "AbortError"));
        return;
      }
      const t = (performance.now() - start) / 1000;
      renderFrame(ctx, project, Math.min(t, dur), W, H);
      opts.onProgress(Math.min(1, t / dur));
      if (t >= dur + 0.15) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }).finally(() => {
    music?.stop();
    if (rec.state !== "inactive") rec.stop();
    stream.getTracks().forEach((t) => t.stop());
  });
  await done;
  if (ac) void ac.close();
  return new Blob(chunks, { type: opts.format.mime.split(";")[0] });
}

export function exportStill(project: Project, t: number, long = 1920): Promise<Blob> {
  const [W, H] = aspectSize(project.aspect, long);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  renderFrame(canvas.getContext("2d")!, project, t, W, H);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not render frame"))), "image/png"));
}
