// @vitest-environment jsdom
// Choosing Spanish, and staying in it. Loads the real page with the real safety script, as a browser does.
import { readFileSync } from "node:fs";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { insertPages } from "../scripts/pages.mjs";
import { MEDIATOR_TOOLS, PAGES, PARTY_TOOLS, STEPS } from "../src/places.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const html = document.documentElement;
const body = new DOMParser().parseFromString(insertPages(readFileSync("index.html", "utf8")), "text/html").body.innerHTML;

/** Open the site at an address, such as "#step-3", with no question answered yet. */
async function open(address = "") {
  html.lang = "en";
  html.className = "";
  document.body.innerHTML = body;
  window.history.replaceState(null, "", address || window.location.pathname);
  vi.resetModules();
  await act(async () => {
    await import("../safety/safety.js");
    await import("../src/main.jsx");
  });
}

const app = () => document.getElementById("app");
const panel = () => document.getElementById("safety");
const nav = () => document.getElementById("am-menu");
const page = () => document.querySelector("#pages [data-page]:not([hidden])");
const tool = () => document.querySelector(".am-tool");
const answer = (words) => fireEvent.click(within(panel()).getByRole("link", { name: words }));
const inSpanish = () => answer("No. Continuar en español.");
const choose = (id) => fireEvent.click(nav().querySelector(`a[href="#${id}"]:not([hreflang])`));
const press = (link) => fireEvent.click(link);
const back = () => document.querySelector(".am-back button");
const address = () => window.location.hash;

beforeEach(() => {
  window.scrollTo = vi.fn();
  localStorage.clear();
});

describe("the first question", () => {
  it("is asked in both languages, and nothing is chosen before an answer", async () => {
    await open();
    expect(within(panel()).getByRole("heading", { level: 1 }).textContent).toBe("Is anyone in danger right now? ¿Alguien está en peligro ahora mismo?");
    expect(html.lang).toBe("en");
    expect(html.classList.contains("am-chosen")).toBe(false);
    expect(app().hidden).toBe(true);
  });

  it("goes on in Spanish from the Spanish answer", async () => {
    await open();
    const before = window.history.length;
    inSpanish();
    expect(panel().hidden).toBe(true);
    expect(app().hidden).toBe(false);
    expect(page().id).toBe("es-start");
    expect(html.lang).toBe("es");
    expect(html.classList.contains("am-chosen")).toBe(true);
    expect(address()).toBe("#es-start");
    expect(document.activeElement).toBe(app());
    // Nothing for the Back button to return to after Quick exit, and no record of the language.
    expect(window.history.length).toBe(before);
    expect(localStorage.length + sessionStorage.length).toBe(0);
    expect(document.cookie).toBe("");
  });

  it("goes on in English from the English answer", async () => {
    await open();
    answer("No. Continue.");
    expect(page().id).toBe("start");
    expect(html.lang).toBe("en");
    expect(html.classList.contains("am-chosen")).toBe(true);
    expect(address()).toBe("");
  });

  it("shows the help numbers in the language of the answer, and moves focus to them", async () => {
    await open();
    answer("Sí. Quiero ayuda ahora.");
    expect(html.lang).toBe("es");
    expect(document.activeElement.textContent).toBe("Ayuda ahora");
    expect(app().hidden).toBe(true);
    answer("Continuar en español");
    expect(page().id).toBe("es-start");

    await open();
    answer("Yes. Show me help now.");
    expect(html.lang).toBe("en");
    expect(document.activeElement.textContent).toBe("Help now");
  });

  it("goes to the page in the address, in the language of the answer", async () => {
    for (const [asked, words, shown] of [
      ["#step-5", "No. Continuar en español.", "es-step-5"],
      ["#court-help-3", "No. Continuar en español.", "es-court-help"],
      ["#es-step-2", "No. Continuar en español.", "es-step-2"],
      ["#es-step-2", "No. Continue.", "step-2"],
      // A tool is in English. Its step says so in Spanish, and what the tool is for.
      ["#cost-estimator", "No. Continuar en español.", "es-step-3"],
      ["#compliance-tracker", "No. Continuar en español.", "es-step-6"],
      ["#clause-library", "No. Continuar en español.", "es-start"],
    ]) {
      await open(asked);
      answer(words);
      expect(page()?.id, `${asked}, ${words}`).toBe(shown);
      expect(html.lang).toBe(shown.startsWith("es-") ? "es" : "en");
    }
    await open("#cost-estimator");
    answer("No. Continue.");
    expect(tool().textContent).toContain("Cost Estimator");
  });
});

