import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EXIT_URL, SHIFT_WINDOW_MS, init } from "../safety/safety.js";
import { PAGE_IDS, SPANISH_PAGE_IDS, insertPages } from "../scripts/pages.mjs";

/*
 * These tests load the real index.html, with its pages, into jsdom, a browser-like page, and
 * run the safety script on it: the danger-first question, the safety help and
 * Quick exit.
 *
 * jsdom is a test tool. Until package.json lists it, these tests are skipped
 * where it is not installed. Once package.json lists it, a missing copy is an
 * error, so they can never be skipped without anyone noticing.
 */
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const listed = Boolean(JSON.parse(read("package.json")).devDependencies?.jsdom);
let JSDOM = null;
try {
  const name = "jsdom";
  ({ JSDOM } = await import(/* @vite-ignore */ name));
} catch (error) {
  if (listed) throw error;
}

const HTML = insertPages(read("index.html"));

/** Open the page and start the safety script on it. Nothing here can reach a real website. */
function open({ html = HTML, saved = {} } = {}) {
  const dom = new JSDOM(html, { url: "https://tools.example/" });
  const { document } = dom.window;
  for (const [key, value] of Object.entries(saved)) dom.window.localStorage.setItem(key, value);

  const replace = vi.fn();
  const win = {
    document,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
    addEventListener: (...args) => dom.window.addEventListener(...args),
    setTimeout: (...args) => setTimeout(...args),
    clearTimeout: (...args) => clearTimeout(...args),
    scrollTo: vi.fn(),
    location: { replace },
  };
  const safety = init(document, win);

  const one = (selector) => document.querySelector(selector);
  const click = (target) => {
    const el = typeof target === "string" ? one(target) : target;
    const event = new dom.window.MouseEvent("click", { bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };
  const key = (type, name, extra = {}) =>
    document.dispatchEvent(new dom.window.KeyboardEvent(type, { key: name, bubbles: true, ...extra }));
  const pressShift = () => {
    key("keydown", "Shift");
    key("keyup", "Shift");
  };
  const savedKeys = () => Object.keys(dom.window.localStorage).sort();

  return {
    dom,
    document,
    win,
    replace,
    safety,
    one,
    click,
    key,
    pressShift,
    savedKeys,
    app: one("#app"),
    panel: one("[data-safety-panel]"),
    help: one("[data-help-now]"),
    history: one("[data-clear-history]"),
    status: one("[data-exit-status]"),
    dots: () => [...document.querySelectorAll("[data-exit-dots] > *")].map((dot) => dot.classList.contains("is-on")),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe.skipIf(!JSDOM)("the tools page, with JavaScript on", () => {
  describe("danger first", () => {
    it("asks the question first and keeps the tools hidden until it is answered", () => {
      const page = open();
      expect(page.panel.hidden).toBe(false);
      expect(page.one("#at-gate-title").textContent).toContain("Is anyone in danger right now?");
      expect(page.app.hidden).toBe(true);
      // A class backs up the attribute, in case the app's own styles set "display" on its root.
      expect(page.app.classList.contains("at-hidden")).toBe(true);
      // The pages and the tools are both inside it, so neither shows before the answer.
      expect(page.app.querySelector("#root")).not.toBeNull();
      expect(page.app.querySelectorAll("[data-page]").length).toBe(PAGE_IDS.length + SPANISH_PAGE_IDS.length);
      // Help and the history steps are folded away, one tap from the question.
      expect(page.help.hidden).toBe(true);
      expect(page.history.hidden).toBe(true);
      // 911 and 988 are on the page before any answer.
      expect(page.one(".at-crisis-line").hidden).toBe(false);
      expect(page.document.documentElement.classList.contains("at-js")).toBe(true);
    });

    it("shows the help numbers on Yes, and moves focus to them", () => {
      const page = open();
      const event = page.click("[data-gate-yes]");
      expect(event.defaultPrevented).toBe(true);
      expect(page.help.hidden).toBe(false);
      expect(page.help.textContent).toContain("1-800-799-7233");
      expect(page.document.activeElement).toBe(page.help.querySelector("h2"));
      // The tools stay hidden until the person chooses to go on.
      expect(page.app.hidden).toBe(true);
      // No "#help-now" is added to the address, so the Back button has nothing extra to return to.
      expect(page.dom.window.location.hash).toBe("");
    });

    it("shows the tools on No, and moves focus to them", () => {
      const page = open();
      const event = page.click("[data-gate-no]");
      expect(event.defaultPrevented).toBe(true);
      expect(page.panel.hidden).toBe(true);
      expect(page.panel.classList.contains("at-hidden")).toBe(true);
      expect(page.app.hidden).toBe(false);
      expect(page.app.classList.contains("at-hidden")).toBe(false);
      expect(page.document.activeElement).toBe(page.app);
      expect(page.win.scrollTo).toHaveBeenCalledWith(0, 0);
      // 911 and 988 stay at the top of every screen.
      expect(page.one(".at-crisis-line").hidden).toBe(false);
      expect(page.dom.window.location.hash).toBe("");
    });

    it("goes on to the tools from the help numbers", () => {
      const page = open();
      page.click("[data-gate-yes]");
      page.click(page.help.querySelector("[data-gate-no]"));
      expect(page.panel.hidden).toBe(true);
      expect(page.app.hidden).toBe(false);
    });

    it("asks again every time the page is opened, and keeps no record of the answer", () => {
      const first = open();
      first.click("[data-gate-no]");
      expect(first.savedKeys()).toEqual([]);
      expect(first.dom.window.sessionStorage.length).toBe(0);
      expect(first.document.cookie).toBe("");
      const second = open();
      expect(second.app.hidden).toBe(true);
    });
  });

  describe("the keyboard links at the top", () => {
    it("puts Skip to main content first and Quick exit second, ahead of every other link", () => {
      const page = open();
      const [first, second] = page.document.querySelectorAll("a[href]");
      expect(first.textContent).toContain("Skip to main content");
      expect(second.textContent).toContain("Quick exit");
      expect(second.hasAttribute("data-quick-exit")).toBe(true);
    });

    it("skips to the question while it is on screen", () => {
      const page = open();
      const event = page.click("[data-skip-main]");
      expect(event.defaultPrevented).toBe(true);
      expect(page.document.activeElement).toBe(page.one("#at-gate-title"));
      expect(page.app.hidden).toBe(true);
      expect(page.dom.window.location.hash).toBe("");
    });

    it("skips to the tools once they are on screen", () => {
      const page = open();
      page.click("[data-gate-no]");
      page.one(".at-exit-button").focus();
      page.click("[data-skip-main]");
      expect(page.document.activeElement).toBe(page.app);
      expect(page.replace).not.toHaveBeenCalled();
    });

    it("skips to the safety help while that is open", () => {
      const page = open();
      page.click("[data-gate-no]");
      page.click("[data-open-safety]");
      page.click("[data-skip-main]");
      expect(page.document.activeElement).toBe(page.one("#at-gate-title"));
    });
  });

  describe("safety help", () => {
    it("opens the steps for clearing history, and moves focus to them", () => {
      const page = open();
      page.click("[data-show-history]");
      expect(page.history.hidden).toBe(false);
      expect(page.history.textContent).toContain("Remove only this site");
      expect(page.document.activeElement).toBe(page.history.querySelector("h2"));
      expect(page.dom.window.location.hash).toBe("");
    });

    it("opens again from the top of any screen, and closes with the same link", () => {
      const page = open();
      page.click("[data-gate-no]");

      page.click("[data-open-safety]");
      expect(page.panel.hidden).toBe(false);
      expect(page.help.hidden).toBe(false);
      // The tools stay on the page underneath, with what the person typed.
      expect(page.app.hidden).toBe(false);

      page.click("[data-open-safety]");
      expect(page.panel.hidden).toBe(true);
      expect(page.app.hidden).toBe(false);
    });

    it("puts the person back where they were when it closes", () => {
      const page = open();
      page.click("[data-gate-no]");
      expect(page.win.scrollTo).toHaveBeenLastCalledWith(0, 0);

      // Part of the way down the page, the person opens the help, reads it and closes it.
      page.win.scrollY = 640;
      page.click("[data-open-safety]");
      page.win.scrollY = 0;
      page.click("[data-show-history]");
      page.click("[data-open-safety]");
      expect(page.panel.hidden).toBe(true);
      expect(page.win.scrollTo).toHaveBeenLastCalledWith(0, 640);
      expect(page.document.activeElement).toBe(page.one("[data-open-safety]"));

      // The same from the button inside the help. Focus then goes to the tools.
      page.win.scrollY = 300;
      page.click("[data-open-safety]");
      page.click(page.help.querySelector("[data-gate-no]"));
      expect(page.win.scrollTo).toHaveBeenLastCalledWith(0, 300);
      expect(page.app.contains(page.document.activeElement)).toBe(true);
    });

    it("starts from the top again the next time the help is opened at the top", () => {
      const page = open();
      page.click("[data-gate-no]");
      page.win.scrollY = 640;
      page.click("[data-open-safety]");
      page.click("[data-open-safety]");
      page.win.scrollY = 0;
      page.click("[data-open-safety]");
      page.click("[data-open-safety]");
      expect(page.win.scrollTo).toHaveBeenLastCalledWith(0, 0);
    });

    it("does not let the link in the bar skip the question", () => {
      const page = open();
      page.click("[data-open-safety]");
      page.click("[data-open-safety]");
      expect(page.help.hidden).toBe(false);
      expect(page.app.hidden).toBe(true);
    });
  });

  describe("Quick exit", () => {
    const saved = { "mediation-party-prep": '{"notes":"private"}', "mediation-cs-calc": "{}", "another-site-setting": "keep" };

    it.each([
      ["the button", ".at-exit-button"],
      ["the keyboard link at the top of the page", ".at-skip-exit"],
    ])("leaves from %s: covers the page, deletes what the tools saved, and opens the weather site", (_name, selector) => {
      const page = open({ saved });
      const event = page.click(selector);
      // The link's own address (leave.html) is for when JavaScript is off.
      expect(event.defaultPrevented).toBe(true);
      expect(page.replace).toHaveBeenCalledTimes(1);
      expect(page.replace).toHaveBeenCalledWith(EXIT_URL);
      expect(page.savedKeys()).toEqual(["another-site-setting"]);
      expect(page.one("[data-leaving]")).not.toBeNull();
      expect(page.document.title).toBe("Loading");
      expect(page.win.__accessToLeaving).toBe(true);
    });

    it("works before the question is answered", () => {
      const page = open({ saved });
      expect(page.app.hidden).toBe(true);
      page.click(".at-exit-button");
      expect(page.replace).toHaveBeenCalledWith(EXIT_URL);
    });

    it("leaves on the third press of Shift, and says so after each press", () => {
      const page = open({ saved });
      page.pressShift();
      expect(page.status.textContent).toBe("Shift pressed. Press 2 more times to leave this site.");
      expect(page.dots()).toEqual([true, false, false]);
      expect(page.one("[data-exit-dots]").classList.contains("is-active")).toBe(true);

      page.pressShift();
      expect(page.status.textContent).toBe("Shift pressed. Press 1 more time to leave this site.");
      expect(page.dots()).toEqual([true, true, false]);
      expect(page.replace).not.toHaveBeenCalled();

      page.pressShift();
      expect(page.status.textContent).toBe("Leaving this site.");
      expect(page.replace).toHaveBeenCalledWith(EXIT_URL);
      expect(page.savedKeys()).toEqual(["another-site-setting"]);
    });

    it("starts the count again when any other key is pressed", () => {
      const page = open();
      page.pressShift();
      page.pressShift();
      page.key("keydown", "a");
      page.key("keyup", "a");
      expect(page.status.textContent).toBe("");
      expect(page.dots()).toEqual([false, false, false]);
      page.pressShift();
      page.pressShift();
      expect(page.replace).not.toHaveBeenCalled();
    });

    it("says nothing later when another key cancelled the count", () => {
      vi.useFakeTimers();
      const page = open();
      page.pressShift();
      page.key("keydown", "a");
      page.key("keyup", "a");
      vi.advanceTimersByTime(SHIFT_WINDOW_MS * 2);
      expect(page.status.textContent).toBe("");
      expect(page.dots()).toEqual([false, false, false]);
    });

    it("does not count capital letters, Shift+Tab or Shift with a click", () => {
      const page = open();
      for (let i = 0; i < 4; i += 1) {
        page.key("keydown", "Shift");
        page.key("keydown", "A");
        page.key("keyup", "A");
        page.key("keyup", "Shift");
        page.key("keydown", "Shift");
        page.key("keydown", "Tab");
        page.key("keyup", "Tab");
        page.key("keyup", "Shift");
        page.key("keydown", "Shift");
        page.document.dispatchEvent(new page.dom.window.Event("pointerdown", { bubbles: true }));
        page.key("keyup", "Shift");
      }
      expect(page.status.textContent).toBe("");
      expect(page.replace).not.toHaveBeenCalled();
    });

    it("gives up after five seconds, and says so", () => {
      vi.useFakeTimers();
      const page = open();
      page.pressShift();
      page.pressShift();
      vi.advanceTimersByTime(SHIFT_WINDOW_MS);
      expect(page.status.textContent).toBe("Quick exit timed out.");
      expect(page.dots()).toEqual([false, false, false]);
      page.pressShift();
      page.pressShift();
      expect(page.replace).not.toHaveBeenCalled();
      page.pressShift();
      expect(page.replace).toHaveBeenCalledTimes(1);
    });
  });

  describe("the script and the page fit together", () => {
    it("puts everything back when the script is stopped", () => {
      const page = open();
      page.click("[data-gate-no]");
      page.safety.destroy();
      expect(page.panel.hidden).toBe(false);
      expect(page.help.hidden).toBe(false);
      expect(page.history.hidden).toBe(false);
      expect(page.app.hidden).toBe(false);
      expect(page.document.documentElement.classList.contains("at-js")).toBe(false);
      expect(page.document.querySelectorAll(".at-hidden")).toHaveLength(0);

      // The links are plain links again. Stop the test page from following them.
      page.document.addEventListener("click", (event) => event.preventDefault());
      page.click(".at-exit-button");
      page.pressShift();
      page.pressShift();
      page.pressShift();
      expect(page.replace).not.toHaveBeenCalled();
    });

    it("does nothing on a page that has no safety bar", () => {
      const page = open({ html: "<!doctype html><html lang=\"en\"><body><div id=\"app\"></div></body></html>" });
      expect(page.app.hidden).toBe(false);
      page.pressShift();
      page.pressShift();
      page.pressShift();
      expect(page.replace).not.toHaveBeenCalled();
      expect(() => page.safety.destroy()).not.toThrow();
    });
  });
});
