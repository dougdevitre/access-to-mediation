// @vitest-environment jsdom
// What a mediator sees in the Decision Engine. A wrong or leftover answer here can leave a child in
// danger, tell an abusive person what was disclosed, or put one family's notes in another's file.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DecisionEngine, { DILEMMAS } from "../app/decision-engine.jsx";

const KEY = "mediation-decision-engine";
const REPORT = "Am I required to make a mandatory report?";
const DV = "Should I proceed with mediation when DV indicators are present?";
const END = "Should I suspend or terminate this mediation?";

const text = () => document.body.textContent;
const saved = () => JSON.parse(localStorage.getItem(KEY));
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const open = (title) => press(new RegExp(title.replace(/[?()]/g, "\\$&")));
const questions = () => DILEMMAS.flatMap((d) => d.decisionTree.map((s) => s.q)).filter((q) => text().includes(q));
/** Answers the questions on screen in order: "yes", "no"... */
const answer = (...list) => list.forEach((ans, i) => {
  const name = ans === "yes" ? "Yes" : "No";
  fireEvent.click(screen.getAllByRole("button", { name })[i]);
});
const reopen = () => { cleanup(); render(<DecisionEngine />); };
/** Presses Save & Download and returns the name and text of the file. */
const download = async () => {
  let blob, name;
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (b) => { blob = b; return "blob:x"; }, revokeObjectURL: () => {} }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { name = this.download; });
  press("Save & Download");
  click.mockRestore();
  return { name, body: await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsText(blob); }) };
};

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 21, 30)); // 9:30 PM on Monday, December 28. In UTC it is already the 29th.
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("a child in immediate danger", () => {
  it("is asked about first, and Yes says to call 911, mandatory reporter or not", () => {
    render(<DecisionEngine />);
    open(REPORT);
    expect(questions()).toEqual(["Is a child in immediate danger right now?"]);
    answer("yes");
    expect(screen.getByRole("link", { name: "Call 911" }).getAttribute("href")).toBe("tel:911");
    expect(screen.getByRole("link", { name: /1-800-422-4453/ }).getAttribute("href")).toBe("tel:18004224453");
    expect(text()).toContain("whether or not you are a mandatory reporter");
  });

  it("tells a person who is not a mandatory reporter to report, not only to check", () => {
    render(<DecisionEngine />);
    open(REPORT);
    answer("no", "yes", "no");
    expect(text()).toContain("Report, Then Check Your Duty");
    expect(screen.getByRole("link", { name: /1-800-422-4453/ })).toBeTruthy();
  });

  it("never tells the mediator to inform a parent when that could put the child at risk", () => {
    render(<DecisionEngine />);
    open(REPORT);
    for (const list of [["yes"], ["no", "yes", "yes"], ["no", "yes", "no"]]) {
      answer(...list);
      expect(text(), list.join()).toMatch(/Do not tell a parent (first|you are reporting) if that could put the child at more risk/);
      press("Clear answers and notes");
    }
  });
});

describe("the questions on screen", () => {
  // The rest of the questions used to appear under the answer. A mediator could answer Yes to
  // "Is a child in immediate danger right now?" and the tool would ignore it.
  it.each(DILEMMAS.map((d) => [d.title, d]))("%s: only the ones the answer depends on", (title, d) => {
    render(<DecisionEngine />);
    open(title);
    expect(questions()).toEqual([d.decisionTree[0].q]);
    for (const side of ["yes", "no"]) {
      fireEvent.click(screen.getAllByRole("button", { name: side === "yes" ? "Yes" : "No" })[0]);
      const target = d.decisionTree[0][side];
      expect(questions(), side).toEqual(typeof target === "string" ? [d.decisionTree[0].q] : [d.decisionTree[0].q, d.decisionTree[target].q]);
    }
  });
});

