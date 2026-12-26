import { useState, useEffect, useId } from "react";

const STORAGE_KEY = "mediation-intake-workflow";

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

// notNeeded: the reason a substep may not apply. Without one, a mediator with no conflict had to check
// "Obtain written waiver" to finish. Abuse screening never has one.
// needs: steps that must be done first.
const STEPS = [
  {
    id: "conflict-check",
    title: "1. Conflict Check",
    reference: "references/04-impartiality-conflicts.md",
    template: "conflict-of-interest-disclosure.md",
    optional: false,
    substeps: [
      { id: "run-check", label: "Run conflict check against current/past cases" },
      { id: "document-conflicts", label: "Document any actual or potential conflicts", notNeeded: "no conflict found" },
      { id: "obtain-waiver", label: "Obtain written waiver if proceeding with disclosed conflict", notNeeded: "no conflict to waive" },
    ],
  },
  {
    id: "pre-med-party-a",
    title: "2. Individual Pre-Mediation Session \u2014 Party A",
    reference: "references/01-intake-screening.md",
    template: "intake-questionnaire.md, domestic-abuse-screening-checklist.md",
    optional: false,
    substeps: [
      { id: "intake-questionnaire-a", label: "Complete intake questionnaire" },
      { id: "dv-screening-a", label: "Conduct domestic abuse screening" },
      { id: "child-maltreatment-a", label: "Conduct child maltreatment screening", notNeeded: "no children involved" },
      { id: "barriers-a", label: "Assess barriers to participation" },
    ],
  },
  {
    id: "pre-med-party-b",
    title: "3. Individual Pre-Mediation Session \u2014 Party B",
    reference: "references/01-intake-screening.md",
    template: "intake-questionnaire.md, domestic-abuse-screening-checklist.md",
    optional: false,
    substeps: [
      { id: "intake-questionnaire-b", label: "Complete intake questionnaire" },
      { id: "dv-screening-b", label: "Conduct domestic abuse screening" },
      { id: "child-maltreatment-b", label: "Conduct child maltreatment screening", notNeeded: "no children involved" },
      { id: "barriers-b", label: "Assess barriers to participation" },
    ],
  },
  {
    id: "safety-assessment",
    title: "4. Safety Assessment",
    reference: "references/02-domestic-abuse-screening.md",
    template: "safety-plan.md",
    optional: false,
    needs: ["pre-med-party-a", "pre-med-party-b"],
    substeps: [
      { id: "review-screenings", label: "Review both screening results" },
      { id: "determine-appropriate", label: "Decide that mediation is appropriate (if it is not, do not go on)" },
      { id: "safety-plan", label: "If DV indicators: create safety plan", notNeeded: "no signs of abuse in either screening" },
      { id: "session-format", label: "Decide session format (joint, shuttle, caucus-only)" },
    ],
  },
  {
    id: "fee-disclosure",
    title: "5. Fee Disclosure",
    reference: "references/14-fees.md",
    template: "fee-disclosure.md",
    optional: false,
    substeps: [
      { id: "provide-fee-info", label: "Provide fee information to both parties" },
      { id: "sliding-scale", label: "Discuss sliding scale if applicable", notNeeded: "no sliding scale offered" },
      { id: "fee-acknowledge", label: "Both parties acknowledge fee structure" },
    ],
  },
  {
    id: "technology-consent",
    title: "6. Technology Consent (if using ODR)",
    reference: "references/06-technology-odr.md",
    template: "technology-consent.md",
    optional: true,
    substeps: [
      { id: "assess-tech", label: "Assess technology capabilities" },
      { id: "explain-platform", label: "Explain platform, security, and consent requirements" },
      { id: "obtain-tech-consent", label: "Obtain signed consent" },
    ],
  },
  {
    id: "agreement-to-mediate",
    title: "7. Agreement to Mediate",
    reference: "references/05-agreement-to-mediate.md",
    template: "agreement-to-mediate.md",
    optional: false,
    needs: ["pre-med-party-a", "pre-med-party-b", "safety-assessment"],
    why: "Screen each person before you ask for consent to mediate (Standard V(A)).",
    substeps: [
      { id: "review-terms", label: "Review agreement terms with both parties" },
      { id: "explain-confidentiality", label: "Explain confidentiality and exceptions" },
      { id: "explain-rights", label: "Explain self-determination and withdrawal rights" },
      { id: "both-sign", label: "Both parties sign" },
    ],
  },
  {
    id: "case-ready",
    title: "8. Case Ready",
    reference: null,
    template: null,
    optional: false,
    needs: ["conflict-check", "pre-med-party-a", "pre-med-party-b", "safety-assessment", "fee-disclosure", "technology-consent", "agreement-to-mediate"],
    substeps: [
      { id: "prerequisites-done", label: "Steps 1 to 7 are complete (checked for you)", automatic: true },
      { id: "schedule-session", label: "Schedule first mediation session" },
      { id: "prepare-agenda", label: "Prepare session agenda" },
    ],
  },
];

