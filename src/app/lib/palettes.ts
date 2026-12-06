export interface Palette {
  id: string;
  name: string;
  /** Base background colour. */
  base: string;
  /** Three soft orb colours that drift across the frame. */
  orbs: [string, string, string];
  text: string;
  muted: string;
  accent: string;
}

export const PALETTES: Palette[] = [
  {
    id: "aurora",
    name: "Aurora",
    base: "#f6f7fb",
    orbs: ["#7aa7ff", "#c79bff", "#ffb38a"],
    text: "#0b0b0f",
    muted: "#4b4f5c",
    accent: "#3d5bff",
  },
  {
    id: "sunset",
    name: "Sunset",
    base: "#fff7f2",
    orbs: ["#ff9a76", "#ffcf6e", "#ff7eb6"],
    text: "#1a0f0a",
    muted: "#6a4a3d",
    accent: "#ff5a2a",
  },
  {
    id: "mint",
    name: "Mint",
    base: "#f3fbf8",
    orbs: ["#5fe0b7", "#7cc8ff", "#d6f58a"],
    text: "#07140f",
    muted: "#3f5a50",
    accent: "#0aa37a",
  },
  {
    id: "candy",
    name: "Candy",
    base: "#fdf5fb",
    orbs: ["#ff9ad5", "#b9a6ff", "#ffd1a8"],
    text: "#170a14",
    muted: "#5e4458",
    accent: "#e0329a",
  },
  {
    id: "mono",
    name: "Mono",
    base: "#f4f4f4",
    orbs: ["#d4d4d4", "#bdbdbd", "#e8e8e8"],
    text: "#0a0a0a",
    muted: "#555555",
    accent: "#0a0a0a",
  },
  {
    id: "midnight",
    name: "Midnight",
    base: "#0b0d17",
    orbs: ["#3b4cff", "#9b3bff", "#00c2ff"],
    text: "#ffffff",
    muted: "#a9b0c8",
    accent: "#7cc8ff",
  },
];

export function getPalette(id: string | undefined): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

/** CSS gradient used for swatches and cards in the UI. */
export function paletteCss(p: Palette): string {
  return `radial-gradient(circle at 20% 25%, ${p.orbs[0]} 0%, transparent 55%),
    radial-gradient(circle at 80% 30%, ${p.orbs[1]} 0%, transparent 55%),
    radial-gradient(circle at 50% 90%, ${p.orbs[2]} 0%, transparent 60%), ${p.base}`;
}
