import { NavLink, Outlet, Link } from "react-router";
import { FolderOpen, Home, LayoutTemplate, Plus, Settings, Zap } from "lucide-react";
import { openNewProject } from "./NewProject";
import { Orb } from "./ui";
import { cx } from "../lib/util";

const NAV = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/projects", label: "Projects", icon: FolderOpen },
  { to: "/quick", label: "Quick create", icon: Zap },
  { to: "/templates", label: "Templates", icon: LayoutTemplate },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <Orb size={22} />
      <span className="text-[15px] font-semibold tracking-tight">Creative Studio</span>
    </Link>
  );
}

export function AppShell() {
  return (
    <div className="h-full flex flex-col md:flex-row">
      {/* sidebar on desktop */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-line bg-white">
        <div className="h-16 px-5 flex items-center">
          <Logo />
        </div>
        <div className="px-3">
          <button className="btn btn-primary w-full" onClick={() => openNewProject("prompt")}>
            <Plus className="w-4 h-4" /> New project
          </button>
        </div>
        <nav className="mt-4 px-3 space-y-0.5 flex-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cx(
                  "flex items-center gap-3 h-9 px-3 rounded-xl text-sm transition-colors",
                  isActive ? "bg-soft-2 text-ink font-medium" : "text-muted hover:text-ink hover:bg-soft",
                )
              }
            >
              <n.icon className="w-4 h-4" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 m-3 rounded-2xl bg-soft text-xs text-muted leading-relaxed">
          Projects save in this browser. Export a video or copy a share link to take them anywhere.
        </div>
      </aside>

      {/* top bar on mobile */}
      <header className="md:hidden h-14 px-4 flex items-center justify-between border-b border-line bg-white">
        <Logo />
        <button className="btn btn-primary h-8 px-3" onClick={() => openNewProject("prompt")}>
          <Plus className="w-4 h-4" /> New
        </button>
      </header>
      <nav className="md:hidden flex gap-1 px-3 py-2 border-b border-line bg-white overflow-x-auto">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) => cx("chip shrink-0", isActive && "bg-ink text-white border-ink hover:bg-ink")}
          >
            {n.label}
          </NavLink>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
