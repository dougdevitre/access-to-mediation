import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Menu, { Icon } from "./menu.jsx";
import { counterpart, inLanguage, isPage, languageOf, placeById, stepOf } from "./places.js";
import { TEXT } from "./text.js";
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

/** What the Back button says. */
const backWords = (id, lang) => {
  const { name, number } = placeById(id);
  return number ? TEXT[lang].backToStep(number, name) : TEXT[lang].backTo(name);
};

function Site() {
  // id: the place on screen. lang: the language of the page and of the menu, "en" or "es".
  // from: the link that was followed to get here, for the Back button.
  // focus: what takes focus next, or null to leave focus alone. A link by its number, a part of the page, or its title.
  const [visit, setVisit] = useState(() => {
    const id = placeAt(window.location.hash)?.id ?? "start";
    return { id, lang: languageOf(id), from: null, focus: null };
  });
  const toolBox = useRef(null);
  const now = useRef(visit);
  now.current = visit;
  const { id, lang, from } = visit;
  const Tool = TOOLS[id];

  const boxOf = (place) => (isPage(place) ? document.getElementById(place) : toolBox.current);

  // A page brings its own language. The tools are in English only, so a tool leaves the menu in the language it was in.
  const show = (next) => setVisit((last) => ({ ...next, lang: isPage(next.id) ? languageOf(next.id) : last.lang }));

  const go = (next) => {
    show(next);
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
      const here = now.current;
      const box = boxOf(here.id);
      // A tool links to the English pages. Take a person who reads in Spanish to the Spanish ones.
      const next = link && placeAt(box.contains(link) && !isPage(here.id) ? `#${inLanguage(link.hash.slice(1), here.lang)}` : link.hash);
      if (!next || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      let back = null;
      if (link.hreflang) {
        // "Español" or "English": the same page in the other language. Keep the way back, in that language.
        if (isPage(here.id) && here.from) back = { ...here.from, id: inLanguage(here.from.id, link.hreflang) };
      } else if (box.contains(link)) {
        // A link to another part of the same page keeps the way back that is already there.
        if (next.id === here.id) back = here.from;
        // Offer a way back from a side trip. "Next", "All steps" and the start page's links are not side trips.
        else if (!link.closest(".am-next") && inLanguage(here.id, "en") !== "start") back = { id: here.id, link: linksIn(box).indexOf(link) };
      }
      go({ id: next.id, from: back, focus: { part: next.part } });
    };
    app.addEventListener("click", followLink);
    return () => app.removeEventListener("click", followLink);
  }, []);

  // The safety question is asked in both languages. The answer a person presses says which one they read.
  // This runs before safety/safety.js acts on the same press, so the help it opens is in that language.
  useEffect(() => {
    const panel = document.querySelector("[data-safety-panel]");
    const chooseLanguage = (event) => {
      const answer = event.target.closest("[data-gate-yes], [data-gate-no]");
      if (!answer) return;
      const chosen = answer.closest("[lang]").lang;
      document.documentElement.classList.add("am-chosen");
      document.documentElement.lang = chosen;
      const here = now.current;
      if (chosen !== here.lang) go({ id: counterpart(here.id, chosen), from: null, focus: null });
    };
    panel?.addEventListener("click", chooseLanguage, true);
    return () => panel?.removeEventListener("click", chooseLanguage, true);
  }, []);

  // Screen readers go by the language of the page, and so does the safety bar.
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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
      if (next) show({ id: next.id, from: null, focus: null });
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
  const back = from ?? (Tool && stepOf(id) ? { id: counterpart(id, lang) } : null);
  const { toolNote } = TEXT[lang];

  return (
    <>
      <Menu place={id} lang={lang} />
      {back && (
        <p className={Tool ? "am-back" : "am-back is-page"}>
          <button type="button" onClick={() => go({ id: back.id, from: null, focus: { link: back.link } })}>
            <Icon name="back" />{backWords(back.id, lang)}
          </button>
        </p>
      )}
      {Tool && toolNote && <p className="am-tool-note">{toolNote}</p>}
      <main ref={toolBox} className="am-tool" lang="en" hidden={!Tool}>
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
