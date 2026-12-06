export type Aspect = "16:9" | "9:16" | "1:1";

export type TemplateId =
  | "title"
  | "kinetic"
  | "split"
  | "stat"
  | "list"
  | "quote"
  | "outro";

export type Transition = "fade" | "slide" | "zoom" | "none";

export type Music = "none" | "ambient" | "pulse";

export interface Scene {
  id: string;
  /** Script / narration line for this scene. */
  script: string;
  headline: string;
  sub: string;
  template: TemplateId;
  /** Seconds. */
  duration: number;
  transition: Transition;
  /** Optional palette override; falls back to the project palette. */
  palette?: string;
  /** Text scale multiplier, 0.6 to 1.6. */
  textScale: number;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  favorite: boolean;
  aspect: Aspect;
  palette: string;
  music: Music;
  voice: string;
  scenes: Scene[];
}

export interface ExportRecord {
  id: string;
  projectId: string;
  name: string;
  format: string;
  resolution: string;
  size: number;
  at: number;
}

export interface Settings {
  displayName: string;
  defaultAspect: Aspect;
  defaultPalette: string;
  reduceMotion: boolean;
}
