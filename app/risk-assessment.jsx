import { useState, useEffect, useMemo } from "react";

// This tool never saves answers. The key is kept only so that answers an
// earlier version stored in the browser can be deleted when the tool opens.
const STORAGE_KEY = "mediation-risk-assessment";

export const DOMAINS = [
  {
    id: "physical",
    label: "Physical Violence",
    weight: 3,
    indicators: [
      { id: "phys_hit", label: "Has the other party ever hit, pushed, grabbed, or physically hurt you?", severity: 3 },
      { id: "phys_weapon", label: "Has the other party ever used or threatened to use a weapon?", severity: 5 },
      { id: "phys_strangulation", label: "Has the other party ever choked or strangled you?", severity: 5 },
      { id: "phys_escalating", label: "Has the physical violence gotten worse over time?", severity: 4 },
      { id: "phys_injury", label: "Have you ever needed medical attention due to the other party's actions?", severity: 4 },
    ],
  },
  {
    id: "coercive",
    label: "Coercive Control",
    weight: 3,
    indicators: [
      { id: "cc_isolate", label: "Does the other party try to control who you see or talk to?", severity: 3 },
      { id: "cc_monitor", label: "Does the other party monitor your phone, email, or location?", severity: 3 },
      { id: "cc_decisions", label: "Does the other party make all major decisions without your input?", severity: 2 },
      { id: "cc_threats", label: "Does the other party threaten consequences if you don't comply with their wishes?", severity: 3 },
      { id: "cc_children", label: "Does the other party use the children to control or manipulate you?", severity: 4 },
      { id: "cc_fear", label: "Are you afraid of the other party?", severity: 4 },
    ],
  },
  {
    id: "economic",
    label: "Economic Abuse",
    weight: 2,
    indicators: [
      { id: "econ_access", label: "Does the other party control your access to money or bank accounts?", severity: 2 },
      { id: "econ_work", label: "Has the other party prevented you from working or sabotaged your employment?", severity: 3 },
      { id: "econ_debt", label: "Has the other party forced you to take on debt or sign financial documents?", severity: 2 },
      { id: "econ_info", label: "Does the other party hide financial information from you?", severity: 2 },
    ],
  },
  {
    id: "psychological",
    label: "Psychological / Emotional Abuse",
    weight: 2,
    indicators: [
      { id: "psych_degrade", label: "Does the other party regularly criticize, humiliate, or belittle you?", severity: 2 },
      { id: "psych_gaslight", label: "Does the other party deny things that happened or make you question your reality?", severity: 3 },
      { id: "psych_threats_self", label: "Has the other party threatened to harm themselves if you leave or don't comply?", severity: 3 },
      { id: "psych_threats_custody", label: "Has the other party threatened to take the children away?", severity: 3 },
    ],
  },
  {
    id: "child_safety",
    label: "Child Safety Concerns",
    weight: 3,
    indicators: [
      { id: "child_witness", label: "Have the children witnessed violence or abuse?", severity: 4 },
      { id: "child_direct", label: "Has the other party physically harmed any child?", severity: 5 },
      { id: "child_threats", label: "Has the other party threatened to harm or abduct any child?", severity: 5 },
      { id: "child_neglect", label: "Are there concerns about child neglect when in the other party's care?", severity: 3 },
      { id: "child_substance", label: "Does the other party use substances that impair their ability to care for children?", severity: 3 },
    ],
  },
  {
    id: "risk_factors",
    label: "Escalation Risk Factors",
    weight: 2,
    indicators: [
      { id: "risk_separation", label: "Has violence or threats increased since separation?", severity: 4 },
      { id: "risk_stalk", label: "Has the other party followed you, shown up uninvited, or stalked you?", severity: 4 },
      { id: "risk_protection", label: "Do you have or have you had a protection/restraining order?", severity: 2 },
      { id: "risk_police", label: "Have police ever been called due to the other party's behavior?", severity: 2 },
      { id: "risk_pet", label: "Has the other party harmed or threatened pets?", severity: 3 },
      { id: "risk_access_weapons", label: "Does the other party have access to firearms?", severity: 4 },
    ],
  },
];

