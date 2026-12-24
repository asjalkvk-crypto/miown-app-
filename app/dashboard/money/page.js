"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";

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
  // try to pull a merchant-ish name after "to"/"at"/"from" for the note
  const noteMatch = t.match(/(?:to|at|from)\s+([A-Za-z0-9 .&'-]{3,30})/i);
  const note = noteMatch ? noteMatch[1].trim() : "";
  return { amount, kind, category, note };
}

export default function MoneyPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState(null);
  const [profile, setProfile] = useState(null);
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [parsed, setParsed] = useState(null);
  const thisMonth = localDateStr().slice(0, 7);

  async function loadAll() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user.id);
    const { data: p } = await supabase.from("profiles").select("budget").eq("id", user.id).maybeSingle();
    setProfile(p);
    const { data: t } = await supabase.from("transactions").select("*").order("txn_date", { ascending: false });
    setTxns(t || []);
    setLoading(false);
  }
  useEffect(() => { loadAll(); }, []);

  const monthTxns = useMemo(() => txns.filter(t => monthKey(t.txn_date) === thisMonth), [txns, thisMonth]);
  const spent = monthTxns.filter(t => t.kind === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const income = monthTxns.filter(t => t.kind === "income").reduce((s, t) => s + Number(t.amount), 0);
  const budget = Number(profile?.budget || 0);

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

  function handleParse() {
    setParsed(parsePaymentText(pasteText));
  }
  async function confirmParsed() {
    if (!parsed) return;
    await supabase.from("transactions").insert({
      user_id: userId, amount: parsed.amount, kind: parsed.kind, category: parsed.category,
      note: parsed.note, txn_date: localDateStr(),
    });
    setParsed(null); setPasteText("");
    loadAll();
  }

  if (loading) return <div className="muted">Loading…</div>;

  // Month-end advice — plain logic from the user's own data, no AI call.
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
        {advice && (
          <div className="empty" style={{ marginTop: 10 }}>
            <b>Month-end advice</b>
            <span className="muted">{advice}</span>
          </div>
        )}
      </div>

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
    </div>
  );
}
