import { createRoot } from "react-dom/client";
import Reports from "./app/reports/page";
import NewReport from "./app/reports/new/page";
import Report from "./app/reports/[id]/report-workbench";
import { usePage } from "./navigation";

function Workspace() {
  const page = usePage();
  const id = page.get("report");
  if (id) return <Report key={id} reportId={id} />;
  if (page.has("new")) return <NewReport />;
  return <Reports />;
}

createRoot(document.getElementById("app")!).render(<Workspace />);
