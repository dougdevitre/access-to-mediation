// @vitest-environment jsdom
// What a person types must reach the draft or the file they take to mediation. These tools dropped
// some of it without a word: extra terms in an agreement, and a parent's notes about their children.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AgreementGenerator from "../app/agreement-generator.jsx";
import MediationPrep from "../app/mediation-prep.jsx";

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
/** One letter at a time, as a person types. */
const type = (field, value) => {
  for (let i = 1; i <= value.length; i++) fireEvent.change(field, { target: { value: value.slice(0, i) } });
};
const download = async (name) => {
  let blob, file;
  Object.assign(URL, { createObjectURL: (b) => { blob = b; return "blob:x"; }, revokeObjectURL: () => {} });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { file = this.download; });
  press(name);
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

const GROUPS = ["Parenting Plan", "Child Support", "Spousal Support", "Property Division", "Debt Allocation", "Insurance"];

describe("Agreement Generator", () => {
  const start = (...groups) => {
    render(<AgreementGenerator />);
    type(screen.getByLabelText("Parent A Name"), "Pat");
    type(screen.getByLabelText("Parent B Name"), "Sam");
    groups.forEach((g) => fireEvent.click(screen.getByLabelText(g)));
    press("Next: Select Clauses");
  };
  const draft = () => screen.getByRole("region", { name: "Draft agreement text" }).textContent;
  /** The part of the draft under one heading. */
  const part = (heading) => draft().split(`${heading.toUpperCase()}\n${"-".repeat(40)}`)[1].split(`\n${"-".repeat(40)}`)[0];

  it("puts the extra terms typed for each part of the agreement under that part of the draft", () => {
    // Regression: the ones for parenting, property and debt never reached the draft.
    start(...GROUPS);
    GROUPS.forEach((g) => type(screen.getByLabelText(`Additional ${g} provisions (optional)`), `Our own term about ${g}.`));
    press("Preview Agreement");
    GROUPS.forEach((g) => expect(part(g), g).toContain(`Our own term about ${g}.`));
  });

  it("brings back terms that an earlier version saved and never showed in the draft", () => {
    localStorage.setItem("mediation-agreement-gen", JSON.stringify({
      activeSections: ["parties", "parenting", "property", "debt", "dispute", "general"], vars: {}, selectedClauses: [],
      customClauses: { parenting_plan: "No phones at dinner.", property_division: "Sam keeps the piano.", debt_allocation: "Pat pays the dentist." },
    }));
    render(<AgreementGenerator />);
    press("Next: Select Clauses");
    expect(screen.getByLabelText("Additional Property Division provisions (optional)").value).toBe("Sam keeps the piano.");
    press("Preview Agreement");
    expect(part("Parenting Plan")).toContain("No phones at dinner.");
    expect(part("Property Division")).toContain("Sam keeps the piano.");
    expect(part("Debt Allocation")).toContain("Pat pays the dentist.");
  });

  it("lets a different parent pay child support and spousal support", () => {
    // Regression: both used one blank, so the last name typed replaced the first in both clauses.
    start("Child Support", "Spousal Support");
    fireEvent.click(document.getElementById("clause-cs_guideline"));
    fireEvent.click(document.getElementById("clause-ss_rehab"));
    type(screen.getByLabelText("who pays child support"), "Pat");
    type(screen.getByLabelText("who receives child support"), "Sam");
    type(screen.getByLabelText("who pays spousal support"), "Sam");
    type(screen.getByLabelText("who receives spousal support"), "Pat");
    press("Preview Agreement");
    expect(part("Child Support")).toContain("Pat shall pay child support to Sam");
    expect(part("Spousal Support")).toContain("Sam shall pay Pat rehabilitative spousal support");
  });

  it("keeps who pays in a spousal support clause saved by an earlier version", () => {
    localStorage.setItem("mediation-agreement-gen", JSON.stringify({
      activeSections: ["parties", "spousal_support", "dispute", "general"], vars: { payor: "Pat", payee: "Sam" }, selectedClauses: ["ss_rehab"], customClauses: {},
    }));
    render(<AgreementGenerator />);
    press("Next: Select Clauses");
    press("Preview Agreement");
    expect(part("Spousal Support")).toContain("Pat shall pay Sam rehabilitative spousal support");
  });

  it("never fills in who pays spousal support by itself", () => {
    start("Child Support", "Spousal Support");
    fireEvent.click(document.getElementById("clause-cs_guideline"));
    fireEvent.click(document.getElementById("clause-ss_rehab"));
    type(screen.getByLabelText("who pays child support"), "Pat");
    cleanup();
    render(<AgreementGenerator />);
    press("Next: Select Clauses");
    expect(screen.getByLabelText("who pays child support").value).toBe("Pat");
    expect(screen.getByLabelText("who pays spousal support").value).toBe("");
    press("Preview Agreement");
    expect(part("Spousal Support")).toContain("[WHO PAYS SPOUSAL SUPPORT] shall pay");
  });

  it("dates the file today, not tomorrow, in the evening", async () => {
    start("Parenting Plan");
    press("Preview Agreement");
    expect((await download("Download")).file).toBe("draft-agreement-2026-12-28.txt");
  });
});

describe("Mediation Prep", () => {
  const WORRY = "Do you have any safety concerns about your children?";
  const toChildren = () => {
    render(<MediationPrep />);
    press("Next: Identify Your Issues");
    fireEvent.click(screen.getByLabelText("Parenting plan / custody / visitation"));
  };
  const toSummary = () => press("Summary");

  it("puts notes about the children in the file, even if their number was never entered", async () => {
    // Regression: with the number left at 0, the screen showed the notes and the file left them out.
    toChildren();
    press("Next: Set Priorities");
    press("Next: Children's Needs");
    type(screen.getByLabelText(WORRY), "He drove after drinking.");
    toSummary();
    expect(document.body.textContent).toContain("He drove after drinking.");
    const { file, body } = await download("Download preparation summary");
    expect(body).toContain(WORRY);
    expect(body).toContain("He drove after drinking.");
    expect(body).not.toContain("Number of children");
    // The file now carries these notes, so it must say to be careful with them.
    for (const words of [document.body.textContent, body.replace(/\n/g, " ")]) expect(words).toContain("Do not show it to the other person if that could put you or your children at risk.");
    expect(file).toBe("mediation-preparation-2026-12-28.txt");
  });

  it("shows the number of children on the summary and in the file, once entered", async () => {
    toChildren();
    fireEvent.change(screen.getByLabelText("How many children are involved?"), { target: { value: "2" } });
    toSummary();
    expect(document.body.textContent).toContain("Number of children: 2");
    expect((await download("Download preparation summary")).body).toContain("Number of children: 2");
  });

  it("puts everything on the summary screen in the file", async () => {
    toChildren();
    fireEvent.click(screen.getByLabelText("Property division"));
    press("Next: Set Priorities");
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Priority for Property division" })).getByRole("radio", { name: "Flexible" }));
    press("Children's Needs");
    screen.getAllByPlaceholderText("Your thoughts...").forEach((field, i) => type(field, `Note ${i + 1}.`));
    press("Your Questions");
    type(screen.getByLabelText("Your questions for the mediator"), "Can I bring my sister?");
    toSummary();
    const { body } = await download("Download preparation summary");
    for (const words of [...Array.from({ length: 8 }, (_, i) => `Note ${i + 1}.`), "Property division — Priority: flexible", "Can I bring my sister?", "Existing court orders"]) expect(body, words).toContain(words);
  });
});
