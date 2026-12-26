"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";

const inr = n => "₹" + Math.round(+n || 0).toLocaleString("en-IN");

export function SpendingChart({ txns }) {
  const now = new Date();
  const months = [5, 4, 3, 2, 1, 0].map(i => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = localDateStr(d).slice(0, 7);
    const total = txns
      .filter(t => t.kind === "expense" && String(t.txn_date).startsWith(key))
      .reduce((s, t) => s + Number(t.amount), 0);
    return { key, total, label: d.toLocaleDateString("en-IN", { month: "short" }) };
  });
  const max = Math.max(1, ...months.map(m => m.total));

  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <h2>Spending, last 6 months</h2>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
        {months.map(m => (
          <div key={m.key} style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
            <div className="small muted">{m.total ? inr(m.total) : ""}</div>
            <div style={{ height: (m.total / max) * 110 + 2, background: "var(--basil, #355E2E)", borderRadius: 4 }} />
            <div className="small">{m.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RecurringBills({ userId, onPaid }) {
  const supabase = createClient();
  const [bills, setBills] = useState([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const month = localDateStr().slice(0, 7);

  async function load() {
    const { data, error } = await supabase.from("recurring_bills").select("*").order("due_day");
    if (error) { setErr("Could not load bills."); return; }
    setBills(data);
  }
  useEffect(() => { load(); }, []);

  async function add(e) {
    e.preventDefault();
    const f = e.target;
    const { error } = await supabase.from("recurring_bills").insert({
      user_id: userId, name: f.bill.value.trim(),
      amount: Number(f.amount.value), due_day: Number(f.day.value),
    });
    if (error) { setErr("Could not save the bill."); return; }
    setErr(""); f.reset(); load();
  }

  async function pay(b) {
    setBusy(true); setErr("");
    // Mark first, only if not already paid, so two taps cannot record it twice
    const { data, error } = await supabase.from("recurring_bills")
      .update({ last_paid_month: month }).eq("id", b.id)
      .or(`last_paid_month.is.null,last_paid_month.neq.${month}`).select();
    if (error) setErr("Could not mark it paid.");
    else if (data.length) {
      const { error: txnError } = await supabase.from("transactions").insert({
        user_id: userId, amount: b.amount, kind: "expense", category: "Bills",
        note: b.name, txn_date: localDateStr(),
      });
      if (txnError) {
        await supabase.from("recurring_bills").update({ last_paid_month: b.last_paid_month }).eq("id", b.id);
        setErr("Could not record the payment.");
      } else onPaid();
    }
    await load();
    setBusy(false);
  }

  async function remove(id) {
    const { error } = await supabase.from("recurring_bills").delete().eq("id", id);
    if (error) setErr("Could not delete the bill.");
    load();
  }

  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <h2>Monthly bills</h2>
      {err && <p className="err">{err}</p>}
      <div className="list">
        {bills.map(b => (
          <div key={b.id} className="item">
            <div className="item-main"><b>{b.name}</b><span className="meta">{inr(b.amount)}, due on day {b.due_day}</span></div>
            {b.last_paid_month === month
              ? <span className="small muted">Paid this month</span>
              : <button className="btn small" type="button" disabled={busy} onClick={() => pay(b)}>Mark paid</button>}
            <button className="icon-btn" type="button" onClick={() => remove(b.id)}>Delete</button>
          </div>
        ))}
        {!bills.length && <p className="muted small">Add rent, recharge or EMI below.</p>}
      </div>
      <form onSubmit={add} className="row" style={{ flexWrap: "wrap" }}>
        <label className="fld" style={{ flex: 2 }}><span>Bill</span><input name="bill" required /></label>
        <label className="fld" style={{ flex: 1 }}><span>Amount</span><input name="amount" type="number" min="0.01" step="0.01" required /></label>
        <label className="fld" style={{ flex: 1 }}><span>Due day</span><input name="day" type="number" min="1" max="31" required /></label>
        <button className="btn small" type="submit">Add bill</button>
      </form>
    </div>
  );
}
