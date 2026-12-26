// @vitest-environment jsdom
// Loads the real page (index.html with its pages, and src/main.jsx) and follows its links from place to place.
//
// Quick exit replaces only the current entry in the browser's history. If a link added an entry,
// the Back button would return to this site after a person had left. So links must add none.
import { readFileSync, readdirSync } from "node:fs";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { insertPages } from "../scripts/pages.mjs";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const TOOLS = readdirSync("app").filter((f) => f.endsWith(".jsx")).map((f) => f.replace(".jsx", ""));

/** Choose a place from the menu. */
const menu = (id) => fireEvent.click(document.querySelector(`#am-menu a[href="#${id}"]`));
/** The place that the menu says is on screen. */
const place = () => document.querySelector('#am-menu [aria-current="page"]').getAttribute("href").slice(1);
const main = () => [...document.querySelectorAll("main")].find((m) => !m.hidden);
const title = () => main().querySelector("[data-page]:not([hidden]) h2") ?? main().querySelector("h2");
const link = (name) => within(main()).getByRole("link", { name });
const button = (name) => screen.getByRole("button", { name });

beforeAll(async () => {
  window.scrollTo = vi.fn();
  document.body.innerHTML = new DOMParser().parseFromString(insertPages(readFileSync("index.html", "utf8")), "text/html").body.innerHTML;
  await act(async () => { await import("../src/main.jsx"); });
});
beforeEach(() => {
  menu("cost-estimator"); // somewhere else, so the dashboards below open fresh
  localStorage.clear();
  window.scrollTo.mockClear();
});

/** Open each screen of a dashboard, by the start of its button's words, and collect the links there. */
function linksOn(dashboard, screens, back) {
  return screens.flatMap((name) => {
    menu(dashboard);
    fireEvent.click(button(new RegExp(`^${name}`)));
    const found = [...main().querySelectorAll("a")].map((a) => ({ where: name, name: a.textContent, href: a.getAttribute("href") }));
    fireEvent.click(button(back));
    return found;
  });
}
const mediatorLinks = () => linksOn("mediator-dashboard", ["Intake & Screening", "Active Mediation", "Agreement & Closure", "Practice Management"], "Back to Dashboard");
const partyLinks = () => linksOn("party-welcome", ["I'm new to mediation", "We need a parenting plan", "We need to divide finances", "We already have an agreement"], "Back");

