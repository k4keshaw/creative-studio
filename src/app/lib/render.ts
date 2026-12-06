import type { Aspect, Project, Scene } from "./types";
import { getPalette, type Palette } from "./palettes";
import { clamp } from "./util";

export const FONT = "Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif";
export const TRANSITION_TIME = 0.5;

export function aspectSize(aspect: Aspect, long = 1920): [number, number] {
  if (aspect === "9:16") return [Math.round((long * 9) / 16), long];
  if (aspect === "1:1") return [Math.round((long * 9) / 16), Math.round((long * 9) / 16)];
  return [long, Math.round((long * 9) / 16)];
}

export function aspectRatio(aspect: Aspect): number {
  const [w, h] = aspectSize(aspect);
  return w / h;
}

export function projectDuration(p: Pick<Project, "scenes">): number {
  return p.scenes.reduce((a, s) => a + s.duration, 0);
}

export function sceneStart(p: Pick<Project, "scenes">, index: number): number {
  let t = 0;
  for (let i = 0; i < index; i++) t += p.scenes[i].duration;
  return t;
}

export function sceneAt(p: Pick<Project, "scenes">, t: number): { index: number; local: number } {
  let acc = 0;
  for (let i = 0; i < p.scenes.length; i++) {
    const d = p.scenes[i].duration;
    if (t < acc + d || i === p.scenes.length - 1) return { index: i, local: clamp(t - acc, 0, d) };
    acc += d;
  }
  return { index: 0, local: 0 };
}

