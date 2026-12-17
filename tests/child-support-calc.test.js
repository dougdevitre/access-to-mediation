import { describe, it, expect } from "vitest";
import { computeChildSupport, STATES, TX_PERCENTAGES } from "../app/child-support-calc.jsx";

const base = { incomeA: "6000", incomeB: "4000", children: "1", overnightsA: "100", healthcare: "0", childcare: "0" };

describe("computeChildSupport – Texas percentage model", () => {
  it.each([[1, 0.2], [2, 0.25], [3, 0.3], [4, 0.35], [5, 0.4]])("%i child(ren) uses %f of the obligor's income", (n, pct) => {
    const r = computeChildSupport({ ...base, state: "tx", children: String(n) });
    expect(TX_PERCENTAGES[n]).toBe(pct);
    expect(r.obligorName).toBe("Parent A"); // fewer overnights
    expect(r.monthlySupport).toBeCloseTo(6000 * pct);
  });

  it("caps at 5 children", () => {
    expect(computeChildSupport({ ...base, state: "tx", children: "8" }).monthlySupport).toBeCloseTo(6000 * 0.4);
  });

  it("the parent with fewer overnights pays", () => {
    const r = computeChildSupport({ ...base, state: "tx", overnightsA: "300" });
    expect(r.obligorName).toBe("Parent B");
    expect(r.monthlySupport).toBeCloseTo(4000 * 0.2);
  });
});

describe("computeChildSupport – input handling", () => {
  // Regression: "0" overnights used to become 182 because of `parseInt(x) || 182`.
  it("keeps an entered 0 overnights as 0", () => {
    const r = computeChildSupport({ ...base, overnightsA: "0" });
    expect(r.oA).toBe(0);
    expect(r.oB).toBe(365);
  });

  it("defaults blank overnights to 182", () => {
    expect(computeChildSupport({ ...base, overnightsA: "" }).oA).toBe(182);
  });

  it("clamps overnights to 0..365", () => {
    expect(computeChildSupport({ ...base, overnightsA: "500" }).oA).toBe(365);
    expect(computeChildSupport({ ...base, overnightsA: "-20" }).oA).toBe(0);
  });

  it("treats negative or blank money as 0", () => {
    const r = computeChildSupport({ ...base, incomeA: "-5000", incomeB: "", healthcare: "-1" });
    expect(r.iA).toBe(0);
    expect(r.iB).toBe(0);
    expect(r.hc).toBe(0);
    expect(r.monthlySupport).toBe(0);
  });
});

describe("computeChildSupport – income-shares states", () => {
  const states = STATES.filter((s) => s.model === "income_shares").map((s) => s.id);

  it.each(states)("%s: support is never negative and annual = 12 x monthly", (state) => {
    for (const overnightsA of ["0", "50", "182", "183", "300", "365"]) {
      const r = computeChildSupport({ ...base, state, overnightsA, healthcare: "200", childcare: "300" });
      expect(r.monthlySupport).toBeGreaterThanOrEqual(0);
      expect(r.annualSupport).toBeCloseTo(r.monthlySupport * 12);
    }
  });

  it("higher earner with less time pays the other parent", () => {
    const r = computeChildSupport({ ...base, state: "general" });
    expect(r.obligorName).toBe("Parent A");
    expect(r.obligeeName).toBe("Parent B");
    expect(r.monthlySupport).toBeGreaterThan(0);
  });

  it("uses custom parent names", () => {
    const r = computeChildSupport({ ...base, state: "general", parentAName: "J.", parentBName: "K." });
    expect(r.obligorName).toBe("J.");
  });
});
