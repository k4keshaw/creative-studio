import type { Aspect, Project, Scene, TemplateId, Transition } from "./types";
import { PALETTES } from "./palettes";
import { hash, rng, uid } from "./util";

const FILLER = new Set([
  "a", "an", "the", "make", "create", "me", "please", "video", "motion", "graphics", "graphic",
  "for", "about", "of", "with", "short", "clip", "animation", "animated", "explainer", "promo",
  "i", "want", "need", "some", "my", "our", "to", "on", "that", "and",
]);

const PALETTE_HINTS: [RegExp, string][] = [
  [/\b(night|dark|game|gaming|music|club|space|crypto|cyber|neon)\b/i, "midnight"],
  [/\b(coffee|food|summer|sun|travel|warm|restaurant|bakery|fitness|sport)\b/i, "sunset"],
  [/\b(health|eco|green|finance|bank|money|plant|nature|wellness|saas)\b/i, "mint"],
  [/\b(fashion|beauty|kids|candy|party|love|wedding|cosmetic|toy)\b/i, "candy"],
  [/\b(minimal|black|white|mono|editorial|architecture|luxury)\b/i, "mono"],
  [/\b(launch|app|tech|ai|product|software|startup|feature|update)\b/i, "aurora"],
];

export function pickPalette(text: string): string {
  for (const [re, id] of PALETTE_HINTS) if (re.test(text)) return id;
  return PALETTES[hash(text) % (PALETTES.length - 1)].id;
}

