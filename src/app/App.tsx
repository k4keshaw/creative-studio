import { useEffect } from "react";
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration, useRouteError } from "react-router";
import { Toaster } from "sonner";
import { AppShell } from "./components/AppShell";
import { NewProjectDialog } from "./components/NewProject";
import { Home } from "./screens/Home";
import { Projects } from "./screens/Projects";
import { Templates } from "./screens/Templates";
import { QuickCreate } from "./screens/QuickCreate";
import { SettingsScreen } from "./screens/Settings";
import { ProjectLayout } from "./screens/ProjectLayout";
import { ScriptScreen } from "./screens/ScriptScreen";
import { EditorScreen } from "./screens/EditorScreen";
import { ExportScreen } from "./screens/ExportScreen";
import { ShareView } from "./screens/ShareView";
import { NotFound } from "./screens/NotFound";
import { useStore } from "./lib/store";

function Root() {
  const reduce = useStore((s) => s.settings.reduceMotion);
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduce);
  }, [reduce]);
  return (
    <>
      <Outlet />
      <NewProjectDialog />
      <ScrollRestoration />
    </>
  );
}

function Crash() {
  const err = useRouteError() as Error | undefined;
  return (
    <div className="min-h-full flex items-center justify-center p-6">
      <div className="card p-8 max-w-md text-center">
        <h1 className="font-semibold">Something broke</h1>
        <p className="text-sm text-muted mt-1">{err?.message ?? "An unexpected error happened."} Your projects are saved.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button className="btn btn-outline" onClick={() => location.reload()}>
            Reload
          </button>
          <a className="btn btn-primary" href="/">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    Component: Root,
    errorElement: <Crash />,
    children: [
      {
        path: "/",
        Component: AppShell,
        children: [
          { index: true, Component: Home },
          { path: "projects", Component: Projects },
          { path: "quick", Component: QuickCreate },
          { path: "templates", Component: Templates },
          { path: "settings", Component: SettingsScreen },
        ],
      },
      {
        path: "/project/:projectId",
        Component: ProjectLayout,
        children: [
          { index: true, Component: EditorScreen },
          { path: "script", Component: ScriptScreen },
          { path: "editor", Component: EditorScreen },
          { path: "export", Component: ExportScreen },
        ],
      },
      { path: "/share", Component: ShareView },
      { path: "*", Component: NotFound },
    ],
  },
]);

export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      <Toaster position="top-center" toastOptions={{ className: "!rounded-2xl !border-line !shadow-xl !shadow-black/5" }} />
    </>
  );
}