function buildInitialState() {
  const steps = {};
  STEPS.forEach((step) => {
    const checked = {};
    step.substeps.forEach((s) => { checked[s.id] = false; });
    steps[step.id] = { checked, notNeeded: {}, completed: false, skipped: false, notes: "" };
  });
  return steps;
}

export default function IntakeWorkflow() {
  // For ids that tie each step's header to its content, and each label to its field.
  const fieldId = useId();
  const stored = loadFromStorage();
  const [steps, setSteps] = useState(stored?.steps || buildInitialState());
  const [expandedStep, setExpandedStep] = useState(null);

  useEffect(() => { saveToStorage({ steps }); }, [steps]);

  const updateStep = (stepId, updates) => {
    setSteps((prev) => ({ ...prev, [stepId]: { ...prev[stepId], ...updates } }));
  };

  const toggleSubstep = (stepId, substepId) => {
    setSteps((prev) => {
      const step = prev[stepId];
      const checked = { ...step.checked, [substepId]: !step.checked[substepId] };
      return { ...prev, [stepId]: { ...step, checked, notNeeded: { ...step.notNeeded, [substepId]: false } } };
    });
  };

  const toggleNotNeeded = (stepId, substepId) => {
    setSteps((prev) => {
      const step = prev[stepId];
      const notNeeded = { ...step.notNeeded, [substepId]: !step.notNeeded?.[substepId] };
      return { ...prev, [stepId]: { ...step, notNeeded, checked: { ...step.checked, [substepId]: false } } };
    });
  };

  const markComplete = (stepId) => {
    updateStep(stepId, { completed: true });
  };

  const markIncomplete = (stepId) => {
    updateStep(stepId, { completed: false });
  };

  const skipStep = (stepId) => {
    updateStep(stepId, { skipped: true, completed: false });
  };

  const unskipStep = (stepId) => {
    updateStep(stepId, { skipped: false });
  };

  const setNotes = (stepId, notes) => {
    updateStep(stepId, { notes });
  };

  const clearAll = () => {
    setSteps(buildInitialState());
    setExpandedStep(null);
  };

  // A step counts as complete only while the steps it needs are too, so reopening the screening also takes
  // back "Case Ready".
  const unmet = (step) => STEPS.filter((s) => step.needs?.includes(s.id) && !steps[s.id].skipped && !isComplete(s));
  const isComplete = (step) => steps[step.id].completed && unmet(step).length === 0;
  const isChecked = (step, sub) => (sub.automatic ? unmet(step).length === 0 : steps[step.id].checked[sub.id]);
  const isAnswered = (step, sub) => isChecked(step, sub) || Boolean(steps[step.id].notNeeded?.[sub.id]);

  // Compute progress
  const activeSteps = STEPS.filter((s) => !steps[s.id].skipped);
  const completedCount = activeSteps.filter(isComplete).length;
  const totalActive = activeSteps.length;
  const progressPct = totalActive > 0 ? Math.round((completedCount / totalActive) * 100) : 0;

  const totalSubsteps = activeSteps.reduce((sum, s) => sum + s.substeps.length, 0);
  const checkedSubsteps = activeSteps.reduce((sum, s) => {
    return sum + s.substeps.filter((sub) => isAnswered(s, sub)).length;
  }, 0);

  const getStepStatus = (step) => {
    const state = steps[step.id];
    if (state.skipped) return "skipped";
    if (isComplete(step)) return "completed";
    const anyChecked = step.substeps.some((s) => isAnswered(step, s) && !s.automatic);
    if (anyChecked) return "in-progress";
    return "not-started";
  };

  const statusColors = {
    completed: { bg: "#f0fdf4", border: "#bbf7d0", dot: "#16a34a", text: "#166534" },
    "in-progress": { bg: "#eff6ff", border: "#bfdbfe", dot: "#2563eb", text: "#1e40af" },
    "not-started": { bg: "#f8fafc", border: "#e2e8f0", dot: "#94a3b8", text: "#475569" },
    skipped: { bg: "#f8fafc", border: "#e2e8f0", dot: "#cbd5e1", text: "#475569" },
  };

  const canComplete = (step) => unmet(step).length === 0 && step.substeps.every((s) => isAnswered(step, s));

  const exportChecklist = () => {
    const lines = [
      "MEDIATION INTAKE WORKFLOW CHECKLIST",
      "=".repeat(50),
      `Date: ${new Date().toLocaleDateString()}`,
      `Overall Progress: ${completedCount}/${totalActive} steps completed (${progressPct}%)`,
      `Substeps: ${checkedSubsteps}/${totalSubsteps} checked`,
      "",
    ];

    STEPS.forEach((step) => {
      const state = steps[step.id];
      const status = getStepStatus(step);
      const statusLabel = status === "completed" ? "[COMPLETED]"
        : status === "skipped" ? "[SKIPPED]"
        : status === "in-progress" ? "[IN PROGRESS]"
        : "[NOT STARTED]";

      lines.push(`${step.title} ${statusLabel}`);
      if (step.reference) lines.push(`  Reference: ${step.reference}`);
      if (step.template) lines.push(`  Template(s): ${step.template}`);

      if (status !== "skipped") {
        step.substeps.forEach((sub) => {
          if (state.notNeeded?.[sub.id]) lines.push(`  [not needed] ${sub.label} (${sub.notNeeded})`);
          else lines.push(`  ${isChecked(step, sub) ? "[x]" : "[ ]"} ${sub.label}`);
        });
      }

      if (state.notes.trim()) {
        lines.push(`  Notes: ${state.notes.trim()}`);
      }
      lines.push("");
    });

    lines.push("Generated by Mediation Intake Workflow Tool");
    downloadFile(lines.join("\n"), `intake-checklist-${localDay()}.txt`);
  };

  const btnBase = { padding: "5px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" };
  const btnPrimary = { ...btnBase, border: "none", background: "#2563eb", color: "#fff" };
  const btnSuccess = { ...btnBase, border: "none", background: "#15803d", color: "#fff" };
  const labelStyle = { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Intake Workflow</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>
        Guide mediators through the complete intake process in the correct order, tracking which steps are complete.
      </p>

      {/* Progress bar */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: "#1e293b" }}>
            Overall Progress: {completedCount}/{totalActive} steps
          </span>
          <span style={{ fontSize: 12, color: "#475569" }}>
            {checkedSubsteps}/{totalSubsteps} substeps checked
          </span>
        </div>
        <div style={{ height: 10, background: "#e2e8f0", borderRadius: 5, overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              width: `${progressPct}%`,
              background: progressPct === 100 ? "#16a34a" : "#2563eb",
              borderRadius: 5,
              transition: "width 0.3s ease",
            }}
          />
        </div>
        <div style={{ fontSize: 12, color: progressPct === 100 ? "#166534" : "#475569", marginTop: 2, textAlign: "right" }}>
          {progressPct}%
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(110px, 22%), 1fr))", gap: 8, marginBottom: 16 }}>
        <div style={{ textAlign: "center", padding: 10, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#166534" }}>{completedCount}</div>
          <div style={{ fontSize: 11, color: "#166534" }}>Completed</div>
        </div>
        <div style={{ textAlign: "center", padding: 10, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#2563eb" }}>
            {STEPS.filter((s) => getStepStatus(s) === "in-progress").length}
          </div>
          <div style={{ fontSize: 11, color: "#1e40af" }}>In Progress</div>
        </div>
        <div style={{ textAlign: "center", padding: 10, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#475569" }}>
            {STEPS.filter((s) => getStepStatus(s) === "not-started").length}
          </div>
          <div style={{ fontSize: 11, color: "#475569" }}>Not Started</div>
        </div>
        <div style={{ textAlign: "center", padding: 10, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#475569" }}>
            {STEPS.filter((s) => steps[s.id].skipped).length}
          </div>
          <div style={{ fontSize: 11, color: "#475569" }}>Skipped</div>
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 6, marginBottom: 12 }}>
        <button onClick={exportChecklist} style={btnBase}>Export Checklist</button>
        <EraseButton label="Clear All" what="every check mark and note for this case" onErase={clearAll} style={btnBase} />
      </div>

      {/* Steps */}
      {STEPS.map((step) => {
        const status = getStepStatus(step);
        const colors = statusColors[status];
        const state = steps[step.id];
        const isExpanded = expandedStep === step.id;
        const done = status === "completed";
        const first = unmet(step);

        return (
          <div
            key={step.id}
            style={{
              marginBottom: 8,
              borderRadius: 8,
              border: `1px solid ${colors.border}`,
              background: colors.bg,
              overflow: "hidden",
            }}
          >
            {/* Step header. A real button: it opens with the keyboard and says whether it is open. */}
            <button
              type="button"
              onClick={() => setExpandedStep(isExpanded ? null : step.id)}
              aria-expanded={isExpanded}
              aria-controls={`${fieldId}-step-${step.id}`}
              style={{
                width: "100%",
                padding: "12px 14px",
                border: "none",
                background: "transparent",
                font: "inherit",
                color: "inherit",
                textAlign: "left",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 10,
                // The card clips what is outside it, so the focus ring is drawn inside the button.
                outlineOffset: -3,
              }}
            >
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  background: colors.dot,
                  flexShrink: 0,
                }}
              />
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: colors.text, textDecoration: status === "skipped" ? "line-through" : "none" }}>
                  {step.title}
                  {step.optional && <span style={{ fontSize: 11, fontWeight: 400, color: "#475569", marginLeft: 6 }}>(optional)</span>}
                </span>
                <span style={{ display: "block", fontSize: 11, color: "#475569", marginTop: 1 }}>
                  {status === "completed" && "Complete"}
                  {status === "in-progress" && `${step.substeps.filter((s) => isAnswered(step, s)).length}/${step.substeps.length} substeps`}
                  {status === "not-started" && `${step.substeps.length} substeps`}
                  {status === "skipped" && "Skipped"}
                </span>
              </span>
              <span aria-hidden="true" style={{ fontSize: 14, color: "#475569", flexShrink: 0 }}>{isExpanded ? "\u25B2" : "\u25BC"}</span>
            </button>

            {/* Expanded content */}
            {isExpanded && (
              <div id={`${fieldId}-step-${step.id}`} style={{ padding: "0 14px 14px", borderTop: `1px solid ${colors.border}` }}>
                {/* Reference and template info */}
                <div style={{ fontSize: 11, color: "#475569", marginTop: 10, marginBottom: 10 }}>
                  {step.reference && <div>Reference: <span style={{ color: "#2563eb" }}>{step.reference}</span></div>}
                  {step.template && <div>Template: <span style={{ color: "#2563eb" }}>{step.template}</span></div>}
                </div>

                {first.length > 0 && (
                  <div style={{ padding: 10, marginBottom: 8, background: "#fef3c7", borderRadius: 8, fontSize: 13, color: "#92400e", lineHeight: 1.5 }}>
                    {step.why && <div>{step.why}</div>}
                    <strong>Finish these first:</strong> {first.map((s) => s.title).join("; ")}.
                  </div>
                )}

                {/* Substeps */}
                {!state.skipped && step.substeps.map((sub) => {
                  const checked = isChecked(step, sub);
                  return (
                    <div key={sub.id}>
                      <label style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", cursor: done || sub.automatic ? "default" : "pointer", fontSize: 13, color: checked ? "#166534" : "#1e293b" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSubstep(step.id, sub.id)}
                          disabled={done || sub.automatic}
                          style={{ accentColor: "#16a34a", width: 16, height: 16, flexShrink: 0 }}
                        />
                        <span style={{ textDecoration: checked ? "line-through" : "none" }}>{sub.label}</span>
                      </label>
                      {sub.notNeeded && (
                        <label style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 24, padding: "2px 0 6px 24px", cursor: done ? "default" : "pointer", fontSize: 12, color: "#475569" }}>
                          <input
                            type="checkbox"
                            checked={Boolean(state.notNeeded?.[sub.id])}
                            onChange={() => toggleNotNeeded(step.id, sub.id)}
                            disabled={done}
                            style={{ accentColor: "#475569", width: 14, height: 14, flexShrink: 0 }}
                          />
                          <span>Not needed: {sub.notNeeded}</span>
                        </label>
                      )}
                    </div>
                  );
                })}

                {/* Notes */}
                {!state.skipped && (
                  <div style={{ marginTop: 10 }}>
                    <label htmlFor={`${fieldId}-notes-${step.id}`} style={labelStyle}>Case Notes</label>
                    <textarea
                      id={`${fieldId}-notes-${step.id}`}
                      value={state.notes}
                      onChange={(e) => setNotes(step.id, e.target.value)}
                      placeholder="Add notes for this step..."
                      rows={2}
                      style={{
                        width: "100%",
                        padding: 8,
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        fontFamily: "system-ui, sans-serif",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                )}

                {/* Action buttons */}
                <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                  {!done && !state.skipped && (
                    <button
                      onClick={() => markComplete(step.id)}
                      disabled={!canComplete(step)}
                      style={{
                        ...btnSuccess,
                        opacity: canComplete(step) ? 1 : 0.5,
                        cursor: canComplete(step) ? "pointer" : "default",
                      }}
                    >
                      Mark Step Complete
                    </button>
                  )}
                  {done && (
                    <button onClick={() => markIncomplete(step.id)} style={btnBase}>
                      Reopen Step
                    </button>
                  )}
                  {step.optional && !state.skipped && !done && (
                    <button onClick={() => skipStep(step.id)} style={btnBase}>
                      Skip (In-Person)
                    </button>
                  )}
                  {state.skipped && (
                    <button onClick={() => unskipStep(step.id)} style={btnBase}>
                      Unskip Step
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {progressPct === 100 && (
        <div style={{ padding: 12, marginTop: 8, background: "#f0fdf4", borderRadius: 8, borderLeft: "4px solid #16a34a" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#166534" }}>Intake Complete</div>
          <div style={{ fontSize: 12, color: "#166534", marginTop: 2 }}>
            Every step is marked complete. Keep watching for abuse and safety concerns in every session.
          </div>
        </div>
      )}

      <div style={{ marginTop: 16, padding: 10, background: "#fef3c7", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
        This workflow tool supports the intake process as described in the 2025 AFCC/ABA Model Standards.
        Always exercise independent professional judgment. Screening results and safety assessments
        may require deviation from the standard workflow.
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
