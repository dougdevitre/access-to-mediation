import { useState, useEffect } from "react";

const STORAGE_KEY = "mediation-agreement-gen";

const SECTIONS = [
  { id: "parties", label: "Parties & Case Info", required: true },
  { id: "parenting", label: "Parenting Plan", required: false },
  { id: "child_support", label: "Child Support", required: false },
  { id: "spousal_support", label: "Spousal Support", required: false },
  { id: "property", label: "Property Division", required: false },
  { id: "debt", label: "Debt Allocation", required: false },
  { id: "insurance", label: "Insurance", required: false },
  { id: "dispute", label: "Dispute Resolution", required: true },
  { id: "general", label: "General Provisions", required: true },
];

export const PARENTING_OPTIONS = [
  { id: "schedule_alt", label: "Alternating Weeks", text: "The children shall reside with {parentA} during odd-numbered weeks and with {parentB} during even-numbered weeks, with transitions on {transitionDay} at {transitionTime}." },
  { id: "schedule_223", label: "2-2-3 Rotation", text: "Beginning Monday, {rotationStart}, the children shall follow a two-week rotation. In the first week, the children shall reside with {parentA} on Monday and Tuesday, with {parentB} on Wednesday and Thursday, and with {parentA} from Friday through Sunday. In the second week, the parents shall switch: the children shall reside with {parentB} on Monday and Tuesday, with {parentA} on Wednesday and Thursday, and with {parentB} from Friday through Sunday. The rotation shall then repeat." },
  { id: "schedule_2255", label: "2-2-5-5 Rotation", text: "The children shall reside with {parentA} on Monday and Tuesday, with {parentB} on Wednesday and Thursday, and shall alternate weekends (Friday through Sunday) between parents, beginning with {firstWeekendParent} on {firstWeekendDate}." },
  { id: "schedule_primary", label: "Primary Residence with Visitation", text: "The children shall primarily reside with {parentA}. {parentB} shall have parenting time every other weekend from Friday at {transitionTime} to Sunday at {transitionTime}, and one midweek overnight on {midweekDay}." },
  { id: "holiday_alternate", label: "Alternating Holidays", text: "In even-numbered years, {parentA} shall have the children for Thanksgiving, Christmas Eve, and Spring Break. {parentB} shall have them for Christmas Day, New Year's, and Winter Break. In odd-numbered years, the assignments shall reverse." },
  { id: "decision_joint", label: "Joint Decision-Making", text: "The parties shall share joint legal custody and make major decisions together regarding the children's education, non-emergency healthcare, mental health treatment, religious upbringing, and extracurricular activities." },
  { id: "decision_sole", label: "Sole Decision-Making", text: "{parentA} shall have sole legal custody and final decision-making authority regarding the children's education, healthcare, and activities. {parentA} shall consult with {parentB} before making major decisions." },
  { id: "comm_app", label: "Co-Parenting App Required", text: "All non-emergency communication between the parties regarding the children shall be conducted through {coparentApp}. Each party shall respond within 24 hours. Emergency communications may be made by phone." },
  { id: "comm_no_neg", label: "No Disparagement", text: "Neither party shall make negative, derogatory, or disparaging remarks about the other party or the other party's family in the presence of the children." },
  { id: "rofr", label: "Right of First Refusal", text: "If either parent will be absent from the children for more than {rofrHours} consecutive hours during their parenting time, that parent shall first offer the other parent the opportunity to care for the children." },
  { id: "travel", label: "Travel Notification", text: "Each party shall provide {travelNotice} days' written notice before traveling with the children domestically. International travel requires written consent of both parties and {intlNotice} days' notice." },
];