// Shown instead of a "low" level while any question is still unanswered.
export const INCOMPLETE_STEPS = [
  "Do not rely on this result; finish the screening first",
  "Ask the unanswered questions privately, with each party alone",
  "If the party does not want to answer, do not press; note it and treat the risk as unknown",
  "Do not start joint sessions based on an incomplete screening",
  "In immediate danger: 911. National Domestic Violence Hotline: 1-800-799-7233",
];

export const PROCESS_MODS = {
  low: [
    "Joint mediation may be appropriate; keep screening throughout the process",
    "No indicators reported does not mean no risk; re-screen if anything changes",
    "Ensure both parties understand voluntary participation",
  ],
  moderate: [
    "Consider shuttle mediation (parties in separate rooms/sessions)",
    "Conduct separate pre-mediation sessions with each party",
    "Create a safety plan (templates/safety-plan.md)",
    "Arrange staggered arrival/departure times",
    "Ensure affected party has support person available",
    "Increase check-ins with affected party between sessions",
  ],
  high: [
    "Shuttle mediation or caucus-only format required",
    "Create detailed safety plan with emergency protocols",
    "Coordinate with affected party's DV advocate",
    "Consider whether mediation is appropriate at all",
    "If proceeding: short sessions, frequent breaks, code word for exit",
    "Provide DV hotline (1-800-799-7233) and local resources; 911 for immediate danger",
    "Consult with supervisor or peer before proceeding",
  ],
  critical: [
    "Mediation is likely NOT appropriate — safety cannot be ensured",
    "Provide immediate safety resources and referrals; 911 for immediate danger",
    "Contact local DV services: National Hotline 1-800-799-7233",
    "Assess mandatory reporting obligations",
    "Document screening results (confidential mediator notes)",
    "Refer to legal aid for protective order assistance",
    "Do not share screening results with the other party",
  ],
};

// Widely recognized lethality / severe-harm indicators. Any one of these
// reported ("yes" or "sometimes") sets a minimum level regardless of the
// overall percentage, so a few severe answers can never read as "low".
export const RED_FLAGS = [
  "phys_strangulation",
  "phys_weapon",
  "phys_escalating",
  "cc_fear",
  "child_direct",
  "child_threats",
  "risk_access_weapons",
  "risk_stalk",
];

const PHYSICAL_OR_CHILD_DOMAINS = ["physical", "child_safety"];
const LEVELS = ["low", "moderate", "high", "critical"];
const atLeast = (level, floor) => (LEVELS.indexOf(level) >= LEVELS.indexOf(floor) ? level : floor);
const isReported = (v) => v === "yes" || v === "sometimes";

/**
 * Pure scoring function (exported for tests).
 * Level = max(percentage band, safety floor):
 *   - 2+ red flags reported  -> at least "critical"
 *   - 1 red flag reported    -> at least "high"
 *   - any physical-violence or child-safety indicator reported -> at least "moderate"
 *
 * A blank is not a "no". While any question is unanswered, a "low" level is
 * reported as "Incomplete" (noLevelYet), and a higher level is a minimum so far.
 */
