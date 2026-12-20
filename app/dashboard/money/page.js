"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";

const QUICK_CATEGORIES = ["Food", "Travel", "Bills", "Shopping", "Health", "Other"];

function inr(n) { return "₹" + Math.round(+n || 0).toLocaleString("en-IN"); }
function monthKey(d) { return String(d).slice(0, 7); }

export default function MoneyPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState(null);
  const [profile, setProfile] = useState(null);
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const thisMonth = localDateStr().slice(0, 7);

  async function loadAll() {
    const { data: { user } } = await supabase.auth.getUser();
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

  if (loading) return <div className="muted">Loading…</div>;

  return (
    <div>
      <h1>Money</h1>
      <div className="panel" style={{ margin: "16px 0" }}>
        <p className="big" style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: "2.4rem" }}>{inr(spent)}</p>
        <p className="muted small">spent this month{budget ? ` of a ${inr(budget)} budget` : ""}</p>
        {budget > 0 && <div className="bar"><i style={{ width: `${Math.min(100, (spent / budget) * 100)}%`, background: spent > budget ? "var(--bad)" : undefined }} /></div>}
        <form onSubmit={saveBudget} className="row" style={{ marginTop: 8 }}>
          <label className="fld" style={{ flex: 1 }}><span>Monthly budget</span><input name="budget" type="number" defaultValue={budget || ""} /></label>
          <button className="btn small ghost" type="submit" style={{ alignSelf: "flex-end" }}>Save</button>
        </form>
        <p className="small muted">Income this month: {inr(income)}</p>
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
