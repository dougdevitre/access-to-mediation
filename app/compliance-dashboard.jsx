import { useState, useEffect } from "react";

const STORAGE_KEY = "mediation-compliance-audit";

export const AUDIT_SECTIONS = [
  {
    title: "Self-Determination",
    standard: "2025-I, 2005-I",
    level: "SHALL",
    items: [
      "I support parties' voluntary, autonomous decision-making",
      "I never pressure parties toward settlement",
      "I inform parties of their right to withdraw at any time",
      "I inform parties they may agree or decline any proposal",
      "I address dynamics that might undermine meaningful participation",
    ],
  },
  {
    title: "Informed Decision-Making",
    standard: "2025-II",
    level: "SHALL",
    items: [
      "I facilitate safe and accurate disclosure of information",
      "I allow time for parties to consult with experts and support persons",
      "I recommend independent attorney review of agreements",
      "I do not provide legal advice or therapy",
      "When only one party has an attorney, I consider the power disparity",
    ],
  },
  {
    title: "Domestic Abuse Screening",
    standard: "2025-V",
    level: "SHALL",
    items: [
      "I screen every case for domestic abuse, separately and confidentially",
      "I screen before seeking consent to mediate",
      "I monitor for domestic abuse indicators throughout mediation",
      "I have specific training in domestic abuse dynamics including coercive control",
      "I maintain current training on domestic abuse topics",
    ],
  },
  {
    title: "Child Maltreatment",
    standard: "2025-VI",
    level: "SHALL",
    items: [
      "I do not mediate child maltreatment cases without relevant training",
      "I explain mandatory reporting obligations to parties",
      "I provide appropriate referrals when concerns arise",
      "I consider suspension/termination when child maltreatment is alleged",
    ],
  },
  {
    title: "Impartiality & Conflicts",
    standard: "2025-VII, 2005-II/III",
    level: "SHALL",
    items: [
      "I conduct a conflict-of-interest check before accepting every case",
      "I disclose all actual and potential conflicts",
      "I obtain informed, written waivers when proceeding with disclosed conflicts",
      "I withdraw when impartiality is compromised",
      "I guard against bias based on personal characteristics",
    ],
  },
  {
    title: "Confidentiality",
    standard: "2025-VIII, 2005-V",
    level: "SHALL",
    items: [
      "I explain confidentiality and its exceptions before mediation",
      "I include confidentiality provisions in the Agreement to Mediate",
      "I discuss caucus confidentiality before separate sessions",
      "I implement data security measures for digital information",
      "I know my jurisdiction's confidentiality and privilege rules",
    ],
  },
  {
    title: "Technology & ODR",
    standard: "2025-IX",
    level: "SHOULD",
    items: [
      "I assess parties' technology abilities before using ODR",
      "I obtain informed consent for technology use",
      "I maintain training on technology tools I use",
      "I implement end-to-end encryption and data security",
      "I regularly evaluate the tools I use for ethical/legal compliance",
    ],
  },
  {
    title: "Voice of the Child",
    standard: "2025-X",
    level: "SHOULD",
    items: [
      "I help parents consider children's perspectives and needs",
      "I use developmentally appropriate methods for including children's voice",
      "I apply safeguards when children are directly involved",
      "I never place children in a position of choosing between parents",
    ],
  },
  {
    title: "Qualifications & Training",
    standard: "2025-XII, 2005-IV",
    level: "SHALL",
    items: [
      "I am qualified by education and training for the cases I mediate",
      "I maintain a training log with dates, topics, and hours",
      "I engage in peer consultation regularly",
      "I recognize and decline cases beyond my competence",
    ],
  },
  {
    title: "Fees & Advertising",
    standard: "2025-XIII/XIV, 2005-VII/VIII",
    level: "SHALL",
    items: [
      "I disclose fee information before mediation begins",
      "I never charge contingent or outcome-based fees",
      "My advertising is truthful and does not guarantee outcomes",
      "I accurately represent my qualifications in all marketing",
    ],
  },
  {
    title: "ODR Standards Compliance",
    standard: "NCTDR/ICODR 2022",
    level: "SHALL",
    items: [
      "My ODR platforms are accessible to parties with varying abilities and language needs",
      "My ODR systems are auditable with human oversight of document origins and outcomes",
      "I have the competence to use, explain, and evaluate technology and AI tools in my practice",
      "I maintain clear confidentiality and data handling policies for all ODR and AI tools",
      "I ensure no party gains a technological or informational advantage; I monitor for bias",
      "My ODR platforms provide strong data security with breach notification protocols",
      "I disclose the role and magnitude of technology's influence on options and outcomes",
    ],
  },
  {
    title: "AI Use in Practice",
    standard: "NCTDR/ICODR AI Guidance 2026",
    level: "SHOULD",
    items: [
      "I disclose to all parties how and when AI influences the mediation process",
      "I obtain informed consent from all parties before using AI tools",
      "I independently verify AI-generated information before it influences decisions",
      "I maintain human oversight over all AI-based interventions throughout the process",
      "I evaluate AI tools for known biases, accuracy, and reliability before adoption",
      "I ensure AI data sets are relevant to the cultural and legal jurisdictions of my cases",
    ],
  },
];

