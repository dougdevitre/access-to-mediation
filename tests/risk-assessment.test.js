import { describe, it, expect } from "vitest";
import { scoreRisk, DOMAINS, RED_FLAGS, PROCESS_MODS } from "../app/risk-assessment.jsx";

const allIds = DOMAINS.flatMap((d) => d.indicators.map((i) => i.id));
const answer = (ids, value = "yes") => Object.fromEntries(ids.map((id) => [id, value]));

describe("scoreRisk", () => {
  it("is low when every indicator is answered no", () => {
    const r = scoreRisk(answer(allIds, "no"));
    expect(r.riskLevel).toBe("low");
    expect(r.overallPct).toBe(0);
    expect(r.floorReason).toBeNull();
  });

  it("every red flag id exists in the screening form", () => {
    RED_FLAGS.forEach((id) => expect(allIds).toContain(id));
  });

  // Regression: before the safety floor, strangulation + weapon scored ~12% and read "low".
  it("strangulation + weapon is critical, never low", () => {
    const r = scoreRisk(answer(["phys_strangulation", "phys_weapon"]));
    expect(r.overallPct).toBeLessThan(15);
    expect(r.riskLevel).toBe("critical");
    expect(r.floorReason).toMatch(/2 severe-harm indicators/);
  });

  it.each(RED_FLAGS)("a single red flag (%s) is at least high", (id) => {
    expect(["high", "critical"]).toContain(scoreRisk(answer([id])).riskLevel);
  });

  it("'sometimes' on a red flag still triggers the floor", () => {
    expect(scoreRisk(answer(["risk_access_weapons"], "sometimes")).riskLevel).toBe("high");
  });

  it("any physical-violence or child-safety answer is at least moderate", () => {
    expect(scoreRisk(answer(["phys_hit"])).riskLevel).toBe("moderate");
    expect(scoreRisk(answer(["child_neglect"])).riskLevel).toBe("moderate");
  });

  it("does not raise the level for non-physical answers alone", () => {
    const r = scoreRisk(answer(["econ_info"]));
    expect(r.riskLevel).toBe("low");
    expect(r.floorReason).toBeNull();
  });

  it("never lowers a level the percentage band already reached", () => {
    expect(scoreRisk(answer(allIds)).riskLevel).toBe("critical");
  });

  it("high and critical recommendations include 911 and the DV hotline", () => {
    ["high", "critical"].forEach((lvl) => {
      const text = PROCESS_MODS[lvl].join(" ");
      expect(text).toMatch(/911/);
      expect(text).toMatch(/1-800-799-7233/);
    });
  });

  it("the low recommendation never says joint mediation is 'likely appropriate'", () => {
    expect(PROCESS_MODS.low.join(" ")).not.toMatch(/likely appropriate/i);
  });
});
