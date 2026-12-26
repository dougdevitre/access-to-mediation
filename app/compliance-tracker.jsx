import { useState, useEffect } from "react";

const STORAGE_KEY = "mediation-post-compliance";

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

/** Today on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

/*
 * One parent may show this to the other, or to a lawyer, so it must never say "overdue" too soon.
 * Overdue starts the day after the due date. The two are compared as plain dates, because
 * new Date("2026-12-28") is midnight in UTC, which is the evening of the 27th in the US.
 */
export function isOverdue(item, today = localDay()) {
  return item.status === "pending" && Boolean(item.dueDate) && item.dueDate < today;
}

/**
 * The share of items done, out of those done or overdue, or null when there are none of either.
 * An item that is not due yet is not a failure, so it does not count against anyone.
 */
export function complianceScore(items, today = localDay()) {
  const done = items.filter((i) => i.status === "done").length;
  const late = items.filter((i) => isOverdue(i, today)).length;
  return done + late > 0 ? Math.round((done / (done + late)) * 100) : null;
}

const REPEATS = { weekly: { days: 7 }, biweekly: { days: 14 }, monthly: { months: 1 }, quarterly: { months: 3 }, annual: { months: 12 } };

/**
 * The next due date of something that repeats. `day` is the day of the month it was set up with,
 * so an item due on the 31st goes to February 28 and then to March 31, not March 28.
 */
