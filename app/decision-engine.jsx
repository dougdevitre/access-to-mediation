import { useState, useEffect, useRef } from "react";

const STORAGE_KEY = "mediation-decision-engine";

const CALL_911 = { label: "Call 911", tel: "911" };
const CHILD_HOTLINE = { label: "Childhelp hotline", number: "1-800-422-4453", tel: "18004224453" };
const ABUSE_HOTLINE = { label: "Domestic violence hotline", number: "1-800-799-7233", tel: "18007997233" };

// How to stop when a person may not be safe. The order matters: a disclosure must not reach the other
// person, and the person at risk leaves first. From Section H of the Michigan courts' protocol, which
// references/13-suspension-termination.md links to.
const SAFE_ENDING = [
  "If anyone is in immediate danger, call 911. If not, let the person at risk decide whether to involve the police.",
  "Talk with each person alone. Start with the person at risk. Ask what they need to leave safely, such as a ride or a safe place to stay.",
  "Do not tell the other person that abuse came up, or who raised it. Give a neutral reason, such as \"I have decided to end mediation in this case.\"",
  "Let the person at risk leave first. Leave a gap before the other person goes.",
  "Offer a private phone, and the National Domestic Violence Hotline: 1-800-799-7233.",
  "Tell the court only that mediation ended, unless your court's rules ask for more.",
];

