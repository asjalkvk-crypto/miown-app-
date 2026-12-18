"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function today() { return new Date().toISOString().slice(0, 10); }

export default function PlansPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState(null);
  const [goals, setGoals] = useState([]);
  const [ticks, setTicks] = useState({}); // goalId -> count
  const [todaySet, setTodaySet] = useState(new Set());
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    const { data: { user } } = await supabase.auth.getUser();
    setUserId(user.id);
    const { data: gs } = await supabase.from("goals").select("*").eq("archived", false).order("created_at", { ascending: false });
    setGoals(gs || []);
    const { data: ts } = await supabase.from("goal_ticks").select("goal_id, tick_date");
    const counts = {};
    const todays = new Set();
    (ts || []).forEach(t => {
      counts[t.goal_id] = (counts[t.goal_id] || 0) + 1;
      if (t.tick_date === today()) todays.add(t.goal_id);
    });
    setTicks(counts);
    setTodaySet(todays);
    setLoading(false);
  }
  useEffect(() => { loadAll(); }, []);

  async function addGoal(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    if (!title) return;
    await supabase.from("goals").insert({
      user_id: userId, title, action: e.target.action.value || "Daily", span: e.target.span.value,
      remind_time: e.target.remind_time.value || null,
    });
    e.target.reset();
    loadAll();
  }
  async function archiveGoal(id) { await supabase.from("goals").update({ archived: true }).eq("id", id); loadAll(); }
  async function toggleTick(id) {
    if (todaySet.has(id)) await supabase.from("goal_ticks").delete().eq("goal_id", id).eq("tick_date", today());
    else await supabase.from("goal_ticks").insert({ goal_id: id, user_id: userId, tick_date: today() });
    loadAll();
  }

  if (loading) return <div className="muted">Loading…</div>;

  return (
    <div>
      <h1>Plans</h1>
      <div className="panel" style={{ margin: "16px 0" }}>
        <form onSubmit={addGoal} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <label className="fld"><span>What do you want to build?</span><input name="title" placeholder="e.g. Read every day" required /></label>
          <div className="row">
            <label className="fld" style={{ flex: 1 }}><span>How often</span><input name="action" placeholder="Daily" /></label>
            <label className="fld" style={{ flex: 1 }}><span>Length</span>
              <select name="span" defaultValue="30day"><option value="30day">30 days</option><option value="1year">1 year</option></select>
            </label>
          </div>
          <label className="fld"><span>Remind me every day at (optional)</span><input type="time" name="remind_time" /></label>
          <button className="btn small" type="submit">Add plan</button>
        </form>
      </div>
      <div className="list">
        {goals.map(g => (
          <div key={g.id} className="item">
            <button className={`tick ${todaySet.has(g.id) ? "on" : ""}`} onClick={() => toggleTick(g.id)} aria-label="Toggle done today">{todaySet.has(g.id) ? "✓" : ""}</button>
            <div className="item-main"><b>{g.title}</b><span className="meta">{g.action} · {ticks[g.id] || 0} days logged{g.remind_time ? ` · 🔔 ${g.remind_time} daily` : ""}</span></div>
            <div className="item-acts"><button className="icon-btn" onClick={() => archiveGoal(g.id)}>Archive</button></div>
          </div>
        ))}
        {!goals.length && <p className="muted small">No plans yet. Add one above.</p>}
      </div>
    </div>
  );
}
