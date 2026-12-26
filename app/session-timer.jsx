import { useState, useEffect, useRef, useId } from "react";

const STORAGE_KEY = "mediation-session-timer";

const SESSION_TYPES = [
  { id: "joint", label: "Joint Session" },
  { id: "caucus_a", label: "Caucus (Party A)" },
  { id: "caucus_b", label: "Caucus (Party B)" },
  { id: "intake", label: "Intake" },
  { id: "shuttle", label: "Shuttle Mediation" },
];

const FORMATS = [
  { id: "in-person", label: "In-Person" },
  { id: "video", label: "Video" },
  { id: "phone", label: "Phone" },
];

const DEFAULT_SETTINGS = { hourlyRate: "250", defaultType: "joint", defaultFormat: "in-person", caseLabel: "" };

// Past this, a timer was probably left running. The person is asked to check it before it is billed.
const LONG_SESSION_MS = 4 * 3600000;

/*
 * What is saved: { sessions, settings, active }. `active` is the session being timed now, or null:
 *   startedAt     when Start Session was pressed
 *   bankedMs      time counted up to the last pause
 *   runningSince  when it last started or resumed, or null while it is paused
 *
 * The clock is worked out from these times, so a session keeps going when another tool is opened or
 * the page is reloaded. Save only when a button is pressed, never on each tick: Quick exit deletes
 * what is saved, and a tick a moment later would put it back.
 */
function isActive(a) {
  return Boolean(a) && Number.isFinite(a.startedAt) && Number.isFinite(a.bankedMs) && (a.runningSince === null || Number.isFinite(a.runningSince));
}

/** What is saved now, or null when this browser blocks storage. */
function readSaved() {
  let text;
  try {
    text = localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  let d = null;
  try {
    d = JSON.parse(text);
  } catch {
    // damaged: start again
  }
  return {
    sessions: Array.isArray(d?.sessions) ? d.sessions : [],
    settings: { ...DEFAULT_SETTINGS, ...d?.settings },
    active: isActive(d?.active) ? d.active : null,
  };
}

/** Returns false when storage is full or blocked. */
function save(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    reportSave(true);
    return true;
  } catch {
    reportSave(false);
    return false;
  }
}

function elapsedMs(active, now) {
  if (!active) return 0;
  return active.bankedMs + (active.runningSince === null ? 0 : Math.max(0, now - active.runningSince));
}

