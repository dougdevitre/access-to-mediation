import { useState, useEffect, useMemo } from "react";

const STORAGE_KEY = "mediation-cs-calc";

/*
 * Each named state below follows its own published rule: who pays, how nights count, and the basic
 * amount. Checked in December 2026. These change, so check them again when a state updates its
 * guideline (Missouri reviews every four years, New York's income cap moves every two).
 *
 *   Missouri    Civil Procedure Form 14, its directions and its schedule, effective January 1, 2026.
 *               https://www.courts.mo.gov/file.jsp?id=8301
 *   Florida     Section 61.30, Florida Statutes: schedule in (6), nights in (11)(b).
 *               https://www.flsenate.gov/Laws/Statutes/2025/61.30
 *   California  Family Code 4055, operative September 1, 2024.
 *   New York    Domestic Relations Law 240(1-b). For equal time, Matter of Smisek v DeSantis, 209 AD3d
 *               142 (2022): https://nycourts.gov/reporter/3dseries/2022/2022_05210.htm
 *   Texas       Family Code 154.125, with the $11,700 cap that took effect September 1, 2025.
 *
 * The two tables hold rows copied from the published schedules. Incomes between rows are read off the
 * line between them, which is within half a percent of the published row wherever it was checked.
 */

// Combined monthly income before taxes, then the amount for 1, 2, 3, 4 and 5 children.
const MISSOURI_TABLE = [
  [0, 60, 60, 60, 60, 60], [1300, 60, 60, 60, 60, 60], [1350, 91, 94, 94, 95, 95], [1500, 184, 194, 196, 198, 199],
  [1750, 339, 362, 366, 371, 373], [2000, 403, 529, 536, 543, 547], [2500, 491, 749, 876, 888, 894],
  [3000, 579, 882, 1067, 1192, 1242], [3500, 666, 1015, 1228, 1371, 1509], [4000, 753, 1148, 1389, 1551, 1706],
  [4500, 834, 1267, 1527, 1705, 1876], [5000, 918, 1390, 1670, 1866, 2052], [5500, 995, 1505, 1808, 2019, 2221],
  [6000, 1051, 1589, 1906, 2129, 2342], [7000, 1131, 1705, 2040, 2279, 2507], [8000, 1199, 1795, 2132, 2381, 2619],
  [9000, 1272, 1905, 2265, 2530, 2783], [10000, 1337, 1987, 2345, 2619, 2881], [12000, 1525, 2263, 2665, 2977, 3275],
  [14000, 1658, 2458, 2892, 3230, 3553], [16000, 1805, 2651, 3087, 3448, 3793], [18000, 1956, 2863, 3321, 3709, 4080],
  [20000, 2123, 3105, 3599, 4020, 4422], [25000, 2437, 3595, 4209, 4701, 5171], [30000, 2731, 4044, 4754, 5310, 5841],
  [35000, 3031, 4475, 5241, 5854, 6440], [40000, 3332, 4905, 5728, 6398, 7038],
];
// Combined monthly income after taxes, then the amount for 1, 2, 3, 4 and 5 children.
const FLORIDA_TABLE = [
  [0, 0, 0, 0, 0, 0], [800, 190, 211, 213, 216, 218], [1000, 235, 365, 397, 402, 406], [1500, 340, 529, 662, 746, 813],
  [2000, 442, 686, 859, 968, 1054], [2500, 547, 847, 1061, 1196, 1304], [3000, 644, 1001, 1252, 1412, 1540],
  [3500, 738, 1149, 1438, 1620, 1768], [4000, 828, 1288, 1603, 1816, 1982], [4500, 916, 1423, 1771, 2006, 2189],
  [5000, 1000, 1551, 1939, 2188, 2387], [5500, 1064, 1647, 2061, 2324, 2537], [6000, 1121, 1737, 2175, 2451, 2676],
  [6500, 1170, 1819, 2278, 2562, 2798], [7000, 1212, 1885, 2362, 2656, 2900], [7500, 1251, 1945, 2438, 2741, 2993],
  [8000, 1290, 2004, 2513, 2827, 3085], [8500, 1329, 2064, 2589, 2912, 3178], [9000, 1368, 2123, 2664, 2998, 3270],
  [9500, 1407, 2183, 2740, 3083, 3363], [10000, 1437, 2228, 2795, 3148, 3432],
];
const FLORIDA_ABOVE_TOP = { 1: 0.05, 2: 0.075, 3: 0.095, 4: 0.11, 5: 0.12 };
// Form 14, line 11: the credit for the paying parent's nights, as a share of the basic amount.
const MISSOURI_NIGHTS = [[181, 0.34], [176, 0.33], [171, 0.32], [165, 0.31], [159, 0.30], [153, 0.29], [148, 0.28], [142, 0.27], [137, 0.25], [131, 0.23], [126, 0.20], [120, 0.17], [116, 0.15], [110, 0.13], [92, 0.10], [73, 0.09], [36, 0.06], [0, 0]];
// Line 11 allows no credit unless the parent receiving support earns more than this.
const MISSOURI_RECEIVER_MIN = { 1: 1750, 2: 2200, 3: 2550, 4: 2850, 5: 3100 };
const CALIFORNIA_CHILDREN = { 1: 1, 2: 1.6, 3: 2, 4: 2.3, 5: 2.5 };
const NEW_YORK_PERCENT = { 1: 0.17, 2: 0.25, 3: 0.29, 4: 0.31, 5: 0.35 };
const NEW_YORK_MONTHLY_CAP = 193000 / 12; // From March 1, 2026.
const NEW_YORK_AFTER_FICA = 1 - 0.0765; // New York takes off Social Security and Medicare first.
export const TX_PERCENTAGES = { 1: 0.20, 2: 0.25, 3: 0.30, 4: 0.35, 5: 0.40 };
const TX_LOW_INCOME_PERCENTAGES = { 1: 0.15, 2: 0.20, 3: 0.25, 4: 0.30, 5: 0.35 };
const TX_CAP = 11700;
const FLORIDA_SHARED_NIGHTS = 73; // 20 percent of the year.
const EQUAL_NIGHTS = 181; // Both parents at 181 or more is as close to equal as Missouri's table goes.

