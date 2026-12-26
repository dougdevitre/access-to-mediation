import { useState, useEffect, useMemo } from "react";

const STORAGE_KEY = "mediation-schedule-viz";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/*
 * 0 is Parent A and 1 is Parent B. A pattern counts from the start date, then repeats. With `weekdays`
 * it names days of the week, so it counts from the Monday of the start week: a weekend is always
 * Saturday and Sunday, whatever day the schedule starts on.
 */
export const PRESETS = [
  { id: "alternating", name: "Alternating Weeks", desc: "Week on / week off", pattern: [0,0,0,0,0,0,0,1,1,1,1,1,1,1] },
  { id: "2-2-3", name: "2-2-3 Rotation", desc: "Two days, two days, three days alternating", pattern: [0,0,1,1,0,0,0,1,1,0,0,1,1,1] },
  { id: "5-2", name: "5-2 Schedule", desc: "Five days with one, two with the other", pattern: [0,0,0,0,0,1,1] },
  { id: "3-4-4-3", name: "3-4-4-3 Rotation", desc: "3 days, then 4 with the other parent. The next week they switch: 4 days, then 3", pattern: [0,0,0,1,1,1,1,0,0,0,0,1,1,1] },
  { id: "every-other-weekend", name: "Every Other Weekend", desc: "Primary parent weekdays, other parent every other weekend", pattern: [0,0,0,0,0,0,0,0,0,0,0,0,1,1], weekdays: true },
  { id: "60-40", name: "60/40 Split", desc: "Four days with one, three with the other, every week", pattern: [0,0,0,0,1,1,1] },
  { id: "80-20", name: "80/20 Split", desc: "Every other weekend, plus the Wednesday before it", pattern: [0,0,0,0,0,0,0,0,0,1,0,0,1,1], weekdays: true },
  { id: "custom", name: "Custom Schedule", desc: "Build your own pattern", pattern: [] },
];

function loadFromStorage() {
  try { const d = localStorage.getItem(STORAGE_KEY); return d ? JSON.parse(d) : null; } catch { return null; }
}
function saveToStorage(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); reportSave(true); } catch { reportSave(false); }
}

function getDaysInMonth(year, month) { return new Date(year, month + 1, 0).getDate(); }
function getFirstDayOfMonth(year, month) { return new Date(year, month, 1).getDay(); }

/** Today on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whose day it is: 0 for Parent A, 1 for Parent B, or null before the schedule starts. Dates are "YYYY-MM-DD". */
export function parentOn(date, startDate, { pattern, weekdays }) {
  // Both are read as midnight UTC, so a clock change in spring or fall never shifts a day.
  const start = Date.parse(startDate);
  const target = Date.parse(date);
  if (!pattern.length || !(target >= start)) return null;
  const sinceMonday = (new Date(start).getUTCDay() + 6) % 7;
  const first = weekdays ? start - sinceMonday * DAY_MS : start;
  return pattern[Math.round((target - first) / DAY_MS) % pattern.length];
}

/** Each parent's share of the whole pattern, in percent: [Parent A, Parent B]. */
export function timeShare(pattern) {
  if (!pattern.length) return [0, 0];
  const b = Math.round((pattern.filter((p) => p === 1).length / pattern.length) * 100);
  return [100 - b, b];
}

const daysText = (n) => `${n} day${n === 1 ? "" : "s"}`;

