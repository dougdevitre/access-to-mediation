// @vitest-environment jsdom
// Parents compare schedules here before they agree to one. Each schedule must be what its name
// says, and "today" must be today.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ScheduleVisualizer, { PRESETS, parentOn, timeShare } from "../app/schedule-visualizer.jsx";

const preset = (id) => PRESETS.find((p) => p.id === id);
const DAY = 24 * 60 * 60 * 1000;
const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
const weekday = (date) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(date).getUTCDay()];
/** The lengths of the stays in one cycle, first parent first: "AAABBBB" is [3, 4]. */
const stays = (pattern) => pattern.reduce((runs, who, i) => {
  if (i > 0 && who === pattern[i - 1]) runs[runs.length - 1] += 1;
  else runs.push(1);
  return runs;
}, []);

describe("each schedule is what its name says", () => {
  it.each([
    ["alternating", [7, 7]],
    ["2-2-3", [2, 2, 3, 2, 2, 3]],
    ["5-2", [5, 2]],
    ["3-4-4-3", [3, 4, 4, 3]],
    ["60-40", [4, 3]],
  ])("%s has stays of %j days", (id, expected) => {
    const { pattern } = preset(id);
    expect(stays(pattern)).toEqual(expected);
    expect(pattern[0]).toBe(0);
    // The parents trade places from one stay to the next, and again when the cycle repeats.
    expect(pattern.at(-1)).toBe(1);
  });

  it.each([
    ["alternating", 50], ["2-2-3", 50], ["3-4-4-3", 50], // equal time
    ["60-40", 60], ["80-20", 80],
  ])("%s gives Parent A about %i%% of the time", (id, percent) => {
    const [a, b] = timeShare(preset(id).pattern);
    expect(Math.abs(a - percent)).toBeLessThanOrEqual(3);
    expect(a + b).toBe(100);
  });
});

describe("weekend schedules", () => {
  // Monday, December 21 to Sunday, December 27, 2026.
  const startDays = Array.from({ length: 7 }, (_, i) => addDays("2026-12-21", i));

  it.each(startDays)("fall on real weekends when the schedule starts on %s", (start) => {
    const daysWithB = (id) => Array.from({ length: 56 }, (_, i) => addDays(start, i)).filter((d) => parentOn(d, start, preset(id)) === 1);
    expect([...new Set(daysWithB("every-other-weekend").map(weekday))].sort()).toEqual(["Sat", "Sun"]);
    expect([...new Set(daysWithB("80-20").map(weekday))].sort()).toEqual(["Sat", "Sun", "Wed"]);
    // Every other one: two weeks from one Saturday to the next.
    const saturdays = daysWithB("every-other-weekend").filter((d) => weekday(d) === "Sat");
    expect(saturdays.length).toBeGreaterThan(2);
    saturdays.slice(1).forEach((d, i) => expect(d).toBe(addDays(saturdays[i], 14)));
  });
});

describe("whose day it is", () => {
  it("is nobody's before the start date, and Parent A's on it", () => {
    expect(parentOn("2026-12-24", "2026-12-25", preset("alternating"))).toBeNull();
    expect(parentOn("2026-12-24", "2026-12-25", preset("every-other-weekend"))).toBeNull();
    expect(parentOn("2026-12-25", "2026-12-25", preset("alternating"))).toBe(0);
  });

  it.each(["America/Chicago", "UTC", "Asia/Tokyo"])("does not shift when the clocks change (%s)", (zone) => {
    vi.stubEnv("TZ", zone);
    // US clocks change on March 14 and November 7, 2027.
    for (const start of ["2027-03-08", "2027-11-01"]) {
      const weeks = Array.from({ length: 28 }, (_, i) => parentOn(addDays(start, i), start, preset("alternating"))).join("");
      expect(weeks).toBe("0000000111111100000001111111");
    }
    vi.unstubAllEnvs();
  });

  it("is blank, not a crash, with no start date or an empty pattern", () => {
    expect(parentOn("2026-12-25", "", preset("2-2-3"))).toBeNull();
    expect(parentOn("2026-12-25", "2026-12-25", { pattern: [] })).toBeNull();
    expect(timeShare([])).toEqual([0, 0]);
  });
});

describe("the page on Friday, December 25, at 7 PM in St. Louis", () => {
  beforeEach(() => {
    vi.stubEnv("TZ", "America/Chicago");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 25, 19, 0));
    localStorage.clear();
    render(<ScheduleVisualizer />);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  /** The calendar as { day: { who, today } }, read from the screen. */
  const calendar = () => Object.fromEntries([...document.querySelectorAll("div")]
    .filter((d) => d.children.length === 2 && /^\d{1,2}$/.test(d.children[0].textContent))
    .map((d) => [d.children[0].textContent, { who: d.children[1].textContent, today: d.style.border.includes("2px") }]));
  const choose = (name) => fireEvent.click(screen.getByRole("button", { name }));

  it("starts today and marks today, not tomorrow", () => {
    expect(new Date().toISOString()).toContain("2026-12-26"); // already tomorrow in UTC
    expect(screen.getByLabelText("Schedule Start Date").value).toBe("2026-12-25");
    expect(Object.entries(calendar()).filter(([, d]) => d.today).map(([day]) => day)).toEqual(["25"]);
    expect(calendar()["25"].who).toBe("A");
    expect(calendar()["24"].who).toBe("");
  });

  it("shows equal time as 50% each, even when only part of a month is on screen", () => {
    expect(document.body.textContent).toContain("50%Parent A7 days in December");
    expect(document.body.textContent).toContain("50%Parent B0 days in December");
    expect(document.body.textContent).not.toContain("100%");
  });

  it("downloads the same numbers", async () => {
    let file;
    URL.createObjectURL = (blob) => { file = blob; return "blob:test"; };
    URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    choose("60/40 Split");
    choose("Download schedule");
    const text = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(file);
    });
    expect(text).toContain("Parent A: 57% of the schedule, 4 days in December");
    expect(text).toContain("Parent B: 43% of the schedule, 3 days in December");
    expect(text).toContain("Start date: 2026-12-25");
  });

  it("puts the other parent on the first full weekend of the second week, not on weekdays", () => {
    choose("Every Other Weekend");
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    const withB = Object.entries(calendar()).filter(([, d]) => d.who === "B").map(([day]) => Number(day));
    expect(withB).toEqual([2, 3, 16, 17, 30, 31]); // Saturdays and Sundays in January 2027
  });
});
