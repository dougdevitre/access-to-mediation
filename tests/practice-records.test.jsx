// @vitest-environment jsdom
// A mediator may show these records to a court, a funder or a licensing board. None of them may say that
// screening was done, or that a case is ready, when nobody recorded it.
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ComplianceDashboard, { AUDIT_SECTIONS, rateItems } from "../app/compliance-dashboard.jsx";
import IntakeWorkflow from "../app/intake-workflow.jsx";
import CaseAnalytics from "../app/case-analytics.jsx";

const page = () => document.body.textContent.replace(/\s+/g, " ");
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
/** Click a download button and return the file's name and text. */
async function download(name) {
  let blob, file;
  Object.assign(URL, { createObjectURL: (b) => { blob = b; return "blob:x"; }, revokeObjectURL: () => {} });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { file = this.download; });
  press(name);
  click.mockRestore();
  return { file, body: await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsText(blob); }) };
}

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 21, 30)); // 9:30 PM. In UTC it is already the 29th.
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("Compliance Dashboard", () => {
  const ABUSE = AUDIT_SECTIONS.findIndex((s) => s.title === "Domestic Abuse Screening");
  const answers = (pick) => Object.fromEntries(AUDIT_SECTIONS.flatMap((s, i) => s.items.map((_, j) => [`${i}-${j}`, pick(s, i, j)])).filter(([, a]) => a));
  const open = (saved) => {
    localStorage.setItem("mediation-compliance-audit", JSON.stringify(saved));
    render(<ComplianceDashboard />);
    press("View Results");
  };

  it("does not call a practice Strong when it never screens for abuse", async () => {
    // Regression: No to all five abuse screening items and Yes to the other 54 was "92%, Strong".
    open(answers((s, i) => (i === ABUSE ? "no" : "yes")));
    expect(screen.getByRole("heading", { level: 3, name: "Overall: Action required" })).toBeTruthy();
    expect(page()).not.toMatch(/Strong|92%/);
    expect(page()).toContain("54Yes");
    const { file, body } = await download("Download Report");
    expect(body).toContain("Overall: Action required");
    expect(body).toContain("Domestic Abuse Screening (2025-V, SHALL): Action required [0 of 5 Yes, 0 not answered]");
    expect(body).not.toMatch(/Strong|92%/);
    expect(file).toBe("compliance-audit-2026-12-28.txt");
  });

  it("gives no rating for one Yes and 58 blanks", async () => {
    open({ "0-0": "yes" });
    expect(screen.getByRole("heading", { level: 3, name: "Overall: Not finished" })).toBeTruthy();
    expect(page()).not.toMatch(/100%|Strong|Full compliance|Every item is marked Yes/);
    expect(page()).toContain("58Not answered");
    const { body } = await download("Download Report");
    expect(body).toContain("Overall: Not finished");
    expect(body).toContain("1 Yes | 0 Partial | 0 No | 58 not answered");
  });

  it.each([
    ["every item Yes", [["SHALL", "yes"], ["SHOULD", "yes"]], "All items met"],
    ["one Partial on a shall item", [["SHALL", "yes"], ["SHALL", "partial"]], "Needs attention"],
    ["one No on a should item", [["SHALL", "yes"], ["SHOULD", "no"]], "Needs attention"],
    ["one No on a shall item", [["SHALL", "no"], ["SHALL", "yes"], ["SHOULD", "yes"]], "Action required"],
    ["one No on a shall item, the rest blank", [["SHALL", "no"], ["SHALL", undefined]], "Action required"],
    ["one blank", [["SHALL", "yes"], ["SHALL", undefined]], "Not finished"],
    ["nothing answered", [["SHALL", undefined], ["SHOULD", undefined]], "Not assessed"],
  ])("%s", (_what, items, rating) => {
    expect(rateItems(items.map(([level, answer]) => ({ level, answer })))).toBe(rating);
  });

  it("rates the same way in the one-page demo", () => {
    const source = readFileSync("docs/index.html", "utf8").match(/function cdRate\(items\)\{[\s\S]*?\n\}/)[0];
    const cdRate = new Function(`${source}; return cdRate;`)();
    const levels = ["SHALL", "SHOULD"], marks = ["yes", "partial", "no", undefined];
    const items = levels.flatMap((level) => marks.map((answer) => ({ level, answer })));
    for (const a of items) for (const b of items) for (const c of items) expect(cdRate([a, b, c])).toBe(rateItems([a, b, c]));
  });

  it("says who did the rating when every item is Yes", () => {
    open(answers(() => "yes"));
    expect(screen.getByRole("heading", { level: 3, name: "Overall: All items met" })).toBeTruthy();
    expect(page()).toContain("Every item is marked Yes. This is your own rating. Nobody else has checked it.");
  });
});

