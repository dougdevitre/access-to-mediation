import { useState, useEffect, useMemo } from "react";

const STORAGE_KEY = "mediation-training-sim";

const CATEGORIES = [
  { id: "Safety", color: "#b91c1c", bg: "#fef2f2", border: "#fecaca" },
  { id: "Ethics", color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" },
  { id: "Process", color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
  { id: "Children", color: "#0f766e", bg: "#f0fdfa", border: "#99f6e4" },
  { id: "Financial", color: "#854d0e", bg: "#fefce8", border: "#fef08a" },
];

// The four answers to a question are about the same length, and the correct one moves around. It was once the
// longest answer every time. No answer earns credit if the explanation says not to do it.
export const SCENARIOS = [
  {
    id: 1, category: "Safety",
    situation: "During a joint mediation session, one party discloses that the other party has been physically abusive. The accused party becomes visibly agitated.",
    options: [
      { text: "Ask the party who spoke up to say more about what happened, so you can judge how serious it is and what to do next.", grade: "incorrect" },
      { text: "Acknowledge what was said, call a break so that both parties can calm down, and then go on with the joint session.", grade: "incorrect" },
      { text: "Remind both parties that mediation is voluntary, and ask each of them whether they feel able to keep going today.", grade: "incorrect" },
      { text: "Stop the joint session, meet with each party alone to screen for safety, and only then decide whether to go on.", grade: "correct" },
    ],
    explanation: "Standard 2025-V(A) requires separate, confidential screening and monitoring throughout mediation. V(B) requires asking each party separately whether they are safe and can decide freely. Stopping the joint session and meeting separately lets you do that before deciding whether to continue.",
    whatNotToDo: "Never ask a party to elaborate on abuse in front of the alleged abuser -- this creates immediate danger. Do not simply take a break and resume jointly, as the power dynamic has been fundamentally altered and safety is at risk.",
  },
  {
    id: 2, category: "Ethics",
    situation: "One party pulls you aside during a break and says, 'You're the expert here. Just tell us what's fair -- I'll agree to whatever you recommend.'",
    options: [
      { text: "Explain that your job is to help them reach their own agreement, and suggest asking a lawyer for legal advice.", grade: "correct" },
      { text: "Say what you think is fair, since you were asked, and make it clear that they are still free to turn it down.", grade: "incorrect" },
      { text: "Explain what courts in your area usually decide in cases like this one, without saying which result you prefer.", grade: "incorrect" },
      { text: "Offer to give a recommendation, but only in the joint session, so that both parties hear it at the same time.", grade: "incorrect" },
    ],
    explanation: "Standard 2025-I supports the parties' own decisions and bars pressure to settle, and II(B) bars legal advice. The mediator's role is to facilitate self-determination. Providing recommendations crosses into advisory territory and compromises neutrality.",
    whatNotToDo: "Never recommend specific outcomes, even when asked. Do not share what courts 'usually do' as this can be perceived as a recommendation. Redirect parties to their own attorneys for legal advice.",
  },
  {
    id: 3, category: "Ethics",
    situation: "Midway through a case, you realize one party is the cousin of your business partner. Neither party is aware of this connection.",
    options: [
      { text: "Keep going, because neither party knows about the connection and you are confident that you can stay neutral.", grade: "incorrect" },
      { text: "Tell both parties promptly, and go on only if you can stay impartial and both sign an informed, written waiver.", grade: "correct" },
      { text: "Withdraw at once and refer both parties to another mediator, but do not tell either one of them what the reason is.", grade: "partial" },
      { text: "Tell the party who is related to your partner, and let that person decide whether the other one ought to be told.", grade: "incorrect" },
    ],
    explanation: "Standard 2025-VII(C) requires the mediator to withdraw or promptly disclose a conflict. VII(D) allows the mediator to go on only if impartiality can be maintained and all parties sign an informed, written waiver. If impartiality is compromised, the mediator must withdraw.",
    whatNotToDo: "Never continue without disclosure -- even if you believe you can remain impartial. Do not disclose to only one party, as this creates an information asymmetry that further compromises the process.",
  },
  {
    id: 4, category: "Children",
    situation: "During a child-inclusive session, an 11-year-old tells you privately that they want to live with their mother and 'never see Dad again.' The father has no history of abuse.",
    options: [
      { text: "Repeat the child's exact words to both parents in the next joint session, so that neither can twist what was said.", grade: "incorrect" },
      { text: "Tell the parents that the child has strong feelings about the schedule, and leave them to find out what those are.", grade: "partial" },
      { text: "Explore what is behind the statement, and share only general themes about the child's needs, not the exact words.", grade: "correct" },
      { text: "Tell the child you will do your best to see that they live with their mother, so that they feel they were heard.", grade: "incorrect" },
    ],
    explanation: "Standard 2025-X(D) requires telling parents about options for a child's input, and X(F) says to make clear that the child does not decide the parenting plan. Mediators should explore underlying needs, not amplify surface preferences. Sharing verbatim statements can put the child in the middle and create loyalty conflicts.",
    whatNotToDo: "Never share a child's exact words with parents -- this makes the child a messenger and can cause guilt or retaliation. Never promise outcomes to a child or position yourself as their advocate against a parent.",
  },
  {
    id: 5, category: "Safety",
    situation: "A party arrives at the session and appears intoxicated -- slurred speech, unsteady gait, and the smell of alcohol.",
    options: [
      { text: "Go ahead with the session, but stop often to check that the party understands what is being discussed and decided.", grade: "incorrect" },
      { text: "Ask the other party in private whether they are comfortable going ahead today, and do whatever they would prefer.", grade: "incorrect" },
      { text: "End the session, tell both parties that you will send a new date, and write down what you saw for your own file.", grade: "partial" },
      { text: "Suspend the session, make sure the party has a safe way home, write down what you saw, and set a new date.", grade: "correct" },
    ],
    explanation: "Standard 2025-IV(D) says a mediator should not mediate when a party cannot meaningfully participate, and XI(A) lists substance use among the reasons to suspend or terminate. An intoxicated party cannot provide informed consent or make binding decisions. The session must be suspended to protect the integrity of any agreements reached.",
    whatNotToDo: "Never continue a session with an impaired party -- any agreement reached would be vulnerable to challenge. Do not defer the safety decision to the other party. Ensure safe transportation before the impaired party leaves.",
  },
  {
    id: 6, category: "Process",
    situation: "One party quickly agrees to every proposal without negotiation, giving up significant financial and custodial rights. The other party seems pleased.",
    options: [
      { text: "Accept the terms, because both parties have said yes and a mediator should respect what each of them decides.", grade: "incorrect" },
      { text: "Meet alone with the party who keeps agreeing, and ask about pressure, understanding and independent legal advice.", grade: "correct" },
      { text: "Suggest that both parties sleep on the proposals, and come back to sign only if they still feel the same tomorrow.", grade: "partial" },
      { text: "Write up the terms while everyone agrees, and tell both parties that a lawyer can look at them after they sign.", grade: "incorrect" },
    ],
    explanation: "Standard 2025-I(B) requires mediators to address dynamics that could undermine participation, and I(E) bars pressure to settle. Rapid capitulation may signal coercion, fear, or lack of understanding. The mediator must assess whether the party is making genuinely voluntary, informed decisions.",
    whatNotToDo: "Never rush to finalize an agreement that shows signs of imbalance. Do not assume that because both parties say yes, the process is fair. A mediator has an obligation to ensure informed consent even when it slows down the process.",
  },
  {
    id: 7, category: "Process",
    situation: "An attorney accompanying one party repeatedly interrupts, answers questions directed at their client, and objects to the other party's statements.",
    options: [
      { text: "Restate the ground rules and each person's role, and if it goes on, raise it with the attorney directly in caucus.", grade: "correct" },
      { text: "Let it go on, because attorneys have a duty to speak up for their clients and you should not come between them.", grade: "incorrect" },
      { text: "Ask the attorney to wait outside for now, so that the client can speak freely and the other party is heard.", grade: "incorrect" },
      { text: "Keep putting each question to the client by name, and trust that the attorney will notice and begin to hold back.", grade: "partial" },
    ],
    explanation: "Standard 2025-II(C) says a party's attorney should be included if the party asks, unless the law bars it. Attorneys who attend still work within the mediation framework. The mediator should address disruptions directly while respecting the attorney's role as advisor, not advocate.",
    whatNotToDo: "Never allow an attorney to take over the mediation process -- this undermines party self-determination. Do not eject the attorney, as this may prejudice the party's rights. Address the behavior, not the person.",
  },
  {
    id: 8, category: "Ethics",
    situation: "One party requests permission to audio-record the mediation session 'for their own records.'",
    options: [
      { text: "Allow it, because a person has a right to keep their own record of what is said in any meeting that they attend.", grade: "incorrect" },
      { text: "Allow it if the other party agrees to it, because then both of them have the same record and the same protection.", grade: "incorrect" },
      { text: "Say no, explain how recording undermines confidentiality, and review the signed agreement with both parties.", grade: "correct" },
      { text: "Allow it if the party promises in writing not to share the recording with anyone other than their own attorney.", grade: "incorrect" },
    ],
    explanation: "Standard 2025-VIII covers mediation confidentiality, and VIII(C) says the agreement to mediate should address it, including technology use. Recording undermines the candor that confidentiality protects. Most agreements to mediate expressly prohibit recording. Even with mutual consent, recording can chill open communication.",
    whatNotToDo: "Never allow recording without reviewing the confidentiality agreement and applicable law. Do not assume mutual consent resolves the issue -- the chilling effect on candor persists regardless of consent.",
  },
  {
    id: 9, category: "Financial",
    situation: "While reviewing financial disclosures, you notice one party's reported expenses are significantly lower than would be expected for their lifestyle, and bank statements show large unexplained transfers.",
    options: [
      { text: "Leave it alone, because checking the numbers is a job for the attorneys and raising it may look like bias.", grade: "incorrect" },
      { text: "Tell the party that the transfers look like hidden money, and that you cannot go on until they are explained.", grade: "incorrect" },
      { text: "Mention what you saw privately to the other party's attorney, so that someone on that side can look at it.", grade: "incorrect" },
      { text: "Raise the gap neutrally with both parties, remind them to disclose fully, and suggest an independent review.", grade: "correct" },
    ],
    explanation: "Standard 2025-II(A) requires mediators to facilitate safe and accurate disclosure, and XI(A) lists withheld information among the reasons to suspend or terminate. Mediators should flag apparent gaps without accusation and ensure both parties have access to adequate financial information before reaching binding agreements.",
    whatNotToDo: "Never ignore apparent disclosure gaps -- agreements based on incomplete information are unfair and may be voidable. Do not make accusations or take sides. Do not share concerns with only one party, as this compromises impartiality.",
  },
  {
    id: 10, category: "Process",
    situation: "During an online mediation session, the video platform crashes. One party can reconnect but the other cannot due to technical issues.",
    options: [
      { text: "Go on with the party who is still connected, and get the other party's input by email before anything is final.", grade: "incorrect" },
      { text: "Pause, check that the other party is safe and free to talk, and go on only when both can take part equally.", grade: "correct" },
      { text: "Ask the connected party to pass messages by text, so that the session can finish while everyone has the time.", grade: "incorrect" },
      { text: "Call the other party and carry on with them by phone, while the first party stays on the video platform.", grade: "partial" },
    ],
    explanation: "Standard 2025-IX(A) says to assess each participant's ability to use the technology, and IX(E) says to adapt it to their needs. Both parties must be able to participate fully. Continuing with unequal access undermines fairness. Always verify safety when contact is unexpectedly lost in ODR.",
    whatNotToDo: "Never continue substantive discussions with only one party present. Do not assume a disconnection is purely technical -- verify the party is safe. Do not use one party as a messenger to the other.",
  },
  {
    id: 11, category: "Safety",
    situation: "During a heated exchange, one party says to the other: 'If you try to take my kids, you'll regret it. I know where you live.'",
    options: [
      { text: "Write down what was said and carry on, because people often say things that they do not mean when they are upset.", grade: "incorrect" },
      { text: "Ask the party who said it to apologize, and go over the ground rules again with both of them before you carry on.", grade: "incorrect" },
      { text: "Stop and separate the parties, call 911 if anyone is in danger now, and do not meet jointly until safety is rechecked.", grade: "correct" },
      { text: "Tell the party who was threatened that they can call the police, and ask whether they still want to go on today.", grade: "incorrect" },
    ],
    explanation: "Standard 2025-XI(A) lists a threat to a participant's safety among the reasons to suspend or terminate, and XI(B) says to do so in a way that reduces the risk of harm. A direct threat with specific knowledge ('I know where you live') elevates the risk level. The mediator must stop the session, assess danger, and may have reporting obligations.",
    whatNotToDo: "Never minimize threats or continue the session after a direct threat is made. Do not simply ask for an apology -- this normalizes threatening behavior. The mediator has a duty to act, not defer safety decisions to the threatened party.",
  },
  {
    id: 12, category: "Children",
    situation: "A family from a culture where elder males make all family decisions is mediating custody. The father insists his cultural tradition should determine that he gets full custody, and the mother defers to this position despite appearing distressed.",
    options: [
      { text: "Show respect for the culture, meet alone with the mother to check that she is free to choose, and focus on the children.", grade: "correct" },
      { text: "Respect the tradition and write down the father's position, because the mother has told you that she accepts it.", grade: "incorrect" },
      { text: "Tell the family that tradition has no place in a custody case, and go on using only the standard a court would use.", grade: "incorrect" },
      { text: "Pause and refer the family to a mediator who knows their culture, without first checking on the mother in private.", grade: "partial" },
    ],
    explanation: "Standard 2025-IV(B) requires exploring barriers to participation privately, and X(B) says mediators should be trained on how culture and religion affect parenting and mediation. Respecting culture does not override the obligation to ensure voluntary participation and the legal standard of children's best interests. Private caucuses can reveal coercion.",
    whatNotToDo: "Never defer entirely to cultural norms when a party appears distressed or coerced. Equally, never dismiss cultural values -- work within them while ensuring legal standards and voluntary participation are met.",
  },
];

// Version 2 rewrote the answers. A saved answer is only a position in the list, so an older one would now point
// at different words.
const VERSION = 2;

function loadState() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  } catch { return null; }
}

