import { useState, useEffect } from "react";

const STORAGE_KEY = "mediation-party-welcome";

const PATHS = [
  {
    id: "first-time",
    label: "I'm new to mediation",
    desc: "Learn what to expect and get ready for your first session",
    steps: [
      { label: "Learn what mediation is", tool: "mediation-prep", step: "Open What to Expect. It explains the process, your rights, and what a typical session looks like." },
      { label: "Identify your issues", tool: "mediation-prep", step: "Open Your Issues. Choose what you need to settle, such as custody, support or property." },
      { label: "Set your priorities", tool: "mediation-prep", step: "Open Priorities. For each issue, mark what is a must-have and where you can bend." },
      { label: "Think about your children", tool: "mediation-prep", step: "Open Children's Needs. Think about their needs, their routines and what matters to them." },
      { label: "Organize your finances", tool: "financial-disclosure", step: "Complete the Financial Disclosure worksheet — income, expenses, assets, and debts." },
      { label: "Gather your documents", tool: "mediation-prep", step: "Open Documents. It lists what to bring, based on your issues." },
      { label: "Estimate the cost", tool: "cost-estimator", step: "See what mediation might cost based on your issues and complexity." },
      { label: "Write your questions", tool: "mediation-prep", step: "Open Your Questions. Write down anything you want to ask your mediator." },
    ],
  },
  {
    id: "custody",
    label: "We need a parenting plan",
    desc: "Explore custody schedules and prepare for parenting discussions",
    steps: [
      { label: "See what schedules look like", tool: "schedule-visualizer", step: "Visualize different custody patterns (alternating weeks, 2-2-3, etc.) on a real calendar." },
      { label: "Think about what a schedule must fit", page: "children", pageName: "step 3: Get ready", step: "Each child's age, school, health and routine, how far apart the homes are, and holidays." },
      { label: "Think about your children's needs", tool: "mediation-prep", step: "Reflect on school, activities, medical needs, routines, and relationships." },
      { label: "Organize your finances", tool: "financial-disclosure", step: "Child support is based on both parents' incomes — have your numbers ready." },
      { label: "Estimate the cost", tool: "cost-estimator", step: "Parenting plans typically take 2-4 sessions. See your estimated cost." },
    ],
  },
  {
    id: "financial",
    label: "We need to divide finances",
    desc: "Organize property, debts, support, and financial disclosure",
    steps: [
      { label: "Organize your full financial picture", tool: "financial-disclosure", step: "Complete the worksheet: income, monthly expenses, assets (property, retirement, investments), and debts." },
      { label: "Learn the money words", page: "words", pageName: "Words to know", step: "Short meanings for words such as QDRO, equitable distribution and alimony." },
      { label: "Gather your documents", tool: "mediation-prep", step: "Tax returns, pay stubs, bank statements, retirement statements, property docs, debt statements." },
      { label: "Estimate the cost", tool: "cost-estimator", step: "Complex financial cases take more sessions. Get your estimate." },
    ],
  },
  {
    id: "post-mediation",
    label: "We already have an agreement",
    desc: "Track compliance and understand your agreement terms",
    steps: [
      { label: "Understand your agreement", page: "words", pageName: "Words to know", step: "Short meanings for words you may see in an agreement." },
      { label: "Track compliance", tool: "compliance-tracker", step: "Add your agreement terms and track whether they're being followed." },
      { label: "Review your schedule", tool: "schedule-visualizer", step: "See your custody schedule on a calendar to verify it matches what you agreed to." },
    ],
  },
];

function loadFromStorage() {
  try { const d = localStorage.getItem(STORAGE_KEY); return d ? JSON.parse(d) : null; } catch { return null; }
}
function saveToStorage(s) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); reportSave(true); } catch { reportSave(false); }
}

