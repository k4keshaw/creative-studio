import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Copy, MoreHorizontal, Pencil, Star, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import type { Project } from "../lib/types";
import { actions } from "../lib/store";
import { projectDuration } from "../lib/render";
import { formatTime, timeAgo, cx } from "../lib/util";
import { LiveThumb } from "./Stage";
import { Menu, Modal } from "./ui";

export function useProjectMenu(p: Project) {
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(p.name);
  const items = [
    { label: "Open", icon: <ExternalLink className="w-4 h-4" />, onClick: () => navigate(`/project/${p.id}/editor`) },
    {
      label: "Rename",
      icon: <Pencil className="w-4 h-4" />,
      onClick: () => {
        setName(p.name);
        setRenaming(true);
      },
    },
    {
      label: "Duplicate",
      icon: <Copy className="w-4 h-4" />,
      onClick: () => {
        actions.duplicateProject(p.id);
        toast.success("Project duplicated");
      },
    },
    {
      label: p.favorite ? "Remove from favorites" : "Add to favorites",
      icon: <Star className="w-4 h-4" />,
      onClick: () => actions.toggleFavorite(p.id),
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-4 h-4" />,
      danger: true,
      onClick: () => {
        const backup = structuredClone(p);
        actions.deleteProject(p.id);
        toast(`Deleted “${p.name}”`, { action: { label: "Undo", onClick: () => actions.restoreProject(backup) } });
      },
    },
  ];
  const dialog = (
    <Modal
      open={renaming}
      onClose={() => setRenaming(false)}
      title="Rename project"
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => setRenaming(false)}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (name.trim()) actions.updateProject(p.id, { name: name.trim() });
              setRenaming(false);
            }}
          >
            Save
          </button>
        </>
      }
    >
      <input
        autoFocus
        className="input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && name.trim()) {
            actions.updateProject(p.id, { name: name.trim() });
            setRenaming(false);
          }
        }}
      />
    </Modal>
  );
  return { items, dialog };
}

export function ProjectCard({ p }: { p: Project }) {
  const { items, dialog } = useProjectMenu(p);
  return (
    <>
      <Link to={`/project/${p.id}/editor`} className="group block">
        <div className="card overflow-hidden transition-all group-hover:shadow-lg group-hover:shadow-black/5 group-hover:-translate-y-0.5">
          <div className="relative bg-soft aspect-video flex items-center justify-center overflow-hidden">
            <LiveThumb
              project={p}
              className={cx(p.aspect === "16:9" ? "w-full" : p.aspect === "1:1" ? "h-full aspect-square" : "h-full aspect-[9/16]")}
            />
            {p.favorite && (
              <span className="absolute top-2.5 left-2.5 h-6 w-6 rounded-full bg-white/90 flex items-center justify-center shadow-sm">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              </span>
            )}
            <span className="absolute bottom-2.5 right-2.5 text-[11px] font-medium px-2 h-5 inline-flex items-center rounded-full bg-white/90 text-ink-2 shadow-sm">
              {formatTime(projectDuration(p))}
            </span>
          </div>
          <div className="px-4 py-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold truncate">{p.name}</h3>
              <p className="text-xs text-muted mt-0.5">
                {p.scenes.length} scenes · {p.aspect} · {timeAgo(p.updatedAt)}
              </p>
            </div>
            <Menu
              items={items}
              trigger={
                <button className="btn-icon -mr-1.5 opacity-60 group-hover:opacity-100" aria-label="Project menu">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              }
            />
          </div>
        </div>
      </Link>
      {dialog}
    </>
  );
}

export function ProjectRow({ p }: { p: Project }) {
  const { items, dialog } = useProjectMenu(p);
  return (
    <>
      <Link to={`/project/${p.id}/editor`} className="group flex items-center gap-4 px-4 py-3 hover:bg-soft/70 transition-colors">
        <div className="w-24 shrink-0 rounded-lg overflow-hidden bg-soft aspect-video flex justify-center">
          <LiveThumb project={p} className={p.aspect === "16:9" ? "w-full" : "h-full aspect-square"} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-semibold truncate">{p.name}</h3>
            {p.favorite && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />}
          </div>
          <p className="text-xs text-muted">{p.scenes.length} scenes</p>
        </div>
        <span className="hidden sm:block text-xs text-muted w-14">{p.aspect}</span>
        <span className="hidden sm:block text-xs text-muted w-14">{formatTime(projectDuration(p))}</span>
        <span className="hidden md:block text-xs text-muted w-24">{timeAgo(p.updatedAt)}</span>
        <Menu
          items={items}
          trigger={
            <button className="btn-icon" aria-label="Project menu">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          }
        />
      </Link>
      {dialog}
    </>
  );
}
