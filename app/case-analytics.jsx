import { useState, useEffect, useMemo } from "react";

const STORAGE_KEY = "mediation-case-analytics";

function loadFromStorage() {
  try { const d = localStorage.getItem(STORAGE_KEY); return d ? JSON.parse(d) : null; } catch { return null; }
}
function saveToStorage(s) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); reportSave(true); } catch { reportSave(false); }
}
function downloadFile(content, filename) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const CASE_TYPES = ["Divorce", "Custody/Parenting", "Modification", "Paternity", "Property Only", "Other"];
const OUTCOMES = ["Full Agreement", "Partial Agreement", "No Agreement", "Terminated by Mediator", "Terminated by Party", "Suspended"];
const REFERRAL_SOURCES = ["Court-ordered", "Attorney referral", "Self-referred", "Agency", "Other"];

// Every choice starts blank. The form once started on "Full Agreement" and "DV screening completed", so
// typing only a name logged a success and a screening that nobody had recorded.
const EMPTY_FORM = { label: "", type: "", referral: "", sessions: "", hours: "", outcome: "", dvScreened: "", children: "", dateOpened: "", dateClosed: "", fees: "", notes: "" };

// That older form saved screening as true or false. This one saves "yes", "no" or "".
const fromOldForm = (c) => typeof c.dvScreened === "boolean";
const screening = (c) => (fromOldForm(c) ? (c.dvScreened ? "yes" : "no") : c.dvScreened || "");