describe("in Spanish", () => {
  beforeEach(async () => {
    await open();
    inSpanish();
  });

  it("the menu is in Spanish and opens the Spanish pages", () => {
    expect(screen.getByRole("button", { name: "Menú" })).not.toBeNull();
    for (const { id, es, number } of PAGES) {
      choose(`es-${id}`);
      expect(page().id).toBe(`es-${id}`);
      const item = nav().querySelector(`a[href="#es-${id}"]`);
      expect(item.textContent).toBe(`${number ? `${number}. ` : ""}${es}Usted está aquí`);
      expect(document.querySelector(".am-where")?.textContent).toBe(number ? `Paso ${number} de 6` : undefined);
      expect(document.activeElement).toBe(page().querySelector("h2"));
      expect(address()).toBe(`#es-${id}`);
    }
    for (const { id, name, es } of [...PARTY_TOOLS, ...MEDIATOR_TOOLS]) {
      const item = nav().querySelector(`a[href="#${id}"]`);
      expect(item.querySelector("strong").lang).toBe("en");
      expect(item.textContent).toBe(name + es);
    }
    expect(document.querySelector(".am-brand a").getAttribute("href")).toBe("#es-start");
  });

  it("a tool stays in English and says so, inside a menu in Spanish", () => {
    choose("es-step-3");
    const link = page().querySelector('a[href="#mediation-prep"]');
    press(link);
    expect(tool().hidden).toBe(false);
    expect(tool().lang).toBe("en");
    expect(html.lang).toBe("es");
    expect(document.querySelector(".am-tool-note").textContent).toMatch(/^Esta herramienta está en inglés\./);
    expect(document.querySelector(".am-where").textContent).toBe("Paso 3 de 6");
    expect(nav().textContent).toContain("Usted está en este paso");
    expect(back().textContent).toBe("Volver al paso 3: Prepárese");
    press(back());
    expect(page().id).toBe("es-step-3");
    expect(document.activeElement).toBe(link);
    expect(document.querySelector(".am-tool-note")).toBeNull();
  });

  it("a tool opened from the menu goes back to its step in Spanish", () => {
    choose("compliance-tracker");
    expect(back().textContent).toBe("Volver al paso 6: Después de la mediación");
    press(back());
    expect(page().id).toBe("es-step-6");
  });

  it("links from a tool to a page open the page in Spanish", () => {
    let pages = 0;
    const linksOn = (path) => {
      choose("cost-estimator"); // somewhere else, so Party Welcome opens fresh
      localStorage.clear();
      choose("party-welcome");
      fireEvent.click(within(tool()).getByRole("button", { name: new RegExp(`^${path}`) }));
      return [...tool().querySelectorAll('a[href^="#"]')];
    };
    for (const path of ["I'm new to mediation", "We need a parenting plan", "We need to divide finances", "We already have an agreement"]) {
      const { length } = linksOn(path);
      for (let i = 0; i < length; i += 1) {
        const link = linksOn(path)[i];
        press(link);
        expect(html.lang, link.textContent).toBe("es");
        if (!page()) continue;
        pages += 1;
        expect(page().id, link.textContent).toMatch(/^es-/);
        expect(back().textContent).toBe("Volver a Party Welcome");
      }
    }
    expect(pages).toBeGreaterThanOrEqual(3);
  });
});

describe("the link to the other language", () => {
  const other = () => page().querySelector(".am-lang a");

  it("opens the same page in the other language and comes back, from every page", async () => {
    await open();
    answer("No. Continue.");
    const before = window.history.length;
    for (const { id } of PAGES) {
      choose(id);
      expect(other().textContent).toBe("Español");
      expect(nav().querySelector("a[hreflang]").getAttribute("href")).toBe(`#es-${id}`);
      press(other());
      expect(page().id).toBe(`es-${id}`);
      expect(html.lang).toBe("es");
      expect(document.activeElement).toBe(page().querySelector("h2"));
      expect(back()).toBeNull();
      expect(other().textContent).toBe("English");
      press(other());
      expect(page().id).toBe(id);
      expect(html.lang).toBe("en");
    }
    expect(window.history.length).toBe(before);
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it("keeps the way back from a side trip, in the new language", async () => {
    await open();
    answer("No. Continue.");
    choose("step-5");
    press(within(page()).getByRole("link", { name: "Words to know" }));
    expect(back().textContent).toBe("Back to step 5: Before you sign");
    press(other());
    expect(page().id).toBe("es-words");
    expect(back().textContent).toBe("Volver al paso 5: Antes de firmar");
    press(back());
    expect(page().id).toBe("es-step-5");
    expect(document.activeElement).toBe(within(page()).getByRole("link", { name: "Palabras que conviene saber" }));
  });

  it("goes from a tool to the step where the tool helps", async () => {
    await open();
    answer("No. Continue.");
    choose("financial-disclosure");
    press(within(nav()).getByRole("link", { name: "Español" }));
    expect(page().id).toBe("es-step-3");
    choose("mediator-dashboard");
    press(within(nav()).getByRole("link", { name: "English" }));
    expect(page().id).toBe("start");
  });

  it("has the same links in the same order in both languages, so the way back finds the right one", () => {
    const at = (id) => [...document.getElementById(id).querySelectorAll('a[href^="#"]:not([hreflang])')].filter((a) => !a.closest("[data-es-only]")).map((a) => a.getAttribute("href").replace("#es-", "#"));
    for (const { id } of STEPS) expect(at(`es-${id}`)).toEqual(at(id));
    // Nothing that is only in Spanish may add a link in front of another one, except on the start page, which is never a side trip.
    for (const extra of document.querySelectorAll("[data-page]:not(#es-start) [data-es-only]")) expect(extra.querySelector('a[href^="#"]')).toBeNull();
  });
});
