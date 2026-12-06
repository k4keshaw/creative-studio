import type { Project } from "./types";

type Shared = Pick<Project, "name" | "aspect" | "palette" | "music" | "scenes">;

function toB64Url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(str: string): Uint8Array {
  const b = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Encode a project into a URL-safe string. Everything lives in the link's #hash, so nothing is uploaded. */
export async function encodeProject(p: Project): Promise<string> {
  const data: Shared = { name: p.name, aspect: p.aspect, palette: p.palette, music: p.music, scenes: p.scenes };
  const raw = new TextEncoder().encode(JSON.stringify(data));
  if (typeof CompressionStream !== "undefined") {
    return "z" + toB64Url(await pipe(raw, new CompressionStream("deflate-raw")));
  }
  return "j" + toB64Url(raw);
}

export async function decodeProject(code: string): Promise<Shared> {
  const kind = code[0];
  let bytes = fromB64Url(code.slice(1));
  if (kind === "z") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  const data = JSON.parse(new TextDecoder().decode(bytes)) as Shared;
  if (!Array.isArray(data.scenes)) throw new Error("Invalid link");
  return data;
}

export async function shareUrl(p: Project): Promise<string> {
  return `${location.origin}/share#${await encodeProject(p)}`;
}
