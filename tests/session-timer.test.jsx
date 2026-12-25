// @vitest-environment jsdom
// The timer feeds an invoice, so a running session must not be lost, counted twice or billed
// without a check. What it saves must also stay deleted after Quick exit.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SessionTimer from "../app/session-timer.jsx";

const KEY = "mediation-session-timer";
const MINUTE = 60000;
const HOUR = 60 * MINUTE;

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const pass = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const clock = () => screen.getByRole("timer").textContent;
const saved = () => JSON.parse(localStorage.getItem(KEY));
/** The tool is closed (another tool, a reload) for a while, then opened again. */
const awayFor = (ms) => {
  cleanup();
  vi.advanceTimersByTime(ms);
  render(<SessionTimer />);
};

beforeEach(() => {
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 28, 14, 5)); // Monday, December 28, 2:05 PM
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("a running session", () => {
  it("keeps counting while another tool is open or the page is reloaded", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(10 * MINUTE);
    expect(clock()).toBe("00:10:00");
    awayFor(35 * MINUTE);
    expect(clock()).toBe("00:45:00");
    expect(document.body.textContent).toContain("Started at 2:05 PM. It keeps counting if you open another tool or close this page.");
    pass(5000);
    expect(clock()).toBe("00:45:05");
  });

  it("stays paused while away, and goes on from there", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(20 * MINUTE);
    press("Pause");
    awayFor(2 * HOUR);
    expect(clock()).toBe("00:20:00");
    expect(document.body.textContent).toContain("It stays paused if you open another tool or close this page.");
    press("Resume");
    pass(10 * MINUTE);
    expect(clock()).toBe("00:30:00");
  });

  it("is logged once, with all of its time, when it is stopped", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(30 * MINUTE);
    awayFor(60 * MINUTE);
    press("Stop & Save");
    expect(clock()).toBe("00:00:00");
    expect(saved().active).toBeNull();
    expect(saved().sessions).toHaveLength(1);
    expect(saved().sessions[0]).toMatchObject({ durationMs: 90 * MINUTE, cost: 375, date: "2026-12-28", caseLabel: "Unlabeled" });
    awayFor(MINUTE);
    expect(clock()).toBe("00:00:00");
    expect(saved().sessions).toHaveLength(1);
  });

  it("is dated the day it started on this device, not the day in UTC", () => {
    vi.setSystemTime(new Date(2026, 11, 28, 19, 0)); // 7 PM in Chicago is already December 29 in UTC
    expect(new Date().toISOString()).toContain("2026-12-29");
    render(<SessionTimer />);
    press("Start Session");
    pass(HOUR);
    press("Stop & Save");
    expect(saved().sessions[0].date).toBe("2026-12-28");
    press("Session Log");
    press("+ Manual Entry");
    expect(screen.getByLabelText("Date *").value).toBe("2026-12-28");
  });
});

describe("a timer that was left running", () => {
  it("says so, shows the day it started, and opens the entry to be checked when it is stopped", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(3 * HOUR);
    expect(document.body.textContent).not.toContain("more than 4 hours");
    awayFor(22 * HOUR);
    expect(clock()).toBe("25:00:00");
    expect(document.body.textContent).toContain("Started on Dec 28 at 2:05 PM.");
    expect(screen.getByRole("status").textContent).toContain("This timer has counted more than 4 hours.");
    press("Stop & Save");
    // Saved already, so nothing is lost if the person walks away here.
    expect(saved().sessions[0].durationMs).toBe(25 * HOUR);
    const minutes = screen.getByLabelText("Duration (minutes) *");
    expect(minutes.value).toBe("1500");
    expect(screen.getByRole("status").textContent).toContain("Check the minutes before you bill for them.");
    fireEvent.change(minutes, { target: { value: "120" } });
    expect(screen.queryByRole("status")).toBeNull();
    press("Update");
    expect(saved().sessions).toHaveLength(1);
    expect(saved().sessions[0]).toMatchObject({ durationMs: 2 * HOUR, cost: 500 });
  });

  it("does not stop a normal session to ask", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(2 * HOUR);
    press("Stop & Save");
    expect(screen.queryByLabelText("Duration (minutes) *")).toBeNull();
  });
});