export function scoreRisk(responses) {
  const domainScores = DOMAINS.map((domain) => {
    let score = 0, maxScore = 0;
    domain.indicators.forEach((ind) => {
      maxScore += ind.severity * domain.weight;
      if (responses[ind.id] === "yes") score += ind.severity * domain.weight;
      else if (responses[ind.id] === "sometimes") score += ind.severity * domain.weight * 0.5;
    });
    return { ...domain, score, maxScore, pct: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0 };
  });
  const totalScore = domainScores.reduce((s, d) => s + d.score, 0);
  const totalMaxScore = domainScores.reduce((s, d) => s + d.maxScore, 0);
  const overallPct = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;
  let riskLevel = overallPct >= 60 ? "critical" : overallPct >= 35 ? "high" : overallPct >= 15 ? "moderate" : "low";

  const redFlagsPresent = RED_FLAGS.filter((id) => isReported(responses[id]));
  const physicalOrChild = DOMAINS.filter((d) => PHYSICAL_OR_CHILD_DOMAINS.includes(d.id))
    .some((d) => d.indicators.some((i) => isReported(responses[i.id])));

  let floorReason = null;
  const bandLevel = riskLevel;
  if (redFlagsPresent.length >= 2) riskLevel = atLeast(riskLevel, "critical");
  else if (redFlagsPresent.length === 1) riskLevel = atLeast(riskLevel, "high");
  else if (physicalOrChild) riskLevel = atLeast(riskLevel, "moderate");
  if (riskLevel !== bandLevel) {
    floorReason = redFlagsPresent.length > 0
      ? `Raised from the score band because ${redFlagsPresent.length} severe-harm indicator${redFlagsPresent.length > 1 ? "s were" : " was"} reported.`
      : "Raised from the score band because physical violence or a child-safety concern was reported.";
  }

  const vals = Object.values(responses);
  const unanswered = DOMAINS.flatMap((d) => d.indicators)
    .filter((i) => !["yes", "sometimes", "no"].includes(responses[i.id]));
  const complete = unanswered.length === 0;
  const noLevelYet = !complete && riskLevel === "low";
  const levelLabel = { low: "Low Risk", moderate: "Moderate Risk", high: "High Risk", critical: "Critical Risk" }[riskLevel];
  return {
    domainScores, totalScore, totalMaxScore, overallPct, riskLevel, redFlagsPresent, floorReason,
    unanswered, complete, noLevelYet,
    riskColor: noLevelYet ? "#854d0e" : { low: "#166534", moderate: "#854d0e", high: "#b91c1c", critical: "#7f1d1d" }[riskLevel],
    riskLabel: noLevelYet ? "Incomplete: no risk level yet" : complete ? levelLabel : `At least ${levelLabel}`,
    steps: noLevelYet ? INCOMPLETE_STEPS : PROCESS_MODS[riskLevel],
    yesCount: vals.filter((v) => v === "yes").length,
    sometimesCount: vals.filter((v) => v === "sometimes").length,
  };
}

