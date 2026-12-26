"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";
import { SpendingChart, RecurringBills } from "./extras";

const QUICK_CATEGORIES = ["Food", "Travel", "Bills", "Shopping", "Health", "Other"];

// Plain keyword matching — no AI call, just a merchant/word lookup table.
const CATEGORY_HINTS = [
  ["Food", ["swiggy", "zomato", "food", "restaurant", "cafe", "dominos", "pizza", "grocery", "bigbasket", "zepto", "blinkit", "dmart"]],
  ["Travel", ["uber", "ola", "irctc", "railway", "flight", "indigo", "redbus", "metro", "petrol", "fuel", "cab"]],
  ["Bills", ["electricity", "recharge", "broadband", "wifi", "airtel", "jio", "vi ", "bill", "dth", "gas"]],
  ["Shopping", ["amazon", "flipkart", "myntra", "ajio", "shop", "mall"]],
  ["Health", ["pharmacy", "hospital", "clinic", "medic", "apollo", "medplus"]],
];

function inr(n) { return "₹" + Math.round(+n || 0).toLocaleString("en-IN"); }
function monthKey(d) { return String(d).slice(0, 7); }

// Parses the kind of plain-text alert banks/UPI apps (GPay, PhonePe, SMS) send —
// just regex + keyword matching, no paid AI call involved.
function parsePaymentText(text) {
  if (!text || !text.trim()) return null;
  const t = text.trim();
  const amountMatch = t.match(/(?:rs\.?|inr|₹)\s?([\d,]+(?:\.\d{1,2})?)/i);
  if (!amountMatch) return null;
  const amount = parseFloat(amountMatch[1].replace(/,/g, ""));
  if (!amount) return null;
  const lower = t.toLowerCase();
  const kind = /credited|received|refund/.test(lower) ? "income" : "expense";
  let category = "Other";
  for (const [cat, words] of CATEGORY_HINTS) {
    if (words.some(w => lower.includes(w))) { category = cat; break; }
  }
  const noteMatch = t.match(/(?:to|at|from)\s+([A-Za-z0-9 .&'-]{3,30})/i);
  const note = noteMatch ? noteMatch[1].trim() : "";
  return { amount, kind, category, note };
}

export default function MoneyPage() {
  const supabase = createClient();
  const [tab, setTab] = useState("overview"); // overview | budgets | debts
  const [userId, setUserId] = useState(null);
  const [profile, setProfile] = useState(null);
  const [txns, setTxns] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [debts, setDebts] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [parsed, setParsed] = useState(null);
  const thisMonth = localDateStr().slice(0, 7);

  async function loadAll() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user.id);
    const [{ data: p }, { data: t }, { data: b }, { data: d }, { data: pays }] = await Promise.all([
      supabase.from("profiles").select("budget").eq("id", user.id).maybeSingle(),
      supabase.from("transactions").select("*").order("txn_date", { ascending: false }),
      supabase.from("budget_categories").select("*").order("category"),
      supabase.from("debts").select("*").eq("archived", false).order("created_at", { ascending: false }),
      supabase.from("debt_payments").select("*"),
    ]);
    setProfile(p);
    setTxns(t || []);
    setBudgets(b || []);
    setDebts(d || []);
    setPayments(pays || []);
    setLoading(false);
  }
  useEffect(() => { loadAll(); }, []);

  const monthTxns = useMemo(() => txns.filter(t => monthKey(t.txn_date) === thisMonth), [txns, thisMonth]);
  const spent = monthTxns.filter(t => t.kind === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const income = monthTxns.filter(t => t.kind === "income").reduce((s, t) => s + Number(t.amount), 0);
  const budget = Number(profile?.budget || 0);

  const spentByCategory = useMemo(() => {
    const map = {};
    monthTxns.filter(t => t.kind === "expense").forEach(t => {
      map[t.category] = (map[t.category] || 0) + Number(t.amount);
    });
    return map;
  }, [monthTxns]);

  const paymentsByDebt = useMemo(() => {
    const map = {};
    payments.forEach(p => { map[p.debt_id] = (map[p.debt_id] || 0) + Number(p.amount); });
    return map;
  }, [payments]);

  const owedByMe = debts.filter(d => d.direction === "owe");
  const owedToMe = debts.filter(d => d.direction === "owed");
  const totalIOwe = owedByMe.reduce((s, d) => s + (Number(d.principal_amount) - (paymentsByDebt[d.id] || 0)), 0);
  const totalOwedToMe = owedToMe.reduce((s, d) => s + (Number(d.principal_amount) - (paymentsByDebt[d.id] || 0)), 0);

  async function addTxn(e) {
    e.preventDefault();
    const amount = parseFloat(e.target.amount.value);
    if (!amount) return;
    await supabase.from("transactions").insert({
      user_id: userId, amount, kind: e.target.kind.value, category: e.target.category.value || "Other",
      note: e.target.note.value || "", txn_date: e.target.txn_date.value || localDateStr(),
    });
    e.target.reset();
    setCategory("");
    loadAll();
  }
  async function delTxn(id) { await supabase.from("transactions").delete().eq("id", id); loadAll(); }
  async function saveBudget(e) {
    e.preventDefault();
    const budget = parseFloat(e.target.budget.value) || 0;
    await supabase.from("profiles").update({ budget }).eq("id", userId);
    loadAll();
  }

  function handleParse() { setParsed(parsePaymentText(pasteText)); }
  async function confirmParsed() {
    if (!parsed) return;
    await supabase.from("transactions").insert({
      user_id: userId, amount: parsed.amount, kind: parsed.kind, category: parsed.category,
      note: parsed.note, txn_date: localDateStr(),
    });
    setParsed(null); setPasteText("");
    loadAll();
  }

  async function addBudgetCategory(e) {
    e.preventDefault();
    const category = e.target.category.value.trim();
    const monthly_limit = parseFloat(e.target.monthly_limit.value);
    if (!category || !monthly_limit) return;
    await supabase.from("budget_categories").upsert(
      { user_id: userId, category, monthly_limit },
      { onConflict: "user_id,category" }
    );
    e.target.reset();
    loadAll();
  }
  async function delBudgetCategory(id) { await supabase.from("budget_categories").delete().eq("id", id); loadAll(); }

  async function addDebt(e) {
    e.preventDefault();
    const party_name = e.target.party_name.value.trim();
    const principal_amount = parseFloat(e.target.principal_amount.value);
    if (!party_name || !principal_amount) return;
    await supabase.from("debts").insert({
      user_id: userId,
      direction: e.target.direction.value,
      party_name,
      principal_amount,
      interest_rate: e.target.interest_rate.value ? parseFloat(e.target.interest_rate.value) : null,
      due_date: e.target.due_date.value || null,
      notes: e.target.notes.value || "",
      remind: e.target.remind.checked,
    });
    e.target.reset();
    loadAll();
  }
  async function logPayment(debtId, amountStr) {
    const amount = parseFloat(amountStr);
    if (!amount) return;
    await supabase.from("debt_payments").insert({ debt_id: debtId, user_id: userId, amount, payment_date: localDateStr() });
    loadAll();
  }
  async function archiveDebt(id) { await supabase.from("debts").update({ archived: true }).eq("id", id); loadAll(); }

  if (loading) return <div className="muted">Loading…</div>;

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const paceSpend = dayOfMonth > 0 ? (spent / dayOfMonth) * daysInMonth : spent;
  let advice = null;
  if (budget > 0) {
    if (spent > budget) {
      advice = `You've already gone ${inr(spent - budget)} over your ${inr(budget)} budget this month.`;
    } else if (paceSpend > budget * 1.05) {
      advice = `At this pace you'll land around ${inr(paceSpend)} by month-end — above your ${inr(budget)} budget. Might be worth easing off for the rest of the month.`;
    } else if (dayOfMonth >= daysInMonth - 3) {
      advice = `You're on track to finish the month at about ${inr(paceSpend)}, under your ${inr(budget)} budget. Nicely done.`;
    }
  } else if (monthTxns.length >= 5) {
    advice = `You've logged ${monthTxns.length} transactions this month. Set a monthly budget above to get pace and overspend warnings.`;
  }

  return (
    <div>
      <h1>Money</h1>

      <div className="row" style={{ gap: 6, margin: "14px 0" }}>
        <button className={`chip ${tab === "overview" ? "on" : ""}`} onClick={() => setTab("overview")}>Overview</button>
        <button className={`chip ${tab === "budgets" ? "on" : ""}`} onClick={() => setTab("budgets")}>Budgets</button>
        <button className={`chip ${tab === "debts" ? "on" : ""}`} onClick={() => setTab("debts")}>Debts</button>
      </div>

      {tab === "overview" && (
        <>
          <div className="panel" style={{ margin: "16px 0" }}>
            <div className="row" style={{ alignItems: "center", gap: 18 }}>
              {budget > 0 && (() => {
                const pct = Math.min(100, (spent / budget) * 100);
                const r = 34, c = 2 * Math.PI * r;
                const over = spent > budget;
                return (
                  <svg width="88" height="88" viewBox="0 0 88 88" style={{ flexShrink: 0 }}>
                    <circle cx="44" cy="44" r={r} fill="none" stroke="var(--line, #e4ddc9)" strokeWidth="9" />
                    <circle
                      cx="44" cy="44" r={r} fill="none"
                      stroke={over ? "var(--bad)" : "var(--basil, #355E2E)"}
                      strokeWidth="9" strokeLinecap="round"
                      strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c}
                      transform="rotate(-90 44 44)"
                    />
                    <text x="44" y="49" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">{Math.round(pct)}%</text>
                  </svg>
                );
              })()}
              <div style={{ flex: 1 }}>
                <p className="big" style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: "2.4rem", margin: 0 }}>{inr(spent)}</p>
                <p className="muted small">spent this month{budget ? ` of a ${inr(budget)} budget` : ""}</p>
              </div>
            </div>
            <form onSubmit={saveBudget} className="row" style={{ marginTop: 8 }}>
              <label className="fld" style={{ flex: 1 }}><span>Monthly budget</span><input name="budget" type="number" defaultValue={budget || ""} /></label>
              <button className="btn small ghost" type="submit" style={{ alignSelf: "flex-end" }}>Save</button>
            </form>
            <p className="small muted">Income this month: {inr(income)}</p>
            {(totalIOwe > 0 || totalOwedToMe > 0) && (
              <p className="small muted">
                {totalIOwe > 0 ? `You owe ${inr(totalIOwe)}` : ""}{totalIOwe > 0 && totalOwedToMe > 0 ? " · " : ""}{totalOwedToMe > 0 ? `Owed to you: ${inr(totalOwedToMe)}` : ""}
              </p>
            )}
            {advice && (
              <div className="empty" style={{ marginTop: 10 }}>
                <b>Month-end advice</b>
                <span className="muted">{advice}</span>
              </div>
            )}
          </div>

          <SpendingChart txns={txns} />
          <RecurringBills userId={userId} onPaid={loadAll} />

          <div className="panel" style={{ marginBottom: 16 }}>
            <h2>Paste a GPay or SMS alert</h2>
            <p className="muted small">Paste the payment notification text and MIOWN will pull out the amount and guess the category — no typing needed. This is plain text matching done on your device, not an AI service.</p>
            <textarea
              value={pasteText}
              onChange={e => { setPasteText(e.target.value); setParsed(null); }}
              placeholder={`e.g. "Rs.250.00 debited from a/c XX1234 to SWIGGY via UPI"`}
              rows={3}
              style={{ width: "100%", resize: "vertical" }}
            />
            <div className="row" style={{ marginTop: 8 }}>
              <button type="button" className="btn small" onClick={handleParse} disabled={!pasteText.trim()}>Read it</button>
            </div>
            {parsed === null && pasteText.trim() === "" ? null : parsed === null ? (
              <p className="muted small" style={{ marginTop: 8 }}>Couldn't find an amount in that text — try pasting the full message.</p>
            ) : parsed && (
              <div className="item" style={{ marginTop: 10 }}>
                <div className="item-main">
                  <b>{parsed.category}</b>
                  <span className="meta">{parsed.note ? parsed.note + " · " : ""}{parsed.kind === "income" ? "Money in" : "Money out"}</span>
                </div>
                <b style={{ color: parsed.kind === "income" ? "var(--good)" : undefined }}>{parsed.kind === "income" ? "+" : "-"}{inr(parsed.amount)}</b>
                <div className="item-acts"><button className="icon-btn" onClick={confirmParsed}>Add</button></div>
              </div>
            )}
          </div>

          <div className="panel">
            <form onSubmit={addTxn} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div className="row">
                <label className="fld" style={{ flex: 1 }}><span>Amount</span><input name="amount" type="number" step="0.01" required /></label>
                <label className="fld" style={{ flex: 1 }}><span>Type</span><select name="kind" defaultValue="expense"><option value="expense">Expense</option><option value="income">Income</option></select></label>
              </div>
              <div className="row">
                <label className="fld" style={{ flex: 1 }}><span>Category</span><input name="category" value={category} onChange={e => setCategory(e.target.value)} placeholder="Food, Bills…" /></label>
                <label className="fld" style={{ flex: 1 }}><span>Date</span><input name="txn_date" type="date" defaultValue={localDateStr()} /></label>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {QUICK_CATEGORIES.map(c => (
                  <button key={c} type="button" className={`chip ${category === c ? "on" : ""}`} onClick={() => setCategory(c)}>{c}</button>
                ))}
              </div>
              <label className="fld"><span>Note</span><input name="note" /></label>
              <button className="btn small" type="submit">Add transaction</button>
            </form>
            <div className="list" style={{ marginTop: 10 }}>
              {txns.map(t => (
                <div key={t.id} className="item">
                  <div className="item-main"><b>{t.category}</b><span className="meta">{t.txn_date}{t.note ? " · " + t.note : ""}</span></div>
                  <b style={{ color: t.kind === "income" ? "var(--good)" : undefined }}>{t.kind === "income" ? "+" : "-"}{inr(t.amount)}</b>
                  <div className="item-acts"><button className="icon-btn" onClick={() => delTxn(t.id)}>Delete</button></div>
                </div>
              ))}
              {!txns.length && <p className="muted small">No transactions yet.</p>}
            </div>
          </div>
        </>
      )}

      {tab === "budgets" && (
        <div className="panel" style={{ margin: "16px 0" }}>
          <h2>Category budgets</h2>
          <p className="muted small">Set a monthly cap per category, separate from your overall budget above. Spending is pulled from the transactions you've already logged.</p>
          <form onSubmit={addBudgetCategory} className="row" style={{ marginTop: 6 }}>
            <label className="fld" style={{ flex: 1 }}><span>Category</span><input name="category" placeholder="Food, Travel…" required /></label>
            <label className="fld" style={{ flex: 1 }}><span>Monthly limit</span><input name="monthly_limit" type="number" step="1" required /></label>
            <button className="btn small" type="submit" style={{ alignSelf: "flex-end" }}>Set</button>
          </form>

          <div className="list" style={{ marginTop: 10 }}>
            {budgets.map(b => {
              const used = spentByCategory[b.category] || 0;
              const pct = Math.min(100, (used / Number(b.monthly_limit)) * 100);
              const over = used > Number(b.monthly_limit);
              return (
                <div key={b.id} className="item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <b>{b.category}</b>
                    <div className="row" style={{ gap: 8 }}>
                      <span style={{ color: over ? "var(--bad)" : undefined }}>{inr(used)} / {inr(b.monthly_limit)}</span>
                      <button className="icon-btn" onClick={() => delBudgetCategory(b.id)}>Delete</button>
                    </div>
                  </div>
                  <div style={{ height: 8, borderRadius: 6, background: "var(--line, #e4ddc9)", overflow: "hidden" }}>
                    <div style={{ width: `${pct}%`, height: "100%", background: over ? "var(--bad)" : "var(--basil, #355E2E)" }} />
                  </div>
                  {over && <span className="small" style={{ color: "var(--bad)" }}>Over by {inr(used - Number(b.monthly_limit))} this month</span>}
                </div>
              );
            })}
            {!budgets.length && <p className="muted small">No category budgets yet — add one above (e.g. "Food", ₹6000).</p>}
          </div>
        </div>
      )}

      {tab === "debts" && (
        <div style={{ margin: "16px 0", display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="panel">
            <h2>Add a debt</h2>
            <form onSubmit={addDebt} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div className="row">
                <label className="fld" style={{ flex: 1 }}><span>This is</span>
                  <select name="direction" defaultValue="owe">
                    <option value="owe">Money I owe</option>
                    <option value="owed">Money owed to me</option>
                  </select>
                </label>
                <label className="fld" style={{ flex: 1 }}><span>Who / what</span><input name="party_name" placeholder="HDFC loan, Rahul, EMI…" required /></label>
              </div>
              <div className="row">
                <label className="fld" style={{ flex: 1 }}><span>Amount</span><input name="principal_amount" type="number" step="0.01" required /></label>
                <label className="fld" style={{ flex: 1 }}><span>Interest rate % (optional)</span><input name="interest_rate" type="number" step="0.01" /></label>
              </div>
              <div className="row">
                <label className="fld" style={{ flex: 1 }}><span>Due date (optional)</span><input name="due_date" type="date" /></label>
                <label className="fld" style={{ flex: 1 }}><span>Notes</span><input name="notes" /></label>
              </div>
              <label className="row" style={{ gap: 8, alignItems: "center" }}>
                <input type="checkbox" name="remind" defaultChecked />
                <span className="small">Remind me (1 day before and on the due date)</span>
              </label>
              <button className="btn small" type="submit">Add debt</button>
            </form>
          </div>

          <div className="panel">
            <h2>Money I owe {totalIOwe > 0 && <span className="muted small">— total {inr(totalIOwe)}</span>}</h2>
            <DebtList debts={owedByMe} paymentsByDebt={paymentsByDebt} onPay={logPayment} onArchive={archiveDebt} />
          </div>

          <div className="panel">
            <h2>Owed to me {totalOwedToMe > 0 && <span className="muted small">— total {inr(totalOwedToMe)}</span>}</h2>
            <DebtList debts={owedToMe} paymentsByDebt={paymentsByDebt} onPay={logPayment} onArchive={archiveDebt} />
          </div>
        </div>
      )}
    </div>
  );
}

function DebtList({ debts, paymentsByDebt, onPay, onArchive }) {
  const [payInput, setPayInput] = useState({});
  if (!debts.length) return <p className="muted small">Nothing here yet.</p>;
  return (
    <div className="list">
      {debts.map(d => {
        const paid = paymentsByDebt[d.id] || 0;
        const remaining = Math.max(0, Number(d.principal_amount) - paid);
        const pct = Math.min(100, (paid / Number(d.principal_amount)) * 100);
        return (
          <div key={d.id} className="item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <b>{d.party_name}</b>
                <div className="meta">
                  {d.interest_rate ? `${d.interest_rate}% interest · ` : ""}
                  {d.due_date ? `Due ${d.due_date} · ` : ""}
                  {d.notes}
                </div>
              </div>
              <b>{inr(remaining)} left</b>
            </div>
            <div style={{ height: 8, borderRadius: 6, background: "var(--line, #e4ddc9)", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, height: "100%", background: "var(--basil, #355E2E)" }} />
            </div>
            <div className="row" style={{ gap: 8 }}>
              <input
                type="number" placeholder="Log a payment" style={{ flex: 1 }}
                value={payInput[d.id] || ""}
                onChange={e => setPayInput(prev => ({ ...prev, [d.id]: e.target.value }))}
              />
              <button className="btn small ghost" onClick={() => { onPay(d.id, payInput[d.id]); setPayInput(prev => ({ ...prev, [d.id]: "" })); }}>Add payment</button>
              {remaining <= 0 && <button className="btn small" onClick={() => onArchive(d.id)}>Paid off — archive</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