const BEFORE_TAX = "before taxes";
const AFTER_TAX = "after taxes";

export const STATES = [
  {
    id: "general", name: "Another state (rough range)", income: BEFORE_TAX,
    desc: "States count nights in different ways. This tries three of them on your family, with Missouri's table for the basic amount, and gives a range. When they would not agree on who pays, it says so.",
    incomeHint: "Enter income before taxes.",
    leftOut: "It is not your state's number. Look for the calculator on your state child support agency's website.",
  },
  {
    id: "mo", name: "Missouri", income: BEFORE_TAX,
    desc: "Follows Form 14, effective January 1, 2026: the published schedule, the credit for nights, and who pays when time is about equal.",
    incomeHint: "Enter gross income, before taxes.",
    leftOut: "Leaves out support for other children, extra child costs and the low-income rules.",
    official: { label: "Missouri's Form 14 and directions", url: "https://www.courts.mo.gov/file.jsp?id=8301" },
  },
  {
    id: "ca", name: "California", income: AFTER_TAX,
    desc: "Follows the formula in Family Code 4055, in effect since September 1, 2024.",
    incomeHint: "Enter income after taxes, Social Security, health insurance, union dues and required retirement.",
    leftOut: "Leaves out hardships, support for other children and the low-income adjustment.",
    official: { label: "California's guideline calculator", url: "https://childsupport.ca.gov/guideline-calculator/" },
  },
  {
    id: "ny", name: "New York", income: BEFORE_TAX,
    desc: "Follows the percentages in the Child Support Standards Act, up to $193,000 a year of combined income.",
    incomeHint: "Enter income before taxes. This tool takes off 7.65% for Social Security and Medicare first, as New York does.",
    leftOut: "Leaves out New York City tax, support for other children and the low-income rules.",
    official: { label: "New York's child support chart", url: "https://www.childsupport.ny.gov/dcse/pdfs/CSSA.pdf" },
  },
  {
    id: "tx", name: "Texas", income: AFTER_TAX,
    desc: "Follows Family Code 154.125: a percentage of the paying parent's own net resources, up to $11,700 a month.",
    incomeHint: "Enter net resources: income after taxes, Social Security, union dues and the children's health insurance.",
    leftOut: "Leaves out children in another household and medical support.",
    official: { label: "The Texas Attorney General's calculator", url: "https://csapps.oag.texas.gov/monthly-child-support-calculator" },
  },
  {
    id: "fl", name: "Florida", income: AFTER_TAX,
    desc: "Follows section 61.30: the published schedule, and both parents' nights when each has at least 73.",
    incomeHint: "Enter income after taxes, Social Security, your own health insurance, union dues and required retirement.",
    leftOut: "Leaves out support for other children and the low-income rules.",
    official: { label: "Florida's child support law and schedule", url: "https://www.flsenate.gov/Laws/Statutes/2025/61.30" },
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

const fmt = (n) => "$" + Math.round(n).toLocaleString("en-US");
const pct = (n) => `${Math.round(n * 100)}%`;

// A tile that holds an amount. Two sit side by side when both amounts fit, and each takes its own
// line when they do not, so a large amount never pushes the page sideways on a small screen.
const amountTile = { flex: "1 1 40%", maxWidth: "100%", boxSizing: "border-box" };

// Non-negative number from a form value; blank or invalid -> 0.
const toAmount = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : 0; };
// Overnights clamped to 0..365. Blank -> 182 (about half); an entered 0 stays 0.
const toOvernights = (v) => {
  if (v === "" || v === null || v === undefined) return 182;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(365, Math.max(0, n)) : 182;
};

/** The basic amount for this combined income, read off the line between two published rows. */
function lookUp(table, income, children) {
  const i = table.findIndex((row) => row[0] >= income);
  if (i === 0) return table[0][children];
  if (i === -1) return table[table.length - 1][children];
  const [low, high] = [table[i - 1], table[i]];
  return low[children] + (high[children] - low[children]) * ((income - low[0]) / (high[0] - low[0]));
}

const other = (p) => (p === "A" ? "B" : "A");

/*
 * The state rules. Each takes the family and returns what one parent would pay the other each month,
 * before shared costs: { payer, amount }. "bothWays" marks a rule that nets the two parents against
 * each other, where a negative amount means the other parent pays. In the rest, the payer is settled
 * first and an amount below zero is zero, as on line 12 of Missouri's form.
 */
function missouri(f) {
  const payer = f.equalTime ? f.higher : f.fewer;
  const allowed = f.income[other(payer)] > MISSOURI_RECEIVER_MIN[f.children];
  const credit = allowed ? MISSOURI_NIGHTS.find(([nights]) => Math.min(f.nights[payer], 183) >= nights)[1] : 0;
  return { payer, credit, amount: (f.share[payer] - credit) * lookUp(MISSOURI_TABLE, f.combined, f.children) };
}
function newYork(f, basic) {
  const payer = f.equalTime ? f.higher : f.fewer;
  const table = basic ?? NEW_YORK_PERCENT[f.children] * Math.min(f.combined * NEW_YORK_AFTER_FICA, NEW_YORK_MONTHLY_CAP);
  return { payer, amount: f.share[payer] * table };
}
function florida(f, table) {
  const over = Math.max(0, f.combined - 10000);
  const basic = table ?? lookUp(FLORIDA_TABLE, f.combined, f.children) + over * FLORIDA_ABOVE_TOP[f.children];
  if (Math.min(f.nights.A, f.nights.B) < FLORIDA_SHARED_NIGHTS) return { payer: f.fewer, amount: f.share[f.fewer] * basic };
  // Each parent's share x 1.5 x the other parent's share of the nights, then the difference.
  return { payer: "A", bothWays: true, amount: basic * 1.5 * (f.share.A * f.time.B - f.share.B * f.time.A) };
}
function california(f) {
  const { combined: tn } = f;
  const h = f.time[f.higher];
  const fraction = tn <= 2900 ? 0.165 + tn / 82857 : tn <= 5000 ? 0.131 + tn / 42149 : tn <= 10000 ? 0.25 : tn <= 15000 ? 0.1 + 1499 / tn : 0.12 + 1200 / tn;
  const k = (h <= 0.5 ? 1 + h : 2 - h) * fraction;
  return { payer: f.higher, bothWays: true, amount: k * (f.income[f.higher] - h * tn) * CALIFORNIA_CHILDREN[f.children] };
}
function texas(f) {
  const net = f.income[f.fewer];
  const percent = (net < 1000 ? TX_LOW_INCOME_PERCENTAGES : TX_PERCENTAGES)[f.children];
  return { payer: f.fewer, percent, amount: percent * Math.min(net, TX_CAP) };
}

/** Adds shared costs, and settles who pays. A result under $10 is as good as zero. */
function settle({ payer, amount, bothWays }, f, costs) {
  // Each parent owes their share of what the other one spends.
  const spentBy = (p) => costs.filter((c) => c.paidBy === p).reduce((sum, c) => sum + c.amount, 0);
  const total = amount + f.share[payer] * spentBy(other(payer)) - f.share[other(payer)] * spentBy(payer);
  if (total >= 10) return { payer, amount: total };
  return bothWays && total <= -10 ? { payer: other(payer), amount: -total } : { payer: null, amount: 0 };
}

const COSTS = {
  healthcare: "children's health insurance",
  childcare: "childcare",
};
// The costs that each state adds to support and splits by income.
const SHARED_COSTS = { ca: ["childcare"], tx: [] };

/** The estimate (exported for tests). Inputs are raw form values. */
export function computeChildSupport({ state = "general", incomeA, incomeB, children = 1, overnightsA, healthcare, childcare, healthcarePaidBy, childcarePaidBy, parentAName, parentBName }) {
  const name = { A: parentAName?.trim() || "Parent A", B: parentBName?.trim() || "Parent B" };
  const income = { A: toAmount(incomeA), B: toAmount(incomeB) };
  const combined = income.A + income.B;
  const nightsA = toOvernights(overnightsA);
  const nights = { A: nightsA, B: 365 - nightsA };
  const shareA = combined > 0 ? income.A / combined : 0.5;
  const f = {
    income, combined, nights,
    children: Math.min(5, Math.max(1, parseInt(children, 10) || 1)),
    share: { A: shareA, B: 1 - shareA },
    time: { A: nights.A / 365, B: nights.B / 365 },
    fewer: nights.A < nights.B ? "A" : "B",
    higher: income.A > income.B ? "A" : "B",
    equalTime: Math.min(nights.A, nights.B) >= EQUAL_NIGHTS,
  };
  const inputs = { name, ...f, healthcare: toAmount(healthcare), childcare: toAmount(childcare), healthcarePaidBy, childcarePaidBy };
  const stateInfo = STATES.find((s) => s.id === state) ?? STATES[0];

  // Shared costs count only once we know who pays them now.
  const counted = SHARED_COSTS[stateInfo.id] ?? Object.keys(COSTS);
  const entered = Object.keys(COSTS).filter((id) => inputs[id] > 0);
  const costs = entered.filter((id) => counted.includes(id) && inputs[`${id}PaidBy`])
    .map((id) => ({ id, amount: inputs[id], paidBy: inputs[`${id}PaidBy`] }));
  const needPayer = entered.filter((id) => counted.includes(id) && !inputs[`${id}PaidBy`]);
  const notes = [];
  if (needPayer.length) notes.push(`Not counted yet: ${needPayer.map((id) => COSTS[id]).join(" and ")}. Choose who pays it now.`);
  const notShared = entered.filter((id) => !counted.includes(id));
  if (notShared.includes("healthcare")) notes.push(`${stateInfo.name} takes children's health insurance off the income of the parent who pays it. Subtract it there. It is not counted here.`);
  if (notShared.includes("childcare")) notes.push(`${stateInfo.name}'s percentage does not add childcare. It is not counted here.`);

  const done = (result) => {
    const payer = result.payer;
    if (payer && f.income[payer] < 3000 && stateInfo.id !== "tx") notes.push(`${name[payer]}'s income is low enough that ${stateInfo.id === "general" ? "a state's" : `${stateInfo.name}'s`} low-income rules may lower this. This tool leaves those out.`);
    return {
      ...inputs, state: stateInfo, notes, ...result,
      payerName: payer ? name[payer] : null, payeeName: payer ? name[other(payer)] : null,
    };
  };
  if (combined === 0) return done({ status: "blank", payer: null, amount: 0, why: "" });

  const included = costs.length ? " Shared costs are included." : "";
  const has = (p) => `${name[p]} has ${pct(f.share[p])} of both incomes`;
  const zero = (why) => ({ status: "zero", payer: null, amount: 0, why });
  const onlyCosts = (p) => `Income and time are about equal, so this is ${name[p]}'s share of the costs that ${name[other(p)]} pays.`;
  const noHigherEarner = f.equalTime && f.income.A === f.income.B;

  if (stateInfo.id === "general") {
    // The same family and the same table, with three published ways to count nights: a full share with
    // no credit for nights, as in New York; a credit from a table, as in Missouri; and the two parents
    // netted against each other, as in Florida.
    const basic = lookUp(MISSOURI_TABLE, combined, f.children);
    const found = noHigherEarner ? [settle({ payer: "A", bothWays: true, amount: 0 }, f, costs)]
      : [newYork(f, basic), missouri(f), florida(f, basic)].map((r) => settle(r, f, costs));
    const payers = [...new Set(found.map((r) => r.payer))];
    if (payers.length > 1) {
      const named = payers.filter(Boolean);
      const reason = f.share[f.fewer] < 0.5 ? `${name[f.fewer]} has fewer nights, but ${name[other(f.fewer)]} earns more. ` : "";
      return done({
        status: "differs", payer: null, amount: null,
        why: named.length > 1
          ? `States would not agree on who pays here. ${reason}Some would have ${name[f.fewer]} pay, and some would have ${name[other(f.fewer)]} pay.`
          : `States would not agree here. Some would have ${name[named[0]]} pay a small amount, and some would have neither pay.`,
      });
    }
    const [payer] = payers;
    if (!payer) return done(zero("With this income and time, support comes out at or near zero."));
    const amounts = found.map((r) => r.amount);
    const [low, high] = [Math.min(...amounts), Math.max(...amounts)];
    if (high - low < 10) return done({ status: "pays", payer, amount: high, why: noHigherEarner ? onlyCosts(payer) : `${has(payer)} and the children ${pct(f.time[payer])} of the nights.${included}` });
    return done({
      status: "range", payer, amount: null, low, high,
      why: `${has(payer)} and the children ${pct(f.time[payer])} of the nights. States credit those nights differently, which is why this is a range.${included}`,
    });
  }

  if (stateInfo.id === "tx") {
    if (f.equalTime) {
      return done({ status: "none", payer: null, amount: null, why: "Texas's guideline is a percentage for the parent who pays. It does not say who that is when time is nearly equal, so this tool gives no number. A court decides." });
    }
    const t = texas(f);
    if (f.income[t.payer] > TX_CAP) notes.push(`The guideline stops at ${fmt(TX_CAP)} a month of net resources. A court can order more.`);
    if (t.amount < 10) return done(zero(`${name[t.payer]} has fewer nights and little or no income entered.`));
    return done({ status: "pays", payer: t.payer, amount: t.amount, why: `${name[t.payer]} has fewer nights. Texas takes ${pct(t.percent)} of that parent's own after-tax income.` });
  }

  const rule = { mo: missouri, ny: newYork, fl: florida, ca: california }[stateInfo.id](f);
  if (noHigherEarner && !rule.bothWays) Object.assign(rule, { payer: "A", bothWays: true, amount: 0 });
  const { payer, amount } = settle(rule, f, costs);
  if (stateInfo.id === "ny" && combined * NEW_YORK_AFTER_FICA > NEW_YORK_MONTHLY_CAP) notes.push("The percentages are required only up to $193,000 a year of combined income. A court decides above that. This tool stops there.");
  if (stateInfo.id === "mo" && combined > 40000) notes.push("Missouri's schedule stops at $40,000 a month of combined income. A court can order more.");

  if (!payer) {
    if (noHigherEarner) return done(zero("With equal income and equal time, there is no higher earner, and support comes out at or near zero."));
    if (stateInfo.id === "mo") return done(zero(`Missouri's form comes out at $0 here, because the credit for ${name[rule.payer]}'s nights is more than ${name[rule.payer]}'s share of the cost. A court can order a different amount. If it finds the time substantially equal, the form presumes that the higher earner pays.`));
    return done(zero(`Under ${stateInfo.name}'s rule, support comes out at or near zero here.`));
  }
  if (noHigherEarner && costs.length) return done({ status: "pays", payer, amount, why: onlyCosts(payer) });
  const why = {
    mo: () => (f.equalTime
      ? `With about equal time, Missouri presumes that the higher earner pays. ${has(payer)}, less a ${pct(rule.credit)} credit for nights.`
      : `${name[payer]} has fewer nights. ${has(payer)}${rule.credit ? `, less a ${pct(rule.credit)} credit for ${f.nights[payer]} nights` : ""}.`),
    ny: () => (f.equalTime
      ? `With equal time, New York courts treat the higher earner as the parent who pays. ${has(payer)}.`
      : `${name[payer]} has fewer nights. New York takes that parent's full share of both incomes (${pct(f.share[payer])}), with no credit for nights.`),
    fl: () => (rule.bothWays
      ? `Each parent has at least 73 nights, so Florida weighs income against time. ${has(payer)} and the children ${pct(f.time[payer])} of the nights.`
      : `${name[payer]} has fewer than 73 nights, so Florida uses that parent's full share of both incomes (${pct(f.share[payer])}).`),
    ca: () => `California weighs income against time. ${has(payer)} and the children ${pct(f.time[payer])} of the time.`,
  }[stateInfo.id]();
  return done({ status: "pays", payer, amount, why: why + included });
}

/** The answer in words, for the screen and the file: "$615 per month", "$599 to $1,070 per month". */
const amountText = (r, times = 1) => (r.status === "range" ? `${fmt(r.low * times)} to ${fmt(r.high * times)}` : fmt(r.amount * times));

export default function ChildSupportCalc() {
  const stored = loadFromStorage();
  const [form, setForm] = useState(() => ({
    state: "general", incomeA: "", incomeB: "", children: "1", overnightsA: "182", healthcare: "0", childcare: "0",
    healthcarePaidBy: "", childcarePaidBy: "", parentAName: "Parent A", parentBName: "Parent B", ...stored,
  }));
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  useEffect(() => { saveToStorage(form); }, [form]);

  const r = useMemo(() => computeChildSupport(form), [form]);
  const { name, state: stateInfo } = r;
  const hasAmount = ["pays", "range", "zero"].includes(r.status);

  const exportCalc = () => {
    const cost = (id) => `${fmt(r[id])}${r[id] > 0 ? ` (${r[`${id}PaidBy`] ? `${name[r[`${id}PaidBy`]]} pays it` : "who pays it was not chosen"})` : ""}`;
    const lines = [
      "CHILD SUPPORT ESTIMATE", "=".repeat(50),
      `Date: ${new Date().toLocaleDateString()}`, `State: ${stateInfo.name}`, `  ${stateInfo.desc}`, "",
      "INPUTS:",
      `  ${name.A} monthly income, ${stateInfo.income}: ${fmt(r.income.A)}`,
      `  ${name.B} monthly income, ${stateInfo.income}: ${fmt(r.income.B)}`,
      `  Number of children: ${r.children}`,
      `  ${name.A} overnights/year: ${r.nights.A} (${pct(r.time.A)})`,
      `  ${name.B} overnights/year: ${r.nights.B} (${pct(r.time.B)})`,
      `  Children's health insurance, monthly: ${cost("healthcare")}`,
      `  Childcare, monthly: ${cost("childcare")}`, "",
      "ESTIMATE:",
      ...(r.payer ? [`  ${r.payerName} pays ${r.payeeName}`] : []),
      ...(hasAmount ? [`  Per month: ${amountText(r)}`, `  Per year: ${amountText(r, 12)}`] : ["  No number"]),
      `  ${r.why}`,
      ...r.notes.map((note) => `  - ${note}`), "",
      "WHAT THIS LEAVES OUT:",
      `  ${stateInfo.leftOut}`,
      ...(stateInfo.official ? [`  ${stateInfo.official.label}: ${stateInfo.official.url}`] : []), "",
      "IMPORTANT DISCLAIMERS:",
      "  This is a ROUGH ESTIMATE for discussion purposes only.",
      "  The state rules in it were checked in December 2026. They change.",
      "  Use your state's official worksheet or calculator, and ask a lawyer.",
      "  Courts make the final determination of child support.",
    ];
    downloadFile(lines.join("\n"), `child-support-estimate-${localDay()}.txt`);
  };

  const cardStyle = { padding: 16, marginBottom: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };
  const inputStyle = { width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" };
  const labelStyle = { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 2 };
  const hintStyle = { margin: "0 0 10px", fontSize: 12, color: "#475569", lineHeight: 1.5 };
  const grid = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, alignItems: "end" };
  const tileStyle = { ...amountTile, textAlign: "center", padding: 14, background: "#fff", borderRadius: 8, border: "1px solid #e2e8f0" };

  // A cost, and who pays it now. Without the second part the wrong parent could be named.
  const costFields = (id, label) => (
    <div>
      <label htmlFor={`cs-${id}`} style={labelStyle}>{label}</label>
      <input id={`cs-${id}`} type="number" min="0" value={form[id]} onChange={set(id)} placeholder="0" style={inputStyle} />
      {r[id] > 0 && (
        <>
          <label htmlFor={`cs-${id}-by`} style={{ ...labelStyle, marginTop: 6 }}>Who pays it now?</label>
          <select id={`cs-${id}-by`} value={form[`${id}PaidBy`]} onChange={set(`${id}PaidBy`)} style={inputStyle}>
            <option value="">Choose</option>
            <option value="A">{name.A}</option>
            <option value="B">{name.B}</option>
          </select>
        </>
      )}
    </div>
  );

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Child Support Estimator</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>A rough estimate for discussion, not a legal calculation.</p>

      <div style={cardStyle}>
        <label htmlFor="cs-state" style={{ ...labelStyle, marginBottom: 4 }}>State</label>
        <select id="cs-state" value={stateInfo.id} onChange={set("state")} style={{ ...inputStyle, marginBottom: 8 }}>
          {STATES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.5 }}>{stateInfo.desc} Rules checked December 2026.</div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ margin: "0 0 4px", fontSize: 15, color: "#0f172a" }}>Monthly Income, {stateInfo.income === BEFORE_TAX ? "Before Taxes" : "After Taxes"}</h3>
        <p style={hintStyle}>{stateInfo.incomeHint}</p>
        <div style={grid}>
          <div>
            <label htmlFor="cs-nameA" style={labelStyle}>Parent A Name</label>
            <input id="cs-nameA" value={form.parentAName} onChange={set("parentAName")} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="cs-nameB" style={labelStyle}>Parent B Name</label>
            <input id="cs-nameB" value={form.parentBName} onChange={set("parentBName")} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="cs-incA" style={labelStyle}>{name.A} Monthly Income ($)</label>
            <input id="cs-incA" type="number" min="0" value={form.incomeA} onChange={set("incomeA")} placeholder="0" style={inputStyle} />
          </div>
          <div>
            <label htmlFor="cs-incB" style={labelStyle}>{name.B} Monthly Income ($)</label>
            <input id="cs-incB" type="number" min="0" value={form.incomeB} onChange={set("incomeB")} placeholder="0" style={inputStyle} />
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ margin: "0 0 10px", fontSize: 15, color: "#0f172a" }}>Children & Parenting Time</h3>
        <div style={{ ...grid, alignItems: "start" }}>
          <div>
            <label htmlFor="cs-children" style={labelStyle}>Number of Children</label>
            <select id="cs-children" value={form.children} onChange={set("children")} style={inputStyle}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="cs-overnights" style={labelStyle}>{name.A} Overnights/Year</label>
            <input id="cs-overnights" type="number" min="0" max="365" value={form.overnightsA} onChange={set("overnightsA")} style={inputStyle} />
          </div>
          {costFields("healthcare", "Children's Health Insurance ($/mo)")}
          {costFields("childcare", "Childcare ($/mo)")}
        </div>
        <div style={{ marginTop: 8, fontSize: 12, color: "#475569" }}>
          Time split: {name.A} {pct(r.time.A)} ({r.nights.A} nights) · {name.B} {pct(r.time.B)} ({r.nights.B} nights)
        </div>
      </div>

      {/* Results */}
      {r.status !== "blank" && (
        <div style={{ padding: 20, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe", marginBottom: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>{hasAmount ? "Estimated Child Support" : "No Estimate"}</h3>
            <button onClick={exportCalc} style={{ padding: "5px 12px", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", cursor: "pointer", fontSize: 12 }}>Download</button>
          </div>
          {hasAmount && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
              {[[1, "Per Month", "#1d4ed8"], [12, "Per Year", "#475569"]].map(([times, label, color]) => (
                <div key={label} style={tileStyle}>
                  <div style={{ fontSize: r.status === "range" ? 20 : 28, fontWeight: 700, color, overflowWrap: "break-word" }}>{amountText(r, times)}</div>
                  <div style={{ fontSize: 12, color: "#475569" }}>{label}</div>
                </div>
              ))}
            </div>
          )}
          {r.payer && (
            <div style={{ marginBottom: 8, fontSize: 15, color: "#1e293b", textAlign: "center" }}>
              <strong>{r.payerName}</strong> pays <strong>{r.payeeName}</strong>
            </div>
          )}
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "#334155", lineHeight: 1.5 }}>{r.why}</p>
          {r.notes.length > 0 && (
            <ul style={{ margin: "0 0 8px", paddingLeft: 18, fontSize: 13, color: "#92400e", lineHeight: 1.5 }}>
              {r.notes.map((note) => <li key={note}>{note}</li>)}
            </ul>
          )}
          <p style={{ margin: 0, fontSize: 12, color: "#475569", lineHeight: 1.5 }}>
            {stateInfo.leftOut}
            {stateInfo.official && <> Check it against <a href={stateInfo.official.url} rel="noreferrer" style={{ color: "#1d4ed8" }}>{stateInfo.official.label}</a> (leaves this site).</>}
          </p>
        </div>
      )}

      <div style={{ padding: 10, background: "#fef2f2", borderRadius: 8, fontSize: 12, color: "#991b1b", borderLeft: "4px solid #dc2626", marginBottom: 8 }}>
        <strong>Important:</strong> This is a rough estimate for mediation discussion, NOT a legal calculation. State worksheets have deductions, credits, and adjustments that are not included here. Always use the official state worksheet or calculator and consult an attorney.
      </div>
      <div style={{ padding: 10, background: "#eff6ff", borderRadius: 8, fontSize: 12, color: "#1e40af" }}>
        Courts make the final determination. Deviations from guidelines require court approval and a finding that the deviation serves the children's best interests.
      </div>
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
