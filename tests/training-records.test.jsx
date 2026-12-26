// @vitest-environment jsdom
// Training records and quiz scores get shown to courts and employers. Neither may give credit that was not earned.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CETracker, { timeOnTopic } from "../app/ce-tracker.jsx";
import TrainingSimulator, { SCENARIOS } from "../app/training-simulator.jsx";

const page = () => document.body.textContent.replace(/\s+/g, " ");
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 21, 30)); // 9:30 PM. In UTC it is already the 29th.
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("CE Tracker", () => {
  const CORE = ["dv_dynamics", "dv_parenting", "dv_screening", "child_maltreatment", "mandatory_reporting", "technology_odr", "data_security"];
  const training = (hours, topics, over = {}) => ({ id: hours * 1000 + topics.length, title: "Webinar", provider: "", date: "2026-12-01", hours, topics, ...over });
  const open = (...trainings) => { localStorage.setItem("mediation-ce-tracker", JSON.stringify(trainings)); render(<CETracker />); };

  it("does not call seven topics complete after one 30-minute webinar", async () => {
    open(training(0.5, CORE));
    expect(page()).not.toMatch(/complete/i);
    expect(page()).toContain("7/7Core Topics With Training Logged");
    expect(page()).toContain("Mandatory reporting obligations (2025-VI(B))about 4 minutes");
    expect(page()).toContain("The 2025 Model Standards set no hours, so this page cannot say you are done.");

    let blob, file;
    Object.assign(URL, { createObjectURL: (b) => { blob = b; return "blob:x"; }, revokeObjectURL: () => {} });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { file = this.download; });
    press("Download log as a text file");
    click.mockRestore();
    const body = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsText(blob); });
    expect(body).toContain("Core topics with training logged: 7/7");
    expect(body).toContain("Domestic abuse screening techniques (2025-V(A)): about 4 minutes");
    expect(body).toContain("The 2025 Model Standards set no hours, so this page cannot say you are done.");
    expect(body).not.toMatch(/complete/i);
    expect(file).toBe("ce-training-log-2026-12-28.txt");
  });

  it.each([
    ["one training on one topic", [[4, ["dv_dynamics"]]], "4 hours"],
    ["one hour", [[1, ["dv_dynamics"]]], "1 hour"],
    ["half an hour", [[0.5, ["dv_dynamics"]]], "30 minutes"],
    ["a shared training on top of a full one", [[4, ["dv_dynamics"]], [1, ["dv_dynamics", "ethics"]]], "about 4.5 hours"],
    ["a different topic", [[4, ["ethics"]]], "none"],
  ])("counts time for %s", (_what, list, time) => {
    expect(timeOnTopic(list.map(([hours, topics]) => training(hours, topics)), "dv_dynamics")).toBe(time);
  });

  it("still names the core topics with nothing logged", () => {
    open(training(3, ["dv_dynamics"]));
    const missing = screen.getByRole("alert").textContent;
    expect(missing).toContain("Core topics with no training logged");
    expect(missing).toContain("Child maltreatment recognition & response");
    expect(missing).not.toContain("Domestic abuse dynamics");
  });

  it("refuses tomorrow's date in the evening, and takes today's", () => {
    render(<CETracker />);
    press("+ Add Training");
    const date = screen.getByLabelText("Date");
    expect(date.max).toBe("2026-12-28");
    fireEvent.change(screen.getByLabelText("Title *"), { target: { value: "Webinar" } });
    fireEvent.change(screen.getByLabelText("Hours *"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Mediation ethics/ }));
    fireEvent.change(date, { target: { value: "2026-12-29" } });
    press("Save Training");
    expect(page()).toContain("Date cannot be in the future");
    fireEvent.change(date, { target: { value: "2026-12-28" } });
    press("Save Training");
    expect(page()).toContain("Training Log (1 entries)");
  });
});

describe("Training Simulator", () => {
  const score = (pick) => SCENARIOS.reduce((sum, s) => sum + { correct: 1, partial: 0.5, incorrect: 0 }[s.options[pick(s.options)].grade], 0) / SCENARIOS.length;
  const byLength = (rank) => (options) => options.map((o, i) => [o.text.length, i]).sort((a, b) => b[0] - a[0])[rank][1];

  it.each([
    ["the longest answer", byLength(0)], ["the second longest", byLength(1)], ["the third longest", byLength(2)], ["the shortest", byLength(3)],
    ["the first answer", () => 0], ["the second", () => 1], ["the third", () => 2], ["the last", () => 3],
  ])("cannot be passed by always picking %s", (_trick, pick) => {
    // Regression: the longest answer was right all 12 times.
    expect(score(pick)).toBeLessThanOrEqual(0.4);
  });

  it("has four answers and exactly one correct one for every question", () => {
    expect(SCENARIOS).toHaveLength(12);
    for (const s of SCENARIOS) {
      expect(s.options).toHaveLength(4);
      expect(s.options.filter((o) => o.grade === "correct")).toHaveLength(1);
      expect(new Set(s.options.map((o) => o.text)).size).toBe(4);
    }
  });

  it.each([
    [1, /call a break/], [2, /courts in your area usually decide/], [8, /if the other party agrees/], [9, /privately to the other party's attorney/], [11, /apologize/],
  ])("gives question %i no credit for what its own explanation warns against", (id, wording) => {
    const wrong = SCENARIOS.find((s) => s.id === id).options.find((o) => wording.test(o.text));
    expect(wrong.grade).toBe("incorrect");
  });

  it("puts help first when someone may be in danger", () => {
    expect(SCENARIOS.find((s) => s.id === 11).options.find((o) => o.grade === "correct").text).toContain("911");
  });

  it("does not score old answers against the new questions", () => {
    localStorage.setItem("mediation-training-sim", JSON.stringify({ answers: { 1: 0, 2: 1, 3: 1 } }));
    // It stays through a reload, until the person answers something.
    for (const _visit of [1, 2]) {
      cleanup();
      render(<TrainingSimulator />);
      expect(page()).toContain("0/12Completed");
      expect(page()).toContain("These questions were rewritten, so your 3 earlier answers no longer count.");
    }
    fireEvent.click(screen.getAllByRole("button", { name: /Not attempted/ })[0]);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(SCENARIOS[0].options[3].text.slice(0, 30)) }));
    expect(page()).toContain("1/12Completed");
    cleanup();
    render(<TrainingSimulator />);
    expect(page()).toContain("1/12Completed");
    press("Reset All");
    expect(page()).not.toContain("These questions were rewritten");
  });

  it("does not show a finished score after one question", () => {
    localStorage.setItem("mediation-training-sim", JSON.stringify({ version: 2, answers: { 1: 3 } }));
    render(<TrainingSimulator />);
    expect(page()).toContain("100%Score So Far");
  });
});
