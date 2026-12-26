// @vitest-environment jsdom
// A parent may agree to a payment because this worksheet says there is money left. It must not say so
// before taxes are counted, or when it has misread an amount.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FinancialDisclosure, { readMoney } from "../app/financial-disclosure.jsx";

const text = () => document.body.textContent;
const go = (section) => fireEvent.click(screen.getAllByRole("button", { name: section })[0]);
/** One letter at a time, in and out of the field, as a person types. */
const type = (label, value) => {
  const field = screen.getByLabelText(label);
  fireEvent.focus(field);
  for (let i = 1; i <= value.length; i++) fireEvent.change(field, { target: { value: value.slice(0, i) } });
  fireEvent.blur(field);
};
const PAY = "Employment income (gross monthly)";
const RENT = "Mortgage / rent";
const download = async () => {
  let blob, file;
  Object.assign(URL, { createObjectURL: (b) => { blob = b; return "blob:x"; }, revokeObjectURL: () => {} });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { file = this.download; });
  fireEvent.click(screen.getByRole("button", { name: "Download financial summary" }));
  click.mockRestore();
  return { file, body: await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsText(blob); }) };
};

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 21, 30)); // 9:30 PM. In UTC it is already the 29th.
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("readMoney", () => {
  it.each([
    ["", 0], ["0", 0], ["1200", 1200], ["1,200", 1200], ["$1,200.50", 1200.5], ["$ 85", 85], [" 1200 ", 1200], ["1200.", 1200], [".50", 0.5],
    ["5k", 5000], ["2.5K", 2500], ["$250k", 250000], ["1,250,000", 1250000],
    // Pasted from a calculator, after "multiply by 26, then divide by 12".
    ["2166.6666666667", 2166.67], ["2166.667", 2166.67], ["866.66666", 866.67],
  ])("reads %j as %d", (typed, amount) => {
    expect(readMoney(typed)).toEqual({ amount, ok: true });
  });

  // Each of these was once turned into a number that nobody typed: $12,002, $300, $1.2, $12,000...
  it.each(["1200 every 2 weeks", "-300", "1.200,50", "1,2000", "about 500", "300-400", "1200/2", "none", "5 k a month", "$", ".", "k", "1.234", "$85.000"])("does not guess at %j", (typed) => {
    expect(readMoney(typed)).toEqual({ amount: 0, ok: false });
  });
});

describe("what is left each month", () => {
  it("is not shown until taxes are entered, because income is before taxes", async () => {
    // Regression: $6,000 of pay before taxes and $5,000 of bills showed "$1,000 (surplus)".
    render(<FinancialDisclosure />);
    type(PAY, "6000");
    go("Monthly Expenses");
    type(RENT, "5000");
    expect(text()).not.toMatch(/surplus/i);
    expect(text()).toContain("Add your taxes first, at the top of Monthly Expenses.");
    go("Summary");
    expect(text()).not.toMatch(/surplus/i);
    expect(text()).toContain("Add your taxes first, at the top of Monthly Expenses.");
    const { body } = await download();
    expect(body).toContain("MONTHLY BALANCE: not shown. The income above is before taxes, and taxes were left blank.");
    expect(body).not.toMatch(/surplus|\$1,000/i);
  });

  it("counts taxes, and can turn a surplus into a shortfall", async () => {
    render(<FinancialDisclosure />);
    type(PAY, "6000");
    go("Monthly Expenses");
    type(RENT, "5000");
    type("Federal income tax", "600");
    type("Social Security and Medicare, or self-employment tax", "459");
    expect(text()).toContain("-$59 (deficit)");
    go("Summary");
    expect(text()).toContain("-$59");
    const { file, body } = await download();
    expect(body).toContain("MONTHLY BALANCE: -$59 (deficit)");
    expect(body).toContain("Taxes & Paycheck Deductions: $1,059");
    expect(file).toBe("financial-disclosure-2026-12-28.txt");
  });

  it("takes 0 as an answer, for someone who pays no tax", () => {
    render(<FinancialDisclosure />);
    type("Child support received (from other cases)", "900");
    go("Monthly Expenses");
    type(RENT, "700");
    expect(text()).toContain("Add your taxes first, at the top of Monthly Expenses.");
    type("Federal income tax", "0");
    expect(text()).toContain("$200 (surplus)");
  });

  it("asks about taxes before any other expense", () => {
    render(<FinancialDisclosure />);
    go("Monthly Expenses");
    expect(screen.getAllByRole("heading", { level: 3 })[0].textContent).toContain("Taxes & Paycheck Deductions");
  });
});

describe("an amount it cannot read", () => {
  it("is marked once the person leaves the box, and is never added up", async () => {
    render(<FinancialDisclosure />);
    const field = screen.getByLabelText(PAY);
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "1,2" } });
    expect(text()).not.toContain("Not counted"); // Half typed is not a mistake.
    fireEvent.blur(field);
    type(PAY, "1200 every 2 weeks");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(field.getAttribute("aria-describedby")).textContent).toBe("Not counted. Type one number, like 1200.");
    expect(text()).not.toContain("12,002");
    go("Monthly Expenses");
    type("Federal income tax", "100");
    expect(text()).toContain("Fix the amounts that could not be read first.");
    go("Summary");
    expect(text()).toContain(`Employment income (gross monthly): "1200 every 2 weeks"`);
    const { body } = await download();
    // Before any total, so nobody reads a total without it.
    const missing = body.indexOf(`NOT COUNTED BELOW, BECAUSE THEY COULD NOT BE READ:\n  - Employment income (gross monthly): "1200 every 2 weeks"`);
    expect(missing).toBeGreaterThan(0);
    expect(missing).toBeLessThan(body.indexOf("MONTHLY INCOME, BEFORE TAXES: $0"));
    expect(body).toContain("MONTHLY BALANCE: not shown. Some amounts could not be read.");
  });

  it("holds back net worth too, so a debt is not left out of it", () => {
    render(<FinancialDisclosure />);
    go("Assets");
    type("Primary residence (estimated value)", "300k");
    go("Debts");
    type("Mortgage balance", "250k or so");
    go("Summary");
    expect(text()).toContain("$300,000");
    expect(text()).not.toContain("(positive)");
    go("Debts");
    type("Mortgage balance", "250k");
    go("Summary");
    expect(text()).toContain("$50,000Net Worth (positive)");
  });

  it("marks an amount that an earlier version saved and misread", () => {
    localStorage.setItem("mediation-financial-disclosure", JSON.stringify({ employment: "1200 every 2 weeks" }));
    render(<FinancialDisclosure />);
    expect(text()).toContain("Not counted. Type one number, like 1200.");
  });
});

it("shows cents only when there are some, and a minus sign before the dollar sign", () => {
  render(<FinancialDisclosure />);
  type(PAY, "1200.50");
  expect(text()).toContain("$1,200.50");
  type(PAY, "1200");
  expect(text()).toContain("$1,200Next");
});