export function nextDueDate(dueDate, recurring, day = Number(dueDate.slice(8))) {
  const [y, m, d] = dueDate.split("-").map(Number);
  const { days, months } = REPEATS[recurring];
  if (days) return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/**
 * Reset Period. What repeats and is done becomes pending again, with its next due date.
 * A one-time item stays done. A pending item is left alone, so a missed date is not wiped out.
 */
export function startNextPeriod(items) {
  return items.map((item) => {
    if (item.status !== "done" || !REPEATS[item.recurring]) return item;
    if (!item.dueDate) return { ...item, status: "pending" };
    const dueDay = item.dueDay ?? Number(item.dueDate.slice(8));
    return { ...item, status: "pending", dueDay, dueDate: nextDueDate(item.dueDate, item.recurring, dueDay) };
  });
}

export default function ComplianceTracker() {
  const stored = loadFromStorage();
  const [items, setItems] = useState(stored?.items || []);
  const [showForm, setShowForm] = useState(false);
  // The last Reset Period, so it can be undone until something else changes.
  const [lastReset, setLastReset] = useState(null);
  const [form, setForm] = useState({ title: "", category: "schedule", dueDate: "", recurring: "none", notes: "" });

  useEffect(() => { saveToStorage({ items }); }, [items]);

  const CATEGORIES = [
    { id: "schedule", label: "Parenting Schedule", color: "#2563eb" },
    { id: "financial", label: "Financial / Support", color: "#166534" },
    { id: "communication", label: "Communication", color: "#7c3aed" },
    { id: "documents", label: "Documents / Records", color: "#854d0e" },
    { id: "other", label: "Other", color: "#475569" },
  ];

  const addItem = () => {
    if (!form.title.trim()) return;
    setItems([...items, { ...form, id: Date.now(), status: "pending", completions: [] }]);
    setForm({ title: "", category: "schedule", dueDate: "", recurring: "none", notes: "" });
    setShowForm(false);
  };

  const toggleStatus = (id) => {
    setItems(items.map((item) => {
      if (item.id !== id) return item;
      const newStatus = item.status === "pending" ? "done" : "pending";
      const completions = newStatus === "done" ? [...(item.completions || []), localDay()] : item.completions;
      return { ...item, status: newStatus, completions };
    }));
  };

  const removeItem = (id) => setItems(items.filter((i) => i.id !== id));

  const resetPeriod = () => {
    const after = startNextPeriod(items);
    setItems(after);
    setLastReset({ before: items, after, moved: after.filter((item, i) => item !== items[i]).length });
  };
  const clearAll = () => { setItems([]); setShowForm(false); };

  const pending = items.filter((i) => i.status === "pending");
  const done = items.filter((i) => i.status === "done");
  const overdue = items.filter((i) => isOverdue(i));
  const compliance = complianceScore(items);

  const getCat = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[4];

  const exportReport = () => {
    const lines = [
      "POST-MEDIATION COMPLIANCE REPORT", "=".repeat(40),
      `Date: ${new Date().toLocaleDateString()}`,
      `Total items: ${items.length}`, `Completed: ${done.length}`, `Pending: ${pending.length}`, `Overdue: ${overdue.length}`,
      compliance === null ? "Compliance rate: nothing due yet" : `Compliance rate: ${compliance}% (items done, out of items done or overdue)`, "",
    ];
    if (overdue.length > 0) {
      lines.push("OVERDUE:");
      overdue.forEach((i) => lines.push(`  [!] ${i.title} (due: ${i.dueDate})`));
      lines.push("");
    }
    lines.push("ALL ITEMS:");
    items.forEach((i) => {
      const status = i.status === "done" ? "[x]" : "[ ]";
      lines.push(`  ${status} ${i.title} (${getCat(i.category).label})${i.dueDate ? ` — due: ${i.dueDate}` : ""}`);
    });
    downloadFile(lines.join("\n"), `compliance-report-${localDay()}.txt`);
  };

  const cardStyle = { padding: 16, marginBottom: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Agreement Compliance Tracker</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Track whether mediation agreement terms are being followed by both parties.</p>

      {items.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(110px, 22%), 1fr))", gap: 8, marginBottom: 8 }}>
          <div style={{ textAlign: "center", padding: 10, background: compliance === null ? "#f8fafc" : compliance >= 80 ? "#f0fdf4" : compliance >= 50 ? "#fefce8" : "#fef2f2", borderRadius: 8, border: "1px solid " + (compliance === null ? "#e2e8f0" : compliance >= 80 ? "#bbf7d0" : compliance >= 50 ? "#fde68a" : "#fecaca") }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: compliance === null ? "#475569" : compliance >= 80 ? "#166534" : compliance >= 50 ? "#854d0e" : "#b91c1c" }}>{compliance === null ? "—" : `${compliance}%`}</div>
            <div style={{ fontSize: 11, color: "#475569" }}>{compliance === null ? "Nothing due yet" : "Compliance"}</div>
          </div>
          <div style={{ textAlign: "center", padding: 10, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#166534" }}>{done.length}</div>
            <div style={{ fontSize: 11, color: "#166534" }}>Done</div>
          </div>
          <div style={{ textAlign: "center", padding: 10, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#1d4ed8" }}>{pending.length}</div>
            <div style={{ fontSize: 11, color: "#1e40af" }}>Pending</div>
          </div>
          <div style={{ textAlign: "center", padding: 10, background: overdue.length > 0 ? "#fef2f2" : "#f8fafc", borderRadius: 8, border: "1px solid " + (overdue.length > 0 ? "#fecaca" : "#e2e8f0") }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: overdue.length > 0 ? "#b91c1c" : "#475569" }}>{overdue.length}</div>
            <div style={{ fontSize: 11, color: overdue.length > 0 ? "#991b1b" : "#475569" }}>Overdue</div>
          </div>
        </div>
      )}
      {items.length > 0 && (
        <p style={{ margin: "0 0 16px", fontSize: 12, color: "#475569" }}>Compliance counts only items that are done or overdue. Items that are not due yet do not lower it.</p>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>Agreement Items ({items.length})</h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {items.length > 0 && (
            <>
              <button onClick={exportReport} style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }}>Download</button>
              <button onClick={resetPeriod} style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }}>Reset Period</button>
              <EraseButton label="Clear All" what="every item and its history" onErase={clearAll} style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }} />
            </>
          )}
          <button onClick={() => setShowForm(!showForm)} style={{ padding: "5px 12px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 12 }}>
            {showForm ? "Cancel" : "+ Add Item"}
          </button>
        </div>
      </div>

      {lastReset?.after === items && (
        <div role="status" style={{ padding: 10, marginBottom: 12, background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, fontSize: 13, color: "#1e40af" }}>
          {lastReset.moved > 0 ? (
            <>
              {lastReset.moved} repeating item{lastReset.moved > 1 ? "s are" : " is"} ready for the next period.{" "}
              <button onClick={() => setItems(lastReset.before)} style={{ minHeight: 24, padding: "3px 10px", borderRadius: 4, border: "1px solid #1e40af", background: "#fff", color: "#1e40af", cursor: "pointer", fontSize: 12 }}>Undo</button>
            </>
          ) : "Nothing changed. Reset Period moves repeating items that are marked done to their next due date."}
        </div>
      )}

      {showForm && (
        <div style={cardStyle}>
          <div style={{ marginBottom: 8 }}>
            <label htmlFor="item-title" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Agreement Term *</label>
            <input id="item-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder='e.g., "Pay child support by the 1st"' style={{ width: "100%", padding: 8, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(130px, 30%), 1fr))", gap: 8, marginBottom: 8 }}>
            <div>
              <label htmlFor="item-cat" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Category</label>
              <select id="item-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" }}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="item-due" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Due Date</label>
              <input id="item-due" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" }} />
            </div>
            <div>
              <label htmlFor="item-recur" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Recurring</label>
              <select id="item-recur" value={form.recurring} onChange={(e) => setForm({ ...form, recurring: e.target.value })} style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" }}>
                <option value="none">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="annual">Annual</option>
              </select>
            </div>
          </div>
          <button onClick={addItem} disabled={!form.title.trim()} style={{ padding: "8px 20px", borderRadius: 6, border: "none", background: form.title.trim() ? "#15803d" : "#94a3b8", color: "#fff", cursor: form.title.trim() ? "pointer" : "default", fontSize: 13 }}>Add Item</button>
        </div>
      )}

      {overdue.length > 0 && (
        <div style={{ padding: 10, marginBottom: 12, background: "#fef2f2", borderRadius: 8, borderLeft: "4px solid #dc2626" }} role="alert">
          <div style={{ fontSize: 13, fontWeight: 600, color: "#991b1b" }}>{overdue.length} overdue item{overdue.length > 1 ? "s" : ""}</div>
        </div>
      )}

      {items.length === 0 && !showForm && (
        <div style={{ padding: 24, textAlign: "center", color: "#475569", fontSize: 14 }}>No agreement items yet. Click "+ Add Item" to start tracking compliance.</div>
      )}

      {items.map((item) => {
        const cat = getCat(item.category);
        const late = isOverdue(item);
        return (
          <div key={item.id} style={{ padding: 10, marginBottom: 6, background: item.status === "done" ? "#f0fdf4" : late ? "#fef2f2" : "#fff", borderRadius: 8, border: "1px solid " + (item.status === "done" ? "#bbf7d0" : late ? "#fecaca" : "#e2e8f0"), display: "flex", alignItems: "center", gap: 10 }}>
            <input type="checkbox" checked={item.status === "done"} onChange={() => toggleStatus(item.id)} style={{ accentColor: "#16a34a", width: 24, height: 24, cursor: "pointer", flexShrink: 0 }} aria-label={`Mark "${item.title}" as ${item.status === "done" ? "pending" : "done"}`} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: item.status === "done" ? "#166534" : "#1e293b", textDecoration: item.status === "done" ? "line-through" : "none" }}>{item.title}</div>
              <div style={{ fontSize: 11, color: "#475569", display: "flex", gap: 8, flexWrap: "wrap" }}>
                <span style={{ color: cat.color }}>{cat.label}</span>
                {item.dueDate && <span>{late ? "Overdue: " : "Due: "}{item.dueDate}</span>}
                {item.recurring !== "none" && <span>Recurring: {item.recurring}{item.status === "done" && ". Press Reset Period for the next due date."}</span>}
              </div>
            </div>
            <button onClick={() => removeItem(item.id)} style={{ background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 16, minHeight: 24, minWidth: 24, padding: "2px 6px", flexShrink: 0 }} aria-label={`Remove ${item.title}`}>x</button>
          </div>
        );
      })}

      <div style={{ marginTop: 16, padding: 10, background: "#fef3c7", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
        This tool helps you track agreement compliance for your own awareness. It is not a legal enforcement mechanism. If agreement terms are not being followed, consult your attorney or return to mediation.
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
