import { useState, useEffect } from "react";

const STORAGE_KEY = "mediation-financial-disclosure";

const INCOME_FIELDS = [
  { id: "employment", label: "Employment income (gross monthly)", placeholder: "$0.00" },
  { id: "self_employment", label: "Self-employment / business income (gross monthly)", placeholder: "$0.00" },
  { id: "bonuses", label: "Bonuses / commissions (average monthly)", placeholder: "$0.00" },
  { id: "investment", label: "Investment / rental income (monthly)", placeholder: "$0.00" },
  { id: "retirement_income", label: "Retirement / pension / Social Security (monthly)", placeholder: "$0.00" },
  { id: "child_support_received", label: "Child support received (from other cases)", placeholder: "$0.00" },
  { id: "other_income", label: "Other income (monthly)", placeholder: "$0.00" },
];

// First, because the income above is before taxes. Without these, the worksheet once called money that
// goes to taxes a surplus.
const TAXES = {
  name: "Taxes & Paycheck Deductions",
  hint: "Your income is before taxes, so list what comes out of it in one month. A pay stub shows the amounts for one paycheck. Paid every 2 weeks? Multiply by 26, then divide by 12. If you pay no tax, enter 0. Health insurance and retirement have their own lines below.",
  items: [
    { id: "tax_federal", label: "Federal income tax" },
    { id: "tax_state_local", label: "State and local income tax" },
    { id: "tax_fica", label: "Social Security and Medicare, or self-employment tax" },
    { id: "paycheck_other", label: "Union dues and other required deductions" },
  ],
};

const EXPENSE_CATEGORIES = [
  TAXES,
  {
    name: "Housing",
    items: [
      { id: "mortgage_rent", label: "Mortgage / rent" },
      { id: "property_tax", label: "Property taxes" },
      { id: "homeowners_ins", label: "Homeowners / renters insurance" },
      { id: "hoa", label: "HOA / condo fees" },
      { id: "maintenance", label: "Home maintenance / repairs" },
      { id: "utilities", label: "Utilities (electric, gas, water, trash)" },
      { id: "internet_phone", label: "Internet / phone / cable" },
    ],
  },
  {
    name: "Transportation",
    items: [
      { id: "car_payment", label: "Car payment(s)" },
      { id: "car_insurance", label: "Auto insurance" },
      { id: "gas", label: "Gas / fuel" },
      { id: "car_maintenance", label: "Car maintenance / registration" },
      { id: "parking_tolls", label: "Parking / tolls / transit" },
    ],
  },
  {
    name: "Children",
    items: [
      { id: "childcare", label: "Childcare / daycare / after-school" },
      { id: "child_activities", label: "Activities / sports / lessons" },
      { id: "child_clothing", label: "Children's clothing" },
      { id: "school_expenses", label: "School supplies / tuition / fees" },
      { id: "child_medical", label: "Children's medical / dental / vision (out-of-pocket)" },
      { id: "child_other", label: "Other child-related expenses" },
    ],
  },
  {
    name: "Health & Insurance",
    items: [
      { id: "health_insurance", label: "Health insurance premiums" },
      { id: "medical_copays", label: "Medical / dental / vision (out-of-pocket)" },
      { id: "therapy", label: "Therapy / counseling" },
      { id: "prescriptions", label: "Prescriptions" },
      { id: "life_insurance", label: "Life insurance" },
    ],
  },
  {
    name: "Personal & Living",
    items: [
      { id: "groceries", label: "Groceries / household supplies" },
      { id: "clothing", label: "Clothing (yours)" },
      { id: "personal_care", label: "Personal care / hygiene" },
      { id: "dining", label: "Dining out" },
      { id: "entertainment", label: "Entertainment / recreation" },
      { id: "subscriptions", label: "Subscriptions / memberships" },
      { id: "pets_exp", label: "Pet expenses" },
    ],
  },
  {
    name: "Debt Payments",
    items: [
      { id: "credit_cards", label: "Credit card minimum payments" },
      { id: "student_loans", label: "Student loan payments" },
      { id: "personal_loans", label: "Personal loans" },
      { id: "other_debt", label: "Other debt payments" },
    ],
  },
  {
    name: "Savings & Other",
    items: [
      { id: "retirement_contrib", label: "Retirement contributions" },
      { id: "savings", label: "Savings" },
      { id: "charitable", label: "Charitable / religious giving" },
      { id: "legal_fees", label: "Legal fees (current)" },
      { id: "other_expenses", label: "Other expenses" },
    ],
  },
];

