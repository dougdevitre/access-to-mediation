// @vitest-environment jsdom
// Neither tool may tell a mediator that things look fine when it has not
// been given enough to know.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RiskAssessment, { DOMAINS, PROCESS_MODS, scoreRisk } from "../app/risk-assessment.jsx";
import ConflictCheck, { describeCheck } from "../app/conflict-check.jsx";

const ids = DOMAINS.flatMap((d) => d.indicators.map((i) => i.id));
const allNo = Object.fromEntries(ids.map((id) => [id, "no"]));

beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** Click a download button and return the text of the file it makes. */
async function downloaded(buttonName) {
  let blob;
  URL.createObjectURL = (b) => { blob = b; return "blob:test"; };
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: buttonName }));
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(blob);
  });
}

describe("Risk Assessment with unanswered questions", () => {
  it("gives no level for one No and the rest blank", () => {
    const r = scoreRisk({ [ids[0]]: "no" });
    expect(r.noLevelYet).toBe(true);
    expect(r.unanswered).toHaveLength(ids.length - 1);
    expect(r.riskLabel).toBe("Incomplete: no risk level yet");
    expect(r.steps).not.toBe(PROCESS_MODS.low);
  });

  it("gives no level when even one question is blank", () => {
    const { [ids[ids.length - 1]]: _skipped, ...rest } = allNo;
    expect(scoreRisk(rest).noLevelYet).toBe(true);
  });

  it("gives Low Risk only when every question is answered", () => {
    const r = scoreRisk(allNo);
    expect(r.complete).toBe(true);
    expect(r.riskLabel).toBe("Low Risk");
    expect(r.steps).toBe(PROCESS_MODS.low);
  });

  it("still shows a serious level at once, as a minimum", () => {
    const r = scoreRisk({ phys_strangulation: "yes", phys_weapon: "yes" });
    expect(r.riskLabel).toBe("At least Critical Risk");
    expect(r.steps).toBe(PROCESS_MODS.critical);
  });

  it("says so on screen and in the downloaded file", async () => {
    render(<RiskAssessment />);
    fireEvent.click(screen.getAllByRole("radio", { name: "No" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "View Results" }));
    expect(document.body.textContent).toContain("Incomplete: no risk level yet");
    expect(document.body.textContent).toContain(`${ids.length - 1} of ${ids.length} questions are unanswered`);
    expect(document.body.textContent).not.toMatch(/Low Risk|Joint mediation may be appropriate|Score:|\b0%/);
    const file = await downloaded("Download");
    expect(file).toContain("Risk Level: Incomplete: no risk level yet");
    expect(file).toContain("NOT ANSWERED:");
    expect(file).not.toMatch(/Low Risk|Joint mediation may be appropriate/);
  });
});

describe("Conflict Check with no match", () => {
  const client = { id: "1", name: "Jordan Example", aliases: "", caseNumber: "", caseType: "", date: "", role: "party_a", status: "closed" };
  const seed = (clients, history = []) => localStorage.setItem("mediation-conflict-check", JSON.stringify({ clients, history }));
  function runCheck(partyA = "Alex Sample") {
    render(<ConflictCheck />);
    fireEvent.change(screen.getByLabelText("Party A Name *"), { target: { value: partyA } });
    fireEvent.change(screen.getByLabelText("Party B Name *"), { target: { value: "Robin Placeholder" } });
    fireEvent.click(screen.getByRole("button", { name: "Run Conflict Check" }));
  }

  it("says Not checked when the client database is empty, on screen, in the file and in History", async () => {
    runCheck();
    expect(screen.getByRole("status").textContent).toContain("Not checked. Your Client Database is empty.");
    const file = await downloaded("Document this check");
    expect(file).toContain("RESULT: NOT CHECKED");
    expect(file).not.toContain("NO CONFLICTS FOUND");
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    expect(document.body.textContent).toContain("Not checked: no saved clients");
  });

  it("says how many clients it compared, and never says clear", () => {
    seed([client]);
    runCheck();
    const text = screen.getByRole("status").textContent;
    expect(text).toContain("No match found in 1 saved client.");
    expect(text).toContain("This does not mean there is no conflict.");
    expect(document.body.textContent).not.toMatch(/appears clear/);
  });

  it("still reports a match", () => {
    seed([client]);
    runCheck("Jordan Example");
    expect(document.body.textContent).toContain("Potential conflict detected");
  });

  it("does not call a check saved by an earlier version clear", () => {
    expect(describeCheck({ matchCount: 0 }).short).toBe("No match in the saved clients (number not recorded)");
  });
});