/**
 * One rating for a list of { level, answer }. The lowest answer decides, and a blank is never a pass. It was
 * once an average of the answered items, so a practice that never screened for abuse was "92%, Strong".
 */
export function rateItems(items) {
  const some = (test) => items.some(test);
  if (!some((i) => i.answer)) return "Not assessed";
  if (some((i) => i.level === "SHALL" && i.answer === "no")) return "Action required";
  if (some((i) => !i.answer)) return "Not finished";
  if (some((i) => i.answer !== "yes")) return "Needs attention";
  return "All items met";
}

const RATING_COLORS = {
  "Action required": { text: "#b91c1c", background: "#fef2f2", border: "#fecaca" },
  "Needs attention": { text: "#854d0e", background: "#fefce8", border: "#fde68a" },
  "All items met": { text: "#166534", background: "#f0fdf4", border: "#bbf7d0" },
  "Not finished": { text: "#334155", background: "#f8fafc", border: "#cbd5e1" },
  "Not assessed": { text: "#475569", background: "#f8fafc", border: "#e2e8f0" },
};

const RATING_REASONS = {
  "Action required": "At least one item the standards say you SHALL do is marked No. Yes answers elsewhere do not make up for it.",
  "Needs attention": "Every item is answered. At least one is marked Partial, or is a SHOULD item marked No.",
  "All items met": "Every item is marked Yes. This is your own rating. Nobody else has checked it.",
  "Not finished": "Some items are blank, so there is no rating yet. A blank is not a Yes.",
  "Not assessed": "Nothing is answered yet.",
};