export const DILEMMAS = [
  {
    id: "dv-proceed",
    title: "Should I proceed with mediation when DV indicators are present?",
    category: "Safety",
    triggers: ["DV screening positive", "Party expresses fear", "Coercive control indicators", "History of violence"],
    decisionTree: [
      { q: "Has the affected party been screened individually and confidentially?", yes: 1, no: "action_screen_first" },
      { q: "Can the affected party participate meaningfully without fear or coercion?", yes: 2, no: "action_do_not_proceed" },
      { q: "Can safety be ensured through process modifications (shuttle, separate sessions, staggered arrivals)?", yes: 3, no: "action_do_not_proceed" },
      { q: "Has the affected party given informed, voluntary consent to proceed with modifications?", yes: "action_proceed_modified", no: "action_do_not_proceed" },
    ],
    actions: {
      action_screen_first: { label: "Screen First", level: "required", text: "You must complete individual, confidential DV screening before proceeding. Use templates/domestic-abuse-screening-checklist.md. Do NOT proceed to joint sessions without screening.", standard: "2025-V(A): The mediator shall screen each party separately and confidentially before seeking informed consent to mediate.", refs: ["references/02-domestic-abuse-screening.md", "app/risk-assessment.jsx"] },
      action_do_not_proceed: { label: "Do Not Proceed", level: "required", text: "Mediation is not appropriate at this time. The affected party cannot participate meaningfully and safely. In private, offer referrals to DV services, legal aid, and court resources. Document your decision in your confidential notes. Keep the abuse out of anything the other party may see.", steps: SAFE_ENDING, calls: [CALL_911, ABUSE_HOTLINE], standard: "2025-IV(D), XI(A)-(B): The mediator should not mediate if a party cannot meaningfully participate, should suspend or terminate when safety is threatened, and should do so in a way that reduces the risk of harm. This tool treats that as required.", refs: ["references/13-suspension-termination.md", "templates/termination-notice.md"] },
      action_proceed_modified: { label: "Proceed with Modifications", level: "permitted", text: "You may proceed with appropriate safety modifications. Create a safety plan. Use shuttle or caucus format. Implement staggered arrival/departure. Monitor throughout. Reassess at every session.", standard: "2025-V(B): When abuse is identified, the mediator shall ask each party separately about safety and help identify safeguards.", refs: ["templates/safety-plan.md", "references/07-session-facilitation.md"] },
    },
  },
  {
    id: "mandatory-report",
    title: "Am I required to make a mandatory report?",
    category: "Child Safety",
    triggers: ["Child abuse allegation", "Child neglect concerns", "Child discloses harm", "Party describes child maltreatment"],
    decisionTree: [
      // First, because the answer is the same for everyone: call 911.
      { q: "Is a child in immediate danger right now?", yes: "action_report_immediately", no: 1 },
      { q: "Do you have reasonable cause to suspect child abuse or neglect, based on what you've observed or been told?", yes: 2, no: "action_document_monitor" },
      { q: "Are you a mandatory reporter in your jurisdiction (check your state law and professional license)?", yes: "action_report_required", no: "action_report_and_check" },
    ],
    actions: {
      action_report_and_check: { label: "Report, Then Check Your Duty", level: "recommended", text: "Call your state's child abuse hotline. Anyone may report a child they have reason to believe is being harmed, and some states require every adult to. The Childhelp hotline can help you find it. Do not tell a parent first if that could put the child at more risk. Then check three things: your state's reporting law, your professional license, and how your state's mediation confidentiality rule treats these reports. Many mediators are mandatory reporters, especially if also licensed as attorneys, therapists, or social workers.", calls: [CHILD_HOTLINE], standard: "2025-VI(B): The mediator shall explain and comply with the limits of confidentiality, including mandatory reporting.", refs: ["references/03-child-maltreatment.md", "jurisdictions/"] },
      action_document_monitor: { label: "Document and Monitor", level: "discretionary", text: "The information does not currently meet the threshold for a report, but document what you observed and continue to monitor. If additional indicators emerge, reassess. If you are not sure, call your state's child abuse hotline and ask. Consider whether the children's safety requires any process modifications.", calls: [CHILD_HOTLINE], standard: "2025-VI(D): The mediator should consider suspending or terminating when child maltreatment is alleged or concerns arise.", refs: ["references/03-child-maltreatment.md", "templates/session-notes.md"] },
      action_report_immediately: { label: "Call 911, Then Report", level: "required", text: "Call 911 now. Then call your state's child abuse hotline. The Childhelp hotline can help you find it. Do this whether or not you are a mandatory reporter. A child in immediate danger comes before the mediation session, confidentiality, and the parties' preferences. Stop the mediation. Do not tell a parent you are reporting if that could put the child at more risk. Ask the hotline how to handle it.", calls: [CALL_911, CHILD_HOTLINE], standard: "2025-XI(A): The mediator should suspend or terminate when a child's wellbeing is threatened. This tool treats that, and calling for help, as required.", refs: ["references/03-child-maltreatment.md", "references/13-suspension-termination.md"] },
      action_report_required: { label: "File a Report", level: "required", text: "You are required to report. Do it now: call your state's child abuse hotline. The Childhelp hotline can help you find it. You do not need to prove abuse — you need reasonable suspicion. Do not tell a parent first if that could put the child at more risk. Ask the hotline how to handle it. Consider suspending mediation pending investigation. Document the report in your confidential notes.", calls: [CHILD_HOTLINE], standard: "2025-VI(B): The mediator shall comply with mandatory reporting requirements.", refs: ["references/03-child-maltreatment.md", "templates/session-notes.md"] },
    },
  },
  {
    id: "conflict-discovered",
    title: "I discovered a conflict of interest mid-case. What do I do?",
    category: "Ethics",
    triggers: ["Prior relationship with party", "Financial interest", "Personal bias discovered", "Connection to attorney or judge"],
    decisionTree: [
      { q: "Is the conflict something that would prevent you from being impartial?", yes: "action_withdraw", no: 1 },
      { q: "Can you disclose the conflict fully and transparently to both parties?", yes: 2, no: "action_withdraw" },
      { q: "After full disclosure, do both parties provide informed, voluntary consent to continue?", yes: "action_continue_disclosed", no: "action_withdraw" },
    ],
    actions: {
      action_withdraw: { label: "Withdraw from the Case", level: "required", text: "You must withdraw. Your impartiality is compromised or cannot be adequately addressed through disclosure. Provide referrals to other mediators. Do not disclose confidential mediation information to the replacement mediator beyond what the parties authorize.", standard: "2025-VII(D): The mediator shall withdraw if impartiality is compromised, even if the parties agree to continue.", refs: ["references/04-impartiality-conflicts.md", "templates/conflict-of-interest-disclosure.md"] },
      action_continue_disclosed: { label: "Continue with Disclosure", level: "permitted", text: "You may continue after: (1) full written disclosure of the conflict; (2) both parties acknowledge the conflict in writing; (3) both parties voluntarily consent to proceed. Document the disclosure and consent. Monitor your own impartiality throughout. If doubts arise later, revisit the decision.", standard: "2025-VII(D): The mediator may proceed only if impartiality can be maintained and all parties sign an informed, written waiver.", refs: ["templates/conflict-of-interest-disclosure.md", "references/04-impartiality-conflicts.md"] },
    },
  },
  {
    id: "power-imbalance",
    title: "One party is dominating the process. How do I intervene?",
    category: "Process",
    triggers: ["One party talks over the other", "One party makes threats", "Economic power disparity", "One party has attorney, other doesn't", "Educational/literacy disparity"],
    decisionTree: [
      { q: "Is the imbalance caused by domestic abuse or coercive control?", yes: "action_dv_protocol", no: 1 },
      { q: "Can the imbalance be addressed through process modifications (caucus, ground rules, support person)?", yes: 2, no: "action_consider_termination" },
      { q: "After modifications, can the disadvantaged party participate meaningfully and make informed decisions?", yes: "action_continue_modified", no: "action_consider_termination" },
    ],
    actions: {
      action_dv_protocol: { label: "Activate DV Protocol", level: "required", text: "This is not a simple power imbalance — it's a safety issue. Switch to the DV screening and safety planning protocol. Do not attempt to 'balance' coercive control through facilitation techniques. Assess whether mediation is appropriate at all.", standard: "2025-V: The mediator shall screen for and address domestic abuse.", refs: ["references/02-domestic-abuse-screening.md", "app/risk-assessment.jsx"] },
      action_continue_modified: { label: "Continue with Modifications", level: "permitted", text: "Implement modifications: (1) Use caucus/separate sessions to equalize voice; (2) Set clear ground rules about interruption and respectful communication; (3) Suggest the disadvantaged party bring an attorney or support person; (4) Allow extra time for the disadvantaged party to consult with counsel; (5) Use reality-testing questions to ensure informed decision-making.", standard: "2025-IV: The mediator shall address barriers to meaningful participation.", refs: ["references/10-barriers-modifications.md", "references/07-session-facilitation.md"] },
      action_consider_termination: { label: "Consider Termination", level: "discretionary", text: "If modifications cannot ensure meaningful participation, the mediator should consider suspending or terminating. A party who cannot participate meaningfully cannot exercise self-determination. Provide referrals to legal aid, attorney representation, or court resources.", standard: "2025-IV(D), XI(A): The mediator should not continue when a party is unable to meaningfully participate.", refs: ["references/13-suspension-termination.md", "templates/termination-notice.md"] },
    },
  },
  {
    id: "one-attorney",
    title: "Only one party has an attorney. How do I handle the power disparity?",
    category: "Process",
    triggers: ["Unequal representation", "Self-represented litigant", "Attorney coaching party during session"],
    decisionTree: [
      { q: "Has the unrepresented party been informed of their right to obtain an attorney?", yes: 1, no: "action_inform_rights" },
      { q: "Does the unrepresented party understand the legal implications of the issues being mediated?", yes: 2, no: "action_pause_for_counsel" },
      { q: "Can you ensure the process remains balanced despite the representation disparity?", yes: "action_proceed_balanced", no: "action_pause_for_counsel" },
    ],
    actions: {
      action_inform_rights: { label: "Inform of Rights", level: "required", text: "Before proceeding, inform the unrepresented party: (1) They have the right to consult an attorney at any time; (2) The mediator cannot give legal advice to either party; (3) Any agreement should be reviewed by an attorney before signing; (4) Legal aid resources may be available. Document that this information was provided.", standard: "2025-II(C): The mediator should consider the power disparity when only one party has an attorney.", refs: ["references/07-session-facilitation.md", "references/10-barriers-modifications.md"] },
      action_pause_for_counsel: { label: "Pause for Legal Consultation", level: "recommended", text: "Pause the mediation and strongly recommend the unrepresented party consult with an attorney before continuing. Provide legal aid referrals. Do not proceed with substantive negotiations on complex issues (property division, support calculations) until the party has had the opportunity for legal consultation.", standard: "2025-II(A): The mediator should allow time to consult experts and support persons, including attorneys.", refs: ["references/12-agreement-drafting.md"] },
      action_proceed_balanced: { label: "Proceed with Safeguards", level: "permitted", text: "You may proceed with safeguards: (1) Ensure the attorney does not dominate or speak for their client inappropriately; (2) Direct questions to both parties equally; (3) Allow the unrepresented party extra time; (4) Recommend attorney review of any agreement; (5) Check understanding frequently; (6) Consider whether a legal information session would help.", standard: "2025-II(A): The mediator shall facilitate safe and accurate disclosure of information.", refs: ["references/07-session-facilitation.md"] },
    },
  },
  {
    id: "terminate-vs-suspend",
    title: "Should I suspend or terminate this mediation?",
    category: "Process",
    triggers: ["Impasse", "Bad faith", "Safety concern", "Party unable to participate", "Mediator compromised"],
    decisionTree: [
      { q: "Is there an immediate safety concern (threat, DV escalation, child at risk)?", yes: "action_terminate_safety", no: 1 },
      { q: "Is there a reasonable possibility that the obstacle is temporary and can be resolved?", yes: 2, no: "action_terminate", },
      { q: "Have both parties expressed willingness to return after the obstacle is addressed?", yes: "action_suspend", no: "action_terminate" },
    ],
    actions: {
      action_terminate_safety: { label: "Terminate — Safety", level: "required", text: "End the mediation now, in the safest way you can. In private, offer safety resources and referrals. If a child is at risk, also open \"Am I required to make a mandatory report?\" Ending is not a failure. Document the safety concern in your confidential notes, not in the termination notice.", steps: SAFE_ENDING, calls: [CALL_911, ABUSE_HOTLINE], standard: "2025-XI(A)-(B): The mediator should suspend or terminate when a participant's safety or a child's wellbeing is threatened, in a way that reduces the risk of harm. This tool treats that as required.", refs: ["templates/termination-notice.md", "references/13-suspension-termination.md"] },
      action_suspend: { label: "Suspend", level: "discretionary", text: "Suspend with a clear plan: (1) Identify what needs to happen before resuming (e.g., complete financial disclosure, consult attorney, attend therapy, cool-off period); (2) Set a target date for reassessment; (3) Document any interim agreements; (4) Remind parties that mediation remains available when they're ready.", standard: "2025-XI(A): The mediator should suspend or terminate in the circumstances the standard lists.", refs: ["templates/session-notes.md", "references/13-suspension-termination.md"] },
      action_terminate: { label: "Terminate", level: "discretionary", text: "Terminate the mediation. Provide a termination notice. Offer referrals to other mediators, legal aid, court self-help, and counseling. Remind parties of their right to pursue other resolution processes. Document the reason for termination in your confidential notes. Complete the post-mediation checklist.", standard: "2025-XI(A)-(B): The mediator should end mediation in the circumstances listed, in a way that reduces the risk of harm.", refs: ["templates/termination-notice.md", "templates/post-mediation-checklist.md"] },
    },
  },
];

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
/** "2026-12-28" as "December 28, 2026". */
function longDate(day) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