describe("ending because someone may not be safe", () => {
  it.each([
    [DV, ["yes", "no"], "Do Not Proceed"],
    [END, ["yes"], "Terminate — Safety"],
  ])("%s shows how to end safely", async (title, list, label) => {
    render(<DecisionEngine />);
    open(title);
    answer(...list);
    expect(text()).toContain(label);
    const steps = within(screen.getByRole("list", { name: "How to end safely" })).getAllByRole("listitem").map((li) => li.textContent).join(" ");
    expect(steps).toMatch(/alone/);
    expect(steps).toMatch(/Do not tell the other person that abuse came up/);
    expect(steps).toMatch(/leave first/);
    expect(steps).toMatch(/1-800-799-7233/);
    expect(screen.getByRole("link", { name: "Call 911" })).toBeTruthy();
    const file = await download();
    expect(file.body).toContain("HOW TO END SAFELY");
    expect(file.body).toContain("Do not tell the other person that abuse came up");
  });

  it("does not tell the mediator to give safety as the reason", () => {
    const stops = DILEMMAS.flatMap((d) => Object.values(d.actions)).filter((a) => a.steps);
    expect(stops).toHaveLength(2);
    stops.forEach((a) => expect(a.text).not.toMatch(/frame it as protecting/i));
  });
});

describe("the next family", () => {
  const firstFamily = () => {
    render(<DecisionEngine />);
    open(DV);
    answer("yes", "yes", "yes", "yes");
    fireEvent.change(screen.getByLabelText("Your Notes (confidential)"), { target: { value: "Family one was hurt in May" } });
    expect(text()).toContain("Proceed with Modifications");
  };

  it("sees whose day the saved answers are from before relying on them", () => {
    firstFamily();
    vi.setSystemTime(new Date(2027, 0, 4, 9, 0));
    reopen();
    expect(text()).toContain("Saved December 28, 2026: Proceed with Modifications");
    open(DV);
    expect(text()).toContain("These answers were saved on December 28, 2026.");
  });

  it("starts clean after Start a new case, with nothing left behind, and can undo it", async () => {
    firstFamily();
    await download();
    expect(saved().history).toEqual([{ date: "2026-12-28", dilemma: DV, result: "Proceed with Modifications", level: "permitted" }]);
    reopen();
    press("Start a new case");
    expect(text()).not.toContain("Proceed with Modifications, ");
    expect(saved().answers).toEqual({});
    expect(saved().notes).toEqual({});
    expect(JSON.stringify(saved())).not.toContain("Family one");
    press("Undo");
    expect(saved().notes["dv-proceed"]).toBe("Family one was hurt in May");
    expect(Object.keys(saved().answers)).toHaveLength(4);
  });

  it("can start clean in the same visit too", () => {
    firstFamily();
    press("Back");
    expect(text()).toContain("This tool holds one case at a time.");
    press("Start a new case");
    expect(saved().answers).toEqual({});
    expect(saved().notes).toEqual({});
    expect(text()).not.toContain("Proceed with Modifications");
  });

  it("does not get the last family's notes in its file after one decision is cleared", async () => {
    firstFamily();
    press("Clear answers and notes");
    expect(screen.getByLabelText("Your Notes (confidential)").value).toBe("");
    answer("no");
    const file = await download();
    expect(file.body).toContain("Screen First");
    expect(file.body).not.toContain("Family one");
  });

  it("lets a mediator who is still with the same family keep the answers", () => {
    firstFamily();
    reopen();
    open(DV);
    press("Same family, keep them");
    expect(text()).not.toContain("These answers were saved on");
    expect(text()).toContain("Proceed with Modifications");
  });

  it("removes notes that an older version kept out of sight in the decision history", () => {
    localStorage.setItem(KEY, JSON.stringify({ answers: {}, notes: {}, history: [{ date: "2026-12-01", dilemma: DV, result: "Do Not Proceed", level: "required", notes: "Hidden note" }] }));
    render(<DecisionEngine />);
    expect(text()).toContain("2026-12-01");
    expect(localStorage.getItem(KEY)).not.toContain("Hidden note");
  });
});

describe("dates", () => {
  it("uses this device's day, not tomorrow's, for an evening decision", async () => {
    render(<DecisionEngine />);
    open(END);
    answer("yes");
    const file = await download();
    expect(file.name).toBe("decision-terminate-vs-suspend-2026-12-28.txt");
    expect(saved().history[0].date).toBe("2026-12-28");
  });
});
