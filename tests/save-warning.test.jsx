// @vitest-environment jsdom
// A browser can block storage, or run out of it. Every tool once said "saved only in this browser" even then,
// and the person found out when the answers were gone. Now the notice says so while there is time to keep a copy.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AgreementGenerator from "../app/agreement-generator.jsx";
import CostEstimator from "../app/cost-estimator.jsx";
import ParentingPlanBuilder from "../app/parenting-plan-builder.jsx";
import RiskAssessment from "../app/risk-assessment.jsx";
import SessionTimer from "../app/session-timer.jsx";

const modules = import.meta.glob("../app/*.jsx", { eager: true, import: "default" });
const nameOf = (path) => path.split("/").pop().replace(".jsx", "");
// Risk Assessment never saves, and Session Timer saves only when a button is pressed. Both have their own tests.
const TOOLS = Object.entries(modules).map(([path, Tool]) => [nameOf(path), Tool]).filter(([n]) => !["risk-assessment", "session-timer"].includes(n));

const WARNING = "Your entries are not being saved.";
const SAVED = "What you enter is saved only in this browser on this device.";
const page = () => document.body.textContent;
const alertText = () => document.querySelector("[data-educational-notice] [role=alert]").textContent;
const block = () => vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("covers every tool that saves", () => {
  expect(TOOLS.length).toBeGreaterThanOrEqual(18);
});

describe.each(TOOLS)("%s", (_name, Tool) => {
  it("warns when the browser does not save, and stops saying it is saved", () => {
    block();
    render(<Tool />);
    expect(alertText()).toContain(WARNING);
    expect(page()).not.toContain(SAVED);
  });

  it("does not warn when saving works", () => {
    render(<Tool />);
    expect(page()).not.toContain(WARNING);
    expect(page()).toContain(SAVED);
  });
});

it("tells a person to keep a copy only if that is safe", () => {
  block();
  render(<CostEstimator />);
  expect(alertText()).toContain("If it is safe to keep a copy");
});

it("keeps the warning when a tool changes screens", () => {
  block();
  render(<ParentingPlanBuilder />);
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  const heading = () => document.querySelector("h2").textContent;
  const before = heading();
  fireEvent.click(screen.getByRole("button", { name: /^View summary of/ }));
  expect(heading()).not.toBe(before);
  expect(alertText()).toContain(WARNING);
});

it("takes the warning away when saving works again", () => {
  const blocked = block();
  render(<AgreementGenerator />);
  expect(page()).toContain(WARNING);
  blocked.mockRestore();
  fireEvent.change(document.getElementById("var-parentA"), { target: { value: "Parent A" } });
  expect(page()).not.toContain(WARNING);
});

it("Session Timer warns when a session cannot be saved", () => {
  block();
  render(<SessionTimer />);
  expect(page()).not.toContain(WARNING);
  fireEvent.click(screen.getAllByRole("button").find((b) => /^start/i.test(b.textContent.trim())));
  expect(page()).toContain(WARNING);
});

it("Risk Assessment still says it does not save, and never warns", () => {
  block();
  render(<RiskAssessment />);
  expect(page()).toContain("This tool does not save your answers");
  expect(page()).not.toContain(WARNING);
});
