// The estimate must follow each state's published rule. It used to name the parent with one fewer night,
// so a parent earning $2,000 was told to pay one earning $8,000. Sources are listed in the tool.
import { describe, it, expect } from "vitest";
import { computeChildSupport, STATES, TX_PERCENTAGES } from "../app/child-support-calc.jsx";

const estimate = (state, incomeA, incomeB, overnightsA, more = {}) =>
  computeChildSupport({ state, incomeA: String(incomeA), incomeB: String(incomeB), overnightsA: String(overnightsA), children: "1", healthcare: "0", childcare: "0", ...more });
const named = STATES.map((s) => s.id).filter((id) => id !== "general");

describe("who pays", () => {
  const weighsIncome = ["mo", "ca", "ny", "fl", "general"];

  it.each(weighsIncome)("%s: with about equal time, the higher earner pays", (state) => {
    for (const nights of [181, 182, 183, 184]) {
      for (const [low, high] of [[2000, 8000], [4500, 5500], [3000, 20000]]) {
        expect(estimate(state, low, high, nights).payer, `${low} and ${high}, ${nights} nights`).toBe("B");
        expect(estimate(state, high, low, nights).payer, `${high} and ${low}, ${nights} nights`).toBe("A");
      }
    }
  });

  it.each(weighsIncome)("%s: one more night does not flip who pays between equal halves of the year", (state) => {
    // Regression: 182 nights had Parent A paying $508, and 183 nights had Parent B paying $513.
    const [before, after] = [182, 183].map((nights) => estimate(state, 2000, 8000, nights));
    expect(before.payer).toBe(after.payer);
    expect(Math.abs((before.amount ?? before.low) - (after.amount ?? after.low))).toBeLessThan(20);
  });

  it("gives no payer and no number for Texas when time is about equal, because its guideline has none", () => {
    const r = estimate("tx", 2000, 8000, 182);
    expect([r.status, r.payer, r.amount]).toEqual(["none", null, null]);
  });

  it("follows each state when the lower earner has fewer nights, where states differ", () => {
    // Parent A earns 20 percent of the income and has 150 nights, 41 percent of the year.
    const by = Object.fromEntries(named.map((state) => [state, estimate(state, 2000, 8000, 150)]));
    expect([by.ny.payer, by.tx.payer]).toEqual(["A", "A"]); // The parent with fewer nights.
    expect([by.fl.payer, by.ca.payer]).toEqual(["B", "B"]); // The parent whose income share is bigger than their time.
    expect([by.mo.status, by.mo.payer, by.mo.amount]).toEqual(["zero", null, 0]); // The credit is more than the share.
    expect(by.mo.why).toContain("presumes that the higher earner pays");
    expect(Math.round(by.fl.amount)).toBe(455);
    expect(Math.round(by.ny.amount)).toBe(314);
    expect(Math.round(by.tx.amount)).toBe(400);
  });

  it("weighs income against time in Florida and California, for every mix of the two", () => {
    for (const state of ["fl", "ca"]) {
      for (let share = 5; share <= 95; share += 10) {
        for (let nights = 73; nights <= 292; nights += 3) {
          const r = estimate(state, share * 100, (100 - share) * 100, nights);
          if (r.payer) expect(r.payer, `${state} ${share}% ${nights}`).toBe(share / 100 > nights / 365 ? "A" : "B");
        }
      }
    }
  });
});

