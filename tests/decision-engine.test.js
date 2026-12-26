import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { DILEMMAS, walkDecision } from "../app/decision-engine.jsx";

// Every walk in this file runs with a one-second limit. A walk that never ends would
// otherwise hang the whole test run instead of failing one test.
const run = (dilemma, answers) => JSON.parse(vm.runInNewContext(
  `JSON.stringify((${walkDecision.toString()})(dilemma, (i) => answers[i]))`,
  { dilemma, answers },
  { timeout: 1000 },
));

// Every way of answering yes or no to all of a dilemma's questions.
const everyAnswerSet = (dilemma) => {
  const n = dilemma.decisionTree.length;
  return Array.from({ length: 2 ** n }, (_, bits) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [i, (bits >> i) & 1 ? "yes" : "no"])));
};

const byId = (id) => DILEMMAS.find((d) => d.id === id);
const cases = DILEMMAS.map((d) => [d.id, d]);

describe("the decision trees", () => {
  it("has dilemmas to check", () => {
    expect(DILEMMAS.length).toBeGreaterThan(0);
  });

  it.each(cases)("%s: every answer leads to a later question or to a recommendation", (_id, d) => {
    d.decisionTree.forEach((step, i) => {
      for (const side of ["yes", "no"]) {
        const target = step[side];
        const where = `question ${i + 1}, answer "${side}"`;
        if (typeof target === "string") {
          expect(Object.keys(d.actions), where).toContain(target);
        } else {
          expect(Number.isInteger(target), where).toBe(true);
          // Pointing at the same question, or back at an earlier one, loops forever.
          expect(target, `${where} must lead to a later question`).toBeGreaterThan(i);
          expect(target, `${where} must lead to a question that exists`).toBeLessThan(d.decisionTree.length);
        }
      }
    });
  });

  it.each(cases)("%s: every full set of answers ends in a recommendation", (_id, d) => {
    for (const answers of everyAnswerSet(d)) {
      const walk = run(d, answers);
      expect(walk.next, JSON.stringify(answers)).toBe(-1);
      expect(walk.result, JSON.stringify(answers)).not.toBeNull();
      expect(walk.result.label, JSON.stringify(answers)).toBeTruthy();
    }
  });

  it.each(cases)("%s: every question and every recommendation can be reached", (_id, d) => {
    const asked = new Set();
    const reached = new Set();
    for (const answers of everyAnswerSet(d)) {
      const walk = run(d, answers);
      walk.path.forEach((p) => asked.add(p.q));
      if (walk.result) reached.add(walk.result.label);
    }
    expect([...asked].sort()).toEqual(d.decisionTree.map((s) => s.q).sort());
    expect([...reached].sort()).toEqual(Object.values(d.actions).map((a) => a.label).sort());
  });

  it.each(cases)("%s: every recommendation has the parts the tool shows", (_id, d) => {
    for (const action of Object.values(d.actions)) {
      expect(action.label).toBeTruthy();
      expect(["required", "recommended", "permitted", "discretionary"]).toContain(action.level);
      expect(action.text).toBeTruthy();
      expect(action.standard).toBeTruthy();
      expect(Array.isArray(action.refs)).toBe(true);
    }
  });
});

describe("a conflict of interest found mid-case", () => {
  const d = byId("conflict-discovered");

  it("asks about impartiality, then disclosure, then consent", () => {
    expect(run(d, {}).next).toBe(0);
    expect(run(d, { 0: "no" }).next).toBe(1);
    // Regression: "yes" to the disclosure question pointed back at that same question,
    // so the tool looped forever and the browser tab froze.
    const walk = run(d, { 0: "no", 1: "yes" });
    expect(walk.next).toBe(2);
    expect(walk.result).toBeNull();
    expect(d.decisionTree[2].q).toMatch(/consent/i);
  });

  it("continues only when the mediator can be impartial, discloses, and both parties consent", () => {
    for (const answers of everyAnswerSet(d)) {
      const label = run(d, answers).result.label;
      const mayContinue = answers[0] === "no" && answers[1] === "yes" && answers[2] === "yes";
      expect(label, JSON.stringify(answers)).toBe(mayContinue ? "Continue with Disclosure" : "Withdraw from the Case");
    }
  });
});

