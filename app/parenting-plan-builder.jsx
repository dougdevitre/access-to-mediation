import { useState, useEffect } from "react";

const STORAGE_KEY = "mediation-parenting-plan";

const CATEGORIES = [
  {
    name: "Residential Schedule",
    provisions: [
      { id: "reg_weekday", label: "Regular weekday schedule", detail: "Which parent has the children on school nights" },
      { id: "reg_weekend", label: "Regular weekend schedule", detail: "Weekend rotation pattern" },
      { id: "alternating", label: "Alternating week schedule", detail: "Week-on/week-off arrangement" },
      { id: "midweek", label: "Midweek overnight", detail: "Non-custodial parent gets a midweek overnight" },
      { id: "2_2_3", label: "2-2-3 rotation", detail: "Two days, two days, three days alternating" },
      { id: "5_2", label: "5-2 schedule", detail: "Five days with one parent, two with the other" },
    ],
  },
  {
    name: "Holidays & Special Days",
    provisions: [
      { id: "hol_alternate", label: "Alternating holidays by year", detail: "Even/odd year rotation" },
      { id: "hol_split", label: "Split holidays", detail: "Morning with one parent, evening with the other" },
      { id: "hol_fixed", label: "Fixed holiday assignments", detail: "Specific holidays always with a specific parent" },
      { id: "child_bday", label: "Children's birthdays", detail: "How birthdays are shared" },
      { id: "parent_bday", label: "Parent birthdays", detail: "Children spend time with the birthday parent" },
      { id: "mothers_fathers", label: "Mother's/Father's Day", detail: "Child with respective parent" },
      { id: "school_break", label: "School breaks", detail: "Winter, spring, and summer break divisions" },
      { id: "religious", label: "Religious observances", detail: "Holiday schedule for religious holidays" },
    ],
  },
  {
    name: "Decision-Making",
    provisions: [
      { id: "joint_major", label: "Joint major decisions", detail: "Both parents decide education, healthcare, religion, activities" },
      { id: "sole_major", label: "Sole major decisions", detail: "One parent has final say on major decisions" },
      { id: "split_major", label: "Split decision areas", detail: "Each parent decides specific categories" },
      { id: "day_to_day", label: "Day-to-day decisions", detail: "Parent with the child decides routine matters" },
      { id: "emergency", label: "Emergency decisions", detail: "Either parent may make emergency decisions with prompt notice" },
      { id: "dispute_process", label: "Dispute resolution process", detail: "Mediation first, then court for unresolved disagreements" },
    ],
  },
  {
    name: "Communication",
    provisions: [
      { id: "parent_comm_method", label: "Parent-to-parent communication method", detail: "Email, text, co-parenting app, or phone" },
      { id: "parent_comm_freq", label: "Communication response time", detail: "Expected response window (e.g., 24 hours for non-urgent)" },
      { id: "child_comm", label: "Parent-child communication", detail: "Phone/video calls during the other parent's time" },
      { id: "coparent_app", label: "Co-parenting app requirement", detail: "Use of OFW, TalkingParents, or similar" },
      { id: "no_negative", label: "No negative comments", detail: "Neither parent disparages the other in front of children" },
      { id: "info_sharing", label: "Information sharing", detail: "School records, medical records, activity schedules" },
    ],
  },
  {
    name: "Transitions",
    provisions: [
      { id: "pickup_dropoff", label: "Pick-up/drop-off logistics", detail: "Times, locations, who transports" },
      { id: "school_transition", label: "School as transition point", detail: "One parent drops off, other picks up from school" },
      { id: "neutral_location", label: "Neutral exchange location", detail: "Public location for exchanges (safety cases)" },
      { id: "supervised_exchange", label: "Supervised exchanges", detail: "Third party present during transitions" },
      { id: "items_travel", label: "Items traveling with child", detail: "Clothing, medications, school materials, comfort items" },
      { id: "late_protocol", label: "Late pick-up protocol", detail: "Grace period and notification requirements" },
    ],
  },
  {
    name: "Travel & Relocation",
    provisions: [
      { id: "travel_notice", label: "Travel notification", detail: "Advance notice required for domestic travel" },
      { id: "intl_travel", label: "International travel", detail: "Consent, passport handling, itinerary sharing" },
      { id: "relocation_notice", label: "Relocation notice", detail: "Days/months notice required before moving" },
      { id: "geo_restriction", label: "Geographic restriction", detail: "Must reside within specified distance" },
      { id: "passport", label: "Passport possession", detail: "Who holds the passport" },
    ],
  },
  {
    name: "Child-Specific",
    provisions: [
      { id: "activities", label: "Extracurricular activities", detail: "Enrollment, attendance, cost sharing" },
      { id: "healthcare", label: "Healthcare providers", detail: "Pediatrician, dentist, specialists" },
      { id: "insurance", label: "Health insurance", detail: "Who provides, how costs are shared" },
      { id: "childcare", label: "Childcare arrangements", detail: "Daycare, babysitters, after-school" },
      { id: "special_needs", label: "Special needs accommodations", detail: "Therapies, IEP, accommodations" },
      { id: "pets", label: "Pet arrangements", detail: "Where pets reside, visitation" },
      { id: "rofr", label: "Right of first refusal", detail: "Offer the other parent before using childcare" },
      { id: "new_partners", label: "Introduction of new partners", detail: "Timeline and process for introducing significant others" },
      { id: "social_media", label: "Social media and children's images", detail: "Rules about posting children's photos online" },
    ],
  },
  {
    name: "Review & Modification",
    provisions: [
      { id: "review_annual", label: "Annual review", detail: "Review the plan yearly" },
      { id: "review_milestone", label: "Developmental milestone review", detail: "Review when child starts school, becomes a teen, etc." },
      { id: "mod_process", label: "Modification process", detail: "Mediation first, then court" },
      { id: "sunset", label: "Sunset provisions", detail: "Certain provisions expire or change at specified ages" },
    ],
  },
];