// Follows a dilemma's questions using the answers given so far. Returns the answered questions in
// order (path, each with its index i), the index of the question to ask next (-1 once the walk has ended) and the
// recommendation reached (null until there is one).
// An answer must lead to a later question or to a recommendation. If the data ever points an answer
// back to the same or an earlier question, the walk ends there with no recommendation; without that
// check it would loop forever and freeze the page. tests/decision-engine.test.js keeps the data valid.
export function walkDecision(dilemma, answerOf) {
  const path = [];
  let stepIdx = 0;
  while (stepIdx < dilemma.decisionTree.length) {
    const step = dilemma.decisionTree[stepIdx];
    const ans = answerOf(stepIdx);
    if (!ans) return { path, next: stepIdx, result: null };
    path.push({ i: stepIdx, q: step.q, ans });
    const target = ans === "yes" ? step.yes : step.no;
    if (typeof target === "string") return { path, next: -1, result: dilemma.actions[target] || null };
    if (!(target > stepIdx)) break;
    stepIdx = target;
  }
  return { path, next: -1, result: null };
}

export default function DecisionEngine() {
  const stored = loadFromStorage();
  const [activeDilemma, setActiveDilemma] = useState(null);
  const [answers, setAnswers] = useState(stored?.answers || {});
  const [notes, setNotes] = useState(stored?.notes || {});
  // Notes were once copied in here and never shown, so clearing a decision left them in the browser.
  const [history, setHistory] = useState(() => (stored?.history || []).map(({ date, dilemma, result, level }) => ({ date, dilemma, result, level })));
  // The day each decision was last worked on.
  const [savedOn, setSavedOn] = useState(stored?.savedOn || {});
  // Decisions that already had answers or notes when the tool opened, with their day ("" if it was not
  // kept). They may belong to another family, so the tool says so until the mediator chooses.
  const [earlier, setEarlier] = useState(() => Object.fromEntries(DILEMMAS
    .filter((d) => stored?.notes?.[d.id]?.trim() || Object.keys(stored?.answers || {}).some((k) => k.startsWith(`${d.id}-`)))
    .map((d) => [d.id, stored?.savedOn?.[d.id] || ""])));
  // What the last clearing removed, so it can be undone until something else changes.
  const [cleared, setCleared] = useState(null);
  const title = useRef(null);

  useEffect(() => { saveToStorage({ answers, notes, history, savedOn }); }, [answers, notes, history, savedOn]);

  const workedOn = (id) => { setSavedOn({ ...savedOn, [id]: localDay() }); setCleared(null); };
  const setAnswer = (dilemmaId, stepIdx, val) => {
    const key = `${dilemmaId}-${stepIdx}`;
    setAnswers({ ...answers, [key]: val });
    workedOn(dilemmaId);
  };
  const getAnswer = (dilemmaId, stepIdx) => answers[`${dilemmaId}-${stepIdx}`];
  const setNote = (id, val) => { setNotes({ ...notes, [id]: val }); workedOn(id); };

  /** Clears the answers and notes of these decisions, so nothing carries over to another family. */
  const clear = (ids) => {
    const without = (from, isTheirs) => Object.fromEntries(Object.entries(from).filter(([k]) => !ids.some((id) => isTheirs(k, id))));
    setCleared({ answers, notes, savedOn, earlier });
    setAnswers(without(answers, (k, id) => k.startsWith(`${id}-`)));
    [[notes, setNotes], [savedOn, setSavedOn], [earlier, setEarlier]].forEach(([from, set]) => set(without(from, (k, id) => k === id)));
    title.current?.focus();
  };
  const undoClear = () => {
    setAnswers(cleared.answers);
    setNotes(cleared.notes);
    setSavedOn(cleared.savedOn);
    setEarlier(cleared.earlier);
    setCleared(null);
    title.current?.focus();
  };
  const keep = (id) => { setEarlier(Object.fromEntries(Object.entries(earlier).filter(([k]) => k !== id))); title.current?.focus(); };

  const walk = (dilemma) => walkDecision(dilemma, (stepIdx) => getAnswer(dilemma.id, stepIdx));
  const getResult = (dilemma) => walk(dilemma).result;

  const saveToHistory = (dilemma, result) => {
    const entry = { date: localDay(), dilemma: dilemma.title, result: result.label, level: result.level };
    setHistory([entry, ...history.slice(0, 49)]);
  };

  const exportDecision = (dilemma, result) => {
    const lines = [
      "ETHICAL DECISION DOCUMENTATION", "=".repeat(50),
      `Date: ${new Date().toLocaleDateString()}`,
      `Dilemma: ${dilemma.title}`, `Category: ${dilemma.category}`,
      "", "DECISION PATH:",
    ];
    walk(dilemma).path.forEach(({ q, ans }) => {
      lines.push(`  Q: ${q}`);
      lines.push(`  A: ${ans.toUpperCase()}`);
    });
    lines.push("", "RECOMMENDATION:", `  ${result.label} (${result.level})`, `  ${result.text}`);
    if (result.steps) lines.push("", "HOW TO END SAFELY:", ...result.steps.map((step, i) => `  ${i + 1}. ${step}`));
    if (result.calls) lines.push("", "PHONE:", ...result.calls.map((c) => `  - ${c.label}${c.number ? `: ${c.number}` : ""}`));
    lines.push("", `  Standard: ${result.standard}`);
    lines.push("", "REFERENCES:");
    result.refs.forEach((r) => lines.push(`  - ${r}`));
    if (notes[dilemma.id]) lines.push("", "MEDIATOR NOTES:", `  ${notes[dilemma.id]}`);
    lines.push("", "CONFIDENTIAL — Mediator decision-support documentation.");
    downloadFile(lines.join("\n"), `decision-${dilemma.id}-${localDay()}.txt`);
  };

  const cardStyle = { padding: 16, marginBottom: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };
  const plainButton = { minHeight: 32, padding: "5px 14px", borderRadius: 6, border: "1px solid #1e40af", background: "#fff", color: "#1e40af", cursor: "pointer", fontSize: 13 };
  const infoBox = { padding: 12, marginBottom: 12, background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, fontSize: 13, color: "#1e3a8a", lineHeight: 1.5 };
  const clearedNote = cleared && (
    <div role="status" style={infoBox}>
      Answers and notes cleared.{" "}
      <button onClick={undoClear} style={plainButton}>Undo</button>
    </div>
  );
  const levelColor = { required: "#b91c1c", recommended: "#854d0e", permitted: "#166534", discretionary: "#1d4ed8" };

  // Dilemma detail view
  if (activeDilemma) {
    const dilemma = DILEMMAS.find((d) => d.id === activeDilemma);
    const { path, next, result } = walk(dilemma);
    // Only the questions this answer depends on. Showing the rest let a mediator answer one that the
    // tool then ignored, such as "Is a child in immediate danger right now?"
    const shown = next === -1 ? path.map((p) => p.i) : [...path.map((p) => p.i), next];
    const from = earlier[dilemma.id];

    return (
      <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
        <button onClick={() => setActiveDilemma(null)} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, marginBottom: 16 }}>Back</button>
        <h2 ref={title} tabIndex={-1} style={{ margin: "0 0 4px", fontSize: 18, color: "#1e293b" }}>{dilemma.title}</h2>
        <EducationalNotice />
        <div style={{ fontSize: 12, color: "#475569", marginBottom: 16 }}>Category: {dilemma.category} | Triggers: {dilemma.triggers.join(", ")}</div>

        {from !== undefined && (
          <div role="status" style={infoBox}>
            <strong>{from ? `These answers were saved on ${longDate(from)}.` : "These answers were saved earlier."}</strong> For a different family, start over, so that one family's answers and notes do not reach another's record.
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
              <button onClick={() => clear([dilemma.id])} style={plainButton}>Different family, start over</button>
              <button onClick={() => keep(dilemma.id)} style={plainButton}>Same family, keep them</button>
            </div>
          </div>
        )}
        {clearedNote}

        {/* Decision tree questions */}
        {shown.map((idx) => {
          const step = dilemma.decisionTree[idx];
          const ans = getAnswer(dilemma.id, idx);
          const isActive = idx === next;
          return (
            <div key={idx} style={{ ...cardStyle, borderLeft: `4px solid ${isActive ? "#2563eb" : "#94a3b8"}`, background: isActive ? "#fff" : "#f8fafc" }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b", marginBottom: 8 }}>{step.q}</div>
              <div style={{ display: "flex", gap: 8 }}>
                {/* One color for both answers. Yes is not good news to "Is a child in immediate danger?" */}
                {["yes", "no"].map((choice) => (
                  <button key={choice} onClick={() => setAnswer(dilemma.id, idx, choice)} aria-pressed={ans === choice} style={{
                    padding: "6px 20px", borderRadius: 6, fontSize: 13, cursor: "pointer",
                    border: ans === choice ? "2px solid #1d4ed8" : "1px solid #cbd5e1",
                    background: ans === choice ? "#dbeafe" : "#fff",
                    color: ans === choice ? "#1e40af" : "#475569", fontWeight: ans === choice ? 600 : 400,
                  }}>{choice === "yes" ? "Yes" : "No"}</button>
                ))}
              </div>
            </div>
          );
        })}

        {/* Result. The wrapper is always here so that a screen reader reads out a new result. */}
        <div aria-live="polite">
          {result && (
            <div style={{ padding: 20, background: "#fff", borderRadius: 8, border: `2px solid ${levelColor[result.level]}`, marginBottom: 16 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", marginBottom: 8 }}>
                <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: `${levelColor[result.level]}15`, color: levelColor[result.level], fontWeight: 600, textTransform: "uppercase" }}>{result.level}</span>
                <span style={{ fontSize: 18, fontWeight: 700, color: "#1e293b" }}>{result.label}</span>
              </div>
              {result.calls && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                  {result.calls.map((c) => (
                    <a key={c.tel} href={`tel:${c.tel}`} style={{ display: "inline-block", minHeight: 24, lineHeight: "24px", padding: "9px 14px", borderRadius: 6, background: c.tel === "911" ? "#b91c1c" : "#1e40af", color: "#fff", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>{c.label}{c.number && <>: <span style={{ whiteSpace: "nowrap" }}>{c.number}</span></>}</a>
                  ))}
                </div>
              )}
              <div style={{ fontSize: 14, color: "#334155", lineHeight: 1.6, marginBottom: 12 }}>{result.text}</div>
              {result.steps && (
                <>
                  <h3 id="safe-ending" style={{ margin: "0 0 4px", fontSize: 14, color: "#1e293b" }}>How to end safely</h3>
                  <ol aria-labelledby="safe-ending" style={{ margin: "0 0 12px", paddingLeft: 20, fontSize: 14, color: "#334155", lineHeight: 1.6 }}>
                    {result.steps.map((step) => <li key={step} style={{ marginBottom: 4 }}>{step}</li>)}
                  </ol>
                </>
              )}
              <div style={{ fontSize: 12, color: "#2563eb", fontStyle: "italic", marginBottom: 8 }}>{result.standard}</div>
              <div style={{ fontSize: 12, color: "#475569" }}>
                <strong>References:</strong>{" "}
                {result.refs.map((r, i) => {
                  const tool = /^app\/([\w-]+)\.jsx$/.exec(r)?.[1];
                  return (
                    <span key={r}>
                      {i > 0 && ", "}
                      {tool ? <a href={`#${tool}`} style={{ color: "#1d4ed8" }}>{tool.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} tool</a> : r}
                    </span>
                  );
                })}
              </div>
              <button onClick={() => { exportDecision(dilemma, result); saveToHistory(dilemma, result); }} style={{ marginTop: 14, padding: "8px 16px", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 13 }}>Save & Download</button>
            </div>
          )}
        </div>

        {/* Notes */}
        <div style={{ marginBottom: 12 }}>
          <label htmlFor={`note-${dilemma.id}`} style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#475569", marginBottom: 4 }}>Your Notes (confidential)</label>
          <textarea id={`note-${dilemma.id}`} value={notes[dilemma.id] || ""} onChange={(e) => setNote(dilemma.id, e.target.value)} placeholder="Document your reasoning and case-specific considerations..." style={{ width: "100%", padding: 10, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, resize: "vertical", minHeight: 60, fontFamily: "inherit", boxSizing: "border-box" }} />
        </div>

        <button onClick={() => clear([dilemma.id])} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }}>Clear answers and notes</button>
      </div>
    );
  }

  // Dilemma list
  const categories = [...new Set(DILEMMAS.map((d) => d.category))];
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 ref={title} tabIndex={-1} style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Ethical Decision Engine</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Standards-based decision trees for common ethical dilemmas. Answer questions, get a recommendation with citations.</p>

      {(Object.keys(answers).length > 0 || Object.values(notes).some((n) => n.trim())) && (
        <div role="status" style={infoBox}>
          <strong>{Object.keys(earlier).length > 0 ? "Answers or notes from an earlier visit are saved here." : "This tool holds one case at a time."}</strong> For a different family, clear the answers and notes first.
          <div style={{ marginTop: 8 }}>
            <button onClick={() => clear(DILEMMAS.map((d) => d.id))} style={plainButton}>Start a new case</button>
          </div>
        </div>
      )}
      {clearedNote}

      {categories.map((cat) => (
        <div key={cat} style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 14, color: "#475569", marginBottom: 8, textTransform: "uppercase", letterSpacing: 1 }}>{cat}</h3>
          {DILEMMAS.filter((d) => d.category === cat).map((d) => {
            const result = getResult(d);
            const from = earlier[d.id];
            return (
              <button key={d.id} onClick={() => setActiveDilemma(d.id)} style={{
                display: "block", width: "100%", textAlign: "left", padding: "12px 16px", marginBottom: 6,
                background: result ? "#f8fafc" : "#fff", borderRadius: 8, border: "1px solid #e2e8f0", cursor: "pointer",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b" }}>{d.title}</div>
                  {result && <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: `${levelColor[result.level]}15`, color: levelColor[result.level], fontWeight: 600 }}>{from === undefined ? "" : from ? `Saved ${longDate(from)}: ` : "Saved earlier: "}{result.label}</span>}
                </div>
                <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>{d.triggers.join(" · ")}</div>
              </button>
            );
          })}
        </div>
      ))}

      {history.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <h3 style={{ fontSize: 14, color: "#475569", marginBottom: 8, textTransform: "uppercase", letterSpacing: 1 }}>Decision History</h3>
          {history.slice(0, 10).map((h, i) => (
            <div key={i} style={{ fontSize: 12, color: "#475569", padding: "4px 0", borderBottom: "1px solid #f1f5f9" }}>
              {h.date} — {h.dilemma} — <span style={{ fontWeight: 600, color: levelColor[h.level] }}>{h.result}</span>
            </div>
          ))}
        </div>
      )}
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