/** Today on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

export default function CaseAnalytics() {
  const stored = loadFromStorage();
  const [cases, setCases] = useState(stored?.cases || []);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [dateFilter, setDateFilter] = useState("all");

  useEffect(() => { saveToStorage({ cases }); }, [cases]);

  const addCase = () => {
    if (!form.label.trim()) return;
    const entry = { ...form, id: editId || Date.now(), sessions: parseInt(form.sessions) || 0, hours: parseFloat(form.hours) || 0, children: parseInt(form.children) || 0, fees: parseFloat(form.fees) || 0 };
    if (editId) {
      setCases(cases.map((c) => (c.id === editId ? entry : c)));
      setEditId(null);
    } else {
      setCases([entry, ...cases]);
    }
    setForm(EMPTY_FORM);
    setShowForm(false);
  };

  const editCase = (c) => { setForm({ ...c, dvScreened: screening(c), sessions: String(c.sessions), hours: String(c.hours), children: String(c.children), fees: String(c.fees) }); setEditId(c.id); setShowForm(true); };
  const removeCase = (id) => setCases(cases.filter((c) => c.id !== id));
  const clearAll = () => { setCases([]); setShowForm(false); };
  const confirmOld = () => setCases(cases.map((c) => ({ ...c, dvScreened: screening(c) })));
  const old = cases.filter(fromOldForm).length;
  const oldNote = old > 0 ? `${old} ${old === 1 ? "case" : "cases"} may be wrong. An older form started every case as "Full Agreement" and "DV screening completed." Check the outcome and screening on ${old === 1 ? "it" : "each one"}.` : "";

  // Filtering
  const filtered = useMemo(() => {
    const now = new Date();
    return cases.filter((c) => {
      if (dateFilter === "all") return true;
      if (!c.dateClosed) return dateFilter === "active";
      const closed = new Date(`${c.dateClosed}T00:00`); // Midnight here. A date on its own is read as UTC.
      if (dateFilter === "ytd") return closed.getFullYear() === now.getFullYear();
      if (dateFilter === "12m") return (now - closed) < 365 * 24 * 60 * 60 * 1000;
      if (dateFilter === "active") return !c.dateClosed;
      return true;
    });
  }, [cases, dateFilter]);

  // Analytics
  const { totalCases, totalSessions, totalHours, totalFees, avgSessions, avgHours, screened, screeningBlank, outcomeBreakdown, typeBreakdown, referralBreakdown, withOutcome, agreed, agreementRate, fullAgreementRate, childrenServed } = useMemo(() => {
    const totalCases = filtered.length;
    const totalSessions = filtered.reduce((s, c) => s + c.sessions, 0);
    const totalHours = filtered.reduce((s, c) => s + c.hours, 0);
    const totalFees = filtered.reduce((s, c) => s + c.fees, 0);
    const avgSessions = totalCases > 0 ? (totalSessions / totalCases).toFixed(1) : "0";
    const avgHours = totalCases > 0 ? (totalHours / totalCases).toFixed(1) : "0";
    const screened = filtered.filter((c) => screening(c) === "yes").length;
    const screeningBlank = filtered.filter((c) => screening(c) === "").length;

    const breakdown = (field, options) => [...options, ""].map((o) => ({ label: o || "Not recorded", count: filtered.filter((c) => (c[field] || "") === o).length })).filter((o) => o.count > 0);
    const outcomeBreakdown = breakdown("outcome", OUTCOMES);
    const typeBreakdown = breakdown("type", CASE_TYPES);
    const referralBreakdown = breakdown("referral", REFERRAL_SOURCES);

    // Rates are out of the cases that have an outcome. With none, there is no rate.
    const full = filtered.filter((c) => c.outcome === "Full Agreement").length;
    const agreed = full + filtered.filter((c) => c.outcome === "Partial Agreement").length;
    const withOutcome = filtered.filter((c) => c.outcome).length;
    const agreementRate = withOutcome > 0 ? Math.round((agreed / withOutcome) * 100) : null;
    const fullAgreementRate = withOutcome > 0 ? Math.round((full / withOutcome) * 100) : null;

    const childrenServed = filtered.reduce((s, c) => s + c.children, 0);

    return { totalCases, totalSessions, totalHours, totalFees, avgSessions, avgHours, screened, screeningBlank, outcomeBreakdown, typeBreakdown, referralBreakdown, withOutcome, agreed, agreementRate, fullAgreementRate, childrenServed };
  }, [filtered]);

  const fmt = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const exportAnalytics = () => {
    const lines = [
      "MEDIATION PRACTICE ANALYTICS", "=".repeat(50),
      `Generated: ${new Date().toLocaleDateString()}`, `Period: ${dateFilter === "all" ? "All time" : dateFilter}`, "",
      ...(oldNote ? [`CHECK FIRST: ${oldNote}`, ""] : []),
      "OVERVIEW:", `  Total cases: ${totalCases}`, `  Total sessions: ${totalSessions}`, `  Total hours: ${totalHours.toFixed(1)}`,
      `  Total fees collected: ${fmt(totalFees)}`, `  Avg sessions/case: ${avgSessions}`, `  Avg hours/case: ${avgHours}`,
      `  Children served: ${childrenServed}`, `  Screened for abuse: ${screened} of ${totalCases} (${screeningBlank} not recorded)`, "",
      "OUTCOMES:",
      ...(agreementRate === null ? ["  Agreement rate: no outcomes recorded yet"] : [`  Agreement rate: ${agreementRate}% (${agreed} of ${withOutcome} cases with an outcome, full or partial)`, `  Full agreement rate: ${fullAgreementRate}%`]),
    ];
    outcomeBreakdown.forEach((o) => lines.push(`    ${o.label}: ${o.count} (${totalCases > 0 ? Math.round((o.count / totalCases) * 100) : 0}%)`));
    lines.push("", "CASE TYPES:");
    typeBreakdown.forEach((t) => lines.push(`    ${t.label}: ${t.count}`));
    lines.push("", "REFERRAL SOURCES:");
    referralBreakdown.forEach((r) => lines.push(`    ${r.label}: ${r.count}`));
    lines.push("", "INDIVIDUAL CASES:");
    filtered.forEach((c) => lines.push(`  ${c.label} | ${c.type || "Type not recorded"} | ${c.sessions} sessions | ${c.outcome || "No outcome recorded"} | ${c.dateClosed || "Active"}`));
    downloadFile(lines.join("\n"), `practice-analytics-${localDay()}.txt`);
  };

  const cardStyle = { padding: 16, marginBottom: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };
  const inputStyle = { width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Practice Analytics</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Track case outcomes, workload, and practice metrics over time.</p>

      {/* Filter & Actions */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", gap: 4 }}>
          {[["all", "All Time"], ["ytd", "This Year"], ["12m", "Last 12 Mo"], ["active", "Active"]].map(([val, label]) => (
            <button key={val} onClick={() => setDateFilter(val)} aria-pressed={dateFilter === val} style={{
              minHeight: 24, padding: "4px 10px", borderRadius: 6, fontSize: 12, cursor: "pointer",
              border: dateFilter === val ? "2px solid #2563eb" : "1px solid #e2e8f0",
              background: dateFilter === val ? "#dbeafe" : "#fff",
              color: dateFilter === val ? "#1e40af" : "#475569",
              fontWeight: dateFilter === val ? 600 : 400,
            }}>{label}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {cases.length > 0 && <button onClick={exportAnalytics} style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }}>Download Report</button>}
          <button onClick={() => { setShowForm(!showForm); setEditId(null); setForm(EMPTY_FORM); }} style={{ padding: "5px 12px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 12 }}>
            {showForm ? "Cancel" : "+ Log Case"}
          </button>
        </div>
      </div>

      {oldNote && (
        <div style={{ padding: 12, marginBottom: 12, background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, fontSize: 13, color: "#92400e", lineHeight: 1.5 }}>
          {oldNote}{" "}
          <button onClick={confirmOld} style={{ minHeight: 24, padding: "3px 10px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }}>They are right</button>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div style={cardStyle}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(150px, 40%), 1fr))", gap: 8, marginBottom: 8 }}>
            <div>
              <label htmlFor="ca-label" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Case Label *</label>
              <input id="ca-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g., Smith v. Jones" style={inputStyle} />
            </div>
            <div>
              <label htmlFor="ca-type" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Case Type</label>
              <select id="ca-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} style={inputStyle}><option value="">Not recorded</option>{CASE_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </div>
            <div>
              <label htmlFor="ca-referral" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Referral Source</label>
              <select id="ca-referral" value={form.referral} onChange={(e) => setForm({ ...form, referral: e.target.value })} style={inputStyle}><option value="">Not recorded</option>{REFERRAL_SOURCES.map((r) => <option key={r}>{r}</option>)}</select>
            </div>
            <div>
              <label htmlFor="ca-outcome" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Outcome</label>
              <select id="ca-outcome" value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} style={inputStyle}><option value="">Not recorded</option>{OUTCOMES.map((o) => <option key={o}>{o}</option>)}</select>
            </div>
            <div>
              <label htmlFor="ca-screened" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Screened for Abuse</label>
              <select id="ca-screened" value={form.dvScreened} onChange={(e) => setForm({ ...form, dvScreened: e.target.value })} style={inputStyle}><option value="">Not recorded</option><option value="yes">Yes, each person separately</option><option value="no">No</option></select>
            </div>
            <div>
              <label htmlFor="ca-sessions" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Sessions</label>
              <input id="ca-sessions" type="number" value={form.sessions} onChange={(e) => setForm({ ...form, sessions: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="ca-hours" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Total Hours</label>
              <input id="ca-hours" type="number" step="0.5" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="ca-children" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Children</label>
              <input id="ca-children" type="number" value={form.children} onChange={(e) => setForm({ ...form, children: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="ca-fees" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Fees Collected ($)</label>
              <input id="ca-fees" type="number" value={form.fees} onChange={(e) => setForm({ ...form, fees: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="ca-opened" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Date Opened</label>
              <input id="ca-opened" type="date" value={form.dateOpened} onChange={(e) => setForm({ ...form, dateOpened: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="ca-closed" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Date Closed</label>
              <input id="ca-closed" type="date" value={form.dateClosed} onChange={(e) => setForm({ ...form, dateClosed: e.target.value })} style={inputStyle} />
            </div>
          </div>
          <button onClick={addCase} disabled={!form.label.trim()} style={{ marginTop: 8, padding: "8px 20px", borderRadius: 6, border: "none", background: form.label.trim() ? "#15803d" : "#94a3b8", color: "#fff", cursor: form.label.trim() ? "pointer" : "default", fontSize: 13 }}>
            {editId ? "Update Case" : "Log Case"}
          </button>
        </div>
      )}

      {/* Stats Cards */}
      {totalCases > 0 && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(110px, 22%), 1fr))", gap: 8, marginBottom: 16 }}>
            <div style={{ textAlign: "center", padding: 12, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#166534", overflowWrap: "break-word" }}>{agreementRate === null ? "None yet" : `${agreementRate}%`}</div>
              <div style={{ fontSize: 11, color: "#166534" }}>Agreement Rate</div>
              <div style={{ fontSize: 11, color: "#166534" }}>{agreementRate === null ? "No outcome recorded" : `(${agreed} of ${withOutcome} with an outcome)`}</div>
            </div>
            <div style={{ textAlign: "center", padding: 12, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#1d4ed8", overflowWrap: "break-word" }}>{totalCases}</div>
              <div style={{ fontSize: 11, color: "#1e40af" }}>Cases</div>
            </div>
            <div style={{ textAlign: "center", padding: 12, background: "#fefce8", borderRadius: 8, border: "1px solid #fde68a" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#854d0e", overflowWrap: "break-word" }}>{avgSessions}</div>
              <div style={{ fontSize: 11, color: "#854d0e" }}>Avg Sessions</div>
            </div>
            <div style={{ textAlign: "center", padding: 12, background: "#faf5ff", borderRadius: 8, border: "1px solid #d8b4fe" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#7c3aed", overflowWrap: "break-word" }}>{fmt(totalFees)}</div>
              <div style={{ fontSize: 11, color: "#5b21b6" }}>Revenue</div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(130px, 30%), 1fr))", gap: 8, marginBottom: 16 }}>
            <div style={{ ...cardStyle, padding: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 }}>Outcomes</div>
              {outcomeBreakdown.map((o) => (
                <div key={o.label} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "2px 0" }}>
                  <span style={{ color: "#334155", minWidth: 0, overflowWrap: "break-word" }}>{o.label}</span>
                  <span style={{ fontWeight: 600, color: "#0f172a" }}>{o.count}</span>
                </div>
              ))}
            </div>
            <div style={{ ...cardStyle, padding: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 }}>Case Types</div>
              {typeBreakdown.map((t) => (
                <div key={t.label} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "2px 0" }}>
                  <span style={{ color: "#334155", minWidth: 0, overflowWrap: "break-word" }}>{t.label}</span>
                  <span style={{ fontWeight: 600, color: "#0f172a" }}>{t.count}</span>
                </div>
              ))}
            </div>
            <div style={{ ...cardStyle, padding: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 }}>Referral Sources</div>
              {referralBreakdown.map((r) => (
                <div key={r.label} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "2px 0" }}>
                  <span style={{ color: "#334155", minWidth: 0, overflowWrap: "break-word" }}>{r.label}</span>
                  <span style={{ fontWeight: 600, color: "#0f172a" }}>{r.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(130px, 30%), 1fr))", gap: 8, marginBottom: 16 }}>
            <div style={{ padding: 10, background: screened === totalCases ? "#f0fdf4" : "#fef2f2", borderRadius: 8, border: "1px solid " + (screened === totalCases ? "#bbf7d0" : "#fecaca"), textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: screened === totalCases ? "#166534" : "#b91c1c" }}>{screened} of {totalCases}</div>
              <div style={{ fontSize: 11 }}>Screened for Abuse</div>
              {screeningBlank > 0 && <div style={{ fontSize: 11 }}>({screeningBlank} not recorded)</div>}
            </div>
            <div style={{ padding: 10, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0", textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>{childrenServed}</div>
              <div style={{ fontSize: 11 }}>Children Served</div>
            </div>
            <div style={{ padding: 10, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0", textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", overflowWrap: "break-word" }}>{totalHours.toFixed(1)}</div>
              <div style={{ fontSize: 11 }}>Total Hours</div>
            </div>
          </div>
        </>
      )}

      {/* Case List */}
      <h3 style={{ fontSize: 15, color: "#0f172a", marginBottom: 8 }}>Case Log ({filtered.length})</h3>
      {filtered.length === 0 && !showForm && (
        <div style={{ padding: 20, textAlign: "center", color: "#475569", fontSize: 14 }}>{cases.length > 0 ? "No cases in this period." : 'No cases logged yet. Click "+ Log Case" to start tracking your practice metrics.'}</div>
      )}
      {filtered.map((c) => (
        <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", marginBottom: 4, background: "#fff", borderRadius: 6, border: "1px solid #e2e8f0" }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500, color: "#1e293b" }}>{c.label}</div>
            <div style={{ fontSize: 11, color: "#475569" }}>{c.type || "Type not recorded"} · {c.sessions} sessions · {c.outcome || "No outcome recorded"} · {c.dateClosed || "Active"}</div>
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            <button onClick={() => editCase(c)} style={{ minHeight: 24, padding: "3px 8px", borderRadius: 4, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 11, color: "#475569" }}>Edit</button>
            <button onClick={() => removeCase(c.id)} style={{ minHeight: 24, minWidth: 24, background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 14 }} aria-label={`Remove ${c.label}`}>x</button>
          </div>
        </div>
      ))}

      {cases.length > 0 && (
        <EraseButton label="Clear All Cases" what="every case in this log" onErase={clearAll} style={{ marginTop: 12, padding: "5px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }} />
      )}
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