describe("Intake Workflow", () => {
  const openStep = (title) => { const b = screen.getByRole("button", { name: title }); if (b.getAttribute("aria-expanded") === "false") fireEvent.click(b); };
  const tick = (label) => fireEvent.click(screen.getByRole("checkbox", { name: label }));
  const complete = () => screen.getByRole("button", { name: "Mark Step Complete" });
  /** Check every box in the open step that is still blank. A "Not needed" box is left alone. */
  const tickAll = () => screen.getAllByRole("checkbox").filter((b) => !b.checked && !b.disabled && !/^Not needed/.test(b.closest("label").textContent)).forEach((b) => fireEvent.click(b));
  const finish = (title) => { openStep(title); tickAll(); fireEvent.click(complete()); };

  it("cannot mark a case ready before anyone is screened", async () => {
    render(<IntakeWorkflow />);
    openStep(/8\. Case Ready/);
    tickAll();
    expect(complete().disabled).toBe(true);
    expect(page()).toContain("Finish these first: 1. Conflict Check; 2. Individual Pre-Mediation Session — Party A; 3. Individual Pre-Mediation Session — Party B; 4. Safety Assessment; 5. Fee Disclosure; 6. Technology Consent (if using ODR); 7. Agreement to Mediate.");
    const { file, body } = await download("Export Checklist");
    expect(body).toContain("8. Case Ready [IN PROGRESS]");
    expect(body).toContain("[ ] Steps 1 to 7 are complete");
    expect(file).toBe("intake-checklist-2026-12-28.txt");
  });

  it("cannot finish the agreement to mediate before both people are screened", () => {
    render(<IntakeWorkflow />);
    openStep(/7\. Agreement to Mediate/);
    tickAll();
    expect(complete().disabled).toBe(true);
    expect(page()).toContain("Screen each person before you ask for consent to mediate (Standard V(A)).");
  });

  it("does not make a mediator claim a waiver that never existed", async () => {
    render(<IntakeWorkflow />);
    openStep(/1\. Conflict Check/);
    tick("Run conflict check against current/past cases");
    tick("Not needed: no conflict found");
    expect(complete().disabled).toBe(true); // The waiver is still unanswered.
    tick("Not needed: no conflict to waive");
    expect(complete().disabled).toBe(false);
    fireEvent.click(complete());
    const { body } = await download("Export Checklist");
    expect(body).toContain("1. Conflict Check [COMPLETED]");
    expect(body).toContain("[not needed] Obtain written waiver if proceeding with disclosed conflict (no conflict to waive)");
    expect(body).not.toContain("[x] Obtain written waiver");
  });

  it("never records both done and not needed", () => {
    render(<IntakeWorkflow />);
    openStep(/1\. Conflict Check/);
    const done = screen.getByRole("checkbox", { name: "Obtain written waiver if proceeding with disclosed conflict" });
    const notNeeded = screen.getByRole("checkbox", { name: "Not needed: no conflict to waive" });
    fireEvent.click(done);
    fireEvent.click(notNeeded);
    expect([done.checked, notNeeded.checked]).toEqual([false, true]);
    fireEvent.click(done);
    expect([done.checked, notNeeded.checked]).toEqual([true, false]);
  });

  it("offers no way around the abuse screening", () => {
    render(<IntakeWorkflow />);
    for (const step of [/2\. .*Party A/, /3\. .*Party B/]) {
      openStep(step);
      const box = screen.getByRole("checkbox", { name: "Conduct domestic abuse screening" });
      expect(box.closest("label").nextElementSibling?.textContent ?? "").not.toMatch(/^Not needed/);
      expect(screen.queryByRole("button", { name: /Skip/ })).toBeNull();
    }
  });

  it("is ready when every step is done, and stops being ready when one is reopened", () => {
    render(<IntakeWorkflow />);
    [/^1\./, /^2\./, /^3\./, /^4\./, /^5\./].forEach(finish);
    openStep(/^6\./);
    press("Skip (In-Person)");
    finish(/^7\./);
    openStep(/^8\./);
    expect(screen.getByRole("checkbox", { name: /Steps 1 to 7 are complete/ }).checked).toBe(true);
    tickAll();
    fireEvent.click(complete());
    expect(page()).toContain("Intake Complete");
    expect(page()).toContain("Keep watching for abuse and safety concerns in every session.");
    openStep(/^2\./);
    press("Reopen Step");
    expect(page()).not.toContain("Intake Complete");
    expect(page()).toContain("Overall Progress: 3/7 steps"); // Steps 4, 7 and 8 rest on step 2.
  });

  it("does not trust a case marked ready by the old version", async () => {
    render(<IntakeWorkflow />); // Saves an empty checklist in today's shape.
    const saved = JSON.parse(localStorage.getItem("mediation-intake-workflow"));
    cleanup();
    for (const id of Object.keys(saved.steps)) delete saved.steps[id].notNeeded;
    saved.steps["case-ready"] = { checked: { "prerequisites-done": true, "schedule-session": true, "prepare-agenda": true }, completed: true, skipped: false, notes: "" };
    localStorage.setItem("mediation-intake-workflow", JSON.stringify(saved));
    render(<IntakeWorkflow />);
    const { body } = await download("Export Checklist");
    expect(body).toContain("8. Case Ready [IN PROGRESS]");
    expect(body).toContain("Overall Progress: 0/8 steps completed");
  });
});

