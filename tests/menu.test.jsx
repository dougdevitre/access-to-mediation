// @vitest-environment jsdom
// The menu, and moving between the steps of mediation and the tools. Loads the real page.
import { readFileSync, readdirSync } from "node:fs";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MEDIATOR_TOOLS, PARTY_TOOLS, PLACES, STEPS } from "../src/places.js";
import { insertPages } from "../scripts/pages.mjs";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const nav = () => document.getElementById("am-menu");
const menuButton = () => screen.getByRole("button", { name: "Menu" });
const isOpen = () => nav().classList.contains("is-open");
const item = (id) => nav().querySelector(`a[href="#${id}"]`);
const choose = (id) => { if (!isOpen()) fireEvent.click(menuButton()); fireEvent.click(item(id)); };
const main = () => [...document.querySelectorAll("main")].find((m) => !m.hidden);
const title = () => main().querySelector("[data-page]:not([hidden]) h2") ?? main().querySelector("h2");
const link = (name) => within(main()).getByRole("link", { name });
const backButton = () => screen.queryByRole("button", { name: /^Back to / });
let firstPlace;

beforeAll(async () => {
  window.scrollTo = vi.fn();
  document.body.innerHTML = new DOMParser().parseFromString(insertPages(readFileSync("index.html", "utf8")), "text/html").body.innerHTML;
  await act(async () => { await import("../src/main.jsx"); });
  firstPlace = title().textContent;
});
beforeEach(() => {
  choose("start");
  localStorage.clear();
  window.scrollTo.mockClear();
});

describe("the first screen", () => {
  it("is for a person getting ready for mediation, with a way in for mediators", () => {
    expect(firstPlace).toBe("Getting ready for mediation");
    fireEvent.click(link("Open the Mediator Dashboard"));
    expect(title().textContent).toBe("Mediator Dashboard");
  });
});

describe("what is in the menu", () => {
  it("has every tool in app/ once, and every page", () => {
    const tools = readdirSync("app").filter((f) => f.endsWith(".jsx")).map((f) => f.replace(".jsx", ""));
    // All but the link to the other language, which tests/spanish.test.jsx checks.
    const listed = [...nav().querySelectorAll("a:not([hreflang])")].map((a) => a.getAttribute("href").slice(1));
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual([...tools, ...[...document.querySelectorAll("[data-page]:not([lang])")].map((p) => p.id)].sort());
  });

  it("puts a drawing next to every name, and says what every tool is for", () => {
    for (const place of PLACES) {
      const drawing = item(place.id).querySelector("svg use").getAttribute("href");
      expect(document.querySelector(`symbol${drawing}`), place.id).not.toBeNull();
      expect(item(place.id).textContent, place.id).toContain(place.name);
    }
    for (const tool of [...PARTY_TOOLS, ...MEDIATOR_TOOLS]) expect(item(tool.id).textContent, tool.id).toContain(tool.about);
  });

  it("keeps the tools for mediators folded away until they are asked for or one is on screen", () => {
    const fold = () => screen.getByRole("button", { name: "For mediators" });
    const list = () => document.getElementById("am-mediators");
    expect(list().hidden).toBe(true);
    expect(fold().getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(fold());
    expect(list().hidden).toBe(false);
    expect(fold().getAttribute("aria-expanded")).toBe("true");
    choose("step-3");
    expect(list().hidden).toBe(true);
    choose("clause-library");
    expect(list().hidden).toBe(false);
    fireEvent.click(fold());
    expect(list().hidden).toBe(true);
  });
});

describe("opening and closing the menu", () => {
  it("opens from the button, and closes from the button, Escape or a press outside", () => {
    expect(isOpen()).toBe(false);
    for (const close of [
      () => fireEvent.click(menuButton()),
      () => fireEvent.keyDown(document, { key: "Escape" }),
      () => fireEvent.click(document.querySelector(".am-shade")),
    ]) {
      fireEvent.click(menuButton());
      expect(isOpen()).toBe(true);
      expect(menuButton().getAttribute("aria-expanded")).toBe("true");
      close();
      expect(isOpen()).toBe(false);
      expect(menuButton().getAttribute("aria-expanded")).toBe("false");
      expect(document.querySelector(".am-shade")).toBeNull();
    }
    fireEvent.click(menuButton());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.activeElement).toBe(menuButton());
  });

  it("puts the page behind it out of reach while it is open, and never Quick exit or 911", () => {
    fireEvent.click(menuButton());
    const behind = [...document.querySelectorAll("main")];
    expect(behind).toHaveLength(2);
    for (const el of behind) expect(el.hasAttribute("inert")).toBe(true);
    for (const el of document.querySelectorAll("[data-quick-exit], .at-crisis-line a, [data-open-safety]")) expect(el.closest("[inert]")).toBeNull();
    fireEvent.click(menuButton());
    for (const el of behind) expect(el.hasAttribute("inert")).toBe(false);
  });
});