// Answers to an abuse screening must not be left on a device the other party
// may use. They live only in the open page: closing or reloading it,
// or opening another tool, clears them.
// Export makes a file on purpose when a record is needed.
function deleteAnswersSavedByEarlierVersion() {
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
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

export default function RiskAssessment() {
  const [responses, setResponses] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [notes, setNotes] = useState("");

  // Nothing is read from or written to the browser. Old saved answers are removed, never shown.
  useEffect(() => { deleteAnswersSavedByEarlierVersion(); }, []);

  const setResponse = (id, val) => setResponses({ ...responses, [id]: val });
  const clearAll = () => { setResponses({}); setShowResults(false); setNotes(""); };

  const answered = Object.keys(responses).length;
  const totalIndicators = DOMAINS.reduce((s, d) => s + d.indicators.length, 0);

  // Calculate risk score
  const { domainScores, overallPct, riskLevel, riskColor, riskLabel, yesCount, sometimesCount, floorReason, unanswered, complete, noLevelYet, steps } = useMemo(() => scoreRisk(responses), [responses]);


  const answeredNote = (d) => {
    const blanks = d.indicators.filter((i) => unanswered.includes(i)).length;
    return blanks > 0 ? ` (${blanks} unanswered)` : "";
  };
  // "0%" beside blank questions would look like a good result.
  const pctText = (d) => (d.pct === 0 && answeredNote(d) ? "—" : `${d.pct}%`);
  const unansweredText = `${unanswered.length} of ${totalIndicators} questions ${unanswered.length === 1 ? "is" : "are"} unanswered. A blank is not a "no".`;

  const exportAssessment = () => {
    const lines = [
      "CONFIDENTIAL — DOMESTIC ABUSE RISK ASSESSMENT", "=".repeat(50),
      `Date: ${new Date().toLocaleDateString()}`, `Risk Level: ${riskLabel}${complete ? ` (${overallPct}%)` : ""}`, ...(complete ? [] : [unansweredText]), ...(floorReason ? [floorReason] : []),
      `Indicators present: ${yesCount} yes, ${sometimesCount} sometimes, out of ${totalIndicators}`, "",
      "DOMAIN SCORES:", "-".repeat(30),
    ];
    domainScores.forEach((d) => lines.push(`  ${d.label}: ${pctText(d)}${answeredNote(d)}`));
    lines.push("", "INDICATORS FLAGGED:", "-".repeat(30));
    DOMAINS.forEach((domain) => {
      const flagged = domain.indicators.filter((i) => responses[i.id] === "yes" || responses[i.id] === "sometimes");
      if (flagged.length > 0) {
        lines.push(`  ${domain.label}:`);
        flagged.forEach((i) => lines.push(`    [${responses[i.id]}] ${i.label}`));
      }
    });
    if (!complete) {
      lines.push("", "NOT ANSWERED:", "-".repeat(30));
      unanswered.forEach((i) => lines.push(`  - ${i.label}`));
    }
    lines.push("", noLevelYet ? "BEFORE YOU GO ON:" : "RECOMMENDED PROCESS MODIFICATIONS:", "-".repeat(30));
    steps.forEach((m) => lines.push(`  - ${m}`));
    if (notes) lines.push("", "MEDIATOR NOTES:", "-".repeat(30), `  ${notes}`);
    lines.push("", "This assessment is a CONFIDENTIAL mediator work product.", "Do NOT share with parties or the court.", "Per 2025 Standard V (Domestic Abuse).");
    downloadFile(lines.join("\n"), `risk-assessment-${localDay()}.txt`);
  };

  const cardStyle = { padding: 16, marginBottom: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };

  if (showResults) {
    return (
      <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20, color: "#1e293b" }}>Risk Assessment Results</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setShowResults(false)} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }}>Back</button>
            <button onClick={exportAssessment} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 13 }}>Download</button>
          </div>
        </div>
        <EducationalNotice />

        <div style={{ textAlign: "center", padding: 24, background: noLevelYet ? "#fefce8" : riskLevel === "low" ? "#f0fdf4" : riskLevel === "moderate" ? "#fefce8" : "#fef2f2", borderRadius: 12, border: `2px solid ${riskColor}`, marginBottom: 16 }}>
          <div style={{ fontSize: 36, fontWeight: 700, color: riskColor }}>{riskLabel}</div>
          {complete && <div style={{ fontSize: 16, color: riskColor, marginTop: 4 }}>Score: {overallPct}%</div>}
          {!complete && <div role="status" style={{ fontSize: 14, color: riskColor, marginTop: 8, fontWeight: 600 }}>{unansweredText}{noLevelYet ? "" : " The level could be higher."}</div>}
          <div style={{ fontSize: 13, color: "#475569", marginTop: 4 }}>{yesCount} indicators present, {sometimesCount} sometimes</div>
          {floorReason && <div style={{ fontSize: 13, color: riskColor, marginTop: 8, fontWeight: 600 }}>{floorReason}</div>}
        </div>

        <h3 style={{ fontSize: 15, color: "#0f172a", marginBottom: 8 }}>Domain Breakdown</h3>
        {domainScores.map((d) => (
          <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
            <span style={{ fontSize: 13, color: "#334155", width: 180, flexShrink: 0 }}>{d.label}{answeredNote(d)}</span>
            <div style={{ flex: 1, height: 8, background: "#e2e8f0", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${d.pct}%`, background: d.pct >= 50 ? "#dc2626" : d.pct >= 25 ? "#ca8a04" : "#16a34a", borderRadius: 4 }} />
            </div>
            <span style={{ fontSize: 13, fontWeight: 600, color: d.pct >= 50 ? "#b91c1c" : d.pct >= 25 ? "#854d0e" : answeredNote(d) ? "#475569" : "#166534", width: 40, textAlign: "right" }}>{pctText(d)}</span>
          </div>
        ))}

        <h3 style={{ fontSize: 15, color: "#0f172a", marginTop: 20, marginBottom: 8 }}>{noLevelYet ? "Before You Go On" : "Recommended Process Modifications"}</h3>
        <div style={{ ...cardStyle, borderLeft: `4px solid ${riskColor}` }}>
          {steps.map((mod, i) => (
            <div key={i} style={{ fontSize: 13, color: "#334155", padding: "4px 0" }}>- {mod}</div>
          ))}
        </div>

        <h3 style={{ fontSize: 15, color: "#0f172a", marginTop: 16, marginBottom: 8 }}>Mediator Notes</h3>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Document your assessment, observations, and decisions..." aria-label="Mediator notes" style={{ width: "100%", padding: 10, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, resize: "vertical", minHeight: 80, fontFamily: "inherit", boxSizing: "border-box" }} />

        <div style={{ marginTop: 16, padding: 10, background: "#fef2f2", borderRadius: 8, fontSize: 12, color: "#991b1b", borderLeft: "4px solid #dc2626" }}>
          <strong>CONFIDENTIAL.</strong> This assessment is a mediator work product. Do not share with parties or the court. Per 2025 Standard V.
        </div>
      </div>
    );
  }

  // Screening form
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Domestic Abuse Risk Assessment</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 4px", fontSize: 13, color: "#475569" }}>Confidential screening tool per 2025 Standard V. Complete during individual pre-mediation sessions.</p>
      <p style={{ margin: "0 0 16px", fontSize: 12, color: "#b91c1c", fontWeight: 600 }}>CONFIDENTIAL — Do not share with the other party.</p>

      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <span style={{ fontSize: 13, color: "#475569" }}>{answered}/{totalIndicators} answered</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {answered > 0 && <EraseButton label="Clear All" what="every answer and note for this person" onErase={clearAll} style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }} />}
          <button onClick={() => setShowResults(true)} disabled={answered === 0} style={{ padding: "5px 14px", borderRadius: 6, border: "none", background: answered > 0 ? "#2563eb" : "#94a3b8", color: "#fff", cursor: answered > 0 ? "pointer" : "default", fontSize: 12 }}>View Results</button>
        </div>
      </div>

      {DOMAINS.map((domain) => (
        <div key={domain.id} style={{ marginBottom: 12, border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ padding: "10px 14px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: "#0f172a" }}>{domain.label}</div>
          </div>
          <div style={{ padding: "8px 14px" }}>
            {domain.indicators.map((ind) => {
              const r = responses[ind.id];
              return (
                <div key={ind.id} style={{ padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                  <div style={{ fontSize: 13, color: "#1e293b", marginBottom: 6 }}>{ind.label}</div>
                  <div style={{ display: "flex", gap: 6 }} role="radiogroup" aria-label={ind.label}>
                    {[["yes", "Yes", "#b91c1c"], ["sometimes", "Sometimes", "#854d0e"], ["no", "No", "#166534"]].map(([val, label, color]) => (
                      <button key={val} onClick={() => setResponse(ind.id, val)} role="radio" aria-checked={r === val} style={{
                        minHeight: 24, padding: "3px 12px", borderRadius: 4, fontSize: 12, cursor: "pointer",
                        border: r === val ? `2px solid ${color}` : "1px solid #cbd5e1",
                        background: r === val ? `${color}15` : "#fff",
                        color: r === val ? color : "#475569", fontWeight: r === val ? 600 : 400,
                      }}>{label}</button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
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

// --- Standard educational notice; scripts/check-notice.mjs fails CI if it is
// missing. One sentence differs from the other tools in app/ on purpose: this
// tool does not save answers, so it says so. ---
const NOTICE_STORAGE_PREFIX = "mediation-";
function EducationalNotice() {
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
      <strong>Educational information only.</strong> Not legal advice; using this tool creates no attorney-client or other professional relationship. This tool does not save your answers: opening another tool, or closing or reloading the page, clears them. In danger now? Call 911. Crisis support: call or text 988. National Domestic Violence Hotline: 1-800-799-7233.{" "}
      <button type="button" onClick={clearSavedData} style={{ marginLeft: 4, padding: "1px 8px", fontSize: 12, border: "1px solid #94a3b8", borderRadius: 4, background: "#fff", color: "#334155", cursor: "pointer" }}>
        Clear saved data
      </button>
    </div>
  );
}