describe("Quick exit", () => {
  it("nothing deleted comes back while the timer ticks on", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(MINUTE);
    expect(localStorage.length).toBe(1);
    // Quick exit deletes what is saved, then this page can stay alive while the next site loads.
    localStorage.clear();
    pass(30000);
    expect(localStorage.length).toBe(0);
    cleanup();
    expect(localStorage.length).toBe(0);
  });

  it("in another tab empties this one too, and saves nothing", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(HOUR);
    press("Stop & Save");
    localStorage.clear();
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: null })); });
    press("Session Log");
    expect(document.body.textContent).toContain("Session Log (0 entries)");
    expect(localStorage.length).toBe(0);
  });

  it("opening the tool saves nothing by itself", () => {
    render(<SessionTimer />);
    expect(localStorage.length).toBe(0);
  });
});

describe("two tabs", () => {
  /** Stop the running session the way another tab would. */
  const stopInAnotherTab = () => {
    const entry = { id: 1, date: "2026-12-28", caseLabel: "Other tab", durationMs: HOUR, sessionType: "joint", format: "video", cost: 250 };
    localStorage.setItem(KEY, JSON.stringify({ ...saved(), active: null, sessions: [entry] }));
  };

  it("shows it here when the session is stopped in the other tab", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(HOUR);
    stopInAnotherTab();
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: KEY })); });
    expect(screen.getByRole("button", { name: "Start Session" })).toBeTruthy();
    press("Session Log");
    expect(document.body.textContent).toContain("Other tab");
  });

  it("does not bill it twice when this tab has not heard yet", () => {
    render(<SessionTimer />);
    press("Start Session");
    pass(HOUR);
    stopInAnotherTab();
    press("Stop & Save");
    expect(saved().sessions).toHaveLength(1);
    expect(saved().sessions[0].caseLabel).toBe("Other tab");
  });
});

describe("what was saved before", () => {
  const entry = { id: 7, date: "2026-12-01", caseLabel: "Case 7", durationMs: HOUR, sessionType: "joint", format: "phone", cost: 100 };

  it("keeps the log and settings an earlier version saved", () => {
    localStorage.setItem(KEY, JSON.stringify({ sessions: [entry], settings: { hourlyRate: "100", defaultType: "intake", defaultFormat: "phone", caseLabel: "Case 7" } }));
    render(<SessionTimer />);
    expect(clock()).toBe("00:00:00");
    press("Start Session");
    pass(30 * MINUTE);
    press("Stop & Save");
    expect(saved().sessions).toHaveLength(2);
    expect(saved().sessions[0]).toMatchObject({ caseLabel: "Case 7", sessionType: "intake", cost: 50 });
    expect(saved().sessions[1]).toEqual(entry);
  });

  it.each([
    ["text that is not JSON", "{oops"],
    ["a running session with a missing time", JSON.stringify({ sessions: [], active: { startedAt: 5 } })],
    ["the wrong kind of value", JSON.stringify({ sessions: "none", settings: null, active: "yes" })],
  ])("opens stopped, and still works, after %s", (_what, text) => {
    localStorage.setItem(KEY, text);
    render(<SessionTimer />);
    expect(clock()).toBe("00:00:00");
    press("Start Session");
    pass(MINUTE);
    press("Stop & Save");
    expect(saved().sessions).toHaveLength(1);
  });
});

describe("a browser that will not save", () => {
  it.each([
    ["blocks storage", ["getItem", "setItem"]],
    ["has no room left", ["setItem"]],
  ])("still times and logs a session in the open page when it %s", (_what, methods) => {
    methods.forEach((m) => vi.spyOn(Storage.prototype, m).mockImplementation(() => { throw new Error("no storage"); }));
    render(<SessionTimer />);
    press("Start Session");
    pass(10 * MINUTE);
    press("Pause");
    pass(HOUR);
    press("Resume");
    pass(5 * MINUTE);
    expect(clock()).toBe("00:15:00");
    press("Stop & Save");
    press("Session Log");
    expect(document.body.textContent).toContain("Session Log (1 entries)");
    expect(within(document.body).getByText(/0\.25 hrs/)).toBeTruthy();
  });
});