const ASSET_CATEGORIES = [
  { id: "home_value", label: "Primary residence (estimated value)", category: "Real Estate" },
  { id: "other_property", label: "Other real estate", category: "Real Estate" },
  { id: "checking", label: "Checking accounts", category: "Bank Accounts" },
  { id: "savings_acct", label: "Savings accounts", category: "Bank Accounts" },
  { id: "retirement_401k", label: "401(k) / 403(b)", category: "Retirement" },
  { id: "ira", label: "IRA / Roth IRA", category: "Retirement" },
  { id: "pension", label: "Pension (estimated value)", category: "Retirement" },
  { id: "brokerage", label: "Brokerage / investment accounts", category: "Investments" },
  { id: "vehicles", label: "Vehicles (current value)", category: "Personal Property" },
  { id: "business_value", label: "Business interest (estimated value)", category: "Business" },
  { id: "other_assets", label: "Other significant assets", category: "Other" },
];

const DEBT_ITEMS = [
  { id: "mortgage_bal", label: "Mortgage balance", category: "Secured" },
  { id: "home_equity", label: "Home equity loan / HELOC", category: "Secured" },
  { id: "auto_loan", label: "Auto loan(s)", category: "Secured" },
  { id: "credit_card_bal", label: "Credit card balances (total)", category: "Unsecured" },
  { id: "student_loan_bal", label: "Student loans", category: "Unsecured" },
  { id: "personal_loan_bal", label: "Personal loans", category: "Unsecured" },
  { id: "medical_debt", label: "Medical debt", category: "Unsecured" },
  { id: "tax_debt", label: "Tax debt owed", category: "Unsecured" },
  { id: "other_debt_bal", label: "Other debts", category: "Unsecured" },
];

const SECTIONS = [
  { id: "income", label: "Monthly Income" },
  { id: "expenses", label: "Monthly Expenses" },
  { id: "assets", label: "Assets" },
  { id: "debts", label: "Debts" },
  { id: "summary", label: "Summary" },
];

function loadFromStorage() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : {};
  } catch { return {}; }
}

function saveToStorage(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); reportSave(true); } catch { reportSave(false); }
}

/**
 * Reads one amount, such as "1200", "$1,200.50" or "5k", to the cent. Anything else is not guessed at: ok is
 * false, and the amount is left out and marked. It once kept only the digits, so "1200 every 2 weeks" became
 * $12,002. "1.200" is not guessed at either, because it means 1,200 to many people.
 */
export function readMoney(typed) {
  const value = (typed ?? "").trim();
  if (!value) return { amount: 0, ok: true };
  const m = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d*)(\.\d*)?(k)?$/i.exec(value);
  if (!m || !/\d/.test(value) || /^\$?\s*\d{1,3}\.\d{3}$/.test(value)) return { amount: 0, ok: false };
  const amount = Number(m[1].replace(/,/g, "") + (m[2] ?? "")) * (m[3] ? 1000 : 1);
  return { amount: Math.round(amount * 100) / 100, ok: true };
}

function fmt(n) {
  const cents = Math.round(n * 100) % 100 !== 0;
  return (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
}

/** Today on this device's own clock. toISOString() uses UTC, where a US evening is already tomorrow. */
function localDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

// A tile that holds an amount. Two sit side by side when both amounts fit, and each takes its own
// line when they do not, so a large amount never pushes the page sideways on a small screen.
const amountTile = { flex: "1 1 40%", maxWidth: "100%", boxSizing: "border-box" };

function downloadFile(content, filename) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Stands in for a total that would mislead. It is a sentence, not an amount, so it takes a whole line. */
function HeldBack({ title, why }) {
  return (
    <div style={{ ...amountTile, flexBasis: "100%", padding: 16, background: "#fffbeb", borderRadius: 8, border: "1px solid #fde68a", fontSize: 14, color: "#92400e", lineHeight: 1.5 }}>
      <strong>{title}:</strong> {why}
    </div>
  );
}

/** One amount. One that cannot be read is marked when the person leaves the box, not while they type. */
function AmountRow({ id, label, value, onChange, width = 120, fontSize = 14 }) {
  const [editing, setEditing] = useState(false);
  const unread = !editing && !readMoney(value).ok;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 8px", padding: "6px 0", borderBottom: "1px solid #f1f5f9" }}>
      <label htmlFor={id} style={{ flex: "1 1 0", minWidth: 0, fontSize, color: "#1e293b" }}>{label}</label>
      <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
        aria-invalid={unread || undefined} aria-describedby={unread ? `${id}-note` : undefined} placeholder="$0"
        style={{ padding: "6px 10px", border: `1px solid ${unread ? "#b91c1c" : "#cbd5e1"}`, borderRadius: 6, fontSize, width, textAlign: "right", boxSizing: "border-box" }} />
      {unread && <div id={`${id}-note`} role="alert" style={{ flexBasis: "100%", fontSize: 12, color: "#b91c1c", textAlign: "right" }}>Not counted. Type one number, like 1200.</div>}
    </div>
  );
}

