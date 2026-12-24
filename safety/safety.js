/**
 * Access To: shared safety parts for a web app.
 *
 * Plain JavaScript with no framework, so any Access To app can use the same
 * file. It is kept identical in access-to-mediation and access-to-services,
 * and is meant to move into the shared app kit unchanged.
 *
 * It does three things, all on the page itself and with no network request:
 *
 * 1. Quick exit. The button, the keyboard link at the top of the page and
 *    three presses of the Shift key all do the same thing: cover the page at
 *    once, delete what the app saved in this browser, and replace the page
 *    with a weather website, so the Back button does not return to it.
 * 2. Danger first. The app stays hidden until the person has answered
 *    "Is anyone in danger right now?".
 * 3. Safety help. A panel with crisis numbers, how Quick exit works and how
 *    to clear browser history. Every part is plain HTML in the page, so it
 *    also shows when JavaScript is off.
 *
 * Limits a person should know (the page says them in plain words): Quick exit
 * cannot erase browser history, and it cannot hide the app from software that
 * watches the device.
 *
 * The Shift shortcut follows the UK government's "Exit this page" component,
 * which was tested with people who have lived through domestic abuse:
 * https://design-system.service.gov.uk/components/exit-this-page/
 */

/** Where Quick exit goes: a weather site with nothing personal on it. */
export const EXIT_URL = "https://www.weather.gov/";

/** Shift must be pressed this many times, alone, within the time window. */
export const SHIFT_PRESSES = 3;
export const SHIFT_WINDOW_MS = 5000;

const STATUS_TEXT = {
  en: {
    2: "Shift pressed. Press 2 more times to leave this site.",
    1: "Shift pressed. Press 1 more time to leave this site.",
    leaving: "Leaving this site.",
    timedOut: "Quick exit timed out.",
  },
  es: {
    2: "Tecla Shift presionada. Presione 2 veces más para salir de este sitio.",
    1: "Tecla Shift presionada. Presione 1 vez más para salir de este sitio.",
    leaving: "Saliendo de este sitio.",
    timedOut: "La salida rápida se canceló por tiempo.",
  },
};

/**
 * Counts clean presses of the Shift key. A press is clean when nothing else
 * happened while Shift was held, so typing a capital letter, pressing
 * Shift+Tab or Shift-clicking never counts. Any other key starts the count
 * again.
 *
 * It holds no timers. The caller passes the time of each event.
 */
export function createShiftCounter({ presses = SHIFT_PRESSES, windowMs = SHIFT_WINDOW_MS } = {}) {
  let count = 0;
  let startedAt = 0;
  let clean = false;

  const reset = () => {
    count = 0;
    startedAt = 0;
    clean = false;
  };

  return {
    /** @returns {number} the count after this key went down */
    down(key, { repeat = false } = {}) {
      if (key === "Shift") {
        if (!repeat) clean = true;
      } else {
        reset();
      }
      return count;
    },
    /**
     * @returns {{ count: number, counted: boolean, fired: boolean }}
     * `counted` is true when this key-up was a clean press of Shift.
     */
    up(key, at) {
      if (key !== "Shift" || !clean) return { count, counted: false, fired: false };
      clean = false;
      if (count > 0 && at - startedAt > windowMs) reset();
      if (count === 0) startedAt = at;
      count += 1;
      if (count >= presses) {
        reset();
        return { count: presses, counted: true, fired: true };
      }
      return { count, counted: true, fired: false };
    },
    /** A click, tap or scroll while Shift is held: this press of Shift will not count. */
    interrupt() {
      clean = false;
    },
    /** True when a started sequence has run out of time. */
    expired(at) {
      return count > 0 && at - startedAt > windowMs;
    },
    reset,
    get count() {
      return count;
    },
  };
}

/** Split a space-separated attribute into its words. */
function words(value) {
  return String(value ?? "").split(/\s+/).filter(Boolean);
}

/**
 * Delete what the app saved in this browser.
 * @param {{ prefixes?: string[], keys?: string[] }} what
 * @param {Array<Storage | null | undefined>} storages
 * @returns {number} how many entries were removed
 */
export function clearSaved({ prefixes = [], keys = [] } = {}, storages = []) {
  if (prefixes.length === 0 && keys.length === 0) return 0;
  let removed = 0;
  for (const storage of storages) {
    if (!storage) continue;
    try {
      const names = [];
      for (let i = 0; i < storage.length; i += 1) names.push(storage.key(i));
      for (const name of names) {
        if (name === null) continue;
        if (keys.includes(name) || prefixes.some((prefix) => name.startsWith(prefix))) {
          storage.removeItem(name);
          removed += 1;
        }
      }
    } catch {
      // Storage is blocked or already gone. There is nothing to delete.
    }
  }
  return removed;
}

