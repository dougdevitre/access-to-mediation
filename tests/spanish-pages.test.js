// The Spanish pages say what the English ones do. If someone changes a fact, a link or a phone number in one
// language and not in the other, a test here fails.
//
// A Spanish page may have more, such as how to ask for an interpreter. Each thing that is only in Spanish is
// marked data-es-only, so a reader can find it and these tests can leave it out.
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { PAGE_IDS, insertPages } from "../scripts/pages.mjs";
import { COURT_HELP, MEDIATOR_TOOLS, PAGES, PARTY_TOOLS, START, STEPS, WORDS, shownIn } from "../src/places.js";
import { TEXT } from "../src/text.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const site = new JSDOM(insertPages(read("index.html"))).window.document;
const words = (el) => el.textContent.replace(/\s+/g, " ").trim();

/** Websites that have one page in each language. */
const SAME_PAGE = { "https://www.usa.gov/es/asistencia-legal-gratis": "https://www.usa.gov/legal-aid" };

/** A copy of a Spanish part, without what is only in Spanish and without its words in English. */
const shared = (el) => {
  const copy = el.cloneNode(true);
  copy.querySelectorAll("[data-es-only], .am-en, .am-lang").forEach((extra) => extra.remove());
  return copy;
};

/** The parts of a page in order: headings, paragraphs, list items, links and drawings, without their words. */
const outline = (el) =>
  [...el.querySelectorAll("*")]
    .filter((part) => !part.closest("svg") || part.tagName.toLowerCase() === "use")
    // <span lang="en"> only marks an English word inside a Spanish sentence.
    .filter((part) => !part.closest(".am-lang") && !part.matches("span[lang]"))
    .map((part) => {
      const href = part.getAttribute("href");
      const to = href && (SAME_PAGE[href] ?? href.replace(/^#es-/, "#"));
      return [part.tagName.toLowerCase(), part.className, part.id.replace(/^es-/, ""), to].filter(Boolean).join(" ");
    });

const numbers = (el) => (words(el).match(/\d[\d-]*/g) ?? []).sort();

describe.each(PAGE_IDS)("the Spanish page for %s", (id) => {
  const english = site.getElementById(id);
  const spanish = site.getElementById(`es-${id}`);

  it("has the same headings, paragraphs, lists, links and drawings, in the same order", () => {
    expect(outline(shared(spanish))).toEqual(outline(english));
    expect(spanish.className).toBe(english.className);
  });

  it("has the same numbers, such as phone numbers, months and hours", () => {
    expect(numbers(shared(spanish))).toEqual(numbers(english));
  });

  it("tells screen readers which words are Spanish and which are English", () => {
    expect(spanish.lang).toBe("es");
    const copy = spanish.cloneNode(true);
    copy.querySelectorAll("[lang='en']").forEach((el) => el.remove());
    expect(words(copy)).not.toMatch(/\b(the|and|you|your|with|for|from|this|that|court|order|mediation|mediator|tool)\b/i);
    for (const link of spanish.querySelectorAll("a[href^='#']:not([href^='#es-'])")) {
      const name = link.matches("[lang='en']") ? link : link.querySelector("[lang='en']");
      expect(name, `${link.textContent} is the name of a tool in English`).not.toBeNull();
    }
  });

  it("describes its picture in Spanish", () => {
    const label = (page) => page.querySelector("svg[role='img']")?.getAttribute("aria-label");
    if (!label(english)) return;
    expect(label(spanish)).not.toBe(label(english));
    expect(label(spanish)).not.toMatch(/\b(the|and|with)\b/i);
  });

  it("speaks to the person as usted", () => {
    // \b does not know that "ú" is a letter.
    expect(words(spanish)).not.toMatch(/(?<!\p{L})(tú|tu|tus|te|ti|contigo|puedes|tienes|quieres|debes|eres|estás)(?!\p{L})/iu);
  });
});

describe("the words in English on the Spanish pages", () => {
  it("are the same as on the English page, so a person can read them out loud or show them", () => {
    for (const id of PAGE_IDS) {
      const [english, spanish] = [site.getElementById(id), site.getElementById(`es-${id}`)];
      const said = [...spanish.querySelectorAll(".am-say:not([data-es-only]):not([data-es-only] *) .am-en")].map(words);
      expect(said, id).toEqual([...english.querySelectorAll(".am-say")].map(words));
      const terms = [...spanish.querySelectorAll(".am-words > div:not([data-es-only]) dt")].map((dt) => words(dt.querySelector(".am-en") ?? dt));
      expect(terms, id).toEqual([...english.querySelectorAll(".am-words dt")].map(words));
    }
  });
});

describe("what a Spanish reader needs and an English page does not say", () => {
  const page = (id) => words(site.getElementById(id));

  it("is how to get help in Spanish from each hotline", () => {
    expect(page("es-step-1")).toContain('Si no habla inglés, diga "Spanish"');
    expect(page("es-step-1")).toContain("Para español, marque 2. O envíe un texto con la palabra AYUDA");
    const help = words(site.querySelector("#help-now [lang='es']"));
    expect(help).toContain('Si no habla inglés, diga "Spanish"');
    expect(help).toContain("llame al 988 y marque 2, o envíe un texto con la palabra AYUDA al 988");
  });

  it("is how to ask for an interpreter, and not to use the children", () => {
    const part = words(site.getElementById("es-interpreter").parentElement);
    for (const line of ["Pídalo lo antes posible", "quién lo consigue y quién lo paga", "I need a Spanish interpreter.", "No use como intérprete a sus hijos, a la otra persona ni a un familiar"]) expect(part).toContain(line);
    expect(site.querySelector("#es-start a[href='#es-interpreter']")).not.toBeNull();
  });

  it("is not to sign a paper they cannot read", () => {
    expect(page("es-step-5")).toContain("No firme nada que no pueda leer.");
  });

  it("is that the tools are in English, and that the translation still needs a reviewer", () => {
    expect(page("es-step-3")).toContain("Las herramientas están en inglés.");
    const note = "Esta traducción al español todavía no ha sido revisada por un traductor profesional.";
    for (const part of ["#es-start", "#es-court-help", "[data-safety-panel]"]) expect(words(site.querySelector(part)), part).toContain(note);
  });
});

describe("the safety parts of the page", () => {
  it("are in both languages, with the same parts and phone numbers", () => {
    const parts = [...site.querySelectorAll(".at-skip, .at-crisis-line, .at-panel h1, .at-panel > p, .at-panel > div")];
    expect(parts).toHaveLength(9);
    for (const part of parts) {
      // The two rows of answers, one in each language, are a pair.
      if (part.matches("p[lang]")) continue;
      const [english, spanish] = ["en", "es"].map((lang) => part.querySelector(`[lang="${lang}"]`));
      expect(words(english).length, words(part)).toBeGreaterThan(10);
      const calls = (el) => [...el.querySelectorAll("a[href^='tel:']")].map((a) => a.getAttribute("href"));
      expect(calls(spanish)).toEqual(calls(english));
      const kinds = (el) => [...shared(el).querySelectorAll("h2, h3, p:not(.at-note), li, a")].map((x) => x.tagName);
      expect(kinds(spanish)).toEqual(kinds(english));
    }
    const answers = (lang) => [...site.querySelectorAll(`.at-panel > p[lang="${lang}"] a`)].map((a) => Object.keys(a.dataset).join());
    expect(answers("en")).toEqual(["gateYes", "gateNo"]);
    expect(answers("es")).toEqual(["gateYes", "gateNo"]);
  });

  it("use short sentences in both languages", () => {
    for (const el of site.querySelectorAll(".at-crisis-line > span, .at-panel :is(h1 > span, h2, h3, p, li)")) {
      for (const sentence of words(el).split(/(?<=[.?!])["”]?\s+/)) expect(sentence.split(" ").length, sentence).toBeLessThanOrEqual(25);
    }
  });

  it("let a person with JavaScript off jump to the start page in their language", () => {
    expect([...site.querySelectorAll("[lang='es'] [data-gate-no]")].map((a) => a.getAttribute("href"))).toEqual(["#es-start", "#es-start"]);
    expect(site.querySelector("noscript [lang='es'] a").getAttribute("href")).toBe("#es-start");
  });
});

describe("the menu in Spanish", () => {
  it("has a name for every page and a use for every tool", () => {
    for (const place of [START, ...STEPS, COURT_HELP, WORDS]) {
      const shown = shownIn(place, "es");
      expect(shown.id).toBe(`es-${place.id}`);
      expect(shown.name).not.toBe(place.name);
      if (place !== START) expect(words(site.getElementById(shown.id).querySelector("h2"))).toBe(shown.name);
    }
    expect(PAGES).toHaveLength(PAGE_IDS.length);
    for (const tool of [...PARTY_TOOLS, ...MEDIATOR_TOOLS]) {
      expect(shownIn(tool, "es").name).toBe(tool.name);
      expect(shownIn(tool, "es").about, tool.id).toMatch(/[a-záéíóúñ]{3}/);
      expect(shownIn(tool, "es").about, tool.id).not.toBe(tool.about);
    }
    for (const key of Object.keys(TEXT.en)) expect(String(TEXT.es[key]), key).not.toBe(String(TEXT.en[key]));
  });
});