/** "mediation-prep" -> "Mediation Prep", the name in the menu. */
const toolName = (id) => id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function PartyWelcome() {
  const stored = loadFromStorage();
  const [activePath, setActivePath] = useState(stored?.activePath || null);
  const [completed, setCompleted] = useState(new Set(stored?.completed || []));

  useEffect(() => { saveToStorage({ activePath, completed: [...completed] }); }, [activePath, completed]);

  const toggleComplete = (pathId, stepIdx) => {
    const key = `${pathId}-${stepIdx}`;
    const next = new Set(completed);
    next.has(key) ? next.delete(key) : next.add(key);
    setCompleted(next);
  };

  const resetPath = () => { setActivePath(null); setCompleted(new Set()); };

  const cardStyle = { padding: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };

  // Path detail view
  if (activePath) {
    const path = PATHS.find((p) => p.id === activePath);
    const stepsComplete = path.steps.filter((_, i) => completed.has(`${path.id}-${i}`)).length;
    const progress = Math.round((stepsComplete / path.steps.length) * 100);

    return (
      <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
        <button onClick={() => setActivePath(null)} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, marginBottom: 16 }}>Back</button>

        <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>{path.label}</h2>
        <EducationalNotice />
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>{path.desc}</p>

        {/* Progress */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#475569", marginBottom: 4 }}>
            <span>{stepsComplete} of {path.steps.length} done</span>
            <span>{progress}%</span>
          </div>
          <div style={{ height: 8, background: "#e2e8f0", borderRadius: 4, overflow: "hidden" }} role="progressbar" aria-label="Preparation progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ height: "100%", width: `${progress}%`, background: progress === 100 ? "#16a34a" : "#2563eb", borderRadius: 4, transition: "width 0.3s" }} />
          </div>
        </div>

        {progress === 100 && (
          <div style={{ padding: 16, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0", marginBottom: 16, textAlign: "center" }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#166534", marginBottom: 4 }}>You're prepared!</div>
            <div style={{ fontSize: 13, color: "#166534" }}>You've done everything on this list. Bring your downloaded documents to your mediation session.</div>
          </div>
        )}

        {/* Steps */}
        {path.steps.map((step, i) => {
          const key = `${path.id}-${i}`;
          const done = completed.has(key);
          return (
            <div key={i} style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: "1px solid #f1f5f9", alignItems: "flex-start" }}>
              <div style={{ display: "flex", alignItems: "center", flexShrink: 0, paddingTop: 2 }}>
                <input type="checkbox" checked={done} onChange={() => toggleComplete(path.id, i)} style={{ width: 24, height: 24, accentColor: "#16a34a", cursor: "pointer" }} aria-label={`Mark "${step.label}" as complete`} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: done ? "#166534" : "#1e293b", textDecoration: done ? "line-through" : "none" }}>
                  {i + 1}. {step.label}
                </div>
                <div style={{ fontSize: 13, color: "#475569", marginTop: 2 }}>{step.step}</div>
                {/* Opens a tool or a page of the site. src/main.jsx follows these links without adding to the browser's history. */}
                {(step.tool || step.page) && (
                  <a href={`#${step.tool ?? step.page}`} style={{ display: "inline-block", minHeight: 24, lineHeight: "24px", marginTop: 4, fontSize: 13, color: "#1d4ed8" }}>
                    Open {step.pageName ?? toolName(step.tool)}
                  </a>
                )}
              </div>
            </div>
          );
        })}

        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          <EraseButton label="Start Over" what="your check marks on every checklist" onErase={resetPath} style={{ padding: "8px 16px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, color: "#475569" }} />
        </div>

        <div style={{ marginTop: 16, padding: 10, background: "#eff6ff", borderRadius: 8, fontSize: 12, color: "#1e40af" }}>
          Press a link to open that tool. To return here, press <strong>Back to Party Welcome</strong> at the top of the page. Your check marks stay saved on this device.
        </div>
      </div>
    );
  }

  // Welcome screen
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <div style={{ textAlign: "center", padding: "24px 16px", marginBottom: 20, background: "linear-gradient(135deg, #1e3a5f 0%, #0f766e 100%)", borderRadius: 12, color: "#fff" }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 700 }}>Welcome to Mediation</h2>
        <EducationalNotice />
        <p style={{ margin: 0, fontSize: 14 }}>Free tools to help you prepare, save time, and save money. What brings you here?</p>
      </div>

      <div style={{ display: "grid", gap: 12 }}>
        {PATHS.map((path) => (
          <button key={path.id} onClick={() => setActivePath(path.id)} style={{
            display: "block", width: "100%", textAlign: "left", padding: "16px 20px",
            background: "#fff", borderRadius: 8, border: "1px solid #e2e8f0", cursor: "pointer",
          }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: "#1e293b", marginBottom: 4 }}>{path.label}</div>
            <div style={{ fontSize: 13, color: "#475569" }}>{path.desc}</div>
            <div style={{ fontSize: 12, color: "#2563eb", marginTop: 6 }}>{path.steps.length} things to do</div>
          </button>
        ))}
      </div>

      <div style={{ marginTop: 20, padding: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>
        <h3 style={{ margin: "0 0 8px", fontSize: 15, color: "#0f172a" }}>What is mediation?</h3>
        <p style={{ margin: 0, fontSize: 13, color: "#475569", lineHeight: 1.6 }}>
          Mediation is a <strong>voluntary</strong> process where a neutral mediator helps you and the other party communicate and reach your own agreements. The mediator doesn't take sides, doesn't give legal advice, and doesn't make decisions for you. You can always say no to any proposal. If a court ordered your mediation, ask if there is a rule about when you can end it. <strong>If you feel unsafe, do not wait.</strong> Tell the mediator in private. If you are in danger, leave and call 911.
        </p>
      </div>

      <div style={{ marginTop: 12, padding: 12, background: "#eff6ff", borderRadius: 8, fontSize: 13, color: "#1e40af" }}>
        <strong>Why prepare?</strong> Parties who arrive prepared with organized finances, clear priorities, and relevant documents typically need fewer sessions — saving hundreds or thousands of dollars.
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