function storagesOf(win) {
  const found = [];
  for (const name of ["localStorage", "sessionStorage"]) {
    try {
      found.push(win[name]);
    } catch {
      // Some browsers throw when storage is blocked.
    }
  }
  return found;
}

/**
 * Leave now. Order matters: hide first, then delete, then go.
 * @param {Window} win
 * @param {{ clear?: { prefixes?: string[], keys?: string[] }, announce?: (text: string) => void }} [options]
 */
export function leave(win, { clear, announce } = {}) {
  const doc = win.document;

  // 1. Cover the page at once, in case the next site is slow to load.
  try {
    doc.title = "Loading";
    const cover = doc.createElement("div");
    cover.className = "at-leaving";
    cover.setAttribute("data-leaving", "");
    // Set through the style object, so the cover works even if the stylesheet did not load.
    cover.style.setProperty("position", "fixed");
    cover.style.setProperty("inset", "0");
    cover.style.setProperty("z-index", "2147483647");
    cover.style.setProperty("background-color", "#ffffff");
    doc.body.appendChild(cover);
    doc.documentElement.classList.add("at-is-leaving");
    announce?.("leaving");
  } catch {
    // Keep going: leaving matters more than the cover.
  }

  // 2. Delete what the app saved in this browser.
  clearSaved(clear, storagesOf(win));

  // 3. Tell the app, so it does not stop to ask "leave this page?".
  try {
    win.__accessToLeaving = true;
    win.addEventListener("beforeunload", (event) => event.stopImmediatePropagation(), true);
  } catch {
    // Not every window allows this. The flag above is what the app reads.
  }

  // 4. Replace this page, so the Back button does not return to it.
  win.location.replace(EXIT_URL);
}

/**
 * Wire up the safety bar and the safety panel found in the page.
 * Safe to call when the page has neither: it then does nothing.
 * @returns {{ destroy: () => void }}
 */