describe("a concern about a child", () => {
  const d = byId("mandatory-report");

  it("asks about immediate danger first", () => {
    expect(run(d, {}).next).toBe(0);
    expect(d.decisionTree[0].q).toMatch(/immediate danger/i);
  });

  it("says to call 911 whenever a child is in danger, whatever else is answered", () => {
    // Regression: "No, I am not a mandatory reporter" ended the questions at "Verify Your Status".
    // The danger question was still on screen, and answering Yes to it changed nothing.
    for (const answers of everyAnswerSet(d).filter((a) => a[0] === "yes")) {
      const { result } = run(d, answers);
      expect(result.label, JSON.stringify(answers)).toMatch(/Call 911/);
      expect(result.calls.map((c) => c.tel), JSON.stringify(answers)).toContain("911");
    }
  });

  it("gives a hotline number to anyone with reason to suspect harm, whether or not they must report", () => {
    for (const mustReport of ["yes", "no"]) {
      const { result } = run(d, { 0: "no", 1: "yes", 2: mustReport });
      expect(result.text, mustReport).toMatch(/^(You are required to report\. Do it now: c|C)all your state's child abuse hotline\./);
      expect(result.calls.map((c) => c.tel), mustReport).toContain("18004224453");
      expect(result.level, mustReport).toBe(mustReport === "yes" ? "required" : "recommended");
    }
  });
});

describe("walkDecision", () => {
  it("stops at the first question with no answer", () => {
    const d = byId("dv-proceed");
    expect(run(d, {})).toEqual({ path: [], next: 0, result: null });
    expect(run(d, { 0: "yes" })).toEqual({ path: [{ i: 0, q: d.decisionTree[0].q, ans: "yes" }], next: 1, result: null });
    // An answer further down the tree does not count until the walk gets there.
    expect(run(d, { 2: "yes", 3: "yes" }).next).toBe(0);
  });

  it("returns the answered questions in order, ending at the recommendation", () => {
    const d = byId("dv-proceed");
    const walk = run(d, { 0: "yes", 1: "yes", 2: "yes", 3: "yes" });
    expect(walk.path.map((p) => p.q)).toEqual(d.decisionTree.map((s) => s.q));
    expect(walk.next).toBe(-1);
    expect(walk.result.label).toBe("Proceed with Modifications");
    // Answers after the recommendation are not part of the path.
    expect(run(d, { 0: "no", 1: "yes", 2: "yes", 3: "yes" }).path).toHaveLength(1);
  });

  it("ends with no recommendation when an answer points back, instead of looping forever", () => {
    const looping = {
      decisionTree: [
        { q: "First?", yes: 1, no: "stop" },
        { q: "Second?", yes: 0, no: 1 },
      ],
      actions: { stop: { label: "Stop" } },
    };
    // "yes" on the second question points back at the first; "no" points at itself.
    for (const second of ["yes", "no"]) {
      const walk = run(looping, { 0: "yes", 1: second });
      expect(walk.next).toBe(-1);
      expect(walk.result).toBeNull();
      expect(walk.path).toHaveLength(2);
    }
  });

  it("is the only loop over the questions in the tool", () => {
    // The tool had three copies of this loop, and none of them was guarded.
    const src = readFileSync(new URL("../app/decision-engine.jsx", import.meta.url), "utf8");
    expect(src.match(/\bwhile\s*\(/g)).toHaveLength(1);
    expect(src).toMatch(/walkDecision\(dilemma, \(stepIdx\) => getAnswer\(dilemma\.id, stepIdx\)\)/);
  });
});
