import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "../app/print-styles.css";

// Every app/*.jsx default export is a standalone tool. They are all loaded with the page, in one
// file. If each tool loaded its own file when opened, the website's host could see in its visit
// records which tool a person opened, such as the Domestic Abuse Risk Assessment.
// tests/one-file.test.js fails if the build splits them again. See PRIVACY.md.
const modules = import.meta.glob("../app/*.jsx", { eager: true, import: "default" });

const TOOLS = Object.keys(modules)
  .map((path) => {
    const id = path.split("/").pop().replace(/\.jsx$/, "");
    const name = id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return { id, name, path };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

function initialToolId() {
  const fromHash = window.location.hash.slice(1);
  return TOOLS.some((t) => t.id === fromHash) ? fromHash : "mediator-dashboard";
}

function Gallery() {
  const [toolId, setToolId] = useState(initialToolId);
  const tool = TOOLS.find((t) => t.id === toolId) ?? TOOLS[0];
  const Tool = modules[tool.path];

  const choose = (id) => {
    setToolId(id);
    // Only the tool's name goes in the URL; never anything a user types.
    window.history.replaceState(null, "", `#${id}`);
  };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif" }}>
      <header style={{ padding: "10px 16px", borderBottom: "1px solid #e2e8f0", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: "inherit", color: "#1e3a5f" }}>Access to Mediation</h1>
        <label htmlFor="tool-picker" style={{ fontSize: 13, color: "#475569" }}>Tool</label>
        <select id="tool-picker" value={tool.id} onChange={(e) => choose(e.target.value)} style={{ padding: 6, borderRadius: 6 }}>
          {TOOLS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </header>
      <main>
        <Tool key={tool.id} />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
);