describe("amounts, against the published sources", () => {
  // A parent with every dollar of income and no nights owes the whole basic amount.
  const basic = (state, income, children) => estimate(state, income, 0, 0, { children: String(children) }).amount;

  it.each([
    [5000, [918, 1390, 1670, 1866, 2052]],
    [10000, [1337, 1987, 2345, 2619, 2881]],
    // Rows the tool does not hold, to check what it reads off the line between two rows.
    [10550, [1390, 2061, 2425, 2709, 2980]],
    [17850, [1943, 2844, 3300, 3686, 4055]],
    [18200, [1973, 2887, 3349, 3741]],
  ])("Missouri's schedule at $%i of combined income", (income, amounts) => {
    amounts.forEach((amount, i) => expect(Math.abs(basic("mo", income, i + 1) / amount - 1), `${i + 1} children`).toBeLessThan(0.005));
  });

  it("Missouri's schedule stops at $40,000 of combined income, and says so", () => {
    expect(basic("mo", 40000, 2)).toBe(4905);
    expect(basic("mo", 60000, 2)).toBe(4905);
    expect(estimate("mo", 60000, 0, 0).notes.join()).toContain("stops at $40,000");
  });

  it("Missouri's form: share of the total, less costs already paid, less the credit for nights", () => {
    // The two examples in the directions, with today's basic amount for $7,000 ($1,131).
    const paying = (a, b, hc, hcBy, cc, ccBy, nights = 0) => estimate("mo", a, b, nights, { healthcare: hc, healthcarePaidBy: hcBy, childcare: cc, childcarePaidBy: ccBy }).amount;
    expect(paying(2000, 5000, "100", "A", "250", "B")).toBeCloseTo((1131 + 350) * (2 / 7) - 100, 6);
    expect(paying(5000, 2000, "100", "B", "400", "A")).toBeCloseTo((1131 + 500) * (5 / 7) - 400, 6);
    expect(paying(5000, 2000, "100", "B", "400", "A", 100)).toBeCloseTo((1131 + 500) * (5 / 7) - 400 - 1131 * 0.1, 6);
  });

  it.each([[35, 0], [36, 0.06], [72, 0.06], [73, 0.09], [91, 0.09], [92, 0.1], [110, 0.13], [126, 0.2], [148, 0.28], [176, 0.33], [180, 0.33], [182, 0.34]])("Missouri's credit for %i nights", (nights, credit) => {
    expect(estimate("mo", 8000, 2000, nights).amount).toBeCloseTo((0.8 - credit) * 1337, 6);
  });

  it("Missouri gives no credit for nights when the other parent earns too little", () => {
    expect(estimate("mo", 8250, 1750, 100).amount).toBeCloseTo(0.825 * 1337, 6);
    expect(estimate("mo", 8249, 1751, 100).amount).toBeCloseTo((0.8249 - 0.1) * 1337, 6);
  });

  it("Florida's schedule, with its percentages above $10,000", () => {
    expect([1, 2, 3, 4, 5].map((n) => basic("fl", 10000, n))).toEqual([1437, 2228, 2795, 3148, 3432]);
    expect(basic("fl", 12000, 1)).toBeCloseTo(1437 + 2000 * 0.05, 6);
    expect(basic("fl", 12000, 3)).toBeCloseTo(2795 + 2000 * 0.095, 6);
  });

  it("Florida counts nights only when each parent has at least 73", () => {
    expect(estimate("fl", 6000, 4000, 72).amount).toBeCloseTo(0.6 * 1437, 6);
    expect(estimate("fl", 6000, 4000, 73).amount).toBeCloseTo(1437 * 1.5 * (0.6 * (292 / 365) - 0.4 * (73 / 365)), 6);
    expect(Math.round(estimate("fl", 2000, 8000, 182).amount)).toBe(644);
  });

  it("California's formula, with the example in the statute", () => {
    // Family Code 4055(b)(3): 20 percent of the time and $1,000 in all makes K 0.212.
    expect(estimate("ca", 1000, 0, 73).amount).toBeCloseTo(1.2 * (0.165 + 1000 / 82857) * (1000 - 0.2 * 1000), 6);
    expect(estimate("ca", 1000, 0, 73).amount / 800).toBeCloseTo(0.2125, 4);
    expect(estimate("ca", 8000, 0, 0, { children: "2" }).amount).toBeCloseTo(8000 * 0.25 * 1.6, 6);
  });

  it("New York's percentages, after Social Security and Medicare, up to $193,000 a year", () => {
    [[1, 0.17], [2, 0.25], [3, 0.29], [4, 0.31], [5, 0.35]].forEach(([n, percent]) => expect(basic("ny", 5000, n)).toBeCloseTo(5000 * 0.9235 * percent, 6));
    const rich = estimate("ny", 30000, 0, 0);
    expect(rich.amount).toBeCloseTo((193000 / 12) * 0.17, 6);
    expect(rich.notes.join()).toContain("$193,000");
  });

  it("Texas: a share of the paying parent's own income, a cap, and a lower rate under $1,000", () => {
    expect(Object.values(TX_PERCENTAGES)).toEqual([0.2, 0.25, 0.3, 0.35, 0.4]);
    expect([1, 2, 3].map((n) => basic("tx", 20000, n))).toEqual([2340, 2925, 3510]);
    expect(estimate("tx", 20000, 0, 0).notes.join()).toContain("$11,700");
    expect(basic("tx", 900, 2)).toBeCloseTo(180, 6);
    expect(estimate("tx", 2000, 8000, 100).amount).toBe(400);
  });

  it("never charges a parent with no nights more than their share", () => {
    // Regression: a parent with no nights was charged 120 percent of their share.
    expect(estimate("mo", 6000, 4000, 0).amount).toBeCloseTo(0.6 * 1337, 6);
    expect(estimate("general", 6000, 4000, 0).amount).toBeCloseTo(0.6 * 1337, 6);
  });
});

