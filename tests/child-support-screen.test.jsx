// @vitest-environment jsdom
// What a parent sees and downloads from Child Support Calc.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ChildSupportCalc from "../app/child-support-calc.jsx";

const KEY = "mediation-cs-calc";
const text = () => document.body.textContent;
/** Types into a field one character at a time, as a person does. */
const type = (label, value) => {
  const field = screen.getByLabelText(label);
  for (let i = 1; i <= value.length; i++) fireEvent.change(field, { target: { value: value.slice(0, i) } });
};
const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const download = async () => {
  let blob, name;
  Object.assign(URL, { createObjectURL: (b) => { blob = b; return "blob:x"; }, revokeObjectURL: () => {} });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { name = this.download; });
  fireEvent.click(screen.getByRole("button", { name: "Download" }));
  click.mockRestore();
  return { name, body: await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsText(blob); }) };
};

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 21, 30)); // 9:30 PM. In UTC it is already the 29th.
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("the estimate on screen", () => {
  it("names the higher earner when time is about equal, in Missouri, with the reason and the official form", () => {
    render(<ChildSupportCalc />);
    choose("State", "mo");
    type("Parent A Monthly Income ($)", "2000");
    type("Parent B Monthly Income ($)", "8000");
    expect(text()).toContain("Parent B pays Parent A");
    expect(text()).toContain("$615");
    expect(text()).toContain("Missouri presumes that the higher earner pays. Parent B has 80% of both incomes, less a 34% credit for nights.");
    expect(screen.getByRole("link", { name: "Missouri's Form 14 and directions" }).getAttribute("href")).toBe("https://www.courts.mo.gov/file.jsp?id=8301");
  });

  it("shows no number and no payer when states would not agree", () => {
    render(<ChildSupportCalc />);
    type("Parent A Monthly Income ($)", "2000");
    type("Parent B Monthly Income ($)", "8000");
    type("Parent A Overnights/Year", "150");
    expect(text()).toContain("No Estimate");
    expect(text()).toContain("States would not agree on who pays here. Parent A has fewer nights, but Parent B earns more.");
    expect(text()).not.toMatch(/Parent [AB] pays Parent [AB]/);
    expect(text()).not.toContain("Per Month");
  });

  it("asks for income before or after taxes, to suit the state", () => {
    render(<ChildSupportCalc />);
    choose("State", "mo");
    expect(screen.getByRole("heading", { name: "Monthly Income, Before Taxes" })).toBeTruthy();
    for (const state of ["fl", "ca", "tx"]) {
      choose("State", state);
      expect(screen.getByRole("heading", { name: "Monthly Income, After Taxes" }), state).toBeTruthy();
    }
  });

  it("asks who pays a cost as soon as one is entered, and counts it once that is chosen", () => {
    render(<ChildSupportCalc />);
    choose("State", "mo");
    type("Parent A Monthly Income ($)", "6000");
    type("Parent B Monthly Income ($)", "4000");
    type("Parent A Overnights/Year", "100");
    expect(screen.queryByLabelText("Who pays it now?")).toBeNull();
    type("Childcare ($/mo)", "800");
    expect(text()).toContain("Not counted yet: childcare. Choose who pays it now.");
    expect(text()).toContain("$669");
    choose("Who pays it now?", "B");
    expect(text()).not.toContain("Not counted yet");
    expect(text()).toContain("$1,149");
  });

  it("opens an estimate saved before this version, without guessing who pays a cost", () => {
    localStorage.setItem(KEY, JSON.stringify({ state: "mo", incomeA: "6000", incomeB: "4000", children: "1", overnightsA: "100", healthcare: "0", childcare: "800", parentAName: "Pat", parentBName: "Sam" }));
    render(<ChildSupportCalc />);
    expect(text()).toContain("Pat pays Sam");
    expect(text()).toContain("Not counted yet: childcare.");
  });
});

describe("the downloaded file", () => {
  it("says the same as the screen, with today's date", async () => {
    render(<ChildSupportCalc />);
    choose("State", "fl");
    type("Parent A Monthly Income ($)", "2000");
    type("Parent B Monthly Income ($)", "8000");
    type("Childcare ($/mo)", "300");
    const { name, body } = await download();
    expect(name).toBe("child-support-estimate-2026-12-28.txt");
    expect(body).toContain("Parent B pays Parent A");
    expect(body).toContain("Per month: $644");
    expect(body).toContain("Parent A monthly income, after taxes: $2,000");
    expect(body).toContain("Childcare, monthly: $300 (who pays it was not chosen)");
    expect(body).toContain("Not counted yet: childcare.");
    expect(body).toContain("Florida weighs income against time.");
    expect(body).toContain("https://www.flsenate.gov/Laws/Statutes/2025/61.30");
  });

  it("gives no number when the screen gives none", async () => {
    render(<ChildSupportCalc />);
    choose("State", "tx");
    type("Parent A Monthly Income ($)", "2000");
    type("Parent B Monthly Income ($)", "8000");
    const { body } = await download();
    expect(body).toContain("  No number");
    expect(body).toContain("It does not say who that is when time is nearly equal");
    expect(body).not.toMatch(/ pays Parent/);
  });
});