describe("Case Analytics", () => {
  const KEY = "mediation-case-analytics";
  const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const log = (name, more = {}) => {
    press("+ Log Case");
    fill("Case Label *", name);
    Object.entries(more).forEach(([label, value]) => fill(label, value));
    press("Log Case");
  };
  const oldCase = (over) => ({ id: 1, label: "Old", type: "Divorce", referral: "Self-referred", sessions: 0, hours: 0, children: 0, fees: 0, outcome: "Full Agreement", dvScreened: true, dateOpened: "", dateClosed: "", notes: "", ...over });

  it("records nothing that was not entered", async () => {
    // Regression: typing only a name showed 100% agreement and 100% screened.
    render(<CaseAnalytics />);
    log("Case 1");
    expect(page()).not.toContain("100%");
    expect(page()).toContain("No outcome recorded");
    expect(page()).toContain("0 of 1Screened for Abuse");
    const saved = JSON.parse(localStorage.getItem(KEY)).cases[0];
    expect([saved.outcome, saved.dvScreened, saved.type, saved.referral]).toEqual(["", "", "", ""]);
    const { file, body } = await download("Download Report");
    expect(body).toContain("Screened for abuse: 0 of 1 (1 not recorded)");
    expect(body).toContain("Agreement rate: no outcomes recorded yet");
    expect(body).not.toContain("Full Agreement");
    expect(file).toBe("practice-analytics-2026-12-28.txt");
  });

  it("counts only what was recorded", async () => {
    render(<CaseAnalytics />);
    log("A", { Outcome: "Full Agreement", "Screened for Abuse": "yes" });
    log("B", { Outcome: "No Agreement", "Screened for Abuse": "no" });
    log("C");
    expect(page()).toContain("50%Agreement Rate(1 of 2 with an outcome)");
    expect(page()).toContain("1 of 3Screened for Abuse(1 not recorded)");
    const { body } = await download("Download Report");
    expect(body).toContain("Agreement rate: 50% (1 of 2 cases with an outcome, full or partial)");
    expect(body).toContain("Screened for abuse: 1 of 3 (1 not recorded)");
  });

  it("does not start a new case with the last case's details", () => {
    localStorage.setItem(KEY, JSON.stringify({ cases: [oldCase({ dvScreened: "yes" })] }));
    render(<CaseAnalytics />);
    press("Edit");
    press("Cancel");
    press("+ Log Case");
    expect(screen.getByLabelText("Case Label *").value).toBe("");
    expect(screen.getByLabelText("Outcome").value).toBe("");
    expect(screen.getByLabelText("Screened for Abuse").value).toBe("");
  });

  it("asks for a check of cases logged when the form filled itself in", async () => {
    localStorage.setItem(KEY, JSON.stringify({ cases: [oldCase({ id: 1, label: "One" }), oldCase({ id: 2, label: "Two" }), oldCase({ id: 3, label: "Three" })] }));
    render(<CaseAnalytics />);
    const note = "3 cases may be wrong. An older form started every case as \"Full Agreement\" and \"DV screening completed.\"";
    expect(page()).toContain(note);
    expect((await download("Download Report")).body).toContain(note);
    fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    expect(screen.getByLabelText("Screened for Abuse").value).toBe("yes");
    fill("Screened for Abuse", "no");
    press("Update Case");
    expect(page()).toContain("2 cases may be wrong.");
    press("They are right");
    expect(page()).not.toContain("may be wrong");
    expect(page()).toContain("2 of 3Screened for Abuse");
    expect(JSON.parse(localStorage.getItem(KEY)).cases.map((c) => c.dvScreened)).toEqual(["no", "yes", "yes"]);
  });

  it("puts a case closed on January 1 in the right year", () => {
    vi.setSystemTime(new Date(2027, 0, 5, 9, 0));
    localStorage.setItem(KEY, JSON.stringify({ cases: [oldCase({ label: "New year", dvScreened: "yes", dateClosed: "2027-01-01" }), oldCase({ id: 2, label: "Last year", dvScreened: "yes", dateClosed: "2026-12-31" })] }));
    render(<CaseAnalytics />);
    press("This Year");
    expect(page()).toContain("New year");
    expect(page()).not.toContain("Last year");
  });
});
