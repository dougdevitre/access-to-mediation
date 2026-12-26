// The pages in pages/: plain HTML for a person getting ready for mediation.
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { PAGE_IDS, insertPages, pageHtml } from "../scripts/pages.mjs";
import { PAGES, STEPS } from "../src/places.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const site = new JSDOM(insertPages(read("index.html"))).window.document;
const pages = PAGE_IDS.map((id) => site.getElementById(id));
const tools = readdirSync(new URL("../app/", import.meta.url)).filter((f) => f.endsWith(".jsx")).map((f) => f.replace(".jsx", ""));
const words = (el) => el.textContent.replace(/\s+/g, " ").trim();

describe("the pages", () => {
  it("are the files in pages/, and the places in the menu", () => {
    const files = readdirSync(new URL("../pages/", import.meta.url)).filter((f) => f.endsWith(".html") && !["icons.html", "support.html"].includes(f)).map((f) => f.replace(".html", ""));
    expect([...PAGE_IDS].sort()).toEqual(files.sort());
    expect(PAGES.map((p) => p.id)).toEqual(PAGE_IDS);
    expect([...site.querySelectorAll("#pages [data-page]")].map((p) => p.id)).toEqual(PAGE_IDS);
  });

  it("have one title each, and smaller headings under it", () => {
    for (const page of pages) {
      const levels = [...page.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => h.tagName);
      expect(levels[0], page.id).toBe("H2");
      expect(new Set(levels.slice(1)), page.id).toEqual(new Set(["H3"]));
    }
  });

  it("use the same names and numbers for the steps everywhere", () => {
    const path = [...site.querySelectorAll("#start .am-path a")];
    STEPS.forEach((step, i) => {
      const page = site.getElementById(step.id);
      expect(words(page.querySelector("h2"))).toBe(step.name);
      expect(words(page.querySelector(".am-count"))).toBe(`Step ${step.number} of 6`);
      expect(page.classList.contains(`am-s${step.number}`)).toBe(true);
      expect(path[i].getAttribute("href")).toBe(`#${step.id}`);
      expect(words(path[i])).toContain(`${step.number}. ${step.name}`);
      const next = STEPS[i + 1];
      const go = page.querySelector(".am-go");
      expect(go.getAttribute("href")).toBe(next ? `#${next.id}` : "#start");
      if (next) expect(words(go)).toContain(`${next.number}. ${next.name}`);
    });
  });

  it("have links that all lead somewhere", () => {
    for (const a of site.querySelectorAll("#pages a")) {
      const href = a.getAttribute("href");
      if (href.startsWith("#")) {
        const id = href.slice(1);
        expect(tools.includes(id) || site.getElementById("pages").contains(site.getElementById(id)), href).toBe(true);
      } else if (!href.startsWith("tel:")) {
        // A link that leaves says so, and does not tell the other site where the person came from.
        expect(href).toMatch(/^https:\/\//);
        expect(a.rel).toContain("noreferrer");
        expect(words(a.parentElement)).toContain("leaves this site");
      }
    }
  });

  it("dial the number that is written, and use the same hotline as the safety help", () => {
    const calls = [...site.querySelectorAll('#pages a[href^="tel:"]')];
    expect(calls.length).toBeGreaterThan(3);
    for (const a of calls) {
      const dialed = a.getAttribute("href").replace(/^tel:(\+1)?/, "");
      expect(words(a).replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""), words(a)).toBe(dialed);
    }
    const help = site.getElementById("help-now");
    for (const number of ["911", "988", "1-800-799-7233", "88788"]) {
      expect(words(help)).toContain(number);
      expect(words(site.getElementById("step-1"))).toContain(number);
    }
  });

  it("have drawings that exist, are hidden from screen readers or are described to them", () => {
    for (const use of site.querySelectorAll("#pages use")) expect(site.querySelector(`symbol${use.getAttribute("href")}`), use.getAttribute("href")).not.toBeNull();
    for (const svg of site.querySelectorAll("#pages svg")) {
      if (svg.getAttribute("role") === "img") expect(svg.getAttribute("aria-label").length).toBeGreaterThan(20);
      else expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
    for (const step of STEPS) expect(site.querySelectorAll(`#${step.id} svg[role="img"]`), step.id).toHaveLength(1);
  });

  it("are plain HTML: no script, no styles of their own, and no id used twice", () => {
    for (const id of PAGE_IDS) expect(pageHtml(id), id).not.toMatch(/<script|<style|\son\w+=|style=|<!-- picture/);
    const ids = [...site.querySelectorAll("[id]")].map((el) => el.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("use short sentences, and never a file name", () => {
    for (const page of pages) {
      const copy = page.cloneNode(true);
      copy.querySelectorAll("svg, nav").forEach((el) => el.remove());
      for (const el of copy.querySelectorAll("p, li, dt, dd, h2, h3")) {
        for (const sentence of words(el).split(/(?<=[.?!])["”]?\s+/)) {
          expect(sentence.split(" ").length, `${page.id}: ${sentence}`).toBeLessThanOrEqual(25);
        }
      }
      expect(words(copy), page.id).not.toMatch(/\.md|\.jsx|references\//);
    }
  });

  it("have addresses that do not say what a page is about, because a browser's history can show them", () => {
    for (const el of site.querySelectorAll("#pages [id]")) expect(el.id).not.toMatch(/abus|accus|alleg|fals|protect|victim|violen|danger|afraid|safe/i);
  });

  it("speak to both people about a protection order, and tell them to follow it", () => {
    const page = site.getElementById("court-help");
    // The list at the top opens the four parts, in order. One part is for each person.
    expect([...page.querySelectorAll(".am-quick a")].map((a) => a.getAttribute("href"))).toEqual(["#court-help-1", "#court-help-2", "#court-help-3", "#court-help-4"]);
    expect(words(site.getElementById("court-help-2"))).toBe("If you need protection");
    expect(words(site.getElementById("court-help-3"))).toBe("If you are accused of something you did not do");
    for (const line of ["follow it, even if you think it is wrong", "Only a judge can change it", "even if you never called the police", "1-800-799-7233", "Go to the hearing", "Do not delete or change anything", "These signs are not proof", "Do not sign because of a threat", "does not mean someone lied", "Lying on purpose in court papers can be a crime"]) {
      expect(words(page)).toContain(line);
    }
  });

  it("offer no Print button on the pages about safety, where a paper copy could be found", () => {
    expect(site.querySelector("#step-1 [data-print], #court-help [data-print]")).toBeNull();
    expect(site.querySelectorAll("#pages [data-print]").length).toBe(6);
  });
});

describe("colors", () => {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const css = read("src/site.css");
  const steps = [...css.matchAll(/\.am-s(\d) \{ --am-step: (#\w{6}); --am-tint: (#\w{6}); --am-shade: (#\w{6}); \}/g)];

  it("give white words and small grey words at least 4.5 to 1", () => {
    expect(steps).toHaveLength(6);
    const [, ink] = css.match(/--am-ink: (#\w{6})/);
    const [, soft] = css.match(/--am-soft: (#\w{6})/);
    for (const [, n, step, tint] of steps) {
      expect(ratio("#ffffff", step), `white on step ${n}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(ink, tint), `words on the tint of step ${n}`).toBeGreaterThanOrEqual(7);
      expect(ratio(soft, tint), `grey words on the tint of step ${n}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