/* ---------- easing ---------- */
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeInOut = (x: number) => {
  x = clamp(x, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeBack = (x: number) => {
  x = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/* ---------- drawing helpers ---------- */
function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexA(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function isDark(p: Palette) {
  const n = parseInt(p.base.slice(1), 16);
  const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l < 100;
}

export function drawBackground(ctx: CanvasRenderingContext2D, p: Palette, t: number, W: number, H: number, seed = 0) {
  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, W, H);
  const R = Math.max(W, H) * 0.62;
  const dark = isDark(p);
  const phases = [0.3 + seed, 2.1 + seed, 4.2 + seed];
  p.orbs.forEach((c, i) => {
    const ph = phases[i];
    const x = W * (0.5 + 0.38 * Math.sin(t * 0.22 + ph));
    const y = H * (0.5 + 0.34 * Math.cos(t * 0.17 + ph * 1.3));
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, hexA(c, dark ? 0.55 : 0.75));
    g.addColorStop(0.45, hexA(c, dark ? 0.18 : 0.28));
    g.addColorStop(1, hexA(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
  // soft white veil keeps text readable on light palettes
  if (!dark) {
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, "rgba(255,255,255,0.10)");
    v.addColorStop(1, "rgba(255,255,255,0.22)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
}

interface WordBox {
  word: string;
  x: number;
  y: number;
  w: number;
  i: number;
}

function layoutWords(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  weight: number,
  maxW: number,
  lineH = 1.08,
): { boxes: WordBox[]; height: number; lines: number; widths: number[] } {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = text.split(/\s+/).filter(Boolean);
  const space = ctx.measureText(" ").width;
  const lines: { words: { word: string; w: number; i: number }[]; w: number }[] = [];
  let cur: { words: { word: string; w: number; i: number }[]; w: number } = { words: [], w: 0 };
  words.forEach((word, i) => {
    const w = ctx.measureText(word).width;
    const add = cur.words.length ? space + w : w;
    if (cur.w + add > maxW && cur.words.length) {
      lines.push(cur);
      cur = { words: [], w: 0 };
      cur.words.push({ word, w, i });
      cur.w = w;
    } else {
      cur.words.push({ word, w, i });
      cur.w += add;
    }
  });
  if (cur.words.length) lines.push(cur);
  const boxes: WordBox[] = [];
  lines.forEach((ln, li) => {
    let x = 0;
    ln.words.forEach((wd) => {
      boxes.push({ word: wd.word, x, y: li * size * lineH, w: wd.w, i: wd.i });
      x += wd.w + space;
    });
  });
  return { boxes, height: lines.length * size * lineH, lines: lines.length, widths: lines.map((l) => l.w) };
}

/** Fit a font size so the text wraps into at most `maxLines`. */
function fitSize(ctx: CanvasRenderingContext2D, text: string, size: number, weight: number, maxW: number, maxLines: number) {
  let s = size;
  for (let k = 0; k < 12; k++) {
    const l = layoutWords(ctx, text, s, weight, maxW);
    if (l.lines <= maxLines && Math.max(0, ...l.widths) <= maxW) return s;
    s *= 0.9;
  }
  return s;
}

/** Words rise and fade in one after another. */
function drawRisingText(
  ctx: CanvasRenderingContext2D,
  text: string,
  opts: {
    t: number;
    start?: number;
    stagger?: number;
    size: number;
    weight: number;
    maxW: number;
    x: number;
    y: number;
    align: "center" | "left";
    color: string;
    maxLines?: number;
    letterSpacing?: number;
  },
) {
  const size = fitSize(ctx, text, opts.size, opts.weight, opts.maxW, opts.maxLines ?? 3);
  const lay = layoutWords(ctx, text, size, opts.weight, opts.maxW);
  ctx.font = `${opts.weight} ${size}px ${FONT}`;
  ctx.textBaseline = "top";
  ctx.fillStyle = opts.color;
  const top = opts.y - lay.height / 2;
  const lineOf = (b: WordBox) => Math.round(b.y / (size * 1.08));
  for (const b of lay.boxes) {
    const appear = (opts.start ?? 0) + b.i * (opts.stagger ?? 0.07);
    const k = easeOut((opts.t - appear) / 0.6);
    if (k <= 0) continue;
    const lw = lay.widths[lineOf(b)];
    const left = opts.align === "center" ? opts.x - lw / 2 : opts.x;
    ctx.globalAlpha = k;
    ctx.fillText(b.word, left + b.x, top + b.y + (1 - k) * size * 0.45);
  }
  ctx.globalAlpha = 1;
  return { height: lay.height, size, top };
}

function drawFadeText(
  ctx: CanvasRenderingContext2D,
  text: string,
  o: { t: number; start: number; size: number; weight?: number; x: number; y: number; maxW: number; align: "center" | "left"; color: string },
) {
  if (!text) return 0;
  const k = easeOut((o.t - o.start) / 0.7);
  if (k <= 0) return 0;
  const lay = layoutWords(ctx, text, o.size, o.weight ?? 500, o.maxW, 1.3);
  ctx.font = `${o.weight ?? 500} ${o.size}px ${FONT}`;
  ctx.textBaseline = "top";
  ctx.fillStyle = o.color;
  ctx.globalAlpha = k;
  const lineH = o.size * 1.3;
  lay.boxes.forEach((b) => {
    const line = Math.round(b.y / lineH);
    const left = o.align === "center" ? o.x - lay.widths[line] / 2 : o.x;
    ctx.fillText(b.word, left + b.x, o.y + b.y + (1 - k) * o.size * 0.5);
  });
  ctx.globalAlpha = 1;
  return lay.height;
}

/* ---------- templates ---------- */
interface Ctx {
  ctx: CanvasRenderingContext2D;
  s: Scene;
  p: Palette;
  t: number;
  d: number;
  W: number;
  H: number;
  u: number;
  portrait: boolean;
}

function tplTitle({ ctx, s, p, t, W, H, u, portrait }: Ctx) {
  const scale = s.textScale;
  const maxW = W * (portrait ? 0.84 : 0.74);
  const r = drawRisingText(ctx, s.headline, {
    t,
    start: 0.15,
    size: u * (portrait ? 13 : 11.5) * scale,
    weight: 700,
    maxW,
    x: W / 2,
    y: H * 0.47,
    align: "center",
    color: p.text,
  });
  // accent pill sits just above the headline, however many lines it wraps to
  const pk = easeOut(t / 0.6);
  const pw = u * 9 * pk;
  ctx.fillStyle = p.accent;
  rrect(ctx, W / 2 - pw / 2, r.top - u * 4.5, pw, u * 0.9, u);
  ctx.fill();
  drawFadeText(ctx, s.sub, {
    t,
    start: 0.7,
    size: u * 3.3 * scale,
    x: W / 2,
    y: r.top + r.height + u * 3,
    maxW: maxW * 0.85,
    align: "center",
    color: p.muted,
  });
}

function tplKinetic({ ctx, s, p, t, d, W, H, u }: Ctx) {
  const words = s.headline.split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const per = Math.max(0.25, (d - 0.4) / words.length);
  const i = Math.min(words.length - 1, Math.floor(t / per));
  const local = t - i * per;
  const k = easeBack(local / 0.35);
  const word = words[i];
  let size = u * 22 * s.textScale;
  ctx.font = `800 ${size}px ${FONT}`;
  const mw = ctx.measureText(word).width;
  if (mw > W * 0.86) size *= (W * 0.86) / mw;
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.save();
  ctx.translate(W / 2, H / 2);
  const sc = 0.82 + 0.18 * k;
  ctx.scale(sc, sc);
  ctx.globalAlpha = clamp(local / 0.12, 0, 1);
  ctx.fillStyle = i % 3 === 2 ? p.accent : p.text;
  ctx.fillText(word, 0, 0);
  ctx.restore();
  ctx.textAlign = "left";
  // progress dots
  const dotR = u * 0.6;
  const total = words.length * dotR * 3;
  words.forEach((_, j) => {
    ctx.fillStyle = hexA(p.text, j <= i ? 0.85 : 0.18);
    ctx.beginPath();
    ctx.arc(W / 2 - total / 2 + j * dotR * 3 + dotR, H * 0.86, dotR, 0, Math.PI * 2);
    ctx.fill();
  });
  if (s.sub) {
    drawFadeText(ctx, s.sub, { t, start: 0.3, size: u * 2.8 * s.textScale, x: W / 2, y: H * 0.9, maxW: W * 0.8, align: "center", color: p.muted });
  }
}

function tplSplit({ ctx, s, p, t, W, H, u, portrait }: Ctx) {
  const k = easeInOut(t / 0.8);
  ctx.save();
  if (portrait) {
    const ph = H * 0.42 * k;
    const g = ctx.createLinearGradient(0, 0, W, ph);
    g.addColorStop(0, p.orbs[0]);
    g.addColorStop(0.5, p.orbs[1]);
    g.addColorStop(1, p.orbs[2]);
    ctx.fillStyle = g;
    rrect(ctx, u * 4, u * 4, W - u * 8, Math.max(0, ph - u * 4), u * 4);
    ctx.fill();
  } else {
    const pw = W * 0.42 * k;
    const g = ctx.createLinearGradient(0, 0, pw, H);
    g.addColorStop(0, p.orbs[0]);
    g.addColorStop(0.5, p.orbs[1]);
    g.addColorStop(1, p.orbs[2]);
    ctx.fillStyle = g;
    rrect(ctx, u * 4, u * 4, Math.max(0, pw - u * 4), H - u * 8, u * 4);
    ctx.fill();
  }
  // big index glyph in the panel
  ctx.globalAlpha = easeOut((t - 0.4) / 0.6);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = `800 ${u * 18}px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const glyph = (s.headline.trim()[0] || "•").toUpperCase();
  if (portrait) ctx.fillText(glyph, W / 2, H * 0.23);
  else ctx.fillText(glyph, W * 0.23, H / 2);
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;
  ctx.restore();
  const x = portrait ? W * 0.08 : W * 0.5;
  const maxW = portrait ? W * 0.84 : W * 0.44;
  const cy = portrait ? H * 0.62 : H * 0.44;
  const r = drawRisingText(ctx, s.headline, {
    t,
    start: 0.45,
    size: u * 8 * s.textScale,
    weight: 700,
    maxW,
    x,
    y: cy,
    align: "left",
    color: p.text,
  });
  drawFadeText(ctx, s.sub, { t, start: 0.9, size: u * 3 * s.textScale, x, y: r.top + r.height + u * 2.5, maxW, align: "left", color: p.muted });
}

function tplStat({ ctx, s, p, t, W, H, u }: Ctx) {
  const m = s.headline.match(/(-?\d+(?:[.,]\d+)?)/);
  let text = s.headline;
  if (m) {
    const target = parseFloat(m[1].replace(",", "."));
    const dec = (m[1].split(/[.,]/)[1] || "").length;
    const v = target * easeOut(t / 1.4);
    text = s.headline.replace(m[1], v.toFixed(dec));
  }
  let size = u * 24 * s.textScale;
  ctx.font = `800 ${size}px ${FONT}`;
  const mw = ctx.measureText(text).width;
  if (mw > W * 0.86) size *= (W * 0.86) / mw;
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const k = easeOut(t / 0.5);
  ctx.globalAlpha = k;
  const g = ctx.createLinearGradient(W / 2 - size * 2, 0, W / 2 + size * 2, 0);
  g.addColorStop(0, p.accent);
  g.addColorStop(1, p.text);
  ctx.fillStyle = g;
  ctx.fillText(text, W / 2, H * 0.44 + (1 - k) * u * 3);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
  // underline sweep
  const lw = W * 0.18 * easeInOut((t - 0.6) / 0.8);
  ctx.fillStyle = hexA(p.text, 0.2);
  rrect(ctx, W / 2 - lw / 2, H * 0.44 + size * 0.62, lw, u * 0.5, u);
  ctx.fill();
  drawFadeText(ctx, s.sub, { t, start: 0.8, size: u * 3.6 * s.textScale, x: W / 2, y: H * 0.44 + size * 0.62 + u * 3, maxW: W * 0.75, align: "center", color: p.muted });
}

function tplList({ ctx, s, p, t, W, H, u, portrait }: Ctx) {
  const x = W * (portrait ? 0.08 : 0.12);
  const maxW = W * (portrait ? 0.84 : 0.76);
  const r = drawRisingText(ctx, s.headline, {
    t,
    start: 0,
    size: u * 7.5 * s.textScale,
    weight: 700,
    maxW,
    x,
    y: H * (portrait ? 0.24 : 0.26),
    align: "left",
    color: p.text,
    maxLines: 2,
  });
  const items = s.sub
    .split(/[,;\n•]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 5);
  let y = r.top + r.height + u * 5;
  const size = u * 3.8 * s.textScale;
  items.forEach((it, i) => {
    const st = 0.5 + i * 0.25;
    const k = easeOut((t - st) / 0.5);
    if (k <= 0) {
      y += size * 1.9;
      return;
    }
    ctx.globalAlpha = k;
    ctx.fillStyle = p.accent;
    rrect(ctx, x + (1 - k) * -u * 4, y + size * 0.15, size * 0.75, size * 0.75, size * 0.22);
    ctx.fill();
    ctx.fillStyle = p.text;
    ctx.font = `500 ${size}px ${FONT}`;
    ctx.textBaseline = "top";
    ctx.fillText(it, x + size * 1.4 + (1 - k) * -u * 4, y);
    ctx.globalAlpha = 1;
    y += size * 1.9;
  });
}

function tplQuote({ ctx, s, p, t, W, H, u, portrait }: Ctx) {
  const x = W * (portrait ? 0.1 : 0.14);
  const maxW = W * (portrait ? 0.8 : 0.72);
  ctx.globalAlpha = easeOut(t / 0.5);
  ctx.fillStyle = p.accent;
  ctx.font = `800 ${u * 26}px Georgia, serif`;
  ctx.textBaseline = "top";
  ctx.fillText("“", x - u * 2, H * (portrait ? 0.14 : 0.08));
  ctx.globalAlpha = 1;
  // typewriter
  const chars = s.headline.length;
  const shown = Math.floor(chars * clamp((t - 0.3) / Math.max(0.8, Math.min(2.4, chars * 0.04)), 0, 1));
  const text = s.headline.slice(0, shown);
  const size = fitSize(ctx, s.headline, u * 6.5 * s.textScale, 600, maxW, 4);
  const lay = layoutWords(ctx, text, size, 600, maxW, 1.2);
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.fillStyle = p.text;
  const full = layoutWords(ctx, s.headline, size, 600, maxW, 1.2);
  const top = H * 0.5 - full.height / 2;
  lay.boxes.forEach((b) => ctx.fillText(b.word, x + b.x, top + b.y));
  if (shown < chars && Math.floor(t * 3) % 2 === 0) {
    const last = lay.boxes[lay.boxes.length - 1];
    const cx = last ? x + last.x + last.w + u * 0.4 : x;
    const cy = last ? top + last.y : top;
    ctx.fillStyle = p.accent;
    ctx.fillRect(cx, cy, u * 0.5, size);
  }
  if (s.sub) {
    drawFadeText(ctx, `— ${s.sub}`, { t, start: Math.min(2.6, 0.5 + chars * 0.04), size: u * 3.2 * s.textScale, x, y: top + full.height + u * 4, maxW, align: "left", color: p.muted });
  }
}

function tplOutro({ ctx, s, p, t, W, H, u }: Ctx) {
  const k = easeBack(t / 0.7);
  const r = u * 7 * Math.max(0, k);
  const cy = H * 0.36;
  const g = ctx.createLinearGradient(W / 2 - r, cy - r, W / 2 + r, cy + r);
  g.addColorStop(0, p.orbs[0]);
  g.addColorStop(0.5, p.orbs[1]);
  g.addColorStop(1, p.orbs[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(W / 2, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // pulse ring
  const pr = (t % 1.6) / 1.6;
  ctx.strokeStyle = hexA(p.accent, 0.35 * (1 - pr));
  ctx.lineWidth = u * 0.5;
  ctx.beginPath();
  ctx.arc(W / 2, cy, r * (1 + pr * 0.8), 0, Math.PI * 2);
  ctx.stroke();
  const rr = drawRisingText(ctx, s.headline, {
    t,
    start: 0.35,
    size: u * 8 * s.textScale,
    weight: 700,
    maxW: W * 0.8,
    x: W / 2,
    y: H * 0.6,
    align: "center",
    color: p.text,
    maxLines: 2,
  });
  if (s.sub) {
    const kk = easeOut((t - 0.9) / 0.6);
    if (kk > 0) {
      const size = u * 3 * s.textScale;
      ctx.font = `600 ${size}px ${FONT}`;
      const tw = ctx.measureText(s.sub).width;
      const pw = tw + size * 1.8;
      const ph = size * 2;
      const py = rr.top + rr.height + u * 3;
      ctx.globalAlpha = kk;
      ctx.fillStyle = p.text;
      rrect(ctx, W / 2 - pw / 2, py, pw, ph, ph / 2);
      ctx.fill();
      ctx.fillStyle = p.base;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(s.sub, W / 2, py + ph / 2);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    }
  }
}

const TEMPLATES: Record<Scene["template"], (c: Ctx) => void> = {
  title: tplTitle,
  kinetic: tplKinetic,
  split: tplSplit,
  stat: tplStat,
  list: tplList,
  quote: tplQuote,
  outro: tplOutro,
};

export const TEMPLATE_INFO: { id: Scene["template"]; name: string; hint: string }[] = [
  { id: "title", name: "Title", hint: "Big headline, words rise in" },
  { id: "kinetic", name: "Kinetic", hint: "One word at a time" },
  { id: "split", name: "Split", hint: "Gradient panel and text" },
  { id: "stat", name: "Stat", hint: "Number counts up" },
  { id: "list", name: "List", hint: "Points from the subline" },
  { id: "quote", name: "Quote", hint: "Typewriter quote" },
  { id: "outro", name: "Outro", hint: "Logo mark and call to action" },
];

export function renderScene(
  ctx: CanvasRenderingContext2D,
  project: Pick<Project, "palette" | "aspect">,
  scene: Scene,
  local: number,
  absT: number,
  W: number,
  H: number,
  index = 0,
) {
  const p = getPalette(scene.palette ?? project.palette);
  const u = Math.min(W, H) / 100;
  ctx.save();
  drawBackground(ctx, p, absT, W, H, index * 0.7);
  TEMPLATES[scene.template]?.({ ctx, s: scene, p, t: local, d: scene.duration, W, H, u, portrait: H > W * 1.1 });
  ctx.restore();
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  project: Pick<Project, "palette" | "aspect" | "scenes">,
  t: number,
  W: number,
  H: number,
) {
  ctx.clearRect(0, 0, W, H);
  if (!project.scenes.length) {
    const p = getPalette(project.palette);
    drawBackground(ctx, p, t, W, H);
    return;
  }
  const { index, local } = sceneAt(project, t);
  const scene = project.scenes[index];
  const inTrans = index > 0 && scene.transition !== "none" && local < TRANSITION_TIME;
  if (!inTrans) {
    renderScene(ctx, project, scene, local, t, W, H, index);
    return;
  }
  const prev = project.scenes[index - 1];
  renderScene(ctx, project, prev, prev.duration + local, t, W, H, index - 1);
  const k = easeInOut(local / TRANSITION_TIME);
  ctx.save();
  if (scene.transition === "fade") {
    ctx.globalAlpha = k;
  } else if (scene.transition === "slide") {
    ctx.translate((1 - k) * W, 0);
  } else if (scene.transition === "zoom") {
    ctx.globalAlpha = k;
    const sc = 1.15 - 0.15 * k;
    ctx.translate(W / 2, H / 2);
    ctx.scale(sc, sc);
    ctx.translate(-W / 2, -H / 2);
  }
  renderScene(ctx, project, scene, local, t, W, H, index);
  ctx.restore();
}
