// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import RiskAssessment, { DOMAINS } from "../app/risk-assessment.jsx";

const KEY = "mediation-risk-assessment";

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); });

/** Answer the first `count` indicators "Yes" by clicking the buttons a person would. */
function answerYes(count) {
  // Each question is a radio group with Yes, Sometimes and No.
  const yesButtons = screen.getAllByRole("radio", { name: "Yes" });
  expect(yesButtons.length).toBeGreaterThanOrEqual(count);
  yesButtons.slice(0, count).forEach((b) => fireEvent.click(b));
}

describe("the abuse screening tool keeps answers in the open page only", () => {
  it("writes nothing to the browser while answers and notes are entered and results are viewed", () => {
    render(<RiskAssessment />);
    answerYes(4);
    expect(screen.getByText(new RegExp(`^4/${DOMAINS.reduce((n, d) => n + d.indicators.length, 0)} answered$`))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View Results" }));
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("starts empty when the page is opened again", () => {
    const first = render(<RiskAssessment />);
    answerYes(3);
    first.unmount();
    render(<RiskAssessment />);
    expect(screen.getByText(/^0\/\d+ answered$/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear All" })).toBeNull();
  });

  it("deletes answers an earlier version saved, and never shows them", () => {
    localStorage.setItem(KEY, JSON.stringify({ responses: { phys_strangulation: "yes", phys_weapon: "yes" }, notes: "private note" }));
    localStorage.setItem("mediation-parenting-plan", JSON.stringify({ kept: true }));
    render(<RiskAssessment />);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(screen.getByText(/^0\/\d+ answered$/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("private note");
    // Another tool's saved work is left alone.
    expect(localStorage.getItem("mediation-parenting-plan")).not.toBeNull();
  });

  it("says in its notice that answers are not saved, with the crisis numbers unchanged", () => {
    render(<RiskAssessment />);
    const notice = document.querySelector("[data-educational-notice]").textContent;
    expect(notice).toContain("This tool does not save your answers: opening another tool, or closing or reloading the page, clears them.");
    expect(notice).not.toContain("is saved only in this browser");
    expect(notice).toContain("In danger now? Call 911. Crisis support: call or text 988. National Domestic Violence Hotline: 1-800-799-7233.");
  });

  it("does not ask before the page is left, so it can be closed fast", () => {
    render(<RiskAssessment />);
    answerYes(2);
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(false);
  });
});

describe("the source", () => {
  const src = readFileSync(path.join(process.cwd(), "app/risk-assessment.jsx"), "utf8");

  it("never reads or writes answers in browser storage", () => {
    expect(src).not.toMatch(/localStorage\.(setItem|getItem)\(/);
    expect(src).not.toMatch(/sessionStorage|indexedDB|document\.cookie/);
  });

  it("stays a single self-contained file", () => {
    const imports = src.match(/^import .*$/gm) ?? [];
    expect(imports).toEqual(['import { useState, useEffect, useMemo } from "react";']);
  });
});
