// Every place the menu can take someone: the steps of mediation, the tools for the people in it, and the
// tools for mediators. An icon is the name of a drawing in pages/icons.html, without the "i-".

/** The steps, in order. Each is a page of plain HTML in pages/. */
export const STEPS = [
  { id: "step-1", name: "Check that it is safe", icon: "safe" },
  { id: "step-2", name: "Learn how it works", icon: "table" },
  { id: "step-3", name: "Get ready", icon: "ready" },
  { id: "step-4", name: "The day of mediation", icon: "clock" },
  { id: "step-5", name: "Before you sign", icon: "sign" },
  { id: "step-6", name: "After mediation", icon: "flag" },
].map((step, i) => ({ ...step, number: i + 1 }));

export const START = { id: "start", name: "Start page", icon: "home" };
export const WORDS = { id: "words", name: "Words to know", icon: "book" };
// A browser's history can show the address, so the id does not say what the page is about.
export const COURT_HELP = { id: "court-help", name: "Protection orders and accusations", icon: "balance" };

/** Tools for the people in mediation, and the step where each one helps. */
export const PARTY_TOOLS = [
  { id: "party-welcome", name: "Party Welcome", about: "Get a checklist that fits you", icon: "checklist", step: "step-3" },
  { id: "mediation-prep", name: "Mediation Prep", about: "Make your plan and questions", icon: "plan", step: "step-3" },
  { id: "financial-disclosure", name: "Financial Disclosure", about: "List your money and debts", icon: "money", step: "step-3" },
  { id: "schedule-visualizer", name: "Schedule Visualizer", about: "See a parenting schedule", icon: "calendar", step: "step-3" },
  { id: "cost-estimator", name: "Cost Estimator", about: "See what it may cost", icon: "calculator", step: "step-3" },
  { id: "child-support-calc", name: "Child Support Calc", about: "Get a rough number", icon: "family", step: "step-3" },
  { id: "compliance-tracker", name: "Compliance Tracker", about: "Check off each promise", icon: "track", step: "step-6" },
];

/** Tools for mediators, in the order a case uses them. */
export const MEDIATOR_TOOLS = [
  { id: "mediator-dashboard", name: "Mediator Dashboard", about: "Your cases, tools and templates", icon: "dashboard" },
  { id: "intake-workflow", name: "Intake Workflow", about: "Take in a new case", icon: "intake" },
  { id: "conflict-check", name: "Conflict Check", about: "Compare new people with past clients", icon: "conflict" },
  { id: "risk-assessment", name: "Risk Assessment", about: "Private safety screening", icon: "screen" },
  { id: "session-timer", name: "Session Timer", about: "Track time and make an invoice", icon: "timer" },
  { id: "parenting-plan-builder", name: "Parenting Plan Builder", about: "Build a parenting plan", icon: "blocks" },
  { id: "clause-library", name: "Clause Library", about: "Find and copy clauses", icon: "clauses" },
  { id: "agreement-generator", name: "Agreement Generator", about: "Make a draft agreement", icon: "agreement" },
  { id: "decision-engine", name: "Decision Engine", about: "Work through a hard question", icon: "fork" },
  { id: "training-simulator", name: "Training Simulator", about: "Practice 12 situations", icon: "practice" },
  { id: "ce-tracker", name: "CE Tracker", about: "Log your training", icon: "learn" },
  { id: "compliance-dashboard", name: "Compliance Dashboard", about: "Check your practice", icon: "gauge" },
  { id: "case-analytics", name: "Case Analytics", about: "See trends in closed cases", icon: "chart" },
];

/** The places about abuse, danger and protection orders. The support links at the foot of the site stay off them. */
export const ABOUT_SAFETY = ["step-1", COURT_HELP.id, "risk-assessment"];

export const PAGES = [START, ...STEPS, COURT_HELP, WORDS];
export const PLACES = [...PAGES, ...PARTY_TOOLS, ...MEDIATOR_TOOLS];

export const placeById = (id) => PLACES.find((p) => p.id === id);
export const isPage = (id) => PAGES.some((p) => p.id === id);
export const isForMediators = (id) => MEDIATOR_TOOLS.some((t) => t.id === id);

/** The step a place belongs to: the step itself, or the step where a tool helps. */
export const stepOf = (id) => STEPS.find((s) => s.id === id || s.id === PARTY_TOOLS.find((t) => t.id === id)?.step);

/** What a place is called on a "Back to" button. */
export const backName = (id) => {
  const step = STEPS.find((s) => s.id === id);
  return step ? `step ${step.number}: ${step.name}` : placeById(id).name;
};
