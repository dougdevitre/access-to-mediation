import { readdirSync, readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import {
  EXIT_URL,
  SHIFT_PRESSES,
  SHIFT_WINDOW_MS,
  clearSaved,
  createShiftCounter,
  leave,
} from "../safety/safety.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

/** A stand-in for localStorage or sessionStorage. */
function fakeStorage(entries = {}) {
  const data = new Map(Object.entries(entries));
  return {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    removeItem: (k) => data.delete(k),
    keys: () => [...data.keys()],
  };
}

/** Press Shift alone once: key down, then key up. */
function press(counter, at) {
  counter.down("Shift");
  return counter.up("Shift", at);
}

describe("the Shift shortcut", () => {
  it("fires on the third clean press", () => {
    const c = createShiftCounter();
    expect(press(c, 0)).toEqual({ count: 1, counted: true, fired: false });
    expect(press(c, 500)).toEqual({ count: 2, counted: true, fired: false });
    expect(press(c, 1000)).toEqual({ count: SHIFT_PRESSES, counted: true, fired: true });
    expect(c.count).toBe(0);
  });

  it("starts again when any other key is pressed", () => {
    const c = createShiftCounter();
    press(c, 0);
    press(c, 100);
    c.down("a");
    expect(c.count).toBe(0);
    expect(press(c, 200).fired).toBe(false);
    expect(c.count).toBe(1);
  });

  it("does not count Shift held with another key, such as a capital letter or Shift+Tab", () => {
    const c = createShiftCounter();
    for (const other of ["A", "Tab"]) {
      c.down("Shift");
      c.down(other);
      expect(c.up("Shift", 0)).toEqual({ count: 0, counted: false, fired: false });
    }
  });

  it("does not count Shift held while clicking or scrolling", () => {
    const c = createShiftCounter();
    press(c, 0);
    c.down("Shift");
    c.interrupt();
    expect(c.up("Shift", 100)).toEqual({ count: 1, counted: false, fired: false });
    expect(press(c, 200).count).toBe(2);
  });

  it("does not count a key that is held down and repeats", () => {
    const c = createShiftCounter();
    c.down("Shift");
    c.down("Shift", { repeat: true });
    c.down("Shift", { repeat: true });
    expect(c.up("Shift", 0).count).toBe(1);
  });

  it("ignores a Shift key-up that had no key-down in this page", () => {
    const c = createShiftCounter();
    press(c, 0);
    expect(c.up("Shift", 100)).toEqual({ count: 1, counted: false, fired: false });
  });

  it("starts a new count when the time window has passed", () => {
    const c = createShiftCounter();
    press(c, 0);
    press(c, 1000);
    expect(c.expired(SHIFT_WINDOW_MS + 1)).toBe(true);
    expect(press(c, SHIFT_WINDOW_MS + 1)).toEqual({ count: 1, counted: true, fired: false });
    expect(press(c, SHIFT_WINDOW_MS + 500).fired).toBe(false);
    expect(press(c, SHIFT_WINDOW_MS + 900).fired).toBe(true);
  });

  it("waits for three presses within five seconds", () => {
    expect(SHIFT_PRESSES).toBe(3);
    expect(SHIFT_WINDOW_MS).toBe(5000);
  });
});

describe("deleting saved data", () => {
  it("removes keys by prefix and by name, in every storage, and leaves the rest", () => {
    const local = fakeStorage({ "mediation-party-prep": "1", "mediation-cs-calc": "2", "other-app": "3", exact: "4" });
    const session = fakeStorage({ "mediation-session-timer": "5", note: "6" });
    const removed = clearSaved({ prefixes: ["mediation-"], keys: ["exact"] }, [local, session]);
    expect(removed).toBe(4);
    expect(local.keys()).toEqual(["other-app"]);
    expect(session.keys()).toEqual(["note"]);
  });

  it("removes nothing when the page names nothing to remove", () => {
    const local = fakeStorage({ "mediation-party-prep": "1" });
    expect(clearSaved({}, [local])).toBe(0);
    expect(clearSaved(undefined, [local])).toBe(0);
    expect(local.keys()).toEqual(["mediation-party-prep"]);
  });

  it("carries on when a browser blocks storage", () => {
    const blocked = {
      get length() {
        throw new Error("blocked");
      },
    };
    const local = fakeStorage({ "mediation-a": "1" });
    expect(clearSaved({ prefixes: ["mediation-"] }, [null, undefined, blocked, local])).toBe(1);
  });
});

describe("leaving", () => {
  function fakeWindow() {
    const steps = [];
    const cover = {
      className: "",
      attrs: {},
      styles: {},
      setAttribute(name, value) {
        this.attrs[name] = value;
      },
      style: {
        setProperty(name, value) {
          cover.styles[name] = value;
        },
      },
    };
    const local = fakeStorage({ "mediation-party-prep": "1", keep: "2" });
    const win = {
      document: {
        title: "Access to Mediation – Tools",
        createElement: () => cover,
        body: { appendChild: (el) => steps.push(el === cover ? "cover" : "other") },
        documentElement: { classList: { add: (name) => steps.push(`class:${name}`) } },
      },
      localStorage: {
        ...local,
        get length() {
          return local.length;
        },
        removeItem: (k) => {
          steps.push(`remove:${k}`);
          local.removeItem(k);
        },
      },
      sessionStorage: fakeStorage(),
      addEventListener: vi.fn(),
      location: { replace: vi.fn((url) => steps.push(`replace:${url}`)) },
    };
    return { win, steps, cover, local };
  }

  it("covers the page, then deletes saved data, then replaces the page with the weather site", () => {
    const { win, steps, cover, local } = fakeWindow();
    const announce = vi.fn();
    leave(win, { clear: { prefixes: ["mediation-"] }, announce });

    expect(steps).toEqual(["cover", "class:at-is-leaving", "remove:mediation-party-prep", `replace:${EXIT_URL}`]);
    expect(local.keys()).toEqual(["keep"]);
    expect(win.document.title).toBe("Loading");
    expect(cover.styles).toMatchObject({ position: "fixed", inset: "0", "background-color": "#ffffff" });
    expect(announce).toHaveBeenCalledWith("leaving");
    expect(win.location.replace).toHaveBeenCalledTimes(1);
  });

  it("tells the app it is leaving, so the app does not stop to ask", () => {
    const { win } = fakeWindow();
    leave(win);
    expect(win.__accessToLeaving).toBe(true);
    const [type, handler, capture] = win.addEventListener.mock.calls[0];
    expect(type).toBe("beforeunload");
    expect(capture).toBe(true);
    const event = { stopImmediatePropagation: vi.fn() };
    handler(event);
    expect(event.stopImmediatePropagation).toHaveBeenCalled();
  });

  it("still leaves when the cover cannot be drawn", () => {
    const { win } = fakeWindow();
    win.document.createElement = () => {
      throw new Error("no DOM");
    };
    leave(win, { clear: { prefixes: ["mediation-"] } });
    expect(win.location.replace).toHaveBeenCalledWith(EXIT_URL);
  });

  it("goes to a weather site over https", () => {
    expect(EXIT_URL).toBe("https://www.weather.gov/");
  });
});

describe("index.html", () => {
  const html = read("index.html");
  const text = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

  it("shows 911 and 988 in the page itself, word for word", () => {
    expect(text).toContain("In danger now? Call 911. For crisis support, call or text 988.");
    expect(html).toMatch(/<a href="tel:911">911<\/a>/);
    expect(html).toMatch(/<a href="tel:988">988<\/a>/);
    // Outside the app's root, so it shows before the tools load and when JavaScript is off.
    expect(html.indexOf("at-crisis-line")).toBeLessThan(html.indexOf('id="root"'));
  });

  it("asks about danger first, before the tools", () => {
    expect(text).toContain("Is anyone in danger right now?");
    expect(html.indexOf("data-safety-panel")).toBeLessThan(html.indexOf('id="root"'));
    expect(html).toMatch(/data-gate-yes/);
    expect(html).toMatch(/data-gate-no/);
    for (const needle of ["1-800-799-7233", "88788", "How to clear your history", "does not erase your browsing history"]) {
      expect(text).toContain(needle);
    }
  });

  it("has Quick exit as real links that tell the next site nothing", () => {
    const links = html.match(/<a[^>]*data-quick-exit[^>]*>/g) ?? [];
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) {
      expect(link).toContain('href="./leave.html"');
      expect(link).toContain('rel="nofollow noreferrer"');
    }
    expect(html).toContain('<meta name="referrer" content="no-referrer" />');
    // The Tab key reaches "Skip to main content" first and Quick exit second, before anything else.
    const firstLinks = (html.replace(/<!--[\s\S]*?-->/g, "").split(/<body[^>]*>/)[1].match(/<a\b[^>]*>/g) ?? []).slice(0, 2);
    expect(firstLinks[0]).toContain("data-skip-main");
    expect(firstLinks[0]).toContain('href="#safety"');
    expect(firstLinks[1]).toContain("data-quick-exit");
  });

  it("loads the safety script before the tools", () => {
    expect(html.indexOf("./safety/safety.js")).toBeGreaterThan(-1);
    expect(html.indexOf("./safety/safety.js")).toBeLessThan(html.indexOf("/src/main.jsx"));
  });

  it("has no inline script, no inline handler and nothing loaded from another site", () => {
    expect(html).not.toMatch(/\son[a-z]+=/i);
    for (const tag of html.match(/<script[^>]*>[\s\S]*?<\/script>/gi) ?? []) {
      expect(tag).toMatch(/<script[^>]*\ssrc=/i);
      expect(tag.replace(/<script[^>]*>/i, "").replace(/<\/script>/i, "").trim()).toBe("");
    }
    expect(html).not.toMatch(/(src|href)=["'](https?:)?\/\//i);
  });

  it("says on the button and in the help that Quick exit deletes saved data without asking", () => {
    const button = html.match(/<a[^>]*class="at-exit-button"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
    expect(button.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).toContain("Leaves this site. Deletes saved data.");
    expect(text).toContain("Quick exit deletes what these tools saved in this browser. It does not ask first.");
    expect(text).toContain("download them before you use it");
  });

  it("has every part the safety script looks for", () => {
    const script = read("safety/safety.js");
    const parts = new Set([...script.matchAll(/\[(data-[a-z-]+)\]/g)].map((m) => m[1]));
    // Only for an app that shows its own crisis numbers once it is open. Here the page's line stays.
    parts.delete("data-gate-only");
    expect(parts.size).toBeGreaterThanOrEqual(11);
    for (const part of parts) expect(html, part).toMatch(new RegExp(`\\s${part}[\\s=>]`));
    // The script hides the pages and the tools until the question is answered. It finds them by this name.
    expect(html).toMatch(/data-safety-panel[^>]*data-app="#app"/);
    const app = html.slice(html.indexOf('<div id="app">'), html.indexOf("<script type"));
    expect(app).toContain('<div id="root"></div>');
    expect(app).toContain("<!-- pages -->");
    expect(html).not.toContain("data-gate-only");
  });

  it("deletes exactly the keys the tools save under", () => {
    expect(html).toContain('data-clear-prefix="mediation-"');
    const dir = new URL("../app/", import.meta.url);
    const keys = readdirSync(dir)
      .filter((f) => f.endsWith(".jsx"))
      .map((f) => readFileSync(new URL(f, dir), "utf8").match(/const STORAGE_KEY = "([^"]+)"/)?.[1])
      .filter(Boolean);
    expect(keys.length).toBeGreaterThanOrEqual(20);
    for (const key of keys) expect(key.startsWith("mediation-"), key).toBe(true);
  });
});

describe("public/leave.html (Quick exit when JavaScript is off)", () => {
  const html = read("public/leave.html");

  it("sends the person straight to the same weather site, and tells it nothing", () => {
    expect(html).toContain(`<meta http-equiv="refresh" content="0; url=${EXIT_URL}" />`);
    expect(html).toContain(`<a href="${EXIT_URL}" rel="nofollow noreferrer">`);
    expect(html).toContain('<meta name="referrer" content="no-referrer" />');
    const urls = html.replace(/<!--[\s\S]*?-->/g, "").match(/https?:\/\/[^"'\s<]+/g) ?? [];
    expect(new Set(urls)).toEqual(new Set([EXIT_URL]));
  });

  it("has a neutral title and no script", () => {
    expect(html).toContain("<title>Loading</title>");
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/mediation/i);
  });
});