describe("choosing a place", () => {
  it("shows that page and no other, closes the menu and moves focus to the title", () => {
    for (const step of STEPS) {
      choose(step.id);
      expect([...document.querySelectorAll("[data-page]")].filter((p) => !p.hidden).map((p) => p.id)).toEqual([step.id]);
      expect(title().textContent).toBe(step.name);
      expect(document.activeElement).toBe(title());
      expect(isOpen()).toBe(false);
      expect(window.location.hash).toBe(`#${step.id}`);
      expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
    }
  });

  it("closes the menu and goes to the title when that place is already on screen", () => {
    choose("step-2");
    menuButton().focus();
    choose("step-2");
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(title());
  });

  it("adds nothing to the browser's history and saves nothing", () => {
    const before = window.history.length;
    for (const place of ["start", ...STEPS.map((s) => s.id), "words"]) choose(place);
    expect(window.history.length).toBe(before);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("uses a step's number in the address, so the browser's history does not say what the page was about", () => {
    choose("step-1");
    expect(window.location.hash).toBe("#step-1");
    expect(document.title).not.toMatch(/safe/i);
  });
});

describe("knowing where you are", () => {
  const where = () => document.querySelector(".am-where")?.textContent;
  const on = () => document.querySelectorAll(".am-track .is-on").length;

  it("marks the place in the menu, and counts the steps in the bar", () => {
    choose("step-4");
    expect(item("step-4").getAttribute("aria-current")).toBe("page");
    expect(item("step-4").textContent).toContain("You are here");
    expect(nav().querySelectorAll("[aria-current]")).toHaveLength(1);
    expect(where()).toBe("Step 4 of 6");
    expect(on()).toBe(4);
  });

  it("shows which step a tool belongs to, and a way back to it", () => {
    for (const tool of PARTY_TOOLS) {
      choose(tool.id);
      const step = STEPS.find((s) => s.id === tool.step);
      expect(where(), tool.id).toBe(`Step ${step.number} of 6`);
      expect(item(step.id).textContent, tool.id).toContain("You are in this step");
      expect(backButton().textContent, tool.id).toBe(`Back to step ${step.number}: ${step.name}`);
    }
    fireEvent.click(backButton());
    expect(title().textContent).toBe("After mediation");
    expect(document.activeElement).toBe(title());
  });

  it("shows no step and no way back for a mediator's tool chosen from the menu", () => {
    choose("clause-library");
    expect(where()).toBeUndefined();
    expect(backButton()).toBeNull();
  });
});

describe("links on the pages", () => {
  it("offer a way back from a side trip, to the same link", () => {
    choose("step-5");
    fireEvent.click(link("Words to know"));
    expect(title().textContent).toBe("Words to know");
    fireEvent.click(backButton());
    expect(title().textContent).toBe("Before you sign");
    expect(document.activeElement).toBe(link("Words to know"));
    expect(backButton()).toBeNull();

    choose("step-4");
    fireEvent.click(link("Financial Disclosure"));
    expect(backButton().textContent).toBe("Back to step 4: The day of mediation");
  });

  it("go on to the next step without a Back button", () => {
    choose("step-1");
    for (const step of STEPS.slice(1)) {
      fireEvent.click(main().querySelector("[data-page]:not([hidden]) .am-go"));
      expect(title().textContent).toBe(step.name);
      expect(backButton()).toBeNull();
    }
  });

  it("can open one part of a page, with focus on it", () => {
    fireEvent.click(link("A court ordered me to go"));
    expect(title().textContent).toBe("Learn how it works");
    expect(document.activeElement.textContent).toBe("If a court ordered you to go");
    expect(window.location.hash).toBe("#step-2");
  });

  it("keep the way back when a link jumps to another part of the same page", () => {
    choose("step-1");
    fireEvent.click(link("Protection orders and accusations"));
    fireEvent.click(link("I am accused of something I did not do"));
    expect(document.activeElement.textContent).toBe("If you are accused of something you did not do");
    expect(window.location.hash).toBe("#court-help");
    expect(backButton().textContent).toBe("Back to step 1: Check that it is safe");
    fireEvent.click(backButton());
    expect(title().textContent).toBe("Check that it is safe");
    expect(document.activeElement).toBe(link("Protection orders and accusations"));
  });

  it("print the page once from its Print button", () => {
    window.print = vi.fn();
    choose("step-5");
    fireEvent.click(within(main()).getByRole("button", { name: "Print this page" }));
    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