describe("tool names on the dashboards", () => {
  it("are links, and every link opens a tool or a page that exists", () => {
    const [mediator, party] = [mediatorLinks(), partyLinks()];
    expect(mediator).toHaveLength(19); // 13 tools and 6 to share with parties
    expect(party).toHaveLength(20); // every line of every checklist
    for (const { where, name, href } of [...mediator, ...party]) {
      const id = href.slice(1);
      expect(TOOLS.includes(id) || document.querySelector("#pages").contains(document.getElementById(id)), `${where}: ${name}`).toBe(true);
    }
  });

  it("cover every tool on the Mediator Dashboard, so a new one cannot be left out", () => {
    const listed = new Set(mediatorLinks().map((l) => l.href.slice(1)));
    const dashboards = ["mediator-dashboard", "party-welcome"];
    expect(TOOLS.filter((id) => !dashboards.includes(id) && !listed.has(id))).toEqual([]);
  });

  it("are never shown as a file name", () => {
    menu("mediator-dashboard");
    fireEvent.click(button(/^Active Mediation/));
    expect(main().textContent).not.toMatch(/\.jsx/);
    fireEvent.click(button("Back to Dashboard"));
    for (const path of ["I'm new to mediation", "We need a parenting plan", "We need to divide finances", "We already have an agreement"]) {
      menu("party-welcome");
      fireEvent.click(button(new RegExp(`^${path}`)));
      // A person getting ready for mediation cannot open "references/09-parenting-plans.md".
      expect(main().textContent, path).not.toMatch(/\.jsx|\.md|references\//);
      fireEvent.click(button("Back"));
    }
  });
});

describe("following a link", () => {
  const openPhase = () => {
    menu("mediator-dashboard");
    fireEvent.click(button(/^Active Mediation/));
  };

  it("opens the tool, names it in the address, and adds nothing to the browser's history", () => {
    openPhase();
    const before = window.history.length;
    // fireEvent.click returns false when the page handled the click instead of the browser.
    expect(fireEvent.click(link("Session Timer & Billing"))).toBe(false);
    expect(title().textContent).toBe("Session Timer");
    expect(place()).toBe("session-timer");
    expect(window.location.hash).toBe("#session-timer");
    fireEvent.click(button("Back to Mediator Dashboard"));
    expect(window.location.hash).toBe("#mediator-dashboard");
    expect(window.history.length).toBe(before);
  });

  it("starts at the top of the new tool, with focus on its title", () => {
    openPhase();
    fireEvent.click(link("Parenting Plan Builder"));
    expect(document.activeElement).toBe(title());
    expect(title().textContent).toBe("Parenting Plan Builder");
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("comes back to the same screen, with focus on the link that was followed", () => {
    openPhase();
    fireEvent.click(link("Cost Estimator"));
    fireEvent.click(button("Back to Mediator Dashboard"));
    expect(title().textContent).toBe("Active Mediation");
    expect(document.activeElement).toBe(link("Cost Estimator"));
    expect(screen.queryByRole("button", { name: /^Back to Mediator Dashboard/ })).toBeNull();
  });

  it("goes back to the right line when several lines open the same tool", () => {
    menu("party-welcome");
    fireEvent.click(button(/^I'm new to mediation/));
    const lines = within(main()).getAllByRole("link", { name: "Open Mediation Prep" });
    expect(lines.length).toBeGreaterThan(3);
    fireEvent.click(lines[3]);
    fireEvent.click(button("Back to Party Welcome"));
    expect(document.activeElement).toBe(within(main()).getAllByRole("link", { name: "Open Mediation Prep" })[3]);
  });

  it("goes from a checklist to a page and back again", () => {
    menu("party-welcome");
    fireEvent.click(button(/^We need to divide finances/));
    fireEvent.click(link("Open Words to know"));
    expect(title().textContent).toBe("Words to know");
    fireEvent.click(button("Back to Party Welcome"));
    expect(title().textContent).toBe("We need to divide finances");
    expect(document.activeElement).toBe(link("Open Words to know"));
  });

  it("leaves a click that asks for a new tab to the browser", () => {
    openPhase();
    for (const key of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) {
      let handledByPage;
      // jsdom has no tabs and would follow the link right here, so stop it after the page has had its turn.
      window.addEventListener("click", (e) => { handledByPage = e.defaultPrevented; e.preventDefault(); }, { once: true });
      fireEvent.click(link("Session Timer & Billing"), { [key]: true });
      expect(handledByPage, key).toBe(false);
      expect(title().textContent).toBe("Active Mediation");
    }
  });
});

describe("a place's address typed while the page is open", () => {
  const type = (hash) => act(() => {
    window.history.replaceState(null, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });

  it("opens that tool or page", () => {
    type("#risk-assessment");
    expect(place()).toBe("risk-assessment");
    type("#step-4");
    expect(place()).toBe("step-4");
    expect(title().textContent).toBe("The day of mediation");
  });

  it("changes nothing when there is no such place", () => {
    menu("clause-library");
    for (const hash of ["#safety", "#nowhere", "#", "#constructor"]) {
      type(hash);
      expect(place(), hash).toBe("clause-library");
    }
  });
});

describe("the Decision Engine", () => {
  it("links to the Risk Assessment when it says to screen first", () => {
    menu("decision-engine");
    fireEvent.click(button(/domestic violence|domestic abuse|DV/i));
    // Answer until a recommendation that names the tool appears, trying No first.
    for (let i = 0; i < 8 && !within(main()).queryByRole("link"); i++) {
      const open = screen.getAllByRole("button", { name: "No" }).filter((b) => b.getAttribute("aria-pressed") === "false");
      if (!open.length) break;
      fireEvent.click(open[open.length - 1]);
    }
    fireEvent.click(link("Risk Assessment tool"));
    expect(place()).toBe("risk-assessment");
  });
});