/** Today on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function loadFromStorage() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

function saveToStorage(responses) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(responses));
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

export default function ComplianceDashboard() {
  const [responses, setResponses] = useState(() => loadFromStorage());
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    saveToStorage(responses);
  }, [responses]);

  const setResponse = (sectionIdx, itemIdx, value) => {
    const key = `${sectionIdx}-${itemIdx}`;
    setResponses({ ...responses, [key]: value });
  };

  const getResponse = (sectionIdx, itemIdx) => responses[`${sectionIdx}-${itemIdx}`];

  /** The rating and the count of each answer, for one section or for all of them. */
  const summarize = (sectionIdxs) => {
    const items = sectionIdxs.flatMap((s) => AUDIT_SECTIONS[s].items.map((_, i) => ({ level: AUDIT_SECTIONS[s].level, answer: getResponse(s, i) })));
    const count = (answer) => items.filter((i) => i.answer === answer).length;
    return { rating: rateItems(items), total: items.length, yes: count("yes"), partial: count("partial"), no: count("no"), blank: count(undefined) };
  };
  const overall = summarize(AUDIT_SECTIONS.map((_, i) => i));
  const totalItems = overall.total;
  const answeredItems = totalItems - overall.blank;
  const progressPct = Math.round((answeredItems / totalItems) * 100);

  const getSectionProgress = (sectionIdx) => {
    const section = AUDIT_SECTIONS[sectionIdx];
    let answered = 0;
    section.items.forEach((_, itemIdx) => {
      if (getResponse(sectionIdx, itemIdx)) answered++;
    });
    return { answered, total: section.items.length };
  };

  const getGaps = () => {
    const gaps = [];
    AUDIT_SECTIONS.forEach((section, sIdx) => {
      section.items.forEach((item, iIdx) => {
        const r = getResponse(sIdx, iIdx);
        if (r === "no" || r === "partial") {
          gaps.push({ section: section.title, standard: section.standard, level: section.level, item, status: r });
        }
      });
    });
    return gaps;
  };

  const clearAll = () => {
    setResponses({});
    setShowResults(false);
  };

  const exportReport = () => {
    const gaps = getGaps();
    const lines = [
      "ETHICS & COMPLIANCE SELF-AUDIT REPORT",
      "=".repeat(50),
      `Date: ${new Date().toLocaleDateString()}`,
      `Overall: ${overall.rating}`,
      RATING_REASONS[overall.rating],
      `${overall.yes} Yes | ${overall.partial} Partial | ${overall.no} No | ${overall.blank} not answered`,
      "",
      "SECTIONS:",
      "-".repeat(50),
    ];

    AUDIT_SECTIONS.forEach((section, sIdx) => {
      const s = summarize([sIdx]);
      lines.push(`  ${section.title} (${section.standard}, ${section.level}): ${s.rating} [${s.yes} of ${s.total} Yes, ${s.blank} not answered]`);
    });

    if (gaps.length > 0) {
      lines.push("");
      lines.push("CORRECTIVE ACTIONS NEEDED:");
      lines.push("-".repeat(50));
      gaps.forEach((g) => {
        const status = g.status === "no" ? "NOT COMPLIANT" : "PARTIAL";
        lines.push(`  [${status}] ${g.item}`);
        lines.push(`    Section: ${g.section} | Standard: ${g.standard} | Level: ${g.level}`);
      });
    }

    lines.push("");
    lines.push("Recommended audit frequency: quarterly or after every 10 cases.");
    lines.push("Based on 2025 AFCC/ABA Model Standards, 2005 ABA/AAA/ACR Model Standards of Conduct, & NCTDR/ICODR ODR Standards (2022) / AI Guidance (2026).");

    downloadFile(lines.join("\n"), `compliance-audit-${localDay()}.txt`);
  };

  if (showResults) {
    const gaps = getGaps();
    const noGaps = gaps.filter((g) => g.status === "no");
    const partialGaps = gaps.filter((g) => g.status === "partial");
    return (
      <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20, color: "#1e293b" }}>Compliance Results</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setShowResults(false)} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }}>Back to Audit</button>
            <button onClick={exportReport} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 13 }}>
              Download Report
            </button>
          </div>
        </div>
        <EducationalNotice />
        <div role="status" style={{ padding: 16, marginBottom: 12, background: RATING_COLORS[overall.rating].background, border: `1px solid ${RATING_COLORS[overall.rating].border}`, borderRadius: 8 }}>
          <h3 style={{ margin: "0 0 4px", fontSize: 20, color: RATING_COLORS[overall.rating].text }}>Overall: {overall.rating}</h3>
          <div style={{ fontSize: 13, color: "#334155", lineHeight: 1.5 }}>{RATING_REASONS[overall.rating]}</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(110px, 22%), 1fr))", gap: 12, marginBottom: 20 }}>
          <div style={{ textAlign: "center", padding: 16, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: "#166534" }}>{overall.yes}</div>
            <div style={{ fontSize: 12, color: "#166534" }}>Yes</div>
          </div>
          <div style={{ textAlign: "center", padding: 16, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: "#b91c1c" }}>{overall.no}</div>
            <div style={{ fontSize: 12, color: "#991b1b" }}>No</div>
          </div>
          <div style={{ textAlign: "center", padding: 16, background: "#fefce8", borderRadius: 8, border: "1px solid #fde68a" }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: "#854d0e" }}>{overall.partial}</div>
            <div style={{ fontSize: 12, color: "#854d0e" }}>Partial</div>
          </div>
          <div style={{ textAlign: "center", padding: 16, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: "#1d4ed8" }}>{overall.blank}</div>
            <div style={{ fontSize: 12, color: "#1e40af" }}>Not answered</div>
          </div>
        </div>
        <h3 style={{ fontSize: 16, color: "#0f172a", marginBottom: 8 }}>Sections</h3>
        {AUDIT_SECTIONS.map((section, sIdx) => {
          const s = summarize([sIdx]);
          return (
            <div key={sIdx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "8px 12px", marginBottom: 4, background: "#f8fafc", borderRadius: 6 }}>
              <span style={{ fontSize: 14 }}>
                {section.title}{" "}
                <span style={{ fontSize: 11, color: "#475569" }}>({section.level} · {s.yes} of {s.total} Yes)</span>
              </span>
              <span style={{ fontSize: 14, fontWeight: 600, textAlign: "right", color: RATING_COLORS[s.rating].text }}>{s.rating}</span>
            </div>
          );
        })}
        {noGaps.length > 0 && (
          <>
            <h3 style={{ fontSize: 16, color: "#b91c1c", marginTop: 20, marginBottom: 8 }}>{noGaps.some((g) => g.level === "SHALL") ? "Marked No: fix the SHALL items before your next case" : "Marked No"}</h3>
            {noGaps.map((g) => (
              <div key={`no-${g.section}-${g.item.slice(0, 30)}`} style={{ padding: 12, marginBottom: 8, background: "#fef2f2", borderRadius: 8, borderLeft: "4px solid #dc2626" }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>{g.item}</div>
                <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>{g.section} · {g.standard} · {g.level}</div>
              </div>
            ))}
          </>
        )}
        {partialGaps.length > 0 && (
          <>
            <h3 style={{ fontSize: 16, color: "#854d0e", marginTop: 20, marginBottom: 8 }}>Marked Partial</h3>
            {partialGaps.map((g) => (
              <div key={`partial-${g.section}-${g.item.slice(0, 30)}`} style={{ padding: 12, marginBottom: 8, background: "#fffbeb", borderRadius: 8, borderLeft: "4px solid #ca8a04" }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>{g.item}</div>
                <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>{g.section} · {g.standard} · {g.level}</div>
              </div>
            ))}
          </>
        )}
        <div style={{ marginTop: 16, padding: 12, background: "#f1f5f9", borderRadius: 8, fontSize: 12, color: "#475569" }}>
          Recommended frequency: quarterly or after every 10 cases. Audit date: {new Date().toLocaleDateString()}
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Ethics & Compliance Self-Audit</h2>
        <EducationalNotice />
        <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>Based on 2025 AFCC/ABA Model Standards, 2005 ABA/AAA/ACR Model Standards of Conduct, & NCTDR/ICODR ODR Standards</p>
      </div>

      {/* Progress bar */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <span style={{ fontSize: 13, color: "#475569" }}>Progress: {answeredItems}/{totalItems} items ({progressPct}%)</span>
          <div style={{ display: "flex", gap: 8 }}>
            {answeredItems > 0 && (
              <EraseButton label="Clear all" what="every answer in this self-audit" onErase={clearAll} style={{ minHeight: 24, padding: "4px 10px", borderRadius: 4, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 11, color: "#475569" }} />
            )}
          </div>
        </div>
        <div style={{ height: 6, background: "#e2e8f0", borderRadius: 3, overflow: "hidden" }} role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Audit completion progress">
          <div style={{ height: "100%", width: `${progressPct}%`, background: progressPct === 100 ? "#16a34a" : "#2563eb", borderRadius: 3, transition: "width 0.3s" }} />
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
        <button onClick={() => setShowResults(true)} disabled={answeredItems === 0} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: answeredItems > 0 ? "#2563eb" : "#94a3b8", color: "#fff", cursor: answeredItems > 0 ? "pointer" : "default", fontSize: 13 }}>
          View Results
        </button>
      </div>

      {AUDIT_SECTIONS.map((section, sIdx) => {
        const prog = getSectionProgress(sIdx);
        return (
          <div key={sIdx} style={{ marginBottom: 12, border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
            <div style={{ padding: "10px 14px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600, color: "#0f172a" }}>{section.title}</div>
                <div style={{ fontSize: 12, color: "#475569" }}>{section.standard} · Level: {section.level}</div>
              </div>
              <span style={{ fontSize: 12, color: prog.answered === prog.total ? "#166534" : "#475569", fontWeight: prog.answered === prog.total ? 600 : 400 }}>
                {prog.answered}/{prog.total}
              </span>
            </div>
            <div style={{ padding: "8px 14px" }}>
              {section.items.map((item, iIdx) => {
                const r = getResponse(sIdx, iIdx);
                return (
                  <div key={iIdx} style={{ padding: "8px 0", borderBottom: iIdx < section.items.length - 1 ? "1px solid #f1f5f9" : "none" }}>
                    <div style={{ fontSize: 14, color: "#1e293b", marginBottom: 6 }}>{item}</div>
                    <div style={{ display: "flex", gap: 6 }} role="radiogroup" aria-label={`Compliance for: ${item}`}>
                      {[
                        ["yes", "Yes — Compliant", "#166534"],
                        ["partial", "Partial", "#854d0e"],
                        ["no", "No — Non-compliant", "#b91c1c"],
                      ].map(([val, label, color]) => (
                        <button key={val} onClick={() => setResponse(sIdx, iIdx, val)} role="radio" aria-checked={r === val} aria-label={label} style={{
                          minHeight: 24, padding: "4px 12px", borderRadius: 4, fontSize: 12, cursor: "pointer",
                          border: r === val ? `2px solid ${color}` : "1px solid #cbd5e1",
                          background: r === val ? `${color}15` : "#fff",
                          color: r === val ? color : "#475569", fontWeight: r === val ? 600 : 400,
                        }}>{val === "yes" ? "Yes" : val === "partial" ? "Partial" : "No"}</button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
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