const FINANCIAL_OPTIONS = {
  child_support: [
    { id: "cs_guideline", label: "Guideline Amount", text: "{payor} shall pay child support to {payee} of ${csAmount} per month, calculated pursuant to {state} child support guidelines. Payment due by the {csDay} of each month." },
    { id: "cs_expenses", label: "Shared Expenses", text: "In addition to base child support, the parties shall share: (a) unreimbursed medical expenses — {parentA} {medSplitA}% / {parentB} {medSplitB}%; (b) childcare costs — {parentA} {careSplitA}% / {parentB} {careSplitB}%; (c) extracurricular activities mutually agreed upon — {parentA} {actSplitA}% / {parentB} {actSplitB}%." },
  ],
  spousal_support: [
    { id: "ss_rehab", label: "Rehabilitative", text: "{ssPayor} shall pay {ssPayee} rehabilitative spousal support of ${ssAmount} per month for {ssDuration}, beginning {ssStart}. This support shall terminate on {ssEnd} and shall not be extended." },
    { id: "ss_indef", label: "Indefinite", text: "{ssPayor} shall pay {ssPayee} spousal support of ${ssAmount} per month, continuing until the earliest of: (a) death of either party; (b) remarriage of {ssPayee}; (c) cohabitation of {ssPayee} with an unrelated adult for 6+ months; or (d) further court order." },
  ],
  property: [
    { id: "prop_home_sale", label: "Home — Sale & Split", text: "The marital residence at {homeAddress} shall be listed for sale within {listDays} days. Net proceeds shall be divided {parentA} {homeSplitA}% / {parentB} {homeSplitB}%." },
    { id: "prop_home_buyout", label: "Home — Buyout", text: "{parentA} shall retain the marital residence and pay {parentB} ${buyoutAmount} representing {parentB}'s equity interest. {parentA} shall refinance within {refiDays} days." },
    { id: "prop_retirement", label: "Retirement — QDRO", text: "{parentA}'s {retirementType} shall be divided by QDRO. {parentB} shall receive {retirementPct}% of the marital portion (from {marriageDate} to {separationDate}). Parties shall share QDRO preparation costs equally." },
    { id: "prop_vehicles", label: "Vehicle Assignment", text: "{parentA} shall retain the {vehicleA} and be solely responsible for associated payments and insurance. {parentB} shall retain the {vehicleB} under the same terms." },
  ],
  debt: [
    { id: "debt_assign", label: "Debt Assignment", text: "{parentA} shall be responsible for: {debtsA}. {parentB} shall be responsible for: {debtsB}. Each party shall indemnify and hold the other harmless from any liability on debts assigned to them." },
  ],
  insurance: [
    { id: "ins_children", label: "Children's Health Insurance", text: "{parentA} shall maintain health insurance for the children through {insuranceSource}. If employer-provided coverage becomes unavailable, the parties shall share the cost of replacement coverage {parentA} {insSplitA}% / {parentB} {insSplitB}%." },
    { id: "ins_life", label: "Life Insurance", text: "Each party shall maintain life insurance of at least ${lifeInsAmount} naming the children as beneficiaries until the youngest child reaches age {lifeInsAge}." },
  ],
};

// The groups of clauses on the second screen. A group's id is also where its extra terms are kept, so the
// screen and the draft cannot look in different places. They did once: the extra terms for parenting,
// property and debt were kept under the group's title, and the draft never showed them.
const CLAUSE_GROUPS = SECTIONS.filter((s) => !s.required).map(({ id, label }) => ({ id, label, options: id === "parenting" ? PARENTING_OPTIONS : FINANCIAL_OPTIONS[id] }));
const VERSION = 2;
const OLD_EXTRA_TERMS = { parenting_plan: "parenting", property_division: "property", debt_allocation: "debt" };

function loadFromStorage() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    // Drafts saved before version 2 kept extra terms under other names, and shared one payer and payee
    // between child support and spousal support. Only those are changed: filling in a blank that a person
    // left empty in a newer draft could name the wrong payer.
    if (!d || d.version >= VERSION) return d;
    const customClauses = Object.fromEntries(Object.entries(d.customClauses || {}).map(([key, text]) => [OLD_EXTRA_TERMS[key] ?? key, text]));
    const { payor, payee } = d.vars || {};
    return { ...d, customClauses, vars: { ...(payor && { ssPayor: payor }), ...(payee && { ssPayee: payee }), ...d.vars } };
  } catch { return null; }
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

const PLAIN_WORDS = {
  payor: "who pays child support", payee: "who receives child support", csAmount: "child support amount", csDay: "child support due day",
  ssPayor: "who pays spousal support", ssPayee: "who receives spousal support", ssAmount: "spousal support amount",
  ssDuration: "how long spousal support lasts", ssStart: "spousal support start date", ssEnd: "spousal support end date",
};
/** "transitionDay" -> "transition day" */
const words = (key) => PLAIN_WORDS[key] ?? key.replace(/([A-Z])/g, " $1").toLowerCase();

/** Today on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function fillTemplate(text, vars) {
  return text.replace(/\{(\w+)\}/g, (match, key) => vars[key] || `[${words(key).toUpperCase()}]`);
}

// Asked once, on the first screen, so they are not asked again under every clause.
const CASE_INFO = [
  ["parentA", "Parent A Name"], ["parentB", "Parent B Name"],
  ["caseNumber", "Case Number"], ["state", "State"],
  ["agreementDate", "Agreement Date"], ["childrenNames", "Children (names & ages)"],
];
const CASE_KEYS = CASE_INFO.map(([key]) => key);

/** The blanks a clause needs, filled or not. A blank must stay on screen while it is typed in, and after. */
const blanksIn = (text) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].filter((key) => !CASE_KEYS.includes(key));

