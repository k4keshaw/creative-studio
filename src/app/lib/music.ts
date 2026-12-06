import type { Music } from "./types";

/**
 * A tiny generative soundtrack built with Web Audio, so previews and exports
 * have music without shipping audio files.
 */
export interface MusicPlayer {
  stop(): void;
}

const CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
];
const BAR = 4; // seconds per chord

export function startMusic(kind: Music, ac: AudioContext, out: AudioNode, offset = 0, volume = 1): MusicPlayer | null {
  if (kind === "none") return null;
  const master = ac.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.9 * volume, ac.currentTime + 0.6);
  master.connect(out);

  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = kind === "ambient" ? 900 : 1400;
  filter.Q.value = 0.7;
  filter.connect(master);

  const lfo = ac.createOscillator();
  const lfoGain = ac.createGain();
  lfo.frequency.value = 0.08;
  lfoGain.gain.value = 350;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();

  const nodes: AudioScheduledSourceNode[] = [lfo];
  let nextBar = Math.floor(offset / BAR);
  let barTime = ac.currentTime + (nextBar * BAR - offset);
  if (barTime < ac.currentTime) {
    // start mid-bar: play the current chord right away
    barTime = ac.currentTime;
  }
  const beat = 60 / 110;
  let nextBeat = ac.currentTime + 0.05;

  const noise = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);

  function pad(at: number, chord: number[], len: number) {
    chord.forEach((f, i) => {
      [-4, 4].forEach((det) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = i === 0 ? "triangle" : "sawtooth";
        o.frequency.value = i === 0 ? f / 2 : f;
        o.detune.value = det;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(kind === "ambient" ? 0.035 : 0.02, at + 0.8);
        g.gain.setValueAtTime(kind === "ambient" ? 0.035 : 0.02, at + len - 0.6);
        g.gain.linearRampToValueAtTime(0, at + len + 0.4);
        o.connect(g).connect(filter);
        o.start(at);
        o.stop(at + len + 0.5);
        nodes.push(o);
      });
    });
  }

  function kick(at: number) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(130, at);
    o.frequency.exponentialRampToValueAtTime(45, at + 0.18);
    g.gain.setValueAtTime(0.5, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + 0.32);
    nodes.push(o);
  }

  function hat(at: number) {
    const s = ac.createBufferSource();
    s.buffer = noise;
    const hp = ac.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.12, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    s.connect(hp).connect(g).connect(master);
    s.start(at);
    s.stop(at + 0.08);
    nodes.push(s);
  }

  const tick = () => {
    const horizon = ac.currentTime + 0.4;
    while (barTime < horizon) {
      pad(barTime, CHORDS[nextBar % CHORDS.length], BAR);
      nextBar++;
      barTime += BAR;
    }
    if (kind === "pulse") {
      while (nextBeat < horizon) {
        kick(nextBeat);
        hat(nextBeat + beat / 2);
        nextBeat += beat;
      }
    }
  };
  tick();
  const timer = window.setInterval(tick, 100);

  return {
    stop() {
      window.clearInterval(timer);
      const now = ac.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.25);
      setTimeout(() => {
        nodes.forEach((n) => {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        });
        master.disconnect();
      }, 400);
    },
  };
}

let shared: AudioContext | null = null;
export function audioContext(): AudioContext {
  if (!shared) shared = new AudioContext();
  if (shared.state === "suspended") void shared.resume();
  return shared;
}