export default function FinancialDisclosure() {
  const [values, setValues] = useState(() => loadFromStorage());
  const [section, setSection] = useState(0);

  useEffect(() => { saveToStorage(values); }, [values]);

  const set = (id, val) => setValues({ ...values, [id]: val });
  const get = (id) => values[id] || "";
  const getNum = (id) => readMoney(values[id]).amount;

  const totalIncome = INCOME_FIELDS.reduce((s, f) => s + getNum(f.id), 0);
  const totalExpenses = EXPENSE_CATEGORIES.reduce((s, cat) => s + cat.items.reduce((s2, i) => s2 + getNum(i.id), 0), 0);
  const totalAssets = ASSET_CATEGORIES.reduce((s, a) => s + getNum(a.id), 0);
  const totalDebts = DEBT_ITEMS.reduce((s, d) => s + getNum(d.id), 0);

  // A total that would mislead is held back, with the reason. null means it is not shown.
  const unreadIn = (items) => items.filter((i) => !readMoney(values[i.id]).ok);
  const unreadMonthly = unreadIn([...INCOME_FIELDS, ...EXPENSE_CATEGORIES.flatMap((cat) => cat.items)]);
  const unreadWorth = unreadIn([...ASSET_CATEGORIES, ...DEBT_ITEMS]);
  const unread = [...unreadMonthly, ...unreadWorth].map((i) => `${i.label}: "${values[i.id].trim()}"`);
  const needsTaxes = totalIncome > 0 && !TAXES.items.some((i) => (values[i.id] ?? "").trim());
  const monthlyBalance = unreadMonthly.length > 0 || needsTaxes ? null : totalIncome - totalExpenses;
  const netWorth = unreadWorth.length > 0 ? null : totalAssets - totalDebts;
  const FIX_FIRST = "Fix the amounts that could not be read first.";
  const whyNoBalance = unreadMonthly.length > 0 ? FIX_FIRST : "Add your taxes first, at the top of Monthly Expenses. Your income is before taxes, so this cannot show what is left. If you pay no tax, enter 0.";

  const clearAll = () => { setValues({}); setSection(0); };

  const exportReport = () => {
    const lines = [
      "FINANCIAL DISCLOSURE WORKSHEET",
      "=".repeat(50),
      "Generated: " + new Date().toLocaleDateString(),
      "CONFIDENTIAL — For mediation preparation only",
      "",
      ...(unread.length > 0 ? ["NOT COUNTED BELOW, BECAUSE THEY COULD NOT BE READ:", ...unread.map((u) => "  - " + u), ""] : []),
      "MONTHLY INCOME, BEFORE TAXES: " + fmt(totalIncome),
      "-".repeat(30),
    ];
    INCOME_FIELDS.forEach((f) => {
      const v = getNum(f.id);
      if (v > 0) lines.push("  " + f.label + ": " + fmt(v));
    });
    lines.push("");
    lines.push("MONTHLY EXPENSES: " + fmt(totalExpenses));
    lines.push("-".repeat(30));
    EXPENSE_CATEGORIES.forEach((cat) => {
      const catTotal = cat.items.reduce((s, i) => s + getNum(i.id), 0);
      if (catTotal > 0) {
        lines.push("  " + cat.name + ": " + fmt(catTotal));
        cat.items.forEach((i) => {
          const v = getNum(i.id);
          if (v > 0) lines.push("    " + i.label + ": " + fmt(v));
        });
      }
    });
    lines.push("");
    lines.push("MONTHLY BALANCE: " + (monthlyBalance !== null ? fmt(monthlyBalance) + (monthlyBalance >= 0 ? " (surplus)" : " (deficit)")
      : unreadMonthly.length > 0 ? "not shown. Some amounts could not be read."
        : "not shown. The income above is before taxes, and taxes were left blank."));
    lines.push("");
    lines.push("ASSETS: " + fmt(totalAssets));
    lines.push("-".repeat(30));
    ASSET_CATEGORIES.forEach((a) => {
      const v = getNum(a.id);
      if (v > 0) lines.push("  " + a.label + ": " + fmt(v));
    });
    lines.push("");
    lines.push("DEBTS: " + fmt(totalDebts));
    lines.push("-".repeat(30));
    DEBT_ITEMS.forEach((d) => {
      const v = getNum(d.id);
      if (v > 0) lines.push("  " + d.label + ": " + fmt(v));
    });
    lines.push("");
    lines.push("NET WORTH: " + (netWorth !== null ? fmt(netWorth) : "not shown. Some amounts could not be read."));
    lines.push("");
    lines.push("NOTE: This worksheet is for your personal mediation preparation.");
    lines.push("Accuracy matters — incomplete or inaccurate financial disclosure");
    lines.push("can delay mediation and increase costs. Consult your attorney");
    lines.push("about any required formal financial disclosures in your jurisdiction.");
    downloadFile(lines.join("\n"), "financial-disclosure-" + localDay() + ".txt");
  };

  const cardStyle = { padding: 16, marginBottom: 16, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" };
  const btnPrimary = { padding: "8px 20px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontSize: 13 };
  const btnSecondary = { padding: "8px 20px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, color: "#475569" };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e293b" }}>Financial Disclosure Worksheet</h2>
      <EducationalNotice />
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#475569" }}>Organize your finances before mediation. Complete disclosure saves sessions and money.</p>

      <div style={{ display: "flex", gap: 4, marginBottom: 20, flexWrap: "wrap" }}>
        {SECTIONS.map((s, i) => (
          <button key={s.id} onClick={() => setSection(i)} aria-current={section === i ? "step" : undefined} style={{
            minHeight: 24, padding: "4px 12px", borderRadius: 12, fontSize: 12, cursor: "pointer",
            border: section === i ? "2px solid #2563eb" : "1px solid #e2e8f0",
            background: section === i ? "#dbeafe" : "#fff",
            color: section === i ? "#1e40af" : "#475569",
            fontWeight: section === i ? 600 : 400,
          }}>{s.label}</button>
        ))}
      </div>

      {/* At-a-glance bar */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(max(110px, 22%), 1fr))", gap: 8, marginBottom: 16 }}>
        <div style={{ textAlign: "center", padding: 10, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#166534", overflowWrap: "break-word" }}>{fmt(totalIncome)}</div>
          <div style={{ fontSize: 11, color: "#166534" }}>Income Before Taxes</div>
        </div>
        <div style={{ textAlign: "center", padding: 10, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#b91c1c", overflowWrap: "break-word" }}>{fmt(totalExpenses)}</div>
          <div style={{ fontSize: 11, color: "#991b1b" }}>Monthly Expenses</div>
        </div>
        <div style={{ textAlign: "center", padding: 10, background: totalAssets > 0 ? "#eff6ff" : "#f8fafc", borderRadius: 8, border: "1px solid #bfdbfe" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#1d4ed8", overflowWrap: "break-word" }}>{fmt(totalAssets)}</div>
          <div style={{ fontSize: 11, color: "#1e40af" }}>Assets</div>
        </div>
        <div style={{ textAlign: "center", padding: 10, background: "#fefce8", borderRadius: 8, border: "1px solid #fde68a" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#854d0e", overflowWrap: "break-word" }}>{fmt(totalDebts)}</div>
          <div style={{ fontSize: 11, color: "#854d0e" }}>Debts</div>
        </div>
      </div>

      {/* Section 0: Income */}
      {section === 0 && (
        <div>
          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 12px", fontSize: 16, color: "#0f172a" }}>Monthly Income</h3>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: "#475569", lineHeight: 1.5 }}>Enter gross (before-tax) amounts for one month. Use an average for irregular income. Paid every 2 weeks? Multiply one paycheck by 26, then divide by 12. Paid every week? Multiply by 52, then divide by 12.</p>
            {INCOME_FIELDS.map((f) => <AmountRow key={f.id} id={"inc-" + f.id} label={f.label} value={get(f.id)} onChange={(v) => set(f.id, v)} />)}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0 0", fontWeight: 700, fontSize: 15, color: "#0f172a" }}>
              <span>Total Monthly Income</span>
              <span>{fmt(totalIncome)}</span>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button onClick={() => setSection(1)} style={btnPrimary}>Next: Monthly Expenses</button>
          </div>
        </div>
      )}

      {/* Section 1: Expenses */}
      {section === 1 && (
        <div>
          {EXPENSE_CATEGORIES.map((cat) => {
            const catTotal = cat.items.reduce((s, i) => s + getNum(i.id), 0);
            return (
              <div key={cat.name} style={cardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <h3 style={{ margin: 0, fontSize: 15, color: "#0f172a" }}>{cat.name}</h3>
                  {catTotal > 0 && <span style={{ fontSize: 13, fontWeight: 600, color: "#475569" }}>{fmt(catTotal)}</span>}
                </div>
                {cat.hint && <p style={{ margin: "0 0 8px", fontSize: 13, color: "#475569", lineHeight: 1.5 }}>{cat.hint}</p>}
                {cat.items.map((item) => <AmountRow key={item.id} id={"exp-" + item.id} label={item.label} value={get(item.id)} onChange={(v) => set(item.id, v)} width={100} fontSize={13} />)}
              </div>
            );
          })}
          {monthlyBalance === null ? <div style={{ marginBottom: 16 }}><HeldBack title="Monthly Balance" why={whyNoBalance} /></div> : (
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: 12, background: monthlyBalance >= 0 ? "#f0fdf4" : "#fef2f2", borderRadius: 8, marginBottom: 16, fontWeight: 700 }}>
              <span style={{ color: "#0f172a" }}>Monthly Balance (Income - Expenses)</span>
              <span style={{ color: monthlyBalance >= 0 ? "#166534" : "#b91c1c" }}>{fmt(monthlyBalance)} {monthlyBalance >= 0 ? "(surplus)" : "(deficit)"}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button onClick={() => setSection(0)} style={btnSecondary}>Back</button>
            <button onClick={() => setSection(2)} style={btnPrimary}>Next: Assets</button>
          </div>
        </div>
      )}

      {/* Section 2: Assets */}
      {section === 2 && (
        <div>
          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 4px", fontSize: 16, color: "#0f172a" }}>Assets</h3>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: "#475569" }}>Enter current estimated values. Include both marital and separate property — your mediator can help sort out what's what.</p>
            {["Real Estate", "Bank Accounts", "Retirement", "Investments", "Personal Property", "Business", "Other"].filter((cat) => ASSET_CATEGORIES.some((a) => a.category === cat)).map((cat) => {
              const items = ASSET_CATEGORIES.filter((a) => a.category === cat);
              return (
                <div key={cat} style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>{cat}</div>
                  {items.map((a) => <AmountRow key={a.id} id={"asset-" + a.id} label={a.label} value={get(a.id)} onChange={(v) => set(a.id, v)} />)}
                </div>
              );
            })}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0 0", fontWeight: 700, fontSize: 15, color: "#0f172a" }}>
              <span>Total Assets</span>
              <span>{fmt(totalAssets)}</span>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button onClick={() => setSection(1)} style={btnSecondary}>Back</button>
            <button onClick={() => setSection(3)} style={btnPrimary}>Next: Debts</button>
          </div>
        </div>
      )}

      {/* Section 3: Debts */}
      {section === 3 && (
        <div>
          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 4px", fontSize: 16, color: "#0f172a" }}>Debts & Liabilities</h3>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: "#475569" }}>Enter current balances owed.</p>
            {["Secured", "Unsecured"].map((cat) => {
              const items = DEBT_ITEMS.filter((d) => d.category === cat);
              return (
                <div key={cat} style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>{cat} Debt</div>
                  {items.map((d) => <AmountRow key={d.id} id={"debt-" + d.id} label={d.label} value={get(d.id)} onChange={(v) => set(d.id, v)} />)}
                </div>
              );
            })}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0 0", fontWeight: 700, fontSize: 15, color: "#0f172a" }}>
              <span>Total Debts</span>
              <span>{fmt(totalDebts)}</span>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button onClick={() => setSection(2)} style={btnSecondary}>Back</button>
            <button onClick={() => setSection(4)} style={btnPrimary}>View Summary</button>
          </div>
        </div>
      )}

      {/* Section 4: Summary */}
      {section === 4 && (
        <div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 18, color: "#0f172a" }}>Financial Summary</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button onClick={exportReport} style={{ ...btnPrimary, background: "#15803d" }} aria-label="Download financial summary">Download</button>
              <EraseButton label="Start Over" what="every amount you entered" onErase={clearAll} style={{ ...btnSecondary, fontSize: 12 }} />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div style={{ ...amountTile, padding: 16, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#166534", overflowWrap: "break-word" }}>{fmt(totalIncome)}</div>
              <div style={{ fontSize: 12, color: "#166534" }}>Monthly Income, Before Taxes</div>
            </div>
            <div style={{ ...amountTile, padding: 16, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#b91c1c", overflowWrap: "break-word" }}>{fmt(totalExpenses)}</div>
              <div style={{ fontSize: 12, color: "#991b1b" }}>Monthly Expenses</div>
            </div>
            {monthlyBalance === null ? <HeldBack title="Monthly Balance" why={whyNoBalance} /> : (
              <div style={{ ...amountTile, padding: 16, background: monthlyBalance >= 0 ? "#f0fdf4" : "#fef2f2", borderRadius: 8, border: "1px solid " + (monthlyBalance >= 0 ? "#bbf7d0" : "#fecaca") }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: monthlyBalance >= 0 ? "#166534" : "#b91c1c", overflowWrap: "break-word" }}>{fmt(monthlyBalance)}</div>
                <div style={{ fontSize: 12, color: monthlyBalance >= 0 ? "#166534" : "#991b1b" }}>Monthly Balance {monthlyBalance >= 0 ? "(surplus)" : "(deficit)"}</div>
              </div>
            )}
            {netWorth === null ? <HeldBack title="Net Worth" why={FIX_FIRST} /> : (
              <div style={{ ...amountTile, padding: 16, background: netWorth >= 0 ? "#eff6ff" : "#fef2f2", borderRadius: 8, border: "1px solid " + (netWorth >= 0 ? "#bfdbfe" : "#fecaca") }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: netWorth >= 0 ? "#1d4ed8" : "#b91c1c", overflowWrap: "break-word" }}>{fmt(netWorth)}</div>
                <div style={{ fontSize: 12, color: netWorth >= 0 ? "#1e40af" : "#991b1b" }}>Net Worth {netWorth >= 0 ? "(positive)" : "(negative)"}</div>
              </div>
            )}
          </div>

          {unread.length > 0 && (
            <div style={{ padding: 12, marginBottom: 16, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, fontSize: 13, color: "#991b1b", lineHeight: 1.5 }}>
              <strong>Not counted, because they could not be read:</strong>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{unread.map((u) => <li key={u}>{u}</li>)}</ul>
            </div>
          )}

          {/* Expense breakdown */}
          <div style={cardStyle}>
            <h4 style={{ margin: "0 0 8px", fontSize: 15, color: "#0f172a" }}>Expense Breakdown</h4>
            {EXPENSE_CATEGORIES.filter((cat) => cat.items.reduce((s, i) => s + getNum(i.id), 0) > 0).map((cat) => {
              const catTotal = cat.items.reduce((s, i) => s + getNum(i.id), 0);
              const pct = totalExpenses > 0 ? Math.round((catTotal / totalExpenses) * 100) : 0;
              return (
                <div key={cat.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0" }}>
                  <span style={{ fontSize: 13, color: "#334155" }}>{cat.name}</span>
                  <span style={{ fontSize: 13, color: "#475569" }}>{fmt(catTotal)} ({pct}%)</span>
                </div>
              );
            })}
          </div>

          <div style={{ padding: 12, background: "#fffbeb", borderRadius: 8, fontSize: 12, color: "#92400e", marginBottom: 12 }}>
            <strong>Important:</strong> This is your personal worksheet. Accuracy matters — incomplete or inaccurate financial disclosure can delay mediation and increase costs. Your mediator may ask you to provide supporting documents for the figures above.
          </div>
          <div style={{ padding: 12, background: "#eff6ff", borderRadius: 8, fontSize: 12, color: "#1e40af" }}>
            Download this summary and bring it to your mediation session. Consider sharing it with your attorney if you have one.
          </div>
          <div style={{ display: "flex", justifyContent: "flex-start", marginTop: 16 }}>
            <button onClick={() => setSection(3)} style={btnSecondary}>Back</button>
          </div>
        </div>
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
