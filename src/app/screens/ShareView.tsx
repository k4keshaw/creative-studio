import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Shuffle } from "lucide-react";
import { Player } from "../components/Player";
import { Logo } from "../components/AppShell";
import { Empty } from "../components/ui";
import { decodeProject } from "../lib/share";
import { actions } from "../lib/store";
import type { Project } from "../lib/types";

export function ShareView() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const code = hash.replace(/^#/, "");
    if (!code) {
      setError(true);
      return;
    }
    decodeProject(code)
      .then((d) => setProject({ ...d, voice: "", id: "shared", createdAt: 0, updatedAt: 0, favorite: false }))
      .catch(() => setError(true));
  }, [hash]);

  const remix = () => {
    if (!project) return;
    const p = actions.importProject(project);
    navigate(`/project/${p.id}/editor`);
  };

  return (
    <div className="h-full flex flex-col bg-canvas">
      <header className="h-14 shrink-0 border-b border-line bg-white flex items-center justify-between px-4">
        <Logo />
        {project && (
          <button className="btn btn-primary h-8 px-3" onClick={remix}>
            <Shuffle className="w-3.5 h-3.5" /> Remix
          </button>
        )}
      </header>
      {error ? (
        <div className="max-w-md mx-auto px-5 py-24 w-full">
          <Empty
            title="This link doesn't open"
            body="It may be cut short. Ask for the full link."
            action={
              <Link to="/" className="btn btn-primary">
                Go to Creative Studio
              </Link>
            }
          />
        </div>
      ) : project ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="text-center pt-6">
            <h1 className="text-lg font-semibold tracking-tight">{project.name}</h1>
            <p className="text-xs text-muted">Made with Creative Studio</p>
          </div>
          <div className="flex-1 min-h-0">
            <Player project={project} timeline={false} />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-sm text-muted">Opening…</div>
      )}
    </div>
  );
}
