// @vitest-environment jsdom
// In a US evening it is already tomorrow in UTC. A record made that evening must carry the day on the
// person's own clock, because a mediator may need to show when a screening or a conflict check was done.
import { readFileSync, readdirSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ConflictCheck from "../app/conflict-check.jsx";
import MediatorDashboard from "../app/mediator-dashboard.jsx";
import RiskAssessment from "../app/risk-assessment.jsx";
import SessionTimer from "../app/session-timer.jsx";
import { todayISO } from "../app/utils.js";

const press = (name) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
let files;

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 21, 30)); // Monday, December 28, 9:30 PM. In UTC it is the 29th.
  localStorage.clear();
  files = [];
  Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { files.push(this.download); });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("a record made in the evening carries that day's date", () => {
  it("the test itself runs in an evening when UTC is a day ahead", () => {
    expect(new Date().toISOString().slice(0, 10)).toBe("2026-12-29");
    expect(todayISO()).toBe("2026-12-28");
  });

  it("Mediator Dashboard, for a new case", () => {
    render(<MediatorDashboard />);
    fireEvent.change(screen.getByLabelText(/New case/i), { target: { value: "Case 7" } });
    fireEvent.keyDown(screen.getByLabelText(/New case/i), { key: "Enter" });
    expect(JSON.parse(localStorage.getItem("mediation-mediator-dashboard")).recentCases[0]).toMatchObject({ label: "Case 7", date: "2026-12-28" });
  });

  it("Risk Assessment, for the screening file", () => {
    render(<RiskAssessment />);
    fireEvent.click(screen.getAllByRole("radio", { name: "No" })[0]);
    press("View Results");
    press(/Download/);
    expect(files).toEqual(["risk-assessment-2026-12-28.txt"]);
  });

  it("Session Timer, for the invoice and the session file", () => {
    localStorage.setItem("mediation-session-timer", JSON.stringify({ sessions: [{ id: 1, caseLabel: "Case 7", sessionType: "joint", format: "in-person", date: "2026-12-28", durationMs: 3600000, cost: 250, notes: "" }] }));
    render(<SessionTimer />);
    press("Billing");
    press("Export Invoice");
    press("Session Log");
    press("Download JSON");
    expect(files).toEqual(["mediation-invoice-2026-12-28.txt", "mediation-sessions-2026-12-28.json"]);
  });

  it("Conflict Check, for the day of the check, even when it is downloaded later", () => {
    render(<ConflictCheck />);
    press("Conflict Check");
    fireEvent.change(screen.getByLabelText("Party A Name *"), { target: { value: "Pat Doe" } });
    fireEvent.change(screen.getByLabelText("Party B Name *"), { target: { value: "Sam Roe" } });
    press("Run Conflict Check");
    press("Document this check");
    vi.setSystemTime(new Date(2026, 11, 30, 10, 0));
    press("Document this check");
    expect(files).toEqual(["conflict-check-2026-12-28.txt", "conflict-check-2026-12-28.txt"]);
  });
});

it("no tool takes a day from UTC", () => {
  const bad = readdirSync("app").filter((f) => /\.jsx?$/.test(f)).flatMap((f) =>
    readFileSync(`app/${f}`, "utf8").split("\n").map((line, i) => [`${f}:${i + 1}`, line]).filter(([, line]) => /toISOString\(\)\s*\.(slice|split|substring)/.test(line) && !line.includes("Date.UTC(")).map(([where]) => where));
  expect(bad).toEqual([]);
});
