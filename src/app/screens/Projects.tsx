import { useMemo, useState } from "react";
import { LayoutGrid, List, Plus, Search } from "lucide-react";
import { useStore } from "../lib/store";
import { ProjectCard, ProjectRow } from "../components/ProjectCard";
import { openNewProject } from "../components/NewProject";
import { Empty, Segmented } from "../components/ui";

type Filter = "all" | "favorites" | "16:9" | "9:16" | "1:1";
type Sort = "recent" | "name" | "created";

export function Projects() {
  const projects = useStore((s) => s.projects);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<"grid" | "list">("grid");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return projects
      .filter((p) => (filter === "all" ? true : filter === "favorites" ? p.favorite : p.aspect === filter))
      .filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.scenes.some((s) => s.headline.toLowerCase().includes(needle)))
      .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "created" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [projects, q, filter, sort]);

  return (
    <div className="max-w-6xl mx-auto px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-muted mt-1">{projects.length} in this browser</p>
        </div>
        <button className="btn btn-primary" onClick={() => openNewProject("prompt")}>
          <Plus className="w-4 h-4" /> New project
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-56 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input className="input pl-9 rounded-full" placeholder="Search projects and scenes" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "favorites", label: "Favorites" },
            { value: "16:9", label: "16:9" },
            { value: "9:16", label: "9:16" },
            { value: "1:1", label: "1:1" },
          ]}
        />
        <div className="flex-1" />
        <select className="input w-auto h-8 rounded-full text-xs pr-8" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="recent">Last edited</option>
          <option value="created">Newest</option>
          <option value="name">Name</option>
        </select>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "grid", label: <LayoutGrid className="w-3.5 h-3.5" /> },
            { value: "list", label: <List className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <Empty
          title={projects.length ? "Nothing matches" : "No projects yet"}
          body={projects.length ? "Try another search or filter." : "Create one from a prompt or a script."}
          action={
            projects.length ? (
              <button
                className="btn btn-outline"
                onClick={() => {
                  setQ("");
                  setFilter("all");
                }}
              >
                Clear filters
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => openNewProject("prompt")}>
                New project
              </button>
            )
          }
        />
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <div className="card divide-y divide-line overflow-hidden">
          {shown.map((p) => (
            <ProjectRow key={p.id} p={p} />
          ))}
        </div>
      )}
    </div>
  );
}
