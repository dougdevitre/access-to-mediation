// Every place the menu can take someone: the steps of mediation, the tools for the people in it, and the
// tools for mediators. An icon is the name of a drawing in pages/icons.html, without the "i-".
//
// "es" is for the menu in Spanish. Each page has a Spanish one, and its id starts with "es-". The tools are in
// English only, so they keep their names, and "es" says what a tool is for.

/** The steps, in order. Each is a page of plain HTML in pages/. */
export const STEPS = [
  { id: "step-1", name: "Check that it is safe", es: "Vea si es seguro para usted", icon: "safe" },
  { id: "step-2", name: "Learn how it works", es: "Sepa cómo funciona", icon: "table" },
  { id: "step-3", name: "Get ready", es: "Prepárese", icon: "ready" },
  { id: "step-4", name: "The day of mediation", es: "El día de la mediación", icon: "clock" },
  { id: "step-5", name: "Before you sign", es: "Antes de firmar", icon: "sign" },
  { id: "step-6", name: "After mediation", es: "Después de la mediación", icon: "flag" },
].map((step, i) => ({ ...step, number: i + 1 }));

export const START = { id: "start", name: "Start page", es: "Página de inicio", icon: "home" };
export const WORDS = { id: "words", name: "Words to know", es: "Palabras que conviene saber", icon: "book" };
// A browser's history can show the address, so the id does not say what the page is about.
export const COURT_HELP = { id: "court-help", name: "Protection orders and accusations", es: "Órdenes de protección y acusaciones", icon: "balance" };

/** Tools for the people in mediation, and the step where each one helps. */
export const PARTY_TOOLS = [
  { id: "party-welcome", name: "Party Welcome", about: "Get a checklist that fits you", es: "Reciba una lista de tareas según su situación", icon: "checklist", step: "step-3" },
  { id: "mediation-prep", name: "Mediation Prep", about: "Make your plan and questions", es: "Haga su plan y sus preguntas", icon: "plan", step: "step-3" },
  { id: "financial-disclosure", name: "Financial Disclosure", about: "List your money and debts", es: "Anote su dinero y sus deudas", icon: "money", step: "step-3" },
  { id: "schedule-visualizer", name: "Schedule Visualizer", about: "See a parenting schedule", es: "Vea un horario de crianza", icon: "calendar", step: "step-3" },
  { id: "cost-estimator", name: "Cost Estimator", about: "See what it may cost", es: "Vea cuánto puede costar", icon: "calculator", step: "step-3" },
  { id: "child-support-calc", name: "Child Support Calc", about: "Get a rough number", es: "Calcule una cifra aproximada de manutención", icon: "family", step: "step-3" },
  { id: "compliance-tracker", name: "Compliance Tracker", about: "Check off each promise", es: "Marque cada promesa cumplida", icon: "track", step: "step-6" },
];

/** Tools for mediators, in the order a case uses them. */
export const MEDIATOR_TOOLS = [
  { id: "mediator-dashboard", name: "Mediator Dashboard", about: "Your cases, tools and templates", es: "Sus casos, herramientas y plantillas", icon: "dashboard" },
  { id: "intake-workflow", name: "Intake Workflow", about: "Take in a new case", es: "Registre un caso nuevo", icon: "intake" },
  { id: "conflict-check", name: "Conflict Check", about: "Compare new people with past clients", es: "Compare personas nuevas con clientes anteriores", icon: "conflict" },
  { id: "risk-assessment", name: "Risk Assessment", about: "Private safety screening", es: "Evaluación privada de seguridad", icon: "screen" },
  { id: "session-timer", name: "Session Timer", about: "Track time and make an invoice", es: "Mida el tiempo y haga una factura", icon: "timer" },
  { id: "parenting-plan-builder", name: "Parenting Plan Builder", about: "Build a parenting plan", es: "Prepare un plan de crianza", icon: "blocks" },
  { id: "clause-library", name: "Clause Library", about: "Find and copy clauses", es: "Busque y copie cláusulas", icon: "clauses" },
  { id: "agreement-generator", name: "Agreement Generator", about: "Make a draft agreement", es: "Haga un borrador del acuerdo", icon: "agreement" },
  { id: "decision-engine", name: "Decision Engine", about: "Work through a hard question", es: "Analice una pregunta difícil", icon: "fork" },
  { id: "training-simulator", name: "Training Simulator", about: "Practice 12 situations", es: "Practique 12 situaciones", icon: "practice" },
  { id: "ce-tracker", name: "CE Tracker", about: "Log your training", es: "Anote su capacitación", icon: "learn" },
  { id: "compliance-dashboard", name: "Compliance Dashboard", about: "Check your practice", es: "Revise su práctica profesional", icon: "gauge" },
  { id: "case-analytics", name: "Case Analytics", about: "See trends in closed cases", es: "Vea tendencias en los casos cerrados", icon: "chart" },
];

export const PAGES = [START, ...STEPS, COURT_HELP, WORDS];
export const PLACES = [...PAGES, ...PARTY_TOOLS, ...MEDIATOR_TOOLS];

/** An id without its language: "step-3" for "es-step-3". */
const plain = (id) => id.replace(/^es-/, "");

export const isPage = (id) => PAGES.some((p) => p.id === plain(id));
export const isForMediators = (id) => MEDIATOR_TOOLS.some((t) => t.id === id);
const isTool = (id) => isForMediators(id) || PARTY_TOOLS.some((t) => t.id === id);

/** The step a place belongs to: the step itself, or the step where a tool helps. */
export const stepOf = (id) => STEPS.find((s) => s.id === plain(id) || s.id === PARTY_TOOLS.find((t) => t.id === id)?.step);

/** The language a page is written in: "en" or "es". */
export const languageOf = (id) => (id.startsWith("es-") ? "es" : "en");

/** The same page, or part of a page, in a language. A tool has only one address. */
export const inLanguage = (id, lang) => (lang === "es" && !isTool(id) ? `es-${plain(id)}` : plain(id));

/** Where the link to the other language goes: to the same page. From a tool, to the step where it helps. */
export const counterpart = (id, lang) => inLanguage(isPage(id) ? id : stepOf(id)?.id ?? START.id, lang);

/** A place as the menu shows it in a language: its address, its name and what it is for. */
export const shownIn = (place, lang) => {
  if (lang !== "es") return place;
  return isPage(place.id) ? { ...place, id: inLanguage(place.id, lang), name: place.es } : { ...place, about: place.es };
};

export const placeById = (id) => shownIn(PLACES.find((p) => p.id === plain(id)), languageOf(id));
