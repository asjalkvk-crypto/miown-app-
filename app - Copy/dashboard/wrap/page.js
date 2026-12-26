"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";

function monthStart() { const d = new Date(); d.setDate(1); return localDateStr(d); }
function monthLabel() { return new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" }); }
function inr(n) { return "₹" + Math.round(+n || 0).toLocaleString("en-IN"); }

export default function WrapPage() {
  const [loading, setLoading] = useState(true);
  const [ticks, setTicks] = useState(0);
  const [booksFinished, setBooksFinished] = useState(0);
  const [memories, setMemories] = useState(0);
  const [notesCount, setNotesCount] = useState(0);
  const [txns, setTxns] = useState([]);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
      if (!user) { setLoading(false); return; }
      const since = monthStart();
      const [a, b, c, d, e] = await Promise.all([
        supabase.from("goal_ticks").select("*", { count: "exact", head: true }).eq("user_id", user.id).gte("tick_date", since),
        supabase.from("library_progress").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "finished"),
        supabase.from("notes").select("*", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since),
        supabase.from("transactions").select("amount, kind, category").eq("user_id", user.id).eq("kind", "expense").gte("txn_date", since),
        supabase.from("library_notes").select("*", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since),
      ]);
      setTicks(a.count || 0);
      setBooksFinished(b.count || 0);
      setMemories(c.count || 0);
      setTxns(d.data || []);
      setNotesCount(e.count || 0);
      setLoading(false);
    })();
  }, []);

  if (loading) return <div className="muted">Loading…</div>;

  const totalSpend = txns.reduce((s, t) => s + Number(t.amount), 0);
  const byCategory = {};
  txns.forEach(t => { byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount); });
  const topCategory = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];

  return (
    <div>
      <h1>Monthly Wrap</h1>
      <p className="muted small" style={{ marginTop: 4 }}>Your {monthLabel()}, recapped.</p>

      <div className="wrap-card" style={{ marginTop: 16 }}>
        <p style={{ margin: 0, opacity: .85, fontSize: ".8rem", textTransform: "uppercase", letterSpacing: ".05em" }}>{monthLabel()}</p>
        <h2>Your month at a glance</h2>
        <div className="wrap-grid">
          <div><div className="wrap-stat">{ticks || 0}</div><span style={{ fontSize: ".78rem", opacity: .85 }}>Plans ticked</span></div>
          <div><div className="wrap-stat">{booksFinished || 0}</div><span style={{ fontSize: ".78rem", opacity: .85 }}>Books finished</span></div>
          <div><div className="wrap-stat">{memories || 0}</div><span style={{ fontSize: ".78rem", opacity: .85 }}>Memories added</span></div>
          <div><div className="wrap-stat">{notesCount || 0}</div><span style={{ fontSize: ".78rem", opacity: .85 }}>Quotes saved</span></div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <h2>Money this month</h2>
        <p className="muted small">You spent <b style={{ color: "var(--ink)" }}>{inr(totalSpend)}</b> so far this month.</p>
        {topCategory && <p className="muted small">Your biggest category was <b style={{ color: "var(--ink)" }}>{topCategory[0]}</b> at {inr(topCategory[1])}.</p>}
        {!txns?.length && <p className="muted small">No spending logged yet this month.</p>}
      </div>

      <div className="empty" style={{ marginTop: 18 }}>
        <b>This recap is just for you</b>
        <span className="muted">It's built from your own activity — nothing here is shared unless you choose to.</span>
      </div>
    </div>
  );
}