export function init(doc = document, win = window) {
  const bar = doc.querySelector("[data-safety-bar]");
  if (!bar) return { destroy() {} };

  const cleanups = [];
  const on = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };

  const clear = {
    prefixes: words(bar.getAttribute("data-clear-prefix")),
    keys: words(bar.getAttribute("data-clear-keys")),
  };
  const status = doc.querySelector("[data-exit-status]");
  const dots = [...doc.querySelectorAll("[data-exit-dots] > *")];
  const dotBox = doc.querySelector("[data-exit-dots]");

  // The app sets the page's language when the person chooses one. English until then.
  const pageLang = () => ((doc.documentElement.lang || "en").toLowerCase().startsWith("es") ? "es" : "en");
  const say = (id) => {
    if (!status) return;
    status.textContent = id === null ? "" : STATUS_TEXT[pageLang()][id];
  };
  const showDots = (count) => {
    dotBox?.classList.toggle("is-active", count > 0);
    dots.forEach((dot, i) => dot.classList.toggle("is-on", i < count));
  };
  const exit = () => leave(win, { clear, announce: say });

  // --- Quick exit: the button and the skip link ---
  for (const link of doc.querySelectorAll("[data-quick-exit]")) {
    on(link, "click", (event) => {
      event.preventDefault();
      exit();
    });
  }

  // --- Quick exit: Shift, three times ---
  const counter = createShiftCounter();
  let timer = null;
  const stopTimer = () => {
    if (timer !== null) win.clearTimeout(timer);
    timer = null;
  };
  on(doc, "keydown", (event) => {
    const before = counter.count;
    counter.down(event.key, { repeat: event.repeat });
    if (before > 0 && counter.count === 0) {
      stopTimer();
      showDots(0);
      say(null);
    }
  }, true);
  on(doc, "keyup", (event) => {
    const { count, counted, fired } = counter.up(event.key, Date.now());
    if (!counted) return;
    if (fired) {
      stopTimer();
      showDots(SHIFT_PRESSES);
      exit();
      return;
    }
    showDots(count);
    say(SHIFT_PRESSES - count);
    if (count === 1) {
      stopTimer();
      timer = win.setTimeout(() => {
        timer = null;
        counter.reset();
        showDots(0);
        say("timedOut");
      }, SHIFT_WINDOW_MS);
    }
  }, true);
  // Shift held while clicking or scrolling is a mouse shortcut, not a press of Shift alone.
  for (const type of ["pointerdown", "wheel"]) {
    on(doc, type, () => counter.interrupt(), { capture: true, passive: true });
  }
  cleanups.push(stopTimer);

  // --- Danger first, and the safety panel ---
  const panel = doc.querySelector("[data-safety-panel]");
  if (panel) {
    const app = doc.querySelector(panel.getAttribute("data-app") || "#root");
    const help = panel.querySelector("[data-help-now]");
    const history = panel.querySelector("[data-clear-history]");
    // Shown only until the app is on screen, for an app that then shows the same thing itself.
    const gateOnly = [...doc.querySelectorAll("[data-gate-only]")];
    // Move keyboard and screen reader focus to a part of the page that is not a control.
    const focusOn = (el, options) => {
      if (!el) return;
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
      el.classList.add("at-focus-target");
      el.focus(options);
    };
    // Where focus goes in a part: its heading. A part written in two languages
    // has one block for each, and focus goes to the block in the page's language.
    const heading = (part) => {
      if (!part) return part;
      const block = `:scope [lang="${pageLang()}"]`;
      return part.querySelector(`${block} h2, ${block} h3`) ?? part.querySelector("h2, h3") ?? part;
    };

    // Hide or show a part. The class backs up the "hidden" attribute, for an app
    // whose own styles set "display" on its root and would otherwise keep it on screen.
    const setHidden = (el, hidden) => {
      if (!el) return;
      el.hidden = hidden;
      el.classList.toggle("at-hidden", hidden);
    };

    // With JavaScript on, show the question first and keep the rest folded away.
    // With JavaScript off, none of this runs and every part stays visible.
    doc.documentElement.classList.add("at-js");
    setHidden(help, true);
    setHidden(history, true);
    let answered = false;
    // How far down the app the person was when they opened the safety help from the bar.
    let scrolledTo = null;
    setHidden(app, true);

    const focusApp = (options) => {
      const focusSelector = panel.getAttribute("data-focus");
      focusOn((focusSelector ? doc.querySelector(focusSelector) : null) ?? app, options);
    };

    const showHelp = () => {
      setHidden(panel, false);
      setHidden(help, false);
      focusOn(heading(help));
    };
    const showHistory = () => {
      setHidden(panel, false);
      setHidden(history, false);
      focusOn(heading(history));
    };
    /** Close the panel and show the app. `opener` is the link in the bar, when that closed it. */
    const goOn = (opener) => {
      answered = true;
      setHidden(panel, true);
      setHidden(help, true);
      setHidden(history, true);
      setHidden(app, false);
      for (const el of gateOnly) setHidden(el, true);
      // The first time, start the app from the top of the page, with the crisis numbers in view.
      // After that, put the person back where they were, so opening the help loses nothing.
      if (opener) opener.focus({ preventScroll: true });
      else focusApp({ preventScroll: true });
      win.scrollTo?.(0, scrolledTo ?? 0);
      scrolledTo = null;
    };

    // Each of these is a link to a part of the page, so it works without
    // JavaScript. Here the jump is done in script instead, so no extra entry is
    // added to the browser's history for the Back button to return to.
    const wire = (selector, action) => {
      for (const el of doc.querySelectorAll(selector)) {
        on(el, "click", (event) => {
          event.preventDefault();
          action(el);
        });
      }
    };
    wire("[data-gate-yes]", () => showHelp());
    wire("[data-gate-no]", () => goOn());
    wire("[data-show-history]", () => showHistory());
    wire("[data-open-safety]", (link) => {
      // The link in the bar opens the panel, and closes it again once the question is answered.
      if (!panel.hidden && answered) {
        goOn(link);
        return;
      }
      if (answered) scrolledTo = win.scrollY ?? 0;
      showHelp();
    });
    // "Skip to main content" is the first stop for the Tab key, as on most websites.
    // It goes to the question or the open safety help, and to the app once that is showing.
    wire("[data-skip-main]", () => {
      if (panel.hidden) focusApp();
      else focusOn(panel.querySelector("h1") ?? panel);
    });

    cleanups.push(() => {
      doc.documentElement.classList.remove("at-js");
      for (const el of [panel, help, history, app, ...gateOnly]) setHidden(el, false);
    });
  }

  return {
    destroy() {
      while (cleanups.length) cleanups.pop()();
    },
  };
}

// Start by itself in a browser page that has the safety bar.
if (typeof document !== "undefined" && typeof window !== "undefined" && document.querySelector?.("[data-safety-bar]")) {
  init(document, window);
}
