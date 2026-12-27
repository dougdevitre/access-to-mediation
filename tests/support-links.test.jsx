// @vitest-environment jsdom
// The support links at the foot of the site. They must never stand beside a question about abuse or danger,
// and must never make a person think that they have to pay. Loads the real page.
import { readFileSync } from "node:fs";
import { act, fireEvent } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { insertPages } from "../scripts/pages.mjs";
import { ABOUT_SAFETY, PLACES } from "../src/places.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const foot = () => document.querySelector("[data-support]");
const words = () => foot().textContent.replace(/\s+/g, " ").trim();

beforeAll(async () => {
  window.scrollTo = vi.fn();
  document.body.innerHTML = new DOMParser().parseFromString(insertPages(readFileSync("index.html", "utf8")), "text/html").body.innerHTML;
  await act(async () => { await import("../src/main.jsx"); });
});

describe("the support links", () => {
  it("say first that the site is free, and never ask for a donation", () => {
    expect(words()).toMatch(/^This site is free, and you never have to pay to use it\./);
    expect(words()).not.toMatch(/donat|gift|tax/i);
  });

  it("go to the right two accounts, say that they leave this site, and do not tell the other site where the person was", () => {
    const links = [...foot().querySelectorAll("a")];
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Venmo", "https://venmo.com/u/dougdevitre"],
      ["Cash App", "https://cash.app/$DouglasDevitre"],
    ]);
    for (const a of links) expect(a.getAttribute("rel")).toContain("noreferrer");
    expect(words()).toContain("These links leave this site.");
  });

  it("are taken away on the places about abuse, danger and protection orders, and only there", () => {
    expect(ABOUT_SAFETY).toEqual(["step-1", "court-help", "risk-assessment"]);
    for (const { id } of PLACES) {
      fireEvent.click(document.querySelector(`#am-menu a[href="#${id}"]`));
      expect(foot().hidden, id).toBe(ABOUT_SAFETY.includes(id));
    }
  });

  it("are inside the part of the page that stays closed until the danger question is answered", () => {
    expect(document.getElementById("app").contains(foot())).toBe(true);
  });
});