/** The date on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay(ms = Date.now()) {
  const d = new Date(ms);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function startedText(ms) {
  const time = new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (localDay(ms) === localDay()) return `at ${time}`;
  return `on ${new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${time}`;
}

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatHours(ms) {
  return (ms / 3600000).toFixed(2);
}

function formatCost(amount) {
  return "$" + Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function downloadFile(content, filename) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getTypeLabel(id) {
  return SESSION_TYPES.find((t) => t.id === id)?.label || id;
}

function getFormatLabel(id) {
  return FORMATS.find((f) => f.id === id)?.label || id;
}

export default function SessionTimer() {
  // Ties each label to its field, so the field has a name for screen readers.
  const fieldId = useId();
  const [data, setData] = useState(() => readSaved() ?? { sessions: [], settings: DEFAULT_SETTINGS, active: null });
  const { sessions, settings, active } = data;
  const [now, setNow] = useState(() => Date.now());
  const storageWorks = useRef(true);

  // Every change starts from what is saved now, not from this page's copy, so a second tab cannot
  // log the same session twice or bring back one that was already stopped.
  const change = (update) => {
    const latest = (storageWorks.current && readSaved()) || data;
    const next = { ...latest, ...update(latest) };
    storageWorks.current = save(next);
    setData(next);
  };
  const setSessions = (update) => change((d) => ({ sessions: update(d.sessions) }));
  const setSettings = (next) => change(() => ({ settings: next }));

  const timerRunning = active !== null; // true while paused, too
  const timerPaused = timerRunning && active.runningSince === null;
  const elapsed = elapsedMs(active, now);

  // UI state
  const [activeTab, setActiveTab] = useState("timer"); // timer | log | settings | billing
  const [showManualForm, setShowManualForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [manualForm, setManualForm] = useState({ date: "", caseLabel: "", durationMin: "", sessionType: "joint", format: "in-person" });

  // Billing filters
  const [filterCase, setFilterCase] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  // Another tab changed what is saved: show it here. This only reads.
  useEffect(() => {
    const onStorage = (e) => {
      const saved = (e.key === STORAGE_KEY || e.key === null) && storageWorks.current && readSaved();
      if (saved) setData(saved);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Redraw the clock each second. This saves nothing.
  useEffect(() => {
    if (!timerRunning || timerPaused) return undefined;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [timerRunning, timerPaused]);

  const rate = parseFloat(settings.hourlyRate) || 0;
  const runningCost = (elapsed / 3600000) * rate;

  const handleStart = () => {
    const at = Date.now();
    setNow(at);
    change((d) => (d.active ? {} : { active: { startedAt: at, bankedMs: 0, runningSince: at } }));
  };

  const handlePause = () => {
    const at = Date.now();
    setNow(at);
    change(({ active: a }) => {
      if (!a) return {};
      if (a.runningSince === null) return { active: { ...a, runningSince: at } };
      return { active: { ...a, bankedMs: elapsedMs(a, at), runningSince: null } };
    });
  };

  const handleStop = () => {
    const at = Date.now();
    let entry = null;
    change((d) => {
      const durationMs = elapsedMs(d.active, at);
      if (durationMs <= 0) return { active: null };
      entry = {
        id: at,
        date: localDay(d.active.startedAt),
        caseLabel: d.settings.caseLabel || "Unlabeled",
        durationMs,
        sessionType: d.settings.defaultType,
        format: d.settings.defaultFormat,
        cost: (durationMs / 3600000) * (parseFloat(d.settings.hourlyRate) || 0),
      };
      return { active: null, sessions: [entry, ...d.sessions] };
    });
    // It is saved either way. A very long one opens for a check, in case the timer was left running.
    if (entry && entry.durationMs >= LONG_SESSION_MS) {
      openManualForm(entry);
      setActiveTab("log");
    }
  };

  // Manual entry
  const openManualForm = (session) => {
    if (session) {
      setEditingId(session.id);
      setManualForm({
        date: session.date,
        caseLabel: session.caseLabel,
        durationMin: String(Math.round(session.durationMs / 60000)),
        sessionType: session.sessionType,
        format: session.format,
      });
    } else {
      setEditingId(null);
      setManualForm({
        date: localDay(),
        caseLabel: settings.caseLabel || "",
        durationMin: "",
        sessionType: settings.defaultType,
        format: settings.defaultFormat,
      });
    }
    setShowManualForm(true);
  };

  const saveManualEntry = () => {
    const mins = parseFloat(manualForm.durationMin);
    if (!manualForm.date || !mins || mins <= 0) return;
    const durationMs = mins * 60000;
    const cost = (durationMs / 3600000) * rate;

    if (editingId) {
      setSessions((prev) => prev.map((s) => s.id === editingId ? { ...s, date: manualForm.date, caseLabel: manualForm.caseLabel || "Unlabeled", durationMs, sessionType: manualForm.sessionType, format: manualForm.format, cost } : s));
    } else {
      const entry = {
        id: Date.now(),
        date: manualForm.date,
        caseLabel: manualForm.caseLabel || "Unlabeled",
        durationMs,
        sessionType: manualForm.sessionType,
        format: manualForm.format,
        cost,
      };
      setSessions((prev) => [entry, ...prev]);
    }
    setShowManualForm(false);
    setEditingId(null);
  };

  const deleteSession = (id) => setSessions((prev) => prev.filter((s) => s.id !== id));

  const clearAll = () => setSessions(() => []);
  const clearByCase = (label) => setSessions((prev) => prev.filter((s) => s.caseLabel !== label));

  // Billing
  const filteredSessions = sessions.filter((s) => {
    if (filterCase && s.caseLabel.toLowerCase().indexOf(filterCase.toLowerCase()) === -1) return false;
    if (filterDateFrom && s.date < filterDateFrom) return false;
    if (filterDateTo && s.date > filterDateTo) return false;
    return true;
  });

  const totalMs = filteredSessions.reduce((sum, s) => sum + s.durationMs, 0);
  const totalCost = filteredSessions.reduce((sum, s) => sum + s.cost, 0);

  const caseBreakdown = {};
  filteredSessions.forEach((s) => {
    if (!caseBreakdown[s.caseLabel]) caseBreakdown[s.caseLabel] = { ms: 0, cost: 0, count: 0 };
    caseBreakdown[s.caseLabel].ms += s.durationMs;
    caseBreakdown[s.caseLabel].cost += s.cost;
    caseBreakdown[s.caseLabel].count += 1;
  });

  const exportInvoice = () => {
    const lines = [
      "MEDIATION SESSION BILLING SUMMARY",
      "=".repeat(50),
      `Generated: ${new Date().toLocaleDateString()}`,
      `Hourly Rate: ${formatCost(rate)}`,
      "",
    ];
    if (filterCase) lines.push(`Filtered by case: ${filterCase}`);
    if (filterDateFrom || filterDateTo) lines.push(`Date range: ${filterDateFrom || "start"} to ${filterDateTo || "present"}`);
    lines.push("");
    lines.push(`Total Sessions: ${filteredSessions.length}`);
    lines.push(`Total Hours: ${formatHours(totalMs)}`);
    lines.push(`Total Cost: ${formatCost(totalCost)}`);
    lines.push("");
    lines.push("PER-CASE BREAKDOWN:");
    lines.push("-".repeat(50));
    Object.entries(caseBreakdown).forEach(([label, data]) => {
      lines.push(`  ${label}`);
      lines.push(`    Sessions: ${data.count}  |  Hours: ${formatHours(data.ms)}  |  Cost: ${formatCost(data.cost)}`);
    });
    lines.push("");
    lines.push("SESSION DETAILS:");
    lines.push("-".repeat(50));
    filteredSessions.sort((a, b) => a.date.localeCompare(b.date)).forEach((s, i) => {
      lines.push(`${i + 1}. ${s.date}  |  ${s.caseLabel}  |  ${getTypeLabel(s.sessionType)}  |  ${getFormatLabel(s.format)}  |  ${formatHours(s.durationMs)} hrs  |  ${formatCost(s.cost)}`);
    });
    lines.push("");
    lines.push("---");
    lines.push("Generated by Mediation Session Timer");
    downloadFile(lines.join("\n"), `mediation-invoice-${localDay()}.txt`);
  };

  const downloadHistory = () => {
    downloadFile(JSON.stringify(sessions, null, 2), `mediation-sessions-${localDay()}.json`);
  };

  const caseLabels = [...new Set(sessions.map((s) => s.caseLabel))];

  const tabStyle = (tab) => ({
    padding: "8px 16px", borderRadius: "6px 6px 0 0", border: "1px solid #e2e8f0", borderBottom: activeTab === tab ? "1px solid #fff" : "1px solid #e2e8f0",
    background: activeTab === tab ? "#fff" : "#f1f5f9", color: activeTab === tab ? "#1e293b" : "#475569",
    cursor: "pointer", fontSize: 13, fontWeight: activeTab === tab ? 600 : 400, marginBottom: -1,
  });

  const btnPrimary = { padding: "6px 14px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 13 };
  const btnSecondary = { padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, color: "#475569" };
  const btnDanger = { padding: "6px 14px", borderRadius: 6, border: "1px solid #fecaca", background: "#fff", cursor: "pointer", fontSize: 13, color: "#b91c1c" };
  const inputStyle = { width: "100%", padding: 8, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" };
  const labelStyle = { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Session Timer</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Track session time, log history, and generate billing summaries</p>

      {/* Tabs */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 0 }}>
        <button onClick={() => setActiveTab("timer")} aria-pressed={activeTab === "timer"} style={tabStyle("timer")}>Timer</button>
        <button onClick={() => setActiveTab("log")} aria-pressed={activeTab === "log"} style={tabStyle("log")}>Session Log</button>
        <button onClick={() => setActiveTab("billing")} aria-pressed={activeTab === "billing"} style={tabStyle("billing")}>Billing</button>
        <button onClick={() => setActiveTab("settings")} aria-pressed={activeTab === "settings"} style={tabStyle("settings")}>Settings</button>
      </div>

      <div style={{ border: "1px solid #e2e8f0", borderRadius: "0 8px 8px 8px", padding: 16, background: "#fff", minHeight: 200 }}>

        {/* ---- TIMER TAB ---- */}
        {activeTab === "timer" && (
          <div>
            {settings.caseLabel && (
              <div style={{ fontSize: 13, color: "#475569", marginBottom: 12 }}>
                Case: <strong style={{ color: "#1e293b" }}>{settings.caseLabel}</strong>
              </div>
            )}

            <div style={{ textAlign: "center", padding: "24px 0" }}>
              <div style={{ fontSize: "clamp(36px, 14vw, 56px)", fontWeight: 700, fontFamily: "monospace", color: timerRunning ? (timerPaused ? "#b45309" : "#166534") : "#1e293b", marginBottom: 8 }} role="timer" aria-label={`Elapsed time: ${formatTime(elapsed)}`}>
                {formatTime(elapsed)}
              </div>
              {timerRunning && (
                <div style={{ fontSize: 18, color: "#2563eb", fontWeight: 600, marginBottom: 16 }}>
                  {formatCost(runningCost)}
                  <span style={{ fontSize: 12, color: "#475569", fontWeight: 400, marginLeft: 6 }}>at {formatCost(rate)}/hr</span>
                </div>
              )}
              {timerPaused && (
                <div style={{ fontSize: 13, color: "#b45309", marginBottom: 8 }}>Paused</div>
              )}

              <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 8 }}>
                {!timerRunning && (
                  <button onClick={handleStart} style={{ padding: "10px 28px", borderRadius: 8, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 15, fontWeight: 600 }}>
                    Start Session
                  </button>
                )}
                {timerRunning && (
                  <>
                    <button onClick={handlePause} style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: timerPaused ? "#2563eb" : "#b45309", color: "#fff", cursor: "pointer", fontSize: 15, fontWeight: 600 }}>
                      {timerPaused ? "Resume" : "Pause"}
                    </button>
                    <button onClick={handleStop} style={{ padding: "10px 24px", borderRadius: 8, border: "1px solid #dc2626", background: "#fff", color: "#b91c1c", cursor: "pointer", fontSize: 15, fontWeight: 600 }}>
                      Stop & Save
                    </button>
                  </>
                )}
              </div>
            </div>

            {timerRunning && (
              <div style={{ fontSize: 12, color: "#475569", textAlign: "center", marginTop: 4 }}>
                Type: {getTypeLabel(settings.defaultType)} | Format: {getFormatLabel(settings.defaultFormat)}
              </div>
            )}
            {timerRunning && (
              <p style={{ margin: "8px 0 0", fontSize: 13, color: "#475569", textAlign: "center" }}>
                Started {startedText(active.startedAt)}. It {timerPaused ? "stays paused" : "keeps counting"} if you open another tool or close this page.
              </p>
            )}
            {timerRunning && elapsed >= LONG_SESSION_MS && (
              <p role="status" style={{ margin: "12px 0 0", padding: 10, background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: 8, fontSize: 13, color: "#854d0e" }}>
                <strong>This timer has counted more than 4 hours.</strong> If the session ended earlier, press Stop & Save. You can then correct the minutes.
              </p>
            )}
          </div>
        )}

        {/* ---- SESSION LOG TAB ---- */}
        {activeTab === "log" && (
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>Session Log ({sessions.length} entries)</h3>
              <div style={{ display: "flex", gap: 8 }}>
                {sessions.length > 0 && (
                  <button onClick={downloadHistory} style={btnSecondary}>Download JSON</button>
                )}
                <button onClick={() => openManualForm(null)} style={btnPrimary}>+ Manual Entry</button>
              </div>
            </div>

            {showManualForm && (
              <div style={{ padding: 16, marginBottom: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>
                {parseFloat(manualForm.durationMin) * 60000 >= LONG_SESSION_MS && (
                  <p role="status" style={{ margin: "0 0 12px", fontSize: 13, color: "#854d0e" }}>
                    <strong>This is 4 hours or more.</strong> Check the minutes before you bill for them.
                  </p>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(150px, 40%), 1fr))", gap: 8, marginBottom: 8 }}>
                  <div>
                    <label htmlFor={`${fieldId}-1`} style={labelStyle}>Date *</label>
                    <input id={`${fieldId}-1`} type="date" value={manualForm.date} onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })} style={inputStyle} />
                  </div>
                  <div>
                    <label htmlFor={`${fieldId}-2`} style={labelStyle}>Case Label</label>
                    <input id={`${fieldId}-2`} value={manualForm.caseLabel} onChange={(e) => setManualForm({ ...manualForm, caseLabel: e.target.value })} placeholder="Case reference" style={inputStyle} />
                  </div>
                  <div>
                    <label htmlFor={`${fieldId}-3`} style={labelStyle}>Duration (minutes) *</label>
                    <input id={`${fieldId}-3`} type="number" min="1" value={manualForm.durationMin} onChange={(e) => setManualForm({ ...manualForm, durationMin: e.target.value })} placeholder="e.g. 90" style={inputStyle} />
                  </div>
                  <div>
                    <label htmlFor={`${fieldId}-4`} style={labelStyle}>Session Type</label>
                    <select id={`${fieldId}-4`} value={manualForm.sessionType} onChange={(e) => setManualForm({ ...manualForm, sessionType: e.target.value })} style={inputStyle}>
                      {SESSION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`${fieldId}-5`} style={labelStyle}>Format</label>
                    <select id={`${fieldId}-5`} value={manualForm.format} onChange={(e) => setManualForm({ ...manualForm, format: e.target.value })} style={inputStyle}>
                      {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={saveManualEntry} style={{ ...btnPrimary, background: "#15803d" }}>{editingId ? "Update" : "Save Entry"}</button>
                  <button onClick={() => { setShowManualForm(false); setEditingId(null); }} style={btnSecondary}>Cancel</button>
                </div>
              </div>
            )}

            {sessions.length === 0 && !showManualForm && (
              <div style={{ padding: 24, textAlign: "center", color: "#475569", fontSize: 14 }}>No sessions recorded yet. Use the timer or add a manual entry.</div>
            )}

            {sessions.map((s) => (
              <div key={s.id} style={{ padding: 12, marginBottom: 8, background: "#fff", borderRadius: 8, border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b" }}>{s.caseLabel}</div>
                  <div style={{ fontSize: 12, color: "#475569" }}>
                    {s.date} · {formatHours(s.durationMs)} hrs · {getTypeLabel(s.sessionType)} · {getFormatLabel(s.format)}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#2563eb", marginTop: 2 }}>{formatCost(s.cost)}</div>
                </div>
                <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                  <button onClick={() => openManualForm(s)} style={{ background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 13, minHeight: 24, minWidth: 24, padding: "2px 6px" }} title="Edit">Edit</button>
                  <button onClick={() => deleteSession(s.id)} style={{ background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 16, minHeight: 24, minWidth: 24, padding: "2px 6px" }} title="Delete" aria-label="Delete session">x</button>
                </div>
              </div>
            ))}

            {sessions.length > 0 && (
              <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <EraseButton label="Clear All Sessions" what="every session, for every case" onErase={clearAll} style={btnDanger} />
                {caseLabels.length > 1 && caseLabels.map((label) => (
                  <EraseButton key={label} label={`Clear "${label}"`} what={`every session for "${label}"`} onErase={() => clearByCase(label)} style={{ ...btnSecondary, fontSize: 12 }} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ---- BILLING TAB ---- */}
        {activeTab === "billing" && (
          <div>
            <h3 style={{ margin: "0 0 12px", fontSize: 16, color: "#0f172a" }}>Billing Summary</h3>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(130px, 30%), 1fr))", gap: 8, marginBottom: 16 }}>
              <div>
                <label htmlFor={`${fieldId}-6`} style={labelStyle}>Filter by Case</label>
                <input id={`${fieldId}-6`} value={filterCase} onChange={(e) => setFilterCase(e.target.value)} placeholder="Case label" style={inputStyle} />
              </div>
              <div>
                <label htmlFor={`${fieldId}-7`} style={labelStyle}>Date From</label>
                <input id={`${fieldId}-7`} type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label htmlFor={`${fieldId}-8`} style={labelStyle}>Date To</label>
                <input id={`${fieldId}-8`} type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} style={inputStyle} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(130px, 30%), 1fr))", gap: 12, marginBottom: 20 }}>
              <div style={{ textAlign: "center", padding: 16, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#1d4ed8" }}>{filteredSessions.length}</div>
                <div style={{ fontSize: 12, color: "#1e40af" }}>Sessions</div>
              </div>
              <div style={{ textAlign: "center", padding: 16, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#166534", overflowWrap: "break-word" }}>{formatHours(totalMs)}</div>
                <div style={{ fontSize: 12, color: "#166534" }}>Total Hours</div>
              </div>
              <div style={{ textAlign: "center", padding: 16, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#166534", overflowWrap: "break-word" }}>{formatCost(totalCost)}</div>
                <div style={{ fontSize: 12, color: "#166534" }}>Total Cost</div>
              </div>
            </div>

            {Object.keys(caseBreakdown).length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <h4 style={{ margin: "0 0 8px", fontSize: 14, color: "#0f172a" }}>Per-Case Breakdown</h4>
                {Object.entries(caseBreakdown).map(([label, data]) => (
                  <div key={label} style={{ padding: 10, marginBottom: 6, background: "#f8fafc", borderRadius: 6, border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b" }}>{label}</div>
                      <div style={{ fontSize: 12, color: "#475569" }}>{data.count} session{data.count !== 1 ? "s" : ""} · {formatHours(data.ms)} hrs</div>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "#2563eb" }}>{formatCost(data.cost)}</div>
                  </div>
                ))}
              </div>
            )}

            {filteredSessions.length > 0 && (
              <button onClick={exportInvoice} style={btnPrimary}>Export Invoice</button>
            )}

            {filteredSessions.length === 0 && (
              <div style={{ padding: 24, textAlign: "center", color: "#475569", fontSize: 14 }}>No sessions match the current filters.</div>
            )}
          </div>
        )}

        {/* ---- SETTINGS TAB ---- */}
        {activeTab === "settings" && (
          <div>
            <h3 style={{ margin: "0 0 12px", fontSize: 16, color: "#0f172a" }}>Settings</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label htmlFor={`${fieldId}-9`} style={labelStyle}>Hourly Rate ($)</label>
                <input id={`${fieldId}-9`} type="number" min="0" step="10" value={settings.hourlyRate} onChange={(e) => setSettings({ ...settings, hourlyRate: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label htmlFor={`${fieldId}-10`} style={labelStyle}>Case Label</label>
                <input id={`${fieldId}-10`} value={settings.caseLabel} onChange={(e) => setSettings({ ...settings, caseLabel: e.target.value })} placeholder="e.g. Smith v. Smith" style={inputStyle} />
              </div>
              <div>
                <label htmlFor={`${fieldId}-11`} style={labelStyle}>Default Session Type</label>
                <select id={`${fieldId}-11`} value={settings.defaultType} onChange={(e) => setSettings({ ...settings, defaultType: e.target.value })} style={inputStyle}>
                  {SESSION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${fieldId}-12`} style={labelStyle}>Default Format</label>
                <select id={`${fieldId}-12`} value={settings.defaultFormat} onChange={(e) => setSettings({ ...settings, defaultFormat: e.target.value })} style={inputStyle}>
                  {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </div>
            </div>
            <p style={{ fontSize: 12, color: "#475569", marginTop: 12 }}>Settings are saved automatically. The case label and defaults apply to new timer sessions.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Asks before it erases. Keep identical in every tool that has it; tests/erase-buttons.test.jsx checks. ---
// There is no undo on purpose. Once someone erases their answers, the next person to pick up the device must
// not be able to bring them back.
function EraseButton({ label, what, onErase, style }) {
  const [askedAt, setAskedAt] = useState(0); // 0 when it is not asking.
  const [answered, setAnswered] = useState(false); // Then this button gets the focus back.
  const answer = (erase) => { setAskedAt(0); setAnswered(true); if (erase) onErase(); };
  if (!askedAt) return <button type="button" autoFocus={answered} onClick={() => setAskedAt(Date.now())} style={style}>{label}</button>;
  const choice = { minHeight: 32, padding: "5px 16px", borderRadius: 6, fontSize: 13, cursor: "pointer" };
  return (
    <div role="group" aria-label={`Erase ${what}?`} style={{ width: "100%", maxWidth: 360, boxSizing: "border-box", display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, padding: 10, background: "#fef2f2", border: "1px solid #b91c1c", borderRadius: 8, fontSize: 13, color: "#7f1d1d", textAlign: "left" }}>
      <span style={{ flex: "1 1 100%" }}>Erase {what}? You cannot undo this.</span>
      <button type="button" autoFocus onClick={() => answer(false)} style={{ ...choice, border: "1px solid #64748b", background: "#fff", color: "#1e293b" }}>Keep</button>
      {/* The second tap of a double tap can land here, so one that comes at once does nothing. */}
      <button type="button" onClick={() => { if (Date.now() - askedAt > 500) answer(true); }} style={{ ...choice, border: "1px solid #b91c1c", background: "#b91c1c", color: "#fff" }}>Erase</button>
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