function titleCase(s: string) {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 2 || /^[A-Z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function topicOf(prompt: string): string {
  let s = (prompt.split(/(?<=[.!?])\s|\n/)[0] ?? prompt).trim();
  const forMatch = s.match(/\bfor\s+(?:an?\s+|the\s+|my\s+|our\s+)?(.+)/i);
  if (forMatch && forMatch[1].split(/\s+/).length >= 1) s = forMatch[1];
  const cut = s.search(/[,;:]|\s(?:that|which|who|with|where|to|in|on|this|next|ends?)\s/i);
  if (cut > 2) s = s.slice(0, cut);
  const words = s
    .replace(/[^\p{L}\p{N}%$&'\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const kept = words.filter((w) => !FILLER.has(w.toLowerCase()));
  return titleCase((kept.length ? kept : words).slice(0, 4).join(" ")) || "Untitled";
}

function durationFor(template: TemplateId, headline: string, sub: string) {
  const words = (headline + " " + sub).split(/\s+/).filter(Boolean).length;
  if (template === "kinetic") return Math.min(6, Math.max(2.2, headline.split(/\s+/).length * 0.5 + 0.6));
  if (template === "quote") return Math.min(7, Math.max(3.5, headline.length * 0.05 + 1.8));
  if (template === "list") return Math.min(7, Math.max(3.5, 1.5 + sub.split(/[,;]/).length * 0.7));
  return Math.min(6, Math.max(2.8, 2.2 + words * 0.16));
}

export function makeScene(partial: Partial<Scene> & { headline: string }): Scene {
  const template = partial.template ?? "title";
  const sub = partial.sub ?? "";
  return {
    id: uid("s_"),
    script: partial.script ?? [partial.headline, sub].filter(Boolean).join(". "),
    headline: partial.headline,
    sub,
    template,
    duration: partial.duration ?? Math.round(durationFor(template, partial.headline, sub) * 10) / 10,
    transition: partial.transition ?? "fade",
    palette: partial.palette,
    textScale: partial.textScale ?? 1,
  };
}

/** Turn one sentence of a script into a scene, picking a template from its shape. */
function sceneFromLine(line: string, i: number, n: number, rand: () => number): Scene {
  const clean = line.trim().replace(/\s+/g, " ");
  const transitions: Transition[] = ["fade", "slide", "zoom", "fade"];
  const transition = transitions[Math.floor(rand() * transitions.length)];
  const quoted = clean.match(/^["“](.+?)["”]\s*[-—,]?\s*(.*)$/);
  if (quoted) return makeScene({ script: clean, headline: quoted[1], sub: quoted[2], template: "quote", transition });
  if (i === n - 1 && n > 2) {
    const [h, s] = splitHeadline(clean, 40);
    return makeScene({ script: clean, headline: h, sub: s || "Learn more", template: "outro", transition });
  }
  if (i === 0) {
    const [h, s] = splitHeadline(clean, 48);
    return makeScene({ script: clean, headline: h, sub: s, template: "title", transition: "none" });
  }
  if (/(^|\s)[$€£₹]?\d[\d.,]*\s?(%|x|k|m|\+)?(?=[\s,.!?]|$)/i.test(clean) && clean.length < 90) {
    const num = clean.match(/(?:^|\s)([$€£₹]?\d[\d.,]*\s?(?:%|x|k|m|\+)?)(?=[\s,.!?]|$)/i)?.[1]?.trim().replace(/[.,]$/, "") ?? clean;
    const rest = clean.replace(num, "").replace(/^[\s,:\-–—]+|[\s.]+$/g, "");
    return makeScene({ script: clean, headline: num, sub: rest, template: "stat", transition });
  }
  const colon = clean.indexOf(":");
  if (colon > 0 && clean.slice(colon + 1).split(",").length >= 2) {
    return makeScene({ script: clean, headline: clean.slice(0, colon), sub: clean.slice(colon + 1), template: "list", transition });
  }
  const words = clean.split(" ").length;
  if (words <= 6) return makeScene({ script: clean, headline: clean.replace(/[.!?]+$/, ""), sub: "", template: "kinetic", transition });
  const [h, s] = splitHeadline(clean, 44);
  return makeScene({ script: clean, headline: h, sub: s, template: rand() > 0.5 ? "split" : "title", transition });
}

export function splitHeadline(text: string, max = 44): [string, string] {
  const t = text.replace(/[.!?]+$/, "");
  if (t.length <= max) return [t, ""];
  const cut = t.slice(0, max).search(/[,;:—–-](?!.*[,;:—–-])/);
  if (cut > 12) return [t.slice(0, cut).trim(), t.slice(cut + 1).trim()];
  const words = t.split(" ");
  let h = "";
  while (words.length && (h + " " + words[0]).trim().length <= max) h = (h + " " + words.shift()).trim();
  return [h, words.join(" ")];
}

export function scenesFromScript(script: string, seed = 1): Scene[] {
  const rand = rng(seed);
  const parts = script
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9"“$€£₹])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
    .slice(0, 24);
  return parts.map((line, i) => sceneFromLine(line, i, parts.length, rand));
}

/** A six-scene draft built around a short topic. */
function scenesFromTopic(topic: string, rand: () => number): Scene[] {
  const t = topic;
  const lower = t.toLowerCase();
  const hooks = [`${t}, in motion`, `Meet the ${t}`, `Introducing ${t}`];
  const kinetic = ["Clear. Bold. Moving.", "Less noise. More story.", "Say more with less"];
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  return [
    makeScene({ headline: pick(hooks), sub: "A short story told in motion", template: "title", transition: "none" }),
    makeScene({ headline: pick(kinetic), template: "kinetic", transition: "zoom" }),
    makeScene({ headline: "Why it matters", sub: `People remember what moves. Give ${lower} one clear idea.`, template: "split", transition: "slide" }),
    makeScene({ headline: "What you get", sub: "One clear message, Bold visuals, Made to share", template: "list", transition: "fade" }),
    makeScene({ headline: "60s", sub: "from first idea to first draft", template: "stat", transition: "zoom" }),
    makeScene({ headline: t, sub: "Learn more", template: "outro", transition: "fade" }),
  ];
}

export function generateProject(
  prompt: string,
  opts: { aspect: Aspect; palette?: string; name?: string } ,
): Omit<Project, "id" | "createdAt" | "updatedAt" | "favorite"> {
  const seed = hash(prompt);
  const rand = rng(seed);
  const sentences = prompt.split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim().length > 2);
  const topic = topicOf(sentences[0] ?? prompt);
  const scenes = sentences.length >= 3 ? scenesFromScript(prompt, seed) : scenesFromTopic(topic, rand);
  return {
    name: opts.name ?? topic,
    aspect: opts.aspect,
    palette: opts.palette ?? pickPalette(prompt),
    music: "ambient",
    voice: "",
    scenes,
  };
}

export const PROMPT_IDEAS = [
  "Launch video for a note-taking app that turns voice into tasks",
  "Coffee brand story for a small roastery in Bengaluru",
  "Quarterly update: revenue up 42%, two new markets, hiring 12 people",
  "Product tips for a fitness tracker, three quick tips",
  "Event teaser for a design meetup this Friday",
];
