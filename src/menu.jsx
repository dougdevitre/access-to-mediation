import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { COURT_HELP, MEDIATOR_TOOLS, PARTY_TOOLS, START, STEPS, WORDS, counterpart, inLanguage, isForMediators, isPage, shownIn, stepOf } from "./places.js";
import { OTHER, TEXT } from "./text.js";

/** A drawing from pages/icons.html, in the color of the words next to it. */
export function Icon({ name }) {
  return <svg className="am-icon" aria-hidden="true" focusable="false"><use href={`#i-${name}`} /></svg>;
}

/** Three lines that turn into an X while the menu is open. */
function MenuIcon() {
  return (
    <svg className="am-icon am-icon-menu" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 6.5h16" /><path d="M4 12h16" /><path d="M4 17.5h16" />
    </svg>
  );
}

/** From this width the menu is always open, beside the page. The same width is in src/site.css. */
const WIDE = "(min-width: 64rem)";

/**
 * The bar at the top and the menu. On a phone the menu opens over the page. On a wide screen it stays
 * open beside it. Quick exit is above both and is never covered.
 *
 * Its links are plain links, such as <a href="#step-3">. src/main.jsx follows them.
 */
export default function Menu({ place, lang }) {
  const [open, setOpen] = useState(false);
  // null: "For mediators" opens by itself while one of those tools is on screen.
  const [fold, setFold] = useState(null);
  const top = useRef(null);
  const button = useRef(null);
  const step = stepOf(place);
  const foldOpen = fold ?? isForMediators(place);
  const text = TEXT[lang];
  const other = OTHER[lang];

  const close = () => {
    setOpen(false);
    button.current.focus();
  };

  useEffect(() => setFold(null), [place]);

  // The bar sticks below the Quick exit row, which grows with the person's text size.
  useLayoutEffect(() => {
    const row = document.querySelector(".at-exit-row");
    const page = document.documentElement.style;
    const measure = () => {
      if (row?.offsetHeight) page.setProperty("--am-exit-height", `${row.offsetHeight}px`);
      if (top.current?.offsetHeight) page.setProperty("--am-bar-height", `${top.current.offsetHeight}px`);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const watcher = new ResizeObserver(measure);
    if (row) watcher.observe(row);
    watcher.observe(top.current);
    return () => watcher.disconnect();
  }, []);

  // While the menu covers the page: keep it right below the bar, and keep the page behind it out of reach.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const follow = () => document.documentElement.style.setProperty("--am-menu-top", `${top.current.getBoundingClientRect().bottom}px`);
    const onKey = (event) => { if (event.key === "Escape") close(); };
    const behind = [...document.querySelectorAll("#app main")];
    const wide = window.matchMedia?.(WIDE);
    const onWide = () => { if (wide.matches) setOpen(false); };
    follow();
    behind.forEach((el) => el.setAttribute("inert", ""));
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    document.addEventListener("keydown", onKey);
    wide?.addEventListener("change", onWide);
    return () => {
      behind.forEach((el) => el.removeAttribute("inert"));
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
      document.removeEventListener("keydown", onKey);
      wide?.removeEventListener("change", onWide);
    };
  }, [open]);

  const item = (listed) => {
    const { id, name, about, icon, number } = shownIn(listed, lang);
    const here = id === place;
    return (
      <li key={id} className={number ? `am-s${number}` : undefined}>
        <a href={`#${id}`} aria-current={here ? "page" : undefined}>
          <span className="am-stop"><Icon name={icon} /></span>
          <span>
            <strong lang={isPage(id) ? undefined : "en"}>{number ? `${number}. ${name}` : name}</strong>
            {about && <span className="am-about">{about}</span>}
            {here && <span className="am-here">{text.youAreHere}</span>}
            {!here && number && step === listed && <span className="am-here">{text.inThisStep}</span>}
          </span>
        </a>
      </li>
    );
  };

  return (
    <>
      <header className="am-top" ref={top}>
        <div className="am-bar">
          <button type="button" ref={button} className="am-menu-button" aria-expanded={open} aria-controls="am-menu" onClick={() => setOpen(!open)}>
            <MenuIcon />{text.menu}
          </button>
          <h1 className="am-brand"><a href={`#${inLanguage(START.id, lang)}`} lang="en">Access to Mediation</a></h1>
          {step && <p className="am-where">{text.stepCount(step.number, STEPS.length)}</p>}
        </div>
        <div className="am-track" aria-hidden="true">
          {STEPS.map((s) => <i key={s.id} className={`am-s${s.number}${!step || s.number <= step.number ? " is-on" : ""}`} />)}
        </div>
      </header>

      {open && <div className="am-shade" onClick={close} />}
      {/* Pressing a link closes the menu, and src/main.jsx puts focus on the new page. */}
      <nav id="am-menu" className={open ? "am-menu is-open" : "am-menu"} aria-label={text.menu} onClick={(event) => { if (event.target.closest("a")) setOpen(false); }}>
        <p className="am-lang"><a href={`#${counterpart(place, other.lang)}`} lang={other.lang} hrefLang={other.lang}><Icon name="globe" />{other.name}</a></p>
        <h2>{text.steps}</h2>
        <ul>{item(START)}</ul>
        <ol className="am-steps">{STEPS.map(item)}</ol>
        <ul>{[COURT_HELP, WORDS].map(item)}</ul>
        <h2>{text.tools}</h2>
        <ul>{PARTY_TOOLS.map(item)}</ul>
        <h2>
          <button type="button" className="am-fold" aria-expanded={foldOpen} aria-controls="am-mediators" onClick={() => setFold(!foldOpen)}>
            {text.forMediators} <Icon name="down" />
          </button>
        </h2>
        <ul id="am-mediators" hidden={!foldOpen}>{MEDIATOR_TOOLS.map(item)}</ul>
      </nav>
    </>
  );
}
