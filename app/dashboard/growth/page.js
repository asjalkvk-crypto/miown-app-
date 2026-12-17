import { createClient } from "@/lib/supabase/server";

export default async function GrowthPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: goals } = await supabase.from("goals").select("id,title").eq("user_id", user.id).eq("archived", false);
  const { data: ticks } = await supabase.from("goal_ticks").select("goal_id,tick_date").eq("user_id", user.id);
  const { data: notes } = await supabase.from("notes").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  const { data: days } = await supabase.from("day_checkins").select("mood").eq("user_id", user.id);

  const byGoal = {};
  (ticks || []).forEach(t => { (byGoal[t.goal_id] = byGoal[t.goal_id] || []).push(t.tick_date); });
  function streak(dates) {
    const set = new Set(dates);
    let n = 0, d = new Date();
    while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const bestStreak = Math.max(0, ...(goals || []).map(g => streak(byGoal[g.id] || [])));
  const avgMood = days && days.length ? (days.reduce((s, d) => s + (d.mood || 0), 0) / days.length).toFixed(1) : "—";

  return (
    <div>
      <h1>Growth</h1>
      <div className="stats" style={{ marginTop: 16 }}>
        <div className="stat"><b>{(goals || []).length}</b><span>active plans</span></div>
        <div className="stat"><b>{bestStreak}</b><span>best current streak</span></div>
        <div className="stat"><b>{avgMood}</b><span>avg mood / 5</span></div>
      </div>
      <div className="panel">
        <h2>Your plans</h2>
        {(goals || []).map(g => (
          <div key={g.id} className="row" style={{ justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
            <span>{g.title}</span><b>{streak(byGoal[g.id] || [])}-day streak</b>
          </div>
        ))}
        {!goals?.length && <p className="muted small">Add a plan to start tracking streaks.</p>}
      </div>
    </div>
  );
}