function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); reportSave(true); } catch { reportSave(false); }
}

export default function TrainingSimulator() {
  const [stored] = useState(loadState);
  const [answers, setAnswers] = useState(stored?.version === VERSION ? stored.answers || {} : {});
  // How many older answers were dropped. Kept until the person answers something, so a reload does not hide it.
  const [outdated, setOutdated] = useState(stored?.version === VERSION ? stored.outdated || 0 : Object.keys(stored?.answers || {}).length);
  const [activeScenario, setActiveScenario] = useState(null);
  const [filterCategory, setFilterCategory] = useState("All");

  useEffect(() => {
    saveState({ version: VERSION, answers, outdated });
  }, [answers, outdated]);

  const selectOption = (scenarioId, optionIndex) => {
    if (answers[scenarioId] !== undefined) return;
    setOutdated(0);
    setAnswers((prev) => ({ ...prev, [scenarioId]: optionIndex }));
  };

  const { completedCount, correctCount, partialCount, score } = useMemo(() => {
    const completedCount = Object.keys(answers).length;
    const correctCount = Object.entries(answers).filter(([sid, idx]) => {
      const s = SCENARIOS.find((sc) => sc.id === Number(sid));
      return s && s.options[idx]?.grade === "correct";
    }).length;
    const partialCount = Object.entries(answers).filter(([sid, idx]) => {
      const s = SCENARIOS.find((sc) => sc.id === Number(sid));
      return s && s.options[idx]?.grade === "partial";
    }).length;
    const score = completedCount > 0 ? Math.round(((correctCount + partialCount * 0.5) / completedCount) * 100) : 0;
    return { completedCount, correctCount, partialCount, score };
  }, [answers]);

  const filtered = filterCategory === "All" ? SCENARIOS : SCENARIOS.filter((s) => s.category === filterCategory);

  const resetAll = () => { setAnswers({}); setActiveScenario(null); };

  const gradeColor = (grade) => grade === "correct" ? "#166534" : grade === "partial" ? "#854d0e" : "#b91c1c";
  const gradeBg = (grade) => grade === "correct" ? "#f0fdf4" : grade === "partial" ? "#fefce8" : "#fef2f2";
  const gradeLabel = (grade) => grade === "correct" ? "Correct" : grade === "partial" ? "Partially Correct" : "Incorrect";

  const catMeta = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Mediator Training Simulator</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Interactive scenario-based training aligned with 2025 AFCC/ABA Model Standards</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(130px, 30%), 1fr))", gap: 12, marginBottom: 20 }}>
        <div style={{ textAlign: "center", padding: 16, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }} role="status">
          <div style={{ fontSize: 28, fontWeight: 700, color: "#1d4ed8" }}>{completedCount}/{SCENARIOS.length}</div>
          <div style={{ fontSize: 12, color: "#1e40af" }}>Completed</div>
        </div>
        <div style={{ textAlign: "center", padding: 16, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }} role="status">
          <div style={{ fontSize: 28, fontWeight: 700, color: "#166534" }}>{correctCount}</div>
          <div style={{ fontSize: 12, color: "#166534" }}>Correct Answers</div>
        </div>
        <div style={{ textAlign: "center", padding: 16, background: score >= 70 ? "#f0fdf4" : score >= 40 ? "#fefce8" : "#fef2f2", borderRadius: 8, border: `1px solid ${score >= 70 ? "#bbf7d0" : score >= 40 ? "#fef08a" : "#fecaca"}` }} role="status">
          <div style={{ fontSize: 28, fontWeight: 700, color: score >= 70 ? "#166534" : score >= 40 ? "#854d0e" : "#b91c1c" }}>{completedCount > 0 ? `${score}%` : "--"}</div>
          <div style={{ fontSize: 12, color: "#475569" }}>{completedCount > 0 && completedCount < SCENARIOS.length ? "Score So Far" : "Score"}</div>
        </div>
      </div>

      {outdated > 0 && (
        <div role="status" style={{ padding: 12, marginBottom: 12, background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, fontSize: 13, color: "#92400e", lineHeight: 1.5 }}>
          These questions were rewritten, so your {outdated} earlier {outdated === 1 ? "answer" : "answers"} no longer count. Please answer them again.
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {["All", ...CATEGORIES.map((c) => c.id)].map((cat) => (
            <button key={cat} onClick={() => { setFilterCategory(cat); setActiveScenario(null); }} aria-pressed={filterCategory === cat} style={{
              minHeight: 24, padding: "4px 10px", borderRadius: 12, fontSize: 11, cursor: "pointer",
              border: filterCategory === cat ? "1px solid #2563eb" : "1px solid #cbd5e1",
              background: filterCategory === cat ? "#dbeafe" : "#fff",
              color: filterCategory === cat ? "#1d4ed8" : "#475569", fontWeight: filterCategory === cat ? 600 : 400,
            }}>{cat}</button>
          ))}
        </div>
        {completedCount > 0 && (
          <EraseButton label="Reset All" what="all your answers" onErase={resetAll} style={{ minHeight: 24, padding: "4px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" }} />
        )}
      </div>

      {activeScenario === null ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {filtered.map((s) => {
            const answered = answers[s.id] !== undefined;
            const grade = answered ? s.options[answers[s.id]].grade : null;
            const cm = catMeta(s.category);
            return (
              <button key={s.id} onClick={() => setActiveScenario(s.id)} style={{
                display: "flex", alignItems: "center", gap: 10, padding: 12, borderRadius: 8, cursor: "pointer", textAlign: "left",
                border: "1px solid #e2e8f0", background: answered ? gradeBg(grade) : "#fff",
              }}>
                <span style={{ padding: "2px 8px", borderRadius: 10, fontSize: 10, fontWeight: 600, background: cm.bg, color: cm.color, border: `1px solid ${cm.border}`, whiteSpace: "nowrap" }}>{s.category}</span>
                <span style={{ fontSize: 13, color: "#1e293b", flex: 1 }}>{s.situation.slice(0, 80)}...</span>
                {answered && <span style={{ fontSize: 11, fontWeight: 600, color: gradeColor(grade) }}>{gradeLabel(grade)}</span>}
                {!answered && <span style={{ fontSize: 11, color: "#475569" }}>Not attempted</span>}
              </button>
            );
          })}
        </div>
      ) : (
        (() => {
          const s = SCENARIOS.find((sc) => sc.id === activeScenario);
          if (!s) return null;
          const answered = answers[s.id] !== undefined;
          const selectedIdx = answers[s.id];
          const cm = catMeta(s.category);
          return (
            <div>
              <button onClick={() => setActiveScenario(null)} style={{ minHeight: 24, padding: "4px 12px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569", marginBottom: 12 }}>Back to scenarios</button>

              <div style={{ padding: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0", marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <span style={{ padding: "2px 8px", borderRadius: 10, fontSize: 10, fontWeight: 600, background: cm.bg, color: cm.color, border: `1px solid ${cm.border}` }}>{s.category}</span>
                  <span style={{ fontSize: 12, color: "#475569" }}>Scenario {s.id} of {SCENARIOS.length}</span>
                </div>
                <p style={{ margin: 0, fontSize: 14, color: "#1e293b", lineHeight: 1.6 }}>{s.situation}</p>
              </div>

              <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a", marginBottom: 8 }}>What should you do?</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                {s.options.map((opt, i) => {
                  const isSelected = selectedIdx === i;
                  const showGrade = answered;
                  let borderColor = "#e2e8f0";
                  let bg = "#fff";
                  if (showGrade && isSelected) { borderColor = gradeColor(opt.grade); bg = gradeBg(opt.grade); }
                  if (showGrade && opt.grade === "correct" && !isSelected) { borderColor = "#86efac"; bg = "#f0fdf4"; }
                  return (
                    <button key={i} onClick={() => selectOption(s.id, i)} disabled={answered} style={{
                      padding: 12, borderRadius: 8, border: `2px solid ${borderColor}`, background: bg,
                      cursor: answered ? "default" : "pointer", textAlign: "left", fontSize: 13, color: "#334155",
                      opacity: showGrade && !isSelected && opt.grade !== "correct" ? 0.6 : 1,
                    }}>
                      <span>{opt.text}</span>
                      {showGrade && isSelected && <span style={{ display: "block", marginTop: 4, fontSize: 11, fontWeight: 600, color: gradeColor(opt.grade) }}>{gradeLabel(opt.grade)}</span>}
                      {showGrade && opt.grade === "correct" && !isSelected && <span style={{ display: "block", marginTop: 4, fontSize: 11, fontWeight: 600, color: "#166534" }}>Correct answer</span>}
                    </button>
                  );
                })}
              </div>

              {answered && (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ padding: 14, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#1d4ed8", marginBottom: 6 }}>Standard & Explanation</div>
                    <p style={{ margin: 0, fontSize: 13, color: "#334155", lineHeight: 1.5 }}>{s.explanation}</p>
                  </div>
                  <div style={{ padding: 14, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#b91c1c", marginBottom: 6 }}>What NOT To Do</div>
                    <p style={{ margin: 0, fontSize: 13, color: "#7f1d1d", lineHeight: 1.5 }}>{s.whatNotToDo}</p>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {s.id < SCENARIOS.length && (
                      <button onClick={() => setActiveScenario(s.id + 1)} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 13 }}>Next Scenario</button>
                    )}
                    <button onClick={() => setActiveScenario(null)} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, color: "#475569" }}>All Scenarios</button>
                  </div>
                </div>
              )}
            </div>
          );
        })()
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
