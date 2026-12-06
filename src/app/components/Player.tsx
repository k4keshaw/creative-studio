import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Music2, Pause, Play, Repeat, SkipBack, Mic, MicOff, Plus } from "lucide-react";
import type { Project } from "../lib/types";
import { Stage } from "./Stage";
import { projectDuration, sceneAt, sceneStart } from "../lib/render";
import { getPalette, paletteCss } from "../lib/palettes";
import { audioContext, startMusic, type MusicPlayer } from "../lib/music";
import { speak, stopSpeaking, speechSupported } from "../lib/voice";
import { clamp, cx, formatTime } from "../lib/util";

export interface PlayerHandle {
  seek(t: number): void;
  toggle(): void;
  pause(): void;
  time(): number;
}

interface Props {
  project: Project;
  selectedIndex?: number;
  onSceneChange?: (index: number) => void;
  onResize?: (index: number, duration: number) => void;
  onAddScene?: () => void;
  timeline?: boolean;
  compact?: boolean;
  autoPlay?: boolean;
}

export const Player = forwardRef<PlayerHandle, Props>(function Player(
  { project, selectedIndex, onSceneChange, onResize, onAddScene, timeline = true, compact, autoPlay },
  ref,
) {
  const dur = Math.max(0.01, projectDuration(project));
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(!!autoPlay);
  const [loop, setLoop] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false);
  const timeRef = useRef(0);
  const lastScene = useRef(-1);
  const music = useRef<MusicPlayer | null>(null);

  const setT = useCallback(
    (t: number) => {
      timeRef.current = t;
      setTime(t);
      const { index } = sceneAt(project, t);
      if (index !== lastScene.current) {
        lastScene.current = index;
        onSceneChange?.(index);
      }
    },
    [project, onSceneChange],
  );

  // keep time valid if the project gets shorter
  useEffect(() => {
    if (timeRef.current > dur) setT(dur);
  }, [dur, setT]);

  // playback clock
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let prev = performance.now();
    const loopFn = (now: number) => {
      const dt = (now - prev) / 1000;
      prev = now;
      let t = timeRef.current + dt;
      if (t >= dur) {
        if (loop) t = 0;
        else {
          setT(dur);
          setPlaying(false);
          return;
        }
      }
      setT(t);
      raf = requestAnimationFrame(loopFn);
    };
    raf = requestAnimationFrame(loopFn);
    return () => cancelAnimationFrame(raf);
  }, [playing, dur, loop, setT]);

  // music follows play state
  useEffect(() => {
    if (!playing || !musicOn || project.music === "none") return;
    const ac = audioContext();
    music.current = startMusic(project.music, ac, ac.destination, timeRef.current, 0.8);
    return () => {
      music.current?.stop();
      music.current = null;
    };
    // restart only when these change, not on every frame
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, musicOn, project.music]);

  // voice reads each scene's script as playback reaches it
  const sceneIdx = sceneAt(project, time).index;
  useEffect(() => {
    if (!playing || !voiceOn) return;
    stopSpeaking();
    speak(project.scenes[sceneIdx]?.script ?? "", project.voice);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneIdx, playing, voiceOn]);
  useEffect(() => {
    if (!playing) stopSpeaking();
  }, [playing]);
  useEffect(() => () => stopSpeaking(), []);

  const toggle = useCallback(() => {
    setPlaying((p) => {
      if (!p && timeRef.current >= dur - 0.01) setT(0);
      return !p;
    });
  }, [dur, setT]);

  useImperativeHandle(ref, () => ({
    seek: (t) => setT(clamp(t, 0, dur)),
    toggle,
    pause: () => setPlaying(false),
    time: () => timeRef.current,
  }));

  // keyboard: space to play, arrows to step
  useEffect(() => {
    if (compact) return;
    const k = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if (e.key === "ArrowRight") setT(clamp(timeRef.current + (e.shiftKey ? 1 : 1 / 30), 0, dur));
      else if (e.key === "ArrowLeft") setT(clamp(timeRef.current - (e.shiftKey ? 1 : 1 / 30), 0, dur));
      else if (e.key === "Home") setT(0);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [toggle, setT, dur, compact]);

  const portrait = project.aspect === "9:16";

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 flex items-center justify-center p-3 md:p-6">
        <div
          className={cx("relative shadow-2xl shadow-black/10 rounded-xl", portrait ? "h-full max-h-[70vh] aspect-[9/16]" : project.aspect === "1:1" ? "h-full max-h-[70vh] aspect-square" : "w-full max-w-4xl")}
          onClick={toggle}
        >
          <Stage project={project} time={!playing && time === 0 ? Math.min(1.6, (project.scenes[0]?.duration ?? 2) * 0.6) : time} />
          {!playing && time === 0 && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="h-14 w-14 rounded-full bg-white/90 shadow-lg flex items-center justify-center">
                <Play className="w-6 h-6 ml-0.5 fill-ink" />
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-line bg-white px-3 md:px-4 pt-2.5 pb-3">
        <div className="flex items-center gap-1.5">
          <button className="btn-icon" onClick={() => setT(0)} aria-label="Back to start">
            <SkipBack className="w-4 h-4" />
          </button>
          <button className="h-9 w-9 rounded-full bg-ink text-white flex items-center justify-center hover:bg-ink-2" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
            {playing ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 ml-0.5 fill-white" />}
          </button>
          <span className="text-xs tabular-nums text-muted ml-2 w-24">
            {formatTime(time)}.{Math.floor((time % 1) * 10)} / {formatTime(dur)}
          </span>
          <div className="flex-1" />
          <button className={cx("btn-icon", loop && "bg-soft-2 text-ink")} onClick={() => setLoop((l) => !l)} title="Loop" aria-label="Loop" aria-pressed={loop}>
            <Repeat className="w-4 h-4" />
          </button>
          <button
            className={cx("btn-icon", musicOn && project.music !== "none" && "bg-soft-2 text-ink")}
            onClick={() => setMusicOn((m) => !m)}
            disabled={project.music === "none"}
            title={project.music === "none" ? "No music set for this project" : musicOn ? "Mute music" : "Play music"}
            aria-label="Music"
          >
            <Music2 className="w-4 h-4" />
          </button>
          {speechSupported && (
            <button className={cx("btn-icon", voiceOn && "bg-soft-2 text-ink")} onClick={() => setVoiceOn((v) => !v)} title={voiceOn ? "Voice preview on" : "Voice preview off"} aria-label="Voice preview" aria-pressed={voiceOn}>
              {voiceOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
          )}
        </div>

        {timeline && (
          <Timeline
            project={project}
            time={time}
            dur={dur}
            selectedIndex={selectedIndex}
            onSeek={(t) => setT(t)}
            onSelect={(i) => {
              setT(sceneStart(project, i) + 0.001);
              onSceneChange?.(i);
            }}
            onResize={onResize}
            onAdd={onAddScene}
          />
        )}
      </div>
    </div>
  );
});

function Timeline({
  project,
  time,
  dur,
  selectedIndex,
  onSeek,
  onSelect,
  onResize,
  onAdd,
}: {
  project: Project;
  time: number;
  dur: number;
  selectedIndex?: number;
  onSeek: (t: number) => void;
  onSelect: (i: number) => void;
  onResize?: (i: number, d: number) => void;
  onAdd?: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const tFromX = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    return clamp(((x - r.left) / r.width) * dur, 0, dur);
  };

  const scrub = (e: React.PointerEvent) => {
    e.preventDefault();
    onSeek(tFromX(e.clientX));
    const move = (ev: PointerEvent) => onSeek(tFromX(ev.clientX));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const resize = (e: React.PointerEvent, i: number) => {
    e.stopPropagation();
    e.preventDefault();
    if (!onResize) return;
    const r = track.current!.getBoundingClientRect();
    const pxPerSec = r.width / dur;
    const startX = e.clientX;
    const startD = project.scenes[i].duration;
    const move = (ev: PointerEvent) => {
      const d = Math.round(clamp(startD + (ev.clientX - startX) / pxPerSec, 1, 15) * 10) / 10;
      onResize(i, d);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const ticks = Math.min(30, Math.ceil(dur));
  return (
    <div className="mt-2 flex items-stretch gap-2">
      <div className="flex-1 min-w-0">
        <div className="relative h-4 cursor-pointer select-none" onPointerDown={scrub}>
          {Array.from({ length: ticks + 1 }, (_, i) => (
            <span key={i} className="absolute top-1 text-[9px] text-faint -translate-x-1/2 tabular-nums" style={{ left: `${(i / dur) * 100}%` }}>
              {i % (dur > 20 ? 5 : 2) === 0 ? `${i}s` : ""}
            </span>
          ))}
        </div>
        <div ref={track} className="relative h-14 select-none" onPointerDown={scrub}>
          <div className="absolute inset-0 flex gap-[3px]">
            {project.scenes.map((s, i) => {
              const p = getPalette(s.palette ?? project.palette);
              return (
                <div
                  key={s.id}
                  className={cx(
                    "relative h-full rounded-lg overflow-hidden border transition-shadow group/clip",
                    selectedIndex === i ? "border-ink ring-2 ring-ink/15" : "border-black/5",
                  )}
                  style={{ width: `${(s.duration / dur) * 100}%`, background: paletteCss(p) }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelect(i);
                    scrub(e);
                  }}
                >
                  <div className="absolute inset-0 px-2 py-1.5 flex flex-col justify-between min-w-0">
                    <span className="text-[10px] font-semibold truncate" style={{ color: p.text }}>
                      {i + 1}. {s.headline || "Untitled"}
                    </span>
                    <span className="text-[10px] tabular-nums opacity-70" style={{ color: p.text }}>
                      {s.duration.toFixed(1)}s
                    </span>
                  </div>
                  {onResize && (
                    <span
                      className="absolute right-0 top-0 bottom-0 w-2.5 cursor-ew-resize flex items-center justify-center opacity-0 group-hover/clip:opacity-100"
                      onPointerDown={(e) => resize(e, i)}
                      title="Drag to change length"
                    >
                      <span className="h-6 w-1 rounded-full bg-white shadow" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="absolute -top-5 bottom-0 w-px bg-ink pointer-events-none" style={{ left: `${(time / dur) * 100}%` }}>
            <span className="absolute -top-0.5 -left-[5px] h-2.5 w-2.5 rounded-full bg-ink" />
          </div>
        </div>
      </div>
      {onAdd && (
        <button className="mt-4 h-14 w-10 shrink-0 rounded-lg border border-dashed border-line-2 text-muted hover:text-ink hover:bg-soft flex items-center justify-center" onClick={onAdd} aria-label="Add scene" title="Add scene">
          <Plus className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
