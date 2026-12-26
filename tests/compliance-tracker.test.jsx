// @vitest-environment jsdom
// One parent may show this tracker to the other, or to a lawyer. It must never say "overdue"
// when nothing is late, and it must never hide a date that was missed.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ComplianceTracker, { complianceScore, isOverdue, nextDueDate, startNextPeriod } from "../app/compliance-tracker.jsx";

const KEY = "mediation-post-compliance";
const item = (over = {}) => ({ id: 1, title: "Pay child support", category: "financial", dueDate: "2026-12-28", recurring: "none", notes: "", status: "pending", completions: [], ...over });
const open = (...items) => {
  localStorage.setItem(KEY, JSON.stringify({ items }));
  render(<ComplianceTracker />);
};
const page = () => document.body.textContent;
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const saved = () => JSON.parse(localStorage.getItem(KEY)).items;

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("overdue", () => {
  // Due Monday, December 28. The day, hour and minute are on the person's own clock.
  const moments = [
    ["the evening before", [27, 19, 0], false],
    ["the morning it is due", [28, 8, 0], false],
    ["the evening it is due", [28, 19, 0], false],
    ["the last minute it is due", [28, 23, 59], false],
    ["the first minute of the next day", [29, 0, 0], true],
  ];

  for (const zone of ["America/Chicago", "America/Los_Angeles", "UTC", "Asia/Tokyo"]) {
    it.each(moments)(`in ${zone}, %s`, (_when, [day, hour, minute], late) => {
      vi.stubEnv("TZ", zone);
      vi.setSystemTime(new Date(2026, 11, day, hour, minute));
      expect(isOverdue(item())).toBe(late);
    });
  }

  it("never applies to an item that is done or has no due date", () => {
    expect(isOverdue(item({ status: "done" }), "2027-06-01")).toBe(false);
    expect(isOverdue(item({ dueDate: "" }), "2027-06-01")).toBe(false);
  });

  it("is shown on screen and in the report only when it is true", async () => {
    let report;
    URL.createObjectURL = (blob) => { report = blob; return "blob:test"; };
    URL.revokeObjectURL = () => {};
    const name = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click() { name.push(this.download); });
    const text = () => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(report);
    });

    vi.setSystemTime(new Date(2026, 11, 28, 19, 0));
    open(item());
    expect(page()).toContain("Due: 2026-12-28");
    expect(page()).not.toMatch(/overdue item|Overdue: /);
    press("Download");
    expect(await text()).toContain("Overdue: 0");
    expect(await text()).not.toContain("[!]");
    expect(name[0]).toBe("compliance-report-2026-12-28.txt");

    cleanup();
    vi.setSystemTime(new Date(2026, 11, 29, 9, 0));
    render(<ComplianceTracker />);
    expect(page()).toContain("1 overdue item");
    expect(page()).toContain("Overdue: 2026-12-28");
    press("Download");
    expect(await text()).toContain("[!] Pay child support (due: 2026-12-28)");
  });
});

describe("the compliance score", () => {
  const today = "2026-12-28";
  const done = item({ status: "done" });
  const late = item({ dueDate: "2026-12-27" });
  const dueToday = item({ dueDate: today });
  const later = item({ dueDate: "2027-01-15" });
  const noDate = item({ dueDate: "" });

  it.each([
    ["nothing due yet", [dueToday, later, noDate], null],
    ["no items", [], null],
    ["one done, the rest not due yet", [done, dueToday, later, noDate], 100],
    ["one done, one overdue", [done, late, later], 50],
    ["two done, one overdue", [done, done, late], 67],
    ["only something overdue", [late, later], 0],
  ])("%s", (_what, items, score) => {
    expect(complianceScore(items, today)).toBe(score);
  });

  it("does not show a new agreement as 0%, on screen or in the report", async () => {
    let report;
    URL.createObjectURL = (blob) => { report = blob; return "blob:test"; };
    URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.setSystemTime(new Date(2026, 11, 28, 19, 0));
    open(dueToday, later);
    expect(page()).toContain("Nothing due yet");
    expect(page()).not.toMatch(/\b0%/);
    press("Download");
    const text = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(report);
    });
    expect(text).toContain("Compliance rate: nothing due yet");
    expect(text).not.toMatch(/\b0%/);
  });
});

describe("Reset Period", () => {
  it("gives what repeats its next due date, and leaves a finished one-time item finished", () => {
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0));
    open(
      item({ id: 1, dueDate: "2027-01-01", recurring: "monthly", status: "done" }),
      item({ id: 2, title: "Transfer the car title", dueDate: "2026-12-15", status: "done" }),
    );
    press("Reset Period");
    expect(page()).toContain("1 repeating item is ready for the next period.");
    expect(page()).toContain("Due: 2027-02-01");
    expect(page()).not.toMatch(/overdue item|Overdue: /);
    expect(saved().map((i) => i.status)).toEqual(["pending", "done"]);
    expect(saved()[1].dueDate).toBe("2026-12-15");
  });

  it("never wipes out a date that was missed", () => {
    vi.setSystemTime(new Date(2027, 0, 5, 9, 0));
    open(item({ dueDate: "2027-01-01", recurring: "monthly" }));
    press("Reset Period");
    expect(page()).toContain("Overdue: 2027-01-01");
    expect(page()).toContain("Nothing changed.");
  });

  it("does nothing more when it is pressed twice", () => {
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0));
    open(item({ dueDate: "2027-01-01", recurring: "monthly", status: "done" }));
    press("Reset Period");
    press("Reset Period");
    expect(saved()[0].dueDate).toBe("2027-02-01");
  });

  it("can be undone, until something else changes", () => {
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0));
    const before = item({ dueDate: "2027-01-01", recurring: "monthly", status: "done" });
    open(before);
    press("Reset Period");
    press("Undo");
    expect(saved()).toEqual([before]);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    press("Reset Period");
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("works for something that repeats with no due date", () => {
    expect(startNextPeriod([item({ dueDate: "", recurring: "weekly", status: "done" })])[0]).toMatchObject({ status: "pending", dueDate: "" });
  });
});

describe("the next due date", () => {
  it.each([
    ["weekly", "2026-12-28", "2027-01-04"],
    ["biweekly", "2026-12-28", "2027-01-11"],
    ["monthly", "2026-12-01", "2027-01-01"],
    ["quarterly", "2026-11-15", "2027-02-15"],
    ["annual", "2026-04-15", "2027-04-15"],
    ["weekly", "2027-03-08", "2027-03-15"], // the week US clocks change
  ])("%s: %s -> %s", (recurring, from, to) => {
    expect(nextDueDate(from, recurring)).toBe(to);
  });

  it("keeps the 31st through short months", () => {
    let items = [item({ dueDate: "2027-01-31", recurring: "monthly" })];
    const dates = [];
    for (let i = 0; i < 4; i++) {
      items = startNextPeriod(items.map((x) => ({ ...x, status: "done" })));
      dates.push(items[0].dueDate);
    }
    expect(dates).toEqual(["2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
  });

  it("keeps February 29 through ordinary years", () => {
    let items = [item({ dueDate: "2028-02-29", recurring: "annual" })];
    const dates = [];
    for (let i = 0; i < 4; i++) {
      items = startNextPeriod(items.map((x) => ({ ...x, status: "done" })));
      dates.push(items[0].dueDate);
    }
    expect(dates).toEqual(["2029-02-28", "2030-02-28", "2031-02-28", "2032-02-29"]);
  });
});
