// @vitest-environment jsdom
// One tap once erased a whole agreement, a year of billing or a screening. Every button that erases a lot now
// asks first, and does nothing until the person says yes.
import { readFileSync, readdirSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AgreementGenerator from "../app/agreement-generator.jsx";
import CaseAnalytics from "../app/case-analytics.jsx";
import CETracker from "../app/ce-tracker.jsx";
import ComplianceDashboard from "../app/compliance-dashboard.jsx";
import ComplianceTracker from "../app/compliance-tracker.jsx";
import FinancialDisclosure from "../app/financial-disclosure.jsx";
import IntakeWorkflow from "../app/intake-workflow.jsx";
import MediationPrep from "../app/mediation-prep.jsx";
import ParentingPlanBuilder from "../app/parenting-plan-builder.jsx";
import PartyWelcome from "../app/party-welcome.jsx";
import RiskAssessment from "../app/risk-assessment.jsx";
import SessionTimer from "../app/session-timer.jsx";
import TrainingSimulator from "../app/training-simulator.jsx";

const press = (name) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
const page = () => document.body.textContent;
/** Press Erase after reading the question, not in the same instant. */
const pressErase = () => { vi.advanceTimersByTime(1000); press("Erase"); };
const kept = () => JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()));
const SESSION = { id: 1, caseLabel: "Case 7", type: "Joint Session", date: "2026-12-01", start: "09:00", duration: 60, notes: "MARK" };

// For each tool: how a person gets something into it, and the button that erases it. "MARK" is what they typed.
const TOOLS = [
  ["Agreement Generator", AgreementGenerator, () => fireEvent.change(document.getElementById("var-parentA"), { target: { value: "MARK" } }), "Clear All"],
  ["Case Analytics", CaseAnalytics, () => { press("+ Log Case"); fireEvent.change(screen.getByLabelText("Case Label *"), { target: { value: "MARK" } }); press("Log Case"); }, "Clear All Cases"],
  ["CE Tracker", CETracker, () => { press("+ Add Training"); fireEvent.change(screen.getByLabelText("Title *"), { target: { value: "MARK" } }); fireEvent.change(screen.getByLabelText("Hours *"), { target: { value: "2" } }); fireEvent.click(screen.getAllByRole("checkbox")[0]); press("Save Training"); }, "Clear All"],
  ["Compliance Dashboard", ComplianceDashboard, () => fireEvent.click(screen.getAllByRole("radio")[0]), "Clear all"],
  ["Compliance Tracker", ComplianceTracker, () => { press("+ Add Item"); fireEvent.change(document.querySelector("input:not([type=date]):not([type=checkbox])"), { target: { value: "MARK" } }); press(/^(Add|Save)/); }, "Clear All"],
  ["Financial Disclosure", FinancialDisclosure, () => { fireEvent.change(document.getElementById("inc-employment"), { target: { value: "6000" } }); press("Summary"); }, "Start Over"],
  ["Intake Workflow", IntakeWorkflow, () => { press(/1\. Conflict Check/); fireEvent.change(document.querySelector("textarea"), { target: { value: "MARK" } }); }, "Clear All"],
  ["Mediation Prep", MediationPrep, () => { press(/Your Issues/); fireEvent.click(screen.getAllByRole("checkbox")[0]); press(/Summary/); }, "Start Over"],
  ["Parenting Plan Builder", ParentingPlanBuilder, () => { fireEvent.click(screen.getAllByRole("checkbox")[0]); fireEvent.change(document.querySelector("textarea"), { target: { value: "MARK" } }); }, "Clear all"],
  ["Party Welcome", PartyWelcome, () => { press(/first mediation|new to mediation/i); fireEvent.click(screen.getAllByRole("checkbox")[0]); }, "Start Over"],
  ["Session Timer", SessionTimer, () => { cleanup(); localStorage.setItem("mediation-session-timer", JSON.stringify({ sessions: [SESSION] })); render(<SessionTimer />); press(/History|Sessions|Log/); }, "Clear All Sessions"],
  ["Training Simulator", TrainingSimulator, () => { press(/Not attempted/); fireEvent.click(document.querySelectorAll("button[style*='text-align: left']")[0]); }, "Reset All"],
];

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 28, 9, 0)); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe.each(TOOLS)("%s", (_name, Tool, fill, button) => {
  it("asks before it erases, and keeps everything until then", () => {
    render(<Tool />);
    const empty = kept();
    fill();
    const full = kept();
    expect(full).not.toBe(empty);

    press(button);
    expect(page()).toMatch(/Erase .+\? You cannot undo this\./);
    expect(kept()).toBe(full);
    expect(document.activeElement.textContent).toBe("Keep"); // Enter or Space by accident keeps it.

    press("Keep");
    expect(kept()).toBe(full);
    expect(page()).not.toContain("You cannot undo this.");
    expect(document.activeElement.textContent).toBe(button); // Someone using a keyboard is not sent to the top.

    press(button);
    press("Erase"); // The second tap of a double tap.
    expect(kept()).toBe(full);
    pressErase();
    expect(kept()).not.toContain("MARK");
    expect(kept()).not.toBe(full);
    expect(page()).not.toContain("You cannot undo this.");
    cleanup();
    render(<Tool />);
    expect(page()).not.toContain("MARK");
  });
});

it("asks before it erases a screening, which is never saved", () => {
  render(<RiskAssessment />);
  fireEvent.click(screen.getAllByRole("radio", { name: "Yes" })[0]);
  press("Clear All");
  press("Keep");
  expect(page()).toMatch(/\b1\/\d+ answered/);
  press("Clear All");
  pressErase();
  expect(page()).toMatch(/\b0\/\d+ answered/);
});

it("erases only the case it names in Session Timer", () => {
  localStorage.setItem("mediation-session-timer", JSON.stringify({ sessions: [SESSION, { ...SESSION, id: 2, caseLabel: "Case 8" }] }));
  render(<SessionTimer />);
  press(/History|Sessions|Log/);
  press('Clear "Case 7"');
  expect(page()).toContain('Erase every session for "Case 7"? You cannot undo this.');
  pressErase();
  expect(JSON.parse(localStorage.getItem("mediation-session-timer")).sessions.map((s) => s.caseLabel)).toEqual(["Case 8"]);
});

describe("in every tool", () => {
  const tools = readdirSync("app").filter((f) => f.endsWith(".jsx")).map((f) => [f, readFileSync(`app/${f}`, "utf8")]);
  const copies = tools.map(([, src]) => src.match(/function EraseButton\([\s\S]*?\n\}\n/)?.[0]).filter(Boolean);

  it("no button erases everything by itself", () => {
    const bad = tools.filter(([, src]) => /<button[^>]*onClick=\{(\(\) => )?(clearAll|resetAll|resetPath|clearByCase)\b/.test(src)).map(([file]) => file);
    expect(bad).toEqual([]);
  });

  it("the ask-first button is the same", () => {
    expect(copies.length).toBe(13);
    expect(new Set(copies).size).toBe(1);
  });
});
