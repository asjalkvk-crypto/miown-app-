"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";

const MOODS = [
  { v: 1, e: "😞" }, { v: 2, e: "🙁" }, { v: 3, e: "😐" }, { v: 4, e: "🙂" }, { v: 5, e: "😄" },
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d; }

export default function GrowthPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState(null);
  const [goals, setGoals] = useState([]);
  const [ticksByGoal, setTicksByGoal] = useState({});
  const [checkins, setCheckins] = useState([]);
  const [todayMood, setTodayMood] = useState(null);
  const [screenHours, setScreenHours] = useState("");
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user.id);
    const [{ data: g }, { data: t }, { data: c }, { data: tx }] = await Promise.all([
      supabase.from("goals").select("id,title").eq("user_id", user.id).eq("archived", false),
      supabase.from("goal_ticks").select("goal_id,tick_date").eq("user_id", user.id).gte("tick_date", localDateStr(daysAgo(90))),
      supabase.from("day_checkins").select("*").eq("user_id", user.id).gte("day", localDateStr(daysAgo(30))),
      supabase.from("transactions").select("amount,category,txn_date").eq("user_id", user.id).eq("kind", "expense").gte("txn_date", localDateStr(daysAgo(60))),
    ]);
    setGoals(g || []);
    const byGoal = {};
    (t || []).forEach(row => { (byGoal[row.goal_id] = byGoal[row.goal_id] || new Set()).add(row.tick_date); });
    setTicksByGoal(byGoal);
    setCheckins(c || []);
    const todayRow = (c || []).find(r => r.day === localDateStr());
    setTodayMood(todayRow?.mood || null);
    setScreenHours(todayRow?.screen_hours != null ? String(todayRow.screen_hours) : "");
    setTxns(tx || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  function streakFor(goalId) {
    const set = ticksByGoal[goalId] || new Set();
    let n = 0;
    for (let i = 0; i < 90; i++) {
      const d = localDateStr(daysAgo(i));
      if (set.has(d)) n++;
      else if (i === 0) continue;
      else break;
    }
    return n;
  }

  async function saveMood(v) {
    setTodayMood(v);
    await supabase.from("day_checkins").upsert(
      { user_id: userId, day: localDateStr(), mood: v, screen_hours: screenHours ? Number(screenHours) : null },
      { onConflict: "user_id,day" }
    );
    load();
  }
  async function saveScreenHours(e) {
    e.preventDefault();
    const hrs = Number(screenHours) || null;
    await supabase.from("day_checkins").upsert(
      { user_id: userId, day: localDateStr(), mood: todayMood, screen_hours: hrs },
      { onConflict: "user_id,day" }
    );
  }

  if (loading) return <div className="muted">Loading…</div>;

  const bestStreak = Math.max(0, ...goals.map(g => streakFor(g.id)));
  const avgMood = checkins.length ? (checkins.reduce((s, d) => s + (d.mood || 0), 0) / checkins.filter(d => d.mood != null).length).toFixed(1) : null;

  // Last 7 days, for the habit heatmap.
  const last7 = Array.from({ length: 7 }, (_, i) => daysAgo(6 - i));

  // Spending breakdown by category (last 30 days).
  const last30 = txns.filter(t => t.txn_date >= localDateStr(daysAgo(30)));
  const byCategory = {};
  last30.forEach(t => { byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount); });
  const categoryRows = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const maxCat = categoryRows[0]?.[1] || 1;

  // One logic-based insight: which weekday you spend the most on.
  let insight = null;
  if (txns.length >= 5) {
    const byWeekday = Array(7).fill(0);
    txns.forEach(t => { byWeekday[new Date(t.txn_date + "T00:00:00").getDay()] += Number(t.amount); });
    const topDayIdx = byWeekday.indexOf(Math.max(...byWeekday));
    const topCat = categoryRows[0]?.[0];
    insight = topCat
      ? `Most of your spending lands on ${WEEKDAYS[topDayIdx]}s, mostly on ${topCat}.`
      : `Most of your spending lands on ${WEEKDAYS[topDayIdx]}s.`;
  } else if (bestStreak >= 3) {
    insight = `Your best habit streak right now is ${bestStreak} days — keep it up.`;
  }

  return (
    <div>
      <h1>Growth</h1>
      <p className="muted small" style={{ marginTop: 4 }}>Patterns from your own activity — nothing here needs AI to work it out.</p>

      {insight && (
        <div className="insight-card" style={{ marginTop: 14 }}>
          <span className="insight-ic">📈</span>
          <p>{insight}</p>
        </div>
      )}

      <div className="stat-grid" style={{ marginTop: 16 }}>
        <div className="stat-tile"><b>{goals.length}</b><span>Active plans</span></div>
        <div className="stat-tile"><b>{bestStreak}</b><span>Best streak</span></div>
        <div className="stat-tile"><b>{avgMood || "—"}</b><span>Avg mood / 5</span></div>
        <div className="stat-tile"><b>{categoryRows.length}</b><span>Spend categories</span></div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>How's today?</h2>
        <div className="row" style={{ gap: 10, marginTop: 8 }}>
          {MOODS.map(m => (
            <button key={m.v} className="mood-btn" onClick={() => saveMood(m.v)} style={{ opacity: todayMood === m.v ? 1 : 0.5, transform: todayMood === m.v ? "scale(1.15)" : "none" }}>
              {m.e}
            </button>
          ))}
        </div>
        <form onSubmit={saveScreenHours} className="row" style={{ marginTop: 14 }}>
          <label className="fld" style={{ flex: 1 }}>
            <span>Screen time today, in hours (optional — you log this yourself; MIOWN can't read it from your phone)</span>
            <input type="number" step="0.5" min="0" max="24" value={screenHours} onChange={e => setScreenHours(e.target.value)} placeholder="e.g. 3.5" />
          </label>
          <button className="btn small" type="submit">Save</button>
        </form>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>This week's habits</h2>
        {goals.length ? (
          <div style={{ overflowX: "auto" }}>
            <table className="heatmap">
              <thead>
                <tr>
                  <th></th>
                  {last7.map(d => <th key={d.toISOString()}>{d.toLocaleDateString(undefined, { weekday: "narrow" })}</th>)}
                </tr>
              </thead>
              <tbody>
                {goals.map(g => (
                  <tr key={g.id}>
                    <td className="heatmap-label">{g.title}</td>
                    {last7.map(d => {
                      const on = (ticksByGoal[g.id] || new Set()).has(localDateStr(d));
                      return <td key={d.toISOString()}><span className={`heatmap-cell ${on ? "on" : ""}`} /></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted small">Add a plan in Plans to see your habit pattern here.</p>
        )}
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2>Where your money goes</h2>
        <p className="muted small">Last 30 days</p>
        {categoryRows.length ? (
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
            {categoryRows.map(([cat, amt]) => (
              <div key={cat}>
                <div className="row" style={{ justifyContent: "space-between", fontSize: ".82rem", marginBottom: 4 }}>
                  <span>{cat}</span><b>₹{Math.round(amt).toLocaleString("en-IN")}</b>
                </div>
                <div className="book-progress"><i style={{ width: `${(amt / maxCat) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">Log an expense in Money to see your breakdown here.</p>
        )}
      </div>
    </div>
  );
}