export default function AgreementGenerator() {
  const stored = loadFromStorage();
  const [step, setStep] = useState(0);
  const [activeSections, setActiveSections] = useState(new Set(stored?.activeSections || ["parties", "dispute", "general"]));
  const [vars, setVars] = useState(stored?.vars || {});
  const [selectedClauses, setSelectedClauses] = useState(new Set(stored?.selectedClauses || []));
  const [customClauses, setCustomClauses] = useState(stored?.customClauses || {});

  useEffect(() => {
    saveToStorage({ version: VERSION, activeSections: [...activeSections], vars, selectedClauses: [...selectedClauses], customClauses });
  }, [activeSections, vars, selectedClauses, customClauses]);

  const setVar = (key, val) => setVars({ ...vars, [key]: val });
  const toggleSection = (id) => { const n = new Set(activeSections); n.has(id) ? n.delete(id) : n.add(id); setActiveSections(n); };
  const toggleClause = (id) => { const n = new Set(selectedClauses); n.has(id) ? n.delete(id) : n.add(id); setSelectedClauses(n); };

  const clearAll = () => { setStep(0); setActiveSections(new Set(["parties", "dispute", "general"])); setVars({}); setSelectedClauses(new Set()); setCustomClauses({}); };

  // A browser can refuse to copy, or have no clipboard at all, as inside some apps.
  const [copyNote, setCopyNote] = useState("");
  const copyAgreement = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyNote("Copied.");
    } catch {
      setCopyNote("The copy did not work. Press Download instead.");
    }
  };

  const generateAgreement = () => {
    const lines = [];
    lines.push("MEDIATION SETTLEMENT AGREEMENT");
    lines.push("=".repeat(50));
    lines.push("");
    lines.push(`PARTIES: ${vars.parentA || "[PARENT A]"} and ${vars.parentB || "[PARENT B]"}`);
    lines.push(`DATE: ${vars.agreementDate || new Date().toLocaleDateString()}`);
    lines.push(`CASE NUMBER: ${vars.caseNumber || "[CASE NUMBER]"}`);
    lines.push(`STATE: ${vars.state || "[STATE]"}`);
    lines.push("");
    lines.push("The parties participated in voluntary mediation and reached the following agreements. Each party confirms they entered into this agreement voluntarily, without coercion, and with full knowledge of the relevant facts.");
    lines.push("");

    CLAUSE_GROUPS.filter((group) => activeSections.has(group.id)).forEach((group) => {
      lines.push("", group.label.toUpperCase(), "-".repeat(40));
      if (group.id === "parenting" && vars.childrenNames) lines.push(`Children: ${vars.childrenNames}`);
      group.options.filter((c) => selectedClauses.has(c.id)).forEach((c) => {
        lines.push("", fillTemplate(c.text, vars));
      });
      if (customClauses[group.id]?.trim()) lines.push("", customClauses[group.id].trim());
    });

    lines.push("", "DISPUTE RESOLUTION", "-".repeat(40));
    lines.push("If a dispute arises regarding this agreement, the parties shall: (1) attempt direct communication; (2) return to mediation; (3) if mediation is unsuccessful, either party may seek court resolution.");
    if (customClauses.dispute) lines.push("", customClauses.dispute);

    lines.push("", "GENERAL PROVISIONS", "-".repeat(40));
    lines.push("This document represents the full agreement between the parties on the matters addressed.");
    lines.push("This agreement may only be modified in writing, signed by both parties.");
    lines.push(`This agreement shall be governed by the laws of the State of ${vars.state || "[STATE]"}.`);
    lines.push("Each party has had the opportunity to consult with independent legal counsel.");
    if (customClauses.general) lines.push("", customClauses.general);

    lines.push("", "", "SIGNATURES", "-".repeat(40));
    lines.push(`${vars.parentA || "[PARENT A]"}: _______________ Date: _______________`);
    lines.push(`${vars.parentB || "[PARENT B]"}: _______________ Date: _______________`);
    lines.push("Mediator (witness): _______________ Date: _______________");
    lines.push("", "DISCLAIMER: This draft was generated for mediation purposes. Each party should");
    lines.push("have this agreement reviewed by independent legal counsel before signing.");

    return lines.join("\n");
  };

  const handleDownload = () => {
    downloadFile(generateAgreement(), `draft-agreement-${localDay()}.txt`);
  };

  const cardStyle = { padding: 16, marginBottom: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };
  const inputStyle = { width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" };

  // Step 0: Case setup
  if (step === 0) {
    return (
      <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Agreement Generator</h2>
        <EducationalNotice />
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Build a complete draft agreement from selected clauses. Variables auto-fill throughout.</p>

        <div style={cardStyle}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15, color: "#0f172a" }}>Case Information</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {CASE_INFO.map(([key, label]) => (
              <div key={key}>
                <label htmlFor={`var-${key}`} style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>{label}</label>
                <input id={`var-${key}`} value={vars[key] || ""} onChange={(e) => setVar(key, e.target.value)} style={inputStyle} />
              </div>
            ))}
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={{ margin: "0 0 8px", fontSize: 15, color: "#0f172a" }}>What does this agreement cover?</h3>
          {SECTIONS.map((s) => (
            <label key={s.id} htmlFor={`sec-${s.id}`} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", cursor: s.required ? "default" : "pointer" }}>
              <input id={`sec-${s.id}`} type="checkbox" checked={activeSections.has(s.id)} onChange={() => !s.required && toggleSection(s.id)} disabled={s.required} style={{ accentColor: "#2563eb" }} />
              <span style={{ fontSize: 14, color: "#1e293b" }}>{s.label} {s.required && <span style={{ fontSize: 11, color: "#475569" }}>(always included)</span>}</span>
            </label>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button onClick={() => setStep(1)} style={{ padding: "8px 20px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 13 }}>Next: Select Clauses</button>
          <EraseButton label="Clear All" what="everything in this agreement" onErase={clearAll} style={{ padding: "8px 20px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, color: "#475569" }} />
        </div>
      </div>
    );
  }

  // Step 1: Select clauses and fill variables
  if (step === 1) {
    return (
      <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Select Clauses & Fill Details</h2>
        <EducationalNotice />
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Check the clauses to include. Fill in bracketed values as you go.</p>
        {(!vars.parentA || !vars.parentB) && (
          <p style={{ margin: "0 0 16px", fontSize: 13, color: "#854d0e" }}>A parent's name is blank. Press Back to add it.</p>
        )}

        {CLAUSE_GROUPS.filter((group) => activeSections.has(group.id)).map((group) => (
          <div key={group.id} style={{ marginBottom: 16 }}>
            <h3 style={{ fontSize: 15, color: "#0f172a", marginBottom: 8 }}>{group.label}</h3>
            {group.options.map((opt) => {
              const selected = selectedClauses.has(opt.id);
              const preview = fillTemplate(opt.text, vars);
              const blanks = blanksIn(opt.text);
              return (
                <div key={opt.id} style={{ ...cardStyle, borderLeft: selected ? "4px solid #2563eb" : "4px solid transparent" }}>
                  <label htmlFor={`clause-${opt.id}`} style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
                    <input id={`clause-${opt.id}`} type="checkbox" checked={selected} onChange={() => toggleClause(opt.id)} style={{ marginTop: 3, accentColor: "#2563eb" }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b" }}>{opt.label}</div>
                      <div style={{ fontSize: 12, color: "#475569", marginTop: 4, lineHeight: 1.5 }}>{preview}</div>
                    </div>
                  </label>
                  {selected && blanks.length > 0 && (
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #e2e8f0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, alignItems: "end" }}>
                      {blanks.map((key) => (
                        <div key={key}>
                          <label htmlFor={`var-${opt.id}-${key}`} style={{ display: "block", fontSize: 11, fontWeight: 600, color: "#475569", marginBottom: 1 }}>{words(key)}</label>
                          <input id={`var-${opt.id}-${key}`} value={vars[key] || ""} onChange={(e) => setVar(key, e.target.value)} style={{ ...inputStyle, fontSize: 12 }} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div style={{ marginBottom: 8 }}>
              <label htmlFor={`custom-${group.id}`} style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 }}>Additional {group.label} provisions (optional)</label>
              <textarea id={`custom-${group.id}`} value={customClauses[group.id] || ""} onChange={(e) => setCustomClauses({ ...customClauses, [group.id]: e.target.value })} placeholder="Add custom language..." style={{ ...inputStyle, minHeight: 50, resize: "vertical", fontFamily: "inherit" }} />
            </div>
          </div>
        ))}

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setStep(0)} style={{ padding: "8px 20px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }}>Back</button>
          <button onClick={() => setStep(2)} style={{ padding: "8px 20px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 13 }}>Preview Agreement</button>
        </div>
      </div>
    );
  }

  // Step 2: Preview & Download
  const agreement = generateAgreement();
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 20, color: "#1e293b" }}>Draft Agreement Preview</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => { setStep(1); setCopyNote(""); }} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }}>Edit</button>
          <button onClick={() => copyAgreement(agreement)} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 13 }}>Copy</button>
          <button onClick={handleDownload} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 13 }}>Download</button>
        </div>
        <div role="status" style={{ flexBasis: "100%", fontSize: 13, color: "#334155" }}>{copyNote}</div>
      </div>
      <EducationalNotice />
      <pre tabIndex={0} role="region" aria-label="Draft agreement text" style={{ padding: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13, color: "#334155", lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "inherit", overflow: "auto" }}>{agreement}</pre>
      <div style={{ marginTop: 12, padding: 10, background: "#fef3c7", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
        This is a draft generated for mediation purposes. Items shown as [BRACKETS] still need values. Each party should have this agreement reviewed by independent legal counsel before signing.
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
