import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Menu, { Icon } from "./menu.jsx";
import { ABOUT_SAFETY, backName, isPage, stepOf } from "./places.js";
import "../app/print-styles.css";

// Every app/*.jsx default export is a standalone tool. They are all loaded with the page, in one
// file. If each tool loaded its own file when opened, the website's host could see in its visit
// records which tool a person opened, such as the Domestic Abuse Risk Assessment.
// tests/one-file.test.js fails if the build splits them again. See PRIVACY.md.
const modules = import.meta.glob("../app/*.jsx", { eager: true, import: "default" });
const TOOLS = Object.fromEntries(Object.entries(modules).map(([path, Tool]) => [path.split("/").pop().replace(/\.jsx$/, ""), Tool]));

// The pages are plain HTML that is already in index.html, so they can be read with JavaScript off.
const pagesBox = document.getElementById("pages");

/** The place an address points to: a tool, a page, or one part of a page, such as "#court-ordered". */
function placeAt(hash) {
  const id = hash.slice(1);
  if (Object.hasOwn(TOOLS, id)) return { id };
  const part = id ? document.getElementById(id) : null;
  const page = part && pagesBox?.contains(part) ? part.closest("[data-page]") : null;
  if (!page) return null;
  return page === part ? { id } : { id: page.id, part };
}

const linksIn = (box) => [...box.querySelectorAll('a[href^="#"]')];

function Site() {
  // id: the place on screen. from: the link that was followed to get here, for the Back button.
  // focus: what takes focus next, or null to leave focus alone. A link by its number, a part of the page, or its title.
  const [visit, setVisit] = useState(() => ({ id: placeAt(window.location.hash)?.id ?? "start", from: null, focus: null }));
  const toolBox = useRef(null);
  const now = useRef(visit);
  now.current = visit;
  const { id, from } = visit;
  const Tool = TOOLS[id];

  const boxOf = (place) => (isPage(place) ? document.getElementById(place) : toolBox.current);

  const go = (next) => {
    setVisit(next);
    // Only the tool's name or the step's number goes in the address; never anything a person types.
    // Replace, never push. Quick exit replaces only the current entry in the browser's history,
    // so one more entry would let the Back button return to this site after a person has left.
    window.history.replaceState(null, "", `#${next.id}`);
  };

  // The menu, the pages and the tools all use plain links, such as <a href="#step-3">. Left alone, the browser
  // would add each one to its history. A click that asks for a new tab or window is left to the browser.
  useEffect(() => {
    const app = document.getElementById("app");
    const followLink = (event) => {
      const link = event.target.closest('a[href^="#"]');
      const next = link && placeAt(link.hash);
      if (!next || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const here = now.current.id;
      const box = boxOf(here);
      // Offer a way back from a side trip. "Next", "All steps" and the menu are not side trips.
      const sideTrip = box.contains(link) && !link.closest(".am-next") && here !== "start" && next.id !== here;
      // A link to another part of the same page keeps the way back that is already there.
      const stay = box.contains(link) && next.id === here ? now.current.from : null;
      go({ id: next.id, from: sideTrip ? { id: here, link: linksIn(box).indexOf(link) } : stay, focus: { part: next.part } });
    };
    app.addEventListener("click", followLink);
    return () => app.removeEventListener("click", followLink);
  }, []);

  // "Print this page" on the pages. Only the page on screen is printed.
  useEffect(() => {
    const print = (event) => { if (event.target.closest("[data-print]")) window.print(); };
    pagesBox?.addEventListener("click", print);
    return () => pagesBox?.removeEventListener("click", print);
  }, []);

  // Someone typed or pasted another address while the page was open.
  useEffect(() => {
    const onHashChange = () => {
      const next = placeAt(window.location.hash);
      if (next) setVisit({ id: next.id, from: null, focus: null });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // The pages are outside React. Show the one that is open and put the others away.
  useLayoutEffect(() => {
    if (!pagesBox) return;
    pagesBox.hidden = !isPage(id);
    for (const page of pagesBox.querySelectorAll("[data-page]")) page.hidden = page.id !== id;
  }, [id]);

  // Never ask for support beside a question about abuse, danger or a protection order.
  useLayoutEffect(() => {
    const support = document.querySelector("[data-support]");
    if (support) support.hidden = ABOUT_SAFETY.includes(id);
  }, [id]);

  // The link or button that was pressed is gone, so put focus somewhere useful: on the title of the new
  // place, on the part that was asked for, or on the way back, on the link that was followed.
  useEffect(() => {
    if (!visit.focus) return;
    const box = boxOf(visit.id);
    const link = linksIn(box)[visit.focus.link];
    if (link) {
      link.focus();
      return;
    }
    const title = visit.focus.part ?? box.querySelector("h2");
    title.tabIndex = -1;
    title.classList.add("at-focus-target");
    title.focus({ preventScroll: true });
    if (visit.focus.part) title.scrollIntoView?.();
    else window.scrollTo(0, 0);
  }, [visit]);

  // From a tool that was opened from the menu, "Back" goes to the step where that tool helps.
  const step = stepOf(id);
  const back = from ?? (step && step.id !== id ? { id: step.id } : null);

  return (
    <>
      <Menu place={id} />
      {back && (
        <p className={Tool ? "am-back" : "am-back is-page"}>
          <button type="button" onClick={() => go({ id: back.id, from: null, focus: { link: back.link } })}>
            <Icon name="back" />Back to {backName(back.id)}
          </button>
        </p>
      )}
      <main ref={toolBox} className="am-tool" hidden={!Tool}>
        {Tool && <Tool key={id} />}
      </main>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Site />
  </StrictMode>,
);
