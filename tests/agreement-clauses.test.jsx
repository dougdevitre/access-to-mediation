// @vitest-environment jsdom
// Parents may sign these words. A clause must describe the schedule it is named for, and the
// blanks in it must hold what a person types.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import AgreementGenerator, { PARENTING_OPTIONS } from "../app/agreement-generator.jsx";
import { CLAUSES } from "../app/clause-library.jsx";
import { PRESETS } from "../app/schedule-visualizer.jsx";

const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** One week of a clause as 7 days: 0 for Parent A, 1 for Parent B, undefined where it does not say. */
function readWeek(sentence) {
  const days = Array(7).fill(undefined);
  for (const [, parent, first, joiner, last] of sentence.matchAll(/with (?:\[PARENT |\{parent)([AB])(?:\]|\}) (?:on|from) (\w+day) (and|through) (\w+day)/g)) {
    const [from, to] = [WEEK.indexOf(first), WEEK.indexOf(last)];
    expect(joiner === "through" || to === from + 1, `${first} ${joiner} ${last}`).toBe(true);
    for (let d = from; d <= to; d++) days[d] = parent === "A" ? 0 : 1;
  }
  return days;
}
/** Two weeks of a clause that spells out a first and a second week. */
const readRotation = (text) => {
  const second = text.indexOf("In the second week");
  expect(second).toBeGreaterThan(0);
  return [...readWeek(text.slice(0, second)), ...readWeek(text.slice(second))];
};

const library = (id) => CLAUSES.find((c) => c.id === id);
const generator = (id) => PARENTING_OPTIONS.find((c) => c.id === id);

describe.each([
  ["Clause Library", library("res-223"), library("res-2255")],
  ["Agreement Generator", generator("schedule_223"), generator("schedule_2255")],
])("the %s", (_tool, rotation, fixed) => {
  it("has a 2-2-3 clause that matches the 2-2-3 calendar, day for day", () => {
    expect(rotation.title ?? rotation.label).toBe("2-2-3 Rotation");
    expect(readRotation(rotation.text)).toEqual(PRESETS.find((p) => p.id === "2-2-3").pattern);
    expect(rotation.text).toMatch(/^Beginning Monday, /);
    expect(rotation.text).toMatch(/The rotation shall then repeat\.$/);
  });

  it("calls the same weekdays every week a 2-2-5-5, and says who has the first weekend", () => {
    expect(fixed.title ?? fixed.label).toBe("2-2-5-5 Rotation");
    expect(readWeek(fixed.text)).toEqual([0, 0, 1, 1, undefined, undefined, undefined]);
    expect(fixed.text).toMatch(/alternate weekends \(Friday through Sunday\) between parents, beginning with .+ on .+\.$/);
  });
});

it("no two clauses in the library share an id", () => {
  expect(new Set(CLAUSES.map((c) => c.id)).size).toBe(CLAUSES.length);
});

describe("filling in the Agreement Generator", () => {
  beforeEach(() => { localStorage.clear(); });
  afterEach(() => { cleanup(); });

  const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
  const check = (id) => fireEvent.click(document.getElementById(id));
  /** One letter at a time, as a person types. Pasting the whole value would hide a field that vanishes. */
  const type = (id, text) => {
    for (let i = 1; i <= text.length; i++) {
      const field = document.getElementById(id);
      expect(field, `${id} is gone after "${text.slice(0, i - 1)}"`).not.toBeNull();
      fireEvent.change(field, { target: { value: text.slice(0, i) } });
    }
  };
  const openClauses = () => {
    render(<AgreementGenerator />);
    type("var-parentA", "Pat");
    type("var-parentB", "Sam");
    check("sec-parenting");
    press("Next: Select Clauses");
  };

  it("keeps a blank on screen while it is typed in, and after, so it can be corrected", () => {
    openClauses();
    check("clause-schedule_alt");
    type("var-schedule_alt-transitionDay", "Friday");
    type("var-schedule_alt-transitionTime", "5 PM");
    expect(document.body.textContent).toContain("with transitions on Friday at 5 PM.");
    type("var-schedule_alt-transitionDay", "Sunday");
    press("Preview Agreement");
    expect(document.querySelector("pre").textContent).toContain("with transitions on Sunday at 5 PM.");
  });

  it("puts the names and the start date into the 2-2-3 clause", () => {
    openClauses();
    check("clause-schedule_223");
    type("var-schedule_223-rotationStart", "January 4, 2027");
    press("Preview Agreement");
    const draft = document.querySelector("pre").textContent;
    expect(draft).toContain("Beginning Monday, January 4, 2027, the children shall follow a two-week rotation.");
    expect(draft).toContain("with Sam on Monday and Tuesday, with Pat on Wednesday and Thursday, and with Sam from Friday through Sunday.");
    // Nothing in the clause is left blank.
    expect(draft.slice(draft.indexOf("Beginning Monday"), draft.indexOf("shall then repeat"))).not.toContain("[");
  });

  it("shows every blank left empty in brackets, in words", () => {
    openClauses();
    check("clause-schedule_2255");
    press("Preview Agreement");
    expect(document.querySelector("pre").textContent).toContain("beginning with [FIRST WEEKEND PARENT] on [FIRST WEEKEND DATE].");
  });

  it("asks for a blank under each clause that uses it, with its own label", () => {
    openClauses();
    check("clause-schedule_alt");
    check("clause-schedule_primary");
    const ids = [...document.querySelectorAll("input[id], textarea[id]")].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(screen.getAllByLabelText("transition time")).toHaveLength(2);
    // The parents' names were asked on the first screen, so they are not asked again.
    expect(ids.some((id) => /parent[AB]$/.test(id))).toBe(false);
  });

  it("says so when a parent's name is still blank", () => {
    render(<AgreementGenerator />);
    check("sec-parenting");
    press("Next: Select Clauses");
    expect(document.body.textContent).toContain("A parent's name is blank. Press Back to add it.");
  });
});
