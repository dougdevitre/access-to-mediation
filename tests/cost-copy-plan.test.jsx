// @vitest-environment jsdom
// Smaller things a parent or mediator relies on: a price that does not punish telling the truth about abuse,
// a copy button that does not lie, and a plan that does not say two opposite things.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CostEstimator from "../app/cost-estimator.jsx";
import ParentingPlanBuilder, { findOpposites } from "../app/parenting-plan-builder.jsx";
import ClauseLibrary from "../app/clause-library.jsx";

const page = () => document.body.textContent.replace(/\s+/g, " ");
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const tick = (label) => fireEvent.click(screen.getByLabelText(label));
async function download(name) {
  let blob, file;
  Object.assign(URL, { createObjectURL: (b) => { blob = b; return "blob:x"; }, revokeObjectURL: () => {} });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { file = this.download; });
  press(name);
  click.mockRestore();
  return { file, body: await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsText(blob); }) };
}
const said = () => screen.getAllByRole("status").map((e) => e.textContent);
/** Stand in for the phone's clipboard: one that works, one that refuses, or none at all. */
const clipboard = (kind) => {
  const writeText = vi.fn(kind === "refuses" ? () => Promise.reject(new Error("NotAllowedError")) : () => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: kind === "none" ? undefined : { writeText } });
  return writeText;
};

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 21, 30)); // 9:30 PM. In UTC it is already the 29th.
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); delete navigator.clipboard; });

describe("Cost Estimator and abuse", () => {
  const KEY = "mediation-cost-est";
  const ABUSE = /There has been abuse, or I am afraid of the other person/;
  const price = () => page().match(/Your estimated cost \(per party\)(\$[\d,]+ - \$[\d,]+)/)[1];

  it("gives help, and does not raise the price", () => {
    // Regression: checking "History of domestic abuse" nearly doubled the price and said nothing about safety.
    render(<CostEstimator />);
    tick("Parenting plan / custody");
    const before = price();
    expect(page()).not.toContain("Get help before you agree to mediate");
    tick(ABUSE);
    expect(price()).toBe(before);
    const help = screen.getByRole("status").textContent;
    expect(help).toContain("Get help before you agree to mediate");
    for (const way of ["1-800-799-7233", "88788", "911", "tell the mediator in private"]) expect(help).toContain(way);
    // The price is worked out again when an issue changes, so compare it again then too.
    tick("Child support");
    const withAbuse = price();
    tick(ABUSE);
    tick("Child support");
    tick("Child support");
    expect(withAbuse).toBe(price());
  });

  it("keeps the answer out of the download and out of this browser", async () => {
    render(<CostEstimator />);
    tick(ABUSE); // First, so that everything after it is saved while it is checked.
    tick("Parenting plan / custody");
    tick("High-conflict relationship");
    const { file, body } = await download("Download");
    expect(body).toContain("[x] High-conflict relationship");
    expect(body).not.toMatch(/abuse|afraid|hotline/i);
    expect(file).toBe("mediation-cost-estimate-2026-12-28.txt");
    expect(localStorage.getItem(KEY)).not.toMatch(/dv_history|abuse|afraid/i);
  });

  it("forgets the answer an earlier version saved", () => {
    localStorage.setItem(KEY, JSON.stringify({ issues: ["parenting"], factors: ["dv_history"], hourlyRate: "200", sessionLength: "2", splitMethod: "equal" }));
    render(<CostEstimator />);
    expect(localStorage.getItem(KEY)).not.toContain("dv_history");
    expect(price()).toBe("$450 - $810"); // Three 2-hour sessions at $200, less 25% to plus 35%, split two ways.
  });
});

describe.each([
  ["Parenting Plan Builder", () => { localStorage.setItem("mediation-parenting-plan", JSON.stringify({ selected: ["joint_major"], notes: {} })); render(<ParentingPlanBuilder />); press(/View summary/); return "Copy plan to clipboard"; }, "Press Download instead."],
  ["Clause Library", () => { render(<ClauseLibrary />); fireEvent.click(screen.getAllByRole("button", { expanded: false })[0]); return "Copy"; }, "Select the text above and copy it yourself."],
])("the Copy button in %s", (_tool, open, instead) => {
  it("says Copied only after the copy worked", async () => {
    const writeText = clipboard("works");
    const name = open();
    press(name);
    await waitFor(() => expect(said()).toContain("Copied."));
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it.each(["refuses", "none"])("says so when the clipboard %s", async (kind) => {
    clipboard(kind);
    const name = open();
    press(name);
    await waitFor(() => expect(said()).toContain(`The copy did not work. ${instead}`));
    expect(page()).not.toContain("Copied");
  });
});

describe("Parenting Plan Builder and opposite choices", () => {
  const openWith = (selected, notes = {}) => { localStorage.setItem("mediation-parenting-plan", JSON.stringify({ selected, notes })); render(<ParentingPlanBuilder />); };
  const WHO = "Joint major decisions and Sole major decisions cannot both apply to the same decisions. Keep one, or write in the notes which decisions each one covers.";

  it("points it out where the choice is made, in the summary and in the file", async () => {
    openWith(["joint_major"]);
    press(/^Decision-Making/);
    expect(page()).not.toContain("cannot both apply");
    tick(/^Sole major decisions/);
    expect(page()).toContain(WHO);
    press(/View summary/);
    expect(page()).toContain(WHO);
    const { file, body } = await download("Download plan as text file");
    expect(body).toContain(`CHECK THESE FIRST:\n  - ${WHO}`);
    expect(body.indexOf("CHECK THESE FIRST")).toBeLessThan(body.indexOf("## Decision-Making"));
    expect(file).toBe("parenting-plan-2026-12-28.txt");
  });

  it.each([
    ["two weekly schedules", ["alternating", "2_2_3"], {}, 1],
    ["all three weekly schedules", ["alternating", "2_2_3", "5_2"], {}, 1],
    ["one of each kind", ["joint_major", "2_2_3"], {}, 0],
    ["split decisions with a note on each", ["joint_major", "split_major"], { joint_major: "Healthcare", split_major: "Pat: school. Sam: sports." }, 0],
    ["a note on only one of them", ["joint_major", "sole_major"], { sole_major: "Healthcare" }, 1],
    ["a note that is only spaces", ["joint_major", "sole_major"], { joint_major: "School", sole_major: "  " }, 1],
    ["holidays that mix methods", ["hol_alternate", "hol_split", "hol_fixed"], {}, 0],
  ])("%s", (_what, selected, notes, count) => {
    expect(findOpposites(new Set(selected), notes)).toHaveLength(count);
  });
});
