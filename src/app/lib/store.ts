import { useSyncExternalStore } from "react";
import type { ExportRecord, Project, Settings } from "./types";
import { generateProject, makeScene } from "./generate";
import { uid } from "./util";

interface State {
  projects: Project[];
  exports: ExportRecord[];
  settings: Settings;
}

const KEY = "creative-studio.v1";

const DEFAULT_SETTINGS: Settings = {
  displayName: "",
  defaultAspect: "16:9",
  defaultPalette: "auto",
  reduceMotion: false,
};

function seedProjects(): Project[] {
  const now = Date.now();
  const mk = (prompt: string, ago: number, extra: Partial<Project> = {}): Project => ({
    ...generateProject(prompt, { aspect: "16:9" }),
    id: uid("p_"),
    createdAt: now - ago,
    updatedAt: now - ago,
    favorite: false,
    ...extra,
  });
  const launch = mk("Meet Notewise: voice notes that become tasks. Talk. It listens. Speak for ten seconds and get a clean to-do list. 3x faster than typing. “I stopped losing ideas on my walks.” — Early tester. Try Notewise free today.", 1000 * 60 * 40, {
    name: "Notewise launch",
    palette: "aurora",
  });
  const results = mk("Q3 at a glance. Revenue up 42%. Two new markets: Singapore, Dubai. 12 new teammates. Thank you for building this with us.", 1000 * 60 * 60 * 26, {
    name: "Q3 update",
    palette: "mint",
  });
  const coffee = mk("Small batch. Big flavour. Roasted every Monday in Bengaluru. Single origin: Chikmagalur, Coorg, Araku. “The best cup on my street.” — A regular. Order fresh at the roastery.", 1000 * 60 * 60 * 24 * 3, {
    name: "Roastery story",
    palette: "sunset",
    aspect: "9:16",
  });
  return [launch, results, coffee];
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      return { projects: s.projects ?? [], exports: s.exports ?? [], settings: { ...DEFAULT_SETTINGS, ...s.settings } };
    }
  } catch {
    /* fall through to a fresh state */
  }
  return { projects: seedProjects(), exports: [], settings: DEFAULT_SETTINGS };
}

let state: State = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked; keep working in memory */
  }
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  persist();
  listeners.forEach((l) => l());
}

window.addEventListener("storage", (e) => {
  if (e.key === KEY) {
    state = load();
    listeners.forEach((l) => l());
  }
});

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
  );
}

export function getState() {
  return state;
}

export const actions = {
  createProject(data: Omit<Project, "id" | "createdAt" | "updatedAt" | "favorite">): Project {
    const p: Project = { ...data, id: uid("p_"), createdAt: Date.now(), updatedAt: Date.now(), favorite: false };
    set({ projects: [p, ...state.projects] });
    return p;
  },
  createBlank(aspect = state.settings.defaultAspect): Project {
    return actions.createProject({
      name: "Untitled project",
      aspect,
      palette: state.settings.defaultPalette === "auto" ? "aurora" : state.settings.defaultPalette,
      music: "none",
      voice: "",
      scenes: [makeScene({ headline: "Your headline here", sub: "Add a line that supports it", template: "title", transition: "none" })],
    });
  },
  importProject(data: Project): Project {
    const p: Project = { ...data, id: uid("p_"), createdAt: Date.now(), updatedAt: Date.now(), favorite: false };
    p.scenes = p.scenes.map((s) => ({ ...s, id: uid("s_") }));
    set({ projects: [p, ...state.projects] });
    return p;
  },
  updateProject(id: string, patch: Partial<Project> | ((p: Project) => Partial<Project>)) {
    set({
      projects: state.projects.map((p) =>
        p.id === id ? { ...p, ...(typeof patch === "function" ? patch(p) : patch), updatedAt: Date.now() } : p,
      ),
    });
  },
  deleteProject(id: string) {
    set({ projects: state.projects.filter((p) => p.id !== id), exports: state.exports.filter((e) => e.projectId !== id) });
  },
  restoreProject(p: Project) {
    set({ projects: [p, ...state.projects.filter((x) => x.id !== p.id)] });
  },
  duplicateProject(id: string): Project | undefined {
    const src = state.projects.find((p) => p.id === id);
    if (!src) return;
    const copy: Project = {
      ...structuredClone(src),
      id: uid("p_"),
      name: `${src.name} copy`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      favorite: false,
    };
    copy.scenes = copy.scenes.map((s) => ({ ...s, id: uid("s_") }));
    set({ projects: [copy, ...state.projects] });
    return copy;
  },
  toggleFavorite(id: string) {
    set({ projects: state.projects.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p)) });
  },
  addExport(rec: Omit<ExportRecord, "id" | "at">) {
    set({ exports: [{ ...rec, id: uid("e_"), at: Date.now() }, ...state.exports].slice(0, 50) });
  },
  updateSettings(patch: Partial<Settings>) {
    set({ settings: { ...state.settings, ...patch } });
  },
  resetAll() {
    set({ projects: seedProjects(), exports: [], settings: DEFAULT_SETTINGS });
  },
};