function downloadFile(content, filename) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function ScheduleVisualizer() {
  const stored = loadFromStorage();
  const [preset, setPreset] = useState(stored?.preset || "alternating");
  const [customPattern, setCustomPattern] = useState(stored?.customPattern || [0,0,0,0,0,0,0]);
  const [parentA, setParentA] = useState(stored?.parentA || "Parent A");
  const [parentB, setParentB] = useState(stored?.parentB || "Parent B");
  const [year, setYear] = useState(stored?.year || new Date().getFullYear());
  const [month, setMonth] = useState(stored?.month ?? new Date().getMonth());
  const [startDate, setStartDate] = useState(stored?.startDate || localDay());

  useEffect(() => {
    saveToStorage({ preset, customPattern, parentA, parentB, year, month, startDate });
  }, [preset, customPattern, parentA, parentB, year, month, startDate]);

  const activePreset = PRESETS.find((p) => p.id === preset);
  const pattern = preset === "custom" ? customPattern : activePreset.pattern;
  const weekdays = Boolean(activePreset.weekdays);
  const [shareA, shareB] = timeShare(pattern);
  const today = localDay();

  const toggleCustomDay = (i) => {
    const next = [...customPattern];
    next[i] = next[i] === 0 ? 1 : 0;
    setCustomPattern(next);
  };

  const addCustomDay = () => setCustomPattern([...customPattern, 0]);
  const removeCustomDay = () => { if (customPattern.length > 2) setCustomPattern(customPattern.slice(0, -1)); };

  const getParentForDate = (dateStr) => parentOn(dateStr, startDate, { pattern, weekdays });

  const { calendarDays, countA, countB } = useMemo(() => {
    const dim = getDaysInMonth(year, month);
    const fd = getFirstDayOfMonth(year, month);
    const days = [];
    for (let i = 0; i < fd; i++) days.push(null);
    for (let d = 1; d <= dim; d++) days.push(d);
    let a = 0, b = 0;
    days.forEach((d) => {
      if (!d) return;
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const p = getParentForDate(dateStr);
      if (p === 0) a++;
      else if (p === 1) b++;
    });
    return { calendarDays: days, countA: a, countB: b };
  }, [year, month, pattern, weekdays, startDate]);

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(year - 1); } else setMonth(month - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(year + 1); } else setMonth(month + 1); };

  const exportSchedule = () => {
    const lines = [`CUSTODY SCHEDULE — ${MONTHS[month]} ${year}`, "=".repeat(40), `Schedule: ${activePreset?.name || "Custom"}`, `${parentA}: ${shareA}% of the schedule, ${daysText(countA)} in ${MONTHS[month]}`, `${parentB}: ${shareB}% of the schedule, ${daysText(countB)} in ${MONTHS[month]}`, `Start date: ${startDate}`, ""];
    const weeks = [];
    let week = [];
    calendarDays.forEach((d, i) => { week.push(d); if ((i + 1) % 7 === 0) { weeks.push(week); week = []; } });
    if (week.length) weeks.push(week);
    lines.push("  " + DAYS.join("  "));
    weeks.forEach((w) => {
      lines.push("  " + w.map((d) => {
        if (!d) return "   ";
        const p = getParentForDate(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
        return `${String(d).padStart(2)}${p === 0 ? "A" : p === 1 ? "B" : " "}`;
      }).join(" "));
    });
    lines.push("", "A = " + parentA, "B = " + parentB, "", "NOTE: This is a visualization tool for mediation discussion, not a legal document.");
    downloadFile(lines.join("\n"), `custody-schedule-${year}-${String(month + 1).padStart(2, "0")}.txt`);
  };

  const cardStyle = { padding: 16, marginBottom: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Custody Schedule Visualizer</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>See what different parenting schedules actually look like on a calendar.</p>

      <div style={cardStyle}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
          <div>
            <label htmlFor="parentA" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Parent A Name</label>
            <input id="parentA" value={parentA} onChange={(e) => setParentA(e.target.value)} style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <div>
            <label htmlFor="parentB" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Parent B Name</label>
            <input id="parentB" value={parentB} onChange={(e) => setParentB(e.target.value)} style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" }} />
          </div>
        </div>
        <label htmlFor="startDate" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Schedule Start Date</label>
        <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, marginBottom: 12 }} />

        <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a", marginBottom: 6 }}>Schedule Type</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {PRESETS.map((p) => (
            <button key={p.id} onClick={() => setPreset(p.id)} aria-pressed={preset === p.id} style={{
              minHeight: 24, padding: "4px 12px", borderRadius: 6, fontSize: 12, cursor: "pointer",
              border: preset === p.id ? "2px solid #2563eb" : "1px solid #cbd5e1",
              background: preset === p.id ? "#dbeafe" : "#fff",
              color: preset === p.id ? "#1e40af" : "#475569",
              fontWeight: preset === p.id ? 600 : 400,
            }}>{p.name}</button>
          ))}
        </div>
        {activePreset && preset !== "custom" && <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>{activePreset.desc}</div>}
      </div>

      {preset === "custom" && (
        <div style={cardStyle}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a", marginBottom: 6 }}>Custom Pattern (repeating cycle of {customPattern.length} days)</div>
          <div style={{ display: "flex", gap: 3, flexWrap: "wrap", marginBottom: 8 }}>
            {customPattern.map((val, i) => (
              <button key={i} onClick={() => toggleCustomDay(i)} style={{
                width: 36, height: 36, borderRadius: 6, fontSize: 11, cursor: "pointer", fontWeight: 600,
                border: "1px solid " + (val === 0 ? "#3b82f6" : "#f97316"),
                background: val === 0 ? "#dbeafe" : "#ffedd5",
                color: val === 0 ? "#1e40af" : "#c2410c",
              }}>{val === 0 ? "A" : "B"}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={addCustomDay} style={{ minHeight: 24, padding: "4px 10px", borderRadius: 4, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12 }}>+ Day</button>
            <button onClick={removeCustomDay} disabled={customPattern.length <= 2} style={{ minHeight: 24, padding: "4px 10px", borderRadius: 4, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, opacity: customPattern.length <= 2 ? 0.4 : 1 }}>- Day</button>
          </div>
        </div>
      )}

      {/* Time split: each parent's share of the whole schedule, then the days in the month on screen */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
        <div style={{ textAlign: "center", padding: 12, background: "#dbeafe", borderRadius: 8, border: "1px solid #93c5fd" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#1e40af" }}>{shareA}%</div>
          <div style={{ fontSize: 13, color: "#1e40af" }}>{parentA}</div>
          <div style={{ fontSize: 12, color: "#1e40af" }}>{daysText(countA)} in {MONTHS[month]}</div>
        </div>
        <div style={{ textAlign: "center", padding: 12, background: "#ffedd5", borderRadius: 8, border: "1px solid #fdba74" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#c2410c" }}>{shareB}%</div>
          <div style={{ fontSize: 13, color: "#c2410c" }}>{parentB}</div>
          <div style={{ fontSize: 12, color: "#c2410c" }}>{daysText(countB)} in {MONTHS[month]}</div>
        </div>
      </div>

      {/* Calendar */}
      <div style={cardStyle}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <button onClick={prevMonth} style={{ minHeight: 24, padding: "4px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }} aria-label="Previous month">Previous</button>
          <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>{MONTHS[month]} {year}</h3>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={exportSchedule} style={{ minHeight: 24, padding: "4px 12px", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 12 }} aria-label="Download schedule">Download</button>
            <button onClick={nextMonth} style={{ minHeight: 24, padding: "4px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }} aria-label="Next month">Next</button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
          {DAYS.map((d) => <div key={d} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "#475569", padding: 4 }}>{d}</div>)}
          {calendarDays.map((day, i) => {
            if (!day) return <div key={`empty-${i}`} style={{ padding: 8 }} />;
            const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const p = getParentForDate(dateStr);
            const isToday = dateStr === today;
            return (
              <div key={dateStr} style={{
                textAlign: "center", padding: "6px 2px", borderRadius: 6, fontSize: 13, fontWeight: isToday ? 700 : 400,
                background: p === 0 ? "#dbeafe" : p === 1 ? "#ffedd5" : "#f8fafc",
                color: p === 0 ? "#1e40af" : p === 1 ? "#c2410c" : "#475569",
                border: isToday ? "2px solid #0f172a" : "1px solid transparent",
              }}>
                <div>{day}</div>
                <div style={{ fontSize: 9, fontWeight: 600 }}>{p === 0 ? "A" : p === 1 ? "B" : ""}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ padding: 10, background: "#fef3c7", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
        This is a visualization tool for mediation discussion, not a legal document. Actual schedules should account for holidays, school breaks, and special circumstances.
      </div>
    </div>
  );
}

// --- Standard educational notice. Keep identical in every tool in app/;
// scripts/check-notice.mjs fails CI if it is missing. ---
const NOTICE_STORAGE_PREFIX = "mediation-";
const SAVE_EVENT = "mediation-save";
let lastSaveWorked = true; // kept here because each screen of a tool has its own notice
/** Tells the notice whether the last save worked, so it never says "saved" when nothing was. */
function reportSave(worked) {
  lastSaveWorked = worked;
  window.dispatchEvent(new CustomEvent(SAVE_EVENT, { detail: worked }));
}
function EducationalNotice() {
  const [saveFailed, setSaveFailed] = useState(!lastSaveWorked);
  useEffect(() => {
    const onSave = (e) => setSaveFailed(!e.detail);
    window.addEventListener(SAVE_EVENT, onSave);
    return () => window.removeEventListener(SAVE_EVENT, onSave);
  }, []);
  const clearSavedData = () => {
    if (!window.confirm("Delete everything these mediation tools have saved in this browser on this device? This cannot be undone.")) return;
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith(NOTICE_STORAGE_PREFIX))
        .forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // storage unavailable
    }
    window.location.reload();
  };
  return (
    <div role="note" data-educational-notice style={{ margin: "0 0 14px", padding: "8px 12px", background: "#f1f5f9", borderLeft: "4px solid #475569", borderRadius: 6, fontSize: 12, color: "#334155", lineHeight: 1.5 }}>
      <strong>Educational information only.</strong> Not legal advice; using this tool creates no attorney-client or other professional relationship. {saveFailed ? "What you enter is not being saved." : "What you enter is saved only in this browser on this device."} In danger now? Call 911. Crisis support: call or text 988. National Domestic Violence Hotline: 1-800-799-7233.{" "}
      <button type="button" onClick={clearSavedData} style={{ marginLeft: 4, padding: "1px 8px", fontSize: 12, border: "1px solid #94a3b8", borderRadius: 4, background: "#fff", color: "#334155", cursor: "pointer" }}>
        Clear saved data
      </button>
      {saveFailed && (
        <p role="alert" style={{ margin: "8px 0 0", padding: "8px 10px", background: "#fef3c7", border: "1px solid #b45309", borderRadius: 6, color: "#78350f", fontSize: 14 }}>
          <strong>Your entries are not being saved.</strong> This browser is blocking storage, or its storage is full. They will be gone when you close or reload this page or open another tool. If it is safe to keep a copy, download or write down what you need first.
        </p>
      )}
    </div>
  );
}