// Choices that cannot all be true at once, unless the notes say which part each one covers.
const OPPOSITES = [
  { ids: ["joint_major", "sole_major", "split_major"], same: "decisions", fix: "which decisions each one covers" },
  { ids: ["alternating", "2_2_3", "5_2"], same: "weeks", fix: "when each one applies, such as summer" },
];

/** The opposite choices in a plan, with what to do about each. A note on every one of them settles it. */
export function findOpposites(selected, notes) {
  const provisions = CATEGORIES.flatMap((c) => c.provisions);
  return OPPOSITES.flatMap(({ ids, same, fix }) => {
    const chosen = provisions.filter((p) => ids.includes(p.id) && selected.has(p.id));
    if (chosen.length < 2 || chosen.every((p) => notes[p.id]?.trim())) return [];
    const labels = chosen.map((p) => p.label);
    const names = `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
    return [{ ids: chosen.map((p) => p.id), text: `${names} cannot ${chosen.length === 2 ? "both" : "all"} apply to the same ${same}. Keep one, or write in the notes ${fix}.` }];
  });
}

const RECOMMENDED_CATEGORIES = ["Residential Schedule", "Decision-Making", "Communication"];

/** Today on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function loadFromStorage() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return null;
    const parsed = JSON.parse(data);
    return { selected: new Set(parsed.selected || []), notes: parsed.notes || {} };
  } catch {
    return null;
  }
}

function saveToStorage(selected, notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ selected: [...selected], notes }));
    reportSave(true);
  } catch {
    reportSave(false); // storage full or unavailable
  }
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

export default function ParentingPlanBuilder() {
  const stored = loadFromStorage();
  const [selected, setSelected] = useState(stored?.selected || new Set());
  const [notes, setNotes] = useState(stored?.notes || {});
  const [expandedCat, setExpandedCat] = useState(new Set(["Residential Schedule"]));
  const [view, setView] = useState("builder");
  const [copyNote, setCopyNote] = useState("");

  useEffect(() => {
    saveToStorage(selected, notes);
  }, [selected, notes]);

  const toggle = (id) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const toggleCat = (name) => {
    const next = new Set(expandedCat);
    next.has(name) ? next.delete(name) : next.add(name);
    setExpandedCat(next);
  };

  const updateNote = (id, val) => setNotes({ ...notes, [id]: val });

  const clearAll = () => {
    setSelected(new Set());
    setNotes({});
  };

  const getSummary = () => {
    return CATEGORIES.map((cat) => {
      const items = cat.provisions.filter((p) => selected.has(p.id));
      if (!items.length) return null;
      return { category: cat.name, items: items.map((p) => ({ label: p.label, detail: p.detail, note: notes[p.id] || "" })) };
    }).filter(Boolean);
  };

  const missingRecommended = RECOMMENDED_CATEGORIES.filter(
    (catName) => {
      const cat = CATEGORIES.find((c) => c.name === catName);
      return cat && !cat.provisions.some((p) => selected.has(p.id));
    }
  );

  const opposites = findOpposites(selected, notes);

  const exportText = () => {
    const summary = getSummary();
    let text = "PARENTING PLAN — SELECTED PROVISIONS\n";
    text += "=".repeat(50) + "\n\n";
    text += `Generated: ${new Date().toLocaleDateString()}\n`;
    text += `Total provisions selected: ${selected.size}\n\n`;
    if (opposites.length > 0) text += `CHECK THESE FIRST:\n${opposites.map((o) => `  - ${o.text}\n`).join("")}\n`;
    summary.forEach((s) => {
      text += `\n## ${s.category}\n${"—".repeat(40)}\n`;
      s.items.forEach((item) => {
        text += `[x] ${item.label}\n`;
        text += `    ${item.detail}\n`;
        if (item.note) text += `    Notes: ${item.note}\n`;
      });
    });
    if (missingRecommended.length > 0) {
      text += `\n\nNOTE: The following recommended categories have no provisions selected:\n`;
      missingRecommended.forEach((c) => (text += `  - ${c}\n`));
    }
    text += "\n\nDISCLAIMER: This is a working document generated for mediation purposes.\n";
    text += "It does not constitute a legal agreement. Have any final plan reviewed by\n";
    text += "independent legal counsel before signing.\n";
    text += "\nBased on 2025 AFCC/ABA Model Standards for Family and Divorce Mediation.\n";
    return text;
  };

  // A browser can refuse to copy, or have no clipboard at all, as inside some apps.
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportText());
      setCopyNote("Copied.");
    } catch {
      setCopyNote("The copy did not work. Press Download instead.");
    }
  };

  const handleDownload = () => {
    downloadFile(exportText(), `parenting-plan-${localDay()}.txt`);
  };

  if (view === "summary") {
    const summary = getSummary();
    return (
      <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20, color: "#1e293b" }}>Plan Summary — {selected.size} Provisions</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => { setView("builder"); setCopyNote(""); }} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }}>Back</button>
            <button onClick={handleCopy} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 13 }} aria-label="Copy plan to clipboard">
              Copy
            </button>
            <button onClick={handleDownload} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 13 }} aria-label="Download plan as text file">
              Download
            </button>
          </div>
          <div role="status" style={{ flexBasis: "100%", fontSize: 13, color: "#334155" }}>{copyNote}</div>
        </div>
        <EducationalNotice />
        {opposites.length > 0 && (
          <div style={{ padding: 12, background: "#fef2f2", borderRadius: 8, borderLeft: "4px solid #dc2626", marginBottom: 16, fontSize: 13, color: "#991b1b", lineHeight: 1.5 }}>
            <strong>Check these first:</strong>
            {opposites.map((o) => <div key={o.text}>{o.text}</div>)}
          </div>
        )}
        {summary.length === 0 && <p style={{ color: "#475569" }}>No provisions selected yet. Go back and select provisions to include in the plan.</p>}
        {summary.map((s) => (
          <div key={s.category} style={{ marginBottom: 20, background: "#f8fafc", borderRadius: 8, padding: 16, border: "1px solid #e2e8f0" }}>
            <h3 style={{ margin: "0 0 10px", fontSize: 16, color: "#0f172a" }}>{s.category}</h3>
            {s.items.map((item) => (
              <div key={item.label} style={{ marginBottom: 8, paddingLeft: 12, borderLeft: "3px solid #3b82f6" }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: "#1e293b" }}>{item.label}</div>
                <div style={{ fontSize: 12, color: "#475569", marginTop: 1 }}>{item.detail}</div>
                {item.note && <div style={{ fontSize: 13, color: "#475569", marginTop: 2 }}>{item.note}</div>}
              </div>
            ))}
          </div>
        ))}
        {missingRecommended.length > 0 && (
          <div style={{ padding: 12, background: "#fef3c7", borderRadius: 8, borderLeft: "4px solid #f59e0b", marginBottom: 16 }} role="status">
            <div style={{ fontSize: 13, fontWeight: 600, color: "#92400e", marginBottom: 4 }}>Recommended categories with no provisions selected:</div>
            {missingRecommended.map((c) => (
              <div key={c} style={{ fontSize: 13, color: "#92400e" }}>- {c}</div>
            ))}
          </div>
        )}
        <div style={{ padding: 12, background: "#fef3c7", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
          This is a mediation working tool, not a legal document. Any final parenting plan should be reviewed by each party's independent attorney.
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Parenting Plan Builder</h2>
        <EducationalNotice />
        <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>Select provisions to include. Add notes for each. Based on 2025 AFCC/ABA Model Standards.</p>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, padding: "8px 12px", background: "#eff6ff", borderRadius: 8 }}>
        <div>
          <span style={{ fontSize: 14, fontWeight: 600, color: "#1e40af" }}>{selected.size} provisions selected</span>
          {selected.size > 0 && (
            <EraseButton label="Clear all" what="every choice and note in this plan" onErase={clearAll} style={{ marginLeft: 8, minHeight: 24, padding: "2px 8px", borderRadius: 4, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 11, color: "#475569" }} />
          )}
        </div>
        <button onClick={() => setView("summary")} disabled={selected.size === 0} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: selected.size > 0 ? "#2563eb" : "#94a3b8", color: "#fff", cursor: selected.size > 0 ? "pointer" : "default", fontSize: 13 }} aria-label={`View summary of ${selected.size} selected provisions`}>
          View Summary
        </button>
      </div>

      {missingRecommended.length > 0 && selected.size > 0 && (
        <div style={{ padding: 8, marginBottom: 12, background: "#fffbeb", borderRadius: 8, borderLeft: "3px solid #f59e0b", fontSize: 12, color: "#92400e" }} role="status">
          Consider adding provisions from: {missingRecommended.join(", ")}
        </div>
      )}

      {CATEGORIES.map((cat) => {
        const selectedInCat = cat.provisions.filter((p) => selected.has(p.id)).length;
        return (
          <div key={cat.name} style={{ marginBottom: 8, border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
            <button onClick={() => toggleCat(cat.name)} aria-expanded={expandedCat.has(cat.name)} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "#f8fafc", border: "none", cursor: "pointer", fontSize: 15, fontWeight: 600, color: "#0f172a" }}>
              <span>{cat.name}</span>
              <span style={{ fontSize: 12, color: "#475569" }}>
                {selectedInCat}/{cat.provisions.length} {expandedCat.has(cat.name) ? "[-]" : "[+]"}
              </span>
            </button>
            {expandedCat.has(cat.name) && (
              <div style={{ padding: "8px 14px" }}>
                {cat.provisions.map((p) => (
                  <div key={p.id} style={{ padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                    <label htmlFor={`provision-${p.id}`} style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
                      <input id={`provision-${p.id}`} type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} style={{ marginTop: 3, accentColor: "#2563eb" }} />
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 500, color: "#1e293b" }}>{p.label}</div>
                        <div style={{ fontSize: 12, color: "#475569" }}>{p.detail}</div>
                      </div>
                    </label>
                    {opposites.filter((o) => o.ids.includes(p.id)).map((o) => (
                      <div key={o.text} role={p.id === o.ids[o.ids.length - 1] ? "status" : undefined} style={{ marginTop: 6, padding: 8, background: "#fef2f2", borderRadius: 6, fontSize: 13, color: "#991b1b", lineHeight: 1.5 }}>{o.text}</div>
                    ))}
                    {selected.has(p.id) && (
                      <textarea
                        value={notes[p.id] || ""}
                        onChange={(e) => updateNote(p.id, e.target.value)}
                        placeholder="Add notes for this provision..."
                        aria-label={`Notes for ${p.label}`}
                        style={{ width: "100%", marginTop: 6, padding: 8, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, resize: "vertical", minHeight: 50, fontFamily: "inherit", boxSizing: "border-box" }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <div style={{ marginTop: 16, padding: 12, background: "#fef3c7", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
        This is a mediation working tool, not a legal document. Any final parenting plan should be reviewed by each party's independent attorney.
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