describe("shared costs", () => {
  it.each(["mo", "ca", "ny", "fl", "general"])("%s: the parent who is not paying the childcare owes their share of it", (state) => {
    // Equal income and time, so the only thing owed is half of what one parent spends.
    const r = estimate(state, 5000, 5000, 182, { childcare: "1000", childcarePaidBy: "A" });
    expect(r.payer).toBe("B");
    expect(Math.abs(r.amount - 500)).toBeLessThan(10);
    expect(estimate(state, 5000, 5000, 182, { childcare: "1000", childcarePaidBy: "B" }).payer).toBe("A");
  });

  it("are left out, and said to be, until someone chooses who pays them", () => {
    const [without, unsure] = [estimate("mo", 6000, 4000, 100), estimate("mo", 6000, 4000, 100, { childcare: "800" })];
    expect(unsure.amount).toBe(without.amount);
    expect(unsure.notes).toContain("Not counted yet: childcare. Choose who pays it now.");
    expect(estimate("mo", 6000, 4000, 100, { childcare: "800", childcarePaidBy: "B" }).amount).toBeCloseTo(without.amount + 480, 6);
  });

  it("says when a state does not add a cost to support", () => {
    const costs = { healthcare: "200", healthcarePaidBy: "A", childcare: "800", childcarePaidBy: "B" };
    expect(estimate("tx", 6000, 4000, 100, costs).amount).toBe(1200);
    expect(estimate("tx", 6000, 4000, 100, costs).notes).toHaveLength(2);
    expect(estimate("ca", 6000, 4000, 100, costs).notes.join()).toMatch(/health insurance off the income/);
  });
});

describe("another state", () => {
  it("gives a range from three ways of counting nights, when all three name the same payer", () => {
    const r = estimate("general", 6000, 4000, 100);
    expect([r.status, r.payer]).toEqual(["range", "A"]);
    expect([Math.round(r.low), Math.round(r.high)]).toEqual([654, 802]);
  });

  it("names nobody when they would not agree", () => {
    const r = estimate("general", 2000, 8000, 150);
    expect([r.status, r.payer, r.amount]).toEqual(["differs", null, null]);
    expect(r.why).toContain("States would not agree on who pays here.");
  });
});

describe("input handling", () => {
  // Regression: "0" overnights used to become 182 because of `parseInt(x) || 182`.
  it("keeps an entered 0 overnights as 0", () => {
    expect(estimate("mo", 6000, 4000, 0).nights).toEqual({ A: 0, B: 365 });
  });

  it("defaults blank overnights to 182, and keeps the rest within a year", () => {
    expect(estimate("mo", 6000, 4000, "").nights.A).toBe(182);
    expect(estimate("mo", 6000, 4000, 500).nights.A).toBe(365);
    expect(estimate("mo", 6000, 4000, -20).nights.A).toBe(0);
  });

  it.each(STATES.map((s) => s.id))("%s: blank, negative or missing amounts give no number", (state) => {
    const r = estimate(state, -5000, "", 100, { healthcare: "-1" });
    expect([r.status, r.payer]).toEqual(["blank", null]);
    expect(r.healthcare).toBe(0);
  });

  it("uses the parents' names, and falls back when one is cleared", () => {
    const r = estimate("mo", 6000, 4000, 100, { parentAName: "J.", parentBName: " " });
    expect([r.payerName, r.payeeName]).toEqual(["J.", "Parent B"]);
    expect(r.why).toContain("J. has fewer nights");
  });

  it("warns when the paying parent earns little, because low-income rules are left out", () => {
    expect(estimate("mo", 2500, 2500, 50).notes.join()).toContain("low-income rules may lower this");
    expect(estimate("mo", 5000, 5000, 50).notes).toEqual([]);
  });
});
