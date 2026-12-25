import { StrictMode, useEffect, useRef, useState } from "react";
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

/** The tool named in the page address, such as "#session-timer", if there is one. */
function toolInHash(hash = window.location.hash) {
  return TOOLS.find((t) => `#${t.id}` === hash);
}

function Gallery() {
  const [toolId, setToolId] = useState(() => toolInHash()?.id ?? "mediator-dashboard");
  // Set while a tool that was opened by a link is on screen: the tool the link was in, and which link.
  const [cameFrom, setCameFrom] = useState(null);
  const main = useRef(null);
  // After a link or the Back button, what takes focus next: a link by its number, or "title".
  const focusNext = useRef(null);
  const tool = TOOLS.find((t) => t.id === toolId) ?? TOOLS[0];
  const Tool = modules[tool.path];

  const links = () => [...main.current.querySelectorAll('a[href^="#"]')];

  const choose = (id, from = null) => {
    setToolId(id);
    setCameFrom(from);
    // Only the tool's name goes in the URL; never anything a user types.
    // Replace, never push. Quick exit replaces only the current entry in the browser's history,
    // so one more entry would let the Back button return to these tools after a person has left.
    window.history.replaceState(null, "", `#${id}`);
  };

  // A tool links to another tool with <a href="#tool-id">. Left alone, the browser would add that
  // to its history. A click that asks for a new tab or window is left to the browser.
  const followLink = (event) => {
    const link = event.target.closest('a[href^="#"]');
    const next = link && toolInHash(link.hash);
    if (!next || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    focusNext.current = "title";
    choose(next.id, { id: tool.id, name: tool.name, link: links().indexOf(link) });
  };

  const goBack = () => {
    focusNext.current = cameFrom.link;
    choose(cameFrom.id);
  };

  // The link or button that was pressed is gone, so put focus somewhere useful: on the new tool's
  // title, or on the way back, on the link that was followed.
  useEffect(() => {
    const target = focusNext.current;
    if (target === null) return;
    focusNext.current = null;
    const link = links()[target];
    if (link) {
      link.focus();
      return;
    }
    const title = main.current.querySelector("h2");
    title.tabIndex = -1;
    title.classList.add("at-focus-target");
    title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [toolId]);

  // Someone typed or pasted another tool's address while the page was open.
  useEffect(() => {
    const onHashChange = () => {
      const next = toolInHash();
      if (!next) return;
      setToolId(next.id);
      setCameFrom(null);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div style={{ fontFamily: "system-ui, sans-serif" }}>
      <header style={{ padding: "10px 16px", borderBottom: "1px solid #e2e8f0", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: "inherit", color: "#1e3a5f" }}>Access to Mediation</h1>
        <label htmlFor="tool-picker" style={{ fontSize: 13, color: "#475569" }}>Tool</label>
        <select id="tool-picker" value={tool.id} onChange={(e) => choose(e.target.value)} style={{ padding: 6, borderRadius: 6 }}>
          {TOOLS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        {cameFrom && (
          <button type="button" onClick={goBack} style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", color: "#1e3a5f", fontSize: 13, cursor: "pointer" }}>
            Back to {cameFrom.name}
          </button>
        )}
      </header>
      <main ref={main} onClick={followLink}>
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
