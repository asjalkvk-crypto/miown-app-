import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import TickButton from "./tick-button";

function firstName(n) { return String(n || "").trim().split(/\s+/)[0] || "there"; }
function dstr(d) { return d.toISOString().slice(0, 10); }
function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d; }

async function buildInsight(supabase, userId, goals, tickedToday) {
  const today = dstr(new Date());
  const yesterday = dstr(daysAgo(1));

  // Streak: consecutive days with at least one tick, walking back from today.
  const { data: allTicks } = await supabase
    .from("goal_ticks").select("tick_date").eq("user_id", userId)
    .gte("tick_date", dstr(daysAgo(60))).order("tick_date", { ascending: false });
  const tickDays = new Set((allTicks || []).map(t => t.tick_date));
  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const d = dstr(daysAgo(i));
    if (tickDays.has(d)) streak++;
    else if (i === 0) continue; // today not done yet still allows yesterday's streak to count
    else break;
  }

  // Last memory (note or photo).
  const [{ data: lastNote }, { data: lastPhoto }] = await Promise.all([
    supabase.from("notes").select("created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("photos").select("created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const lastMemoryAt = [lastNote?.created_at, lastPhoto?.created_at].filter(Boolean).sort().reverse()[0];
  const daysSinceMemory = lastMemoryAt ? Math.floor((Date.now() - new Date(lastMemoryAt).getTime()) / 86400000) : null;

  // Yesterday's completion.
  const { data: yesterdayTicks } = await supabase.from("goal_ticks").select("goal_id").eq("user_id", userId).eq("tick_date", yesterday);
  const yCount = yesterdayTicks?.length || 0;

  // Spending this week vs last week.
  const { data: txns } = await supabase.from("transactions").select("amount, kind, txn_date").eq("user_id", userId).eq("kind", "expense").gte("txn_date", dstr(daysAgo(14)));
  const thisWeek = (txns || []).filter(t => t.txn_date >= dstr(daysAgo(7))).reduce((s, t) => s + Number(t.amount), 0);
  const lastWeek = (txns || []).filter(t => t.txn_date < dstr(daysAgo(7))).reduce((s, t) => s + Number(t.amount), 0);

  // Priority order: stale memories > streak > spending jump > yesterday recap > generic.
  if (daysSinceMemory != null && daysSinceMemory >= 7) {
    return `You haven't added a memory in ${daysSinceMemory} days — a quick note or photo takes a minute.`;
  }
  if (streak >= 2) {
    return `You've shown up ${streak} day${streak === 1 ? "" : "s"} in a row. Keep the streak going.`;
  }
  if (lastWeek > 0 && thisWeek > lastWeek * 1.2) {
    const pct = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
    return `Your spending is ${pct}% higher than last week — worth a quick look in Money.`;
  }
  if (goals?.length) {
    return `You completed ${yCount} of ${goals.length} task${goals.length === 1 ? "" : "s"} yesterday. Today's a clean slate.`;
  }
  return "Add your first plan to start building a daily rhythm.";
}

export default async function HomePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const { data: goals } = await supabase.from("goals").select("*").eq("user_id", user.id).eq("archived", false).order("created_at");
  const { data: ticksToday } = await supabase.from("goal_ticks").select("goal_id").eq("user_id", user.id).eq("tick_date", dstr(new Date()));
  const tickedIds = new Set((ticksToday || []).map(t => t.goal_id));
  const pct = goals?.length ? Math.round((tickedIds.size / goals.length) * 100) : 0;

  const insight = await buildInsight(supabase, user.id, goals, tickedIds.size);

  const h = new Date().getHours();
  const greet = h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";

  return (
    <div>
      <div className="top">
        <div>
          <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <div className="avatar">
          {profile?.avatar_url ? <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} /> : (profile?.name || "M").slice(0, 1).toUpperCase()}
        </div>
      </div>

      <div className="hero-card">
        <p className="eyebrow" style={{ color: "rgba(255,246,238,.85)" }}>Today's focus</p>
        <h1 style={{ color: "#fff6ee", margin: "4px 0 10px" }}>{greet}, {firstName(profile?.name)}</h1>
        <div className="hero-progress">
          <div className="hero-progress-bar"><div className="hero-progress-fill" style={{ width: `${pct}%` }} /></div>
          <span>{pct}% of today's plans done</span>
        </div>
      </div>

      <div className="insight-card">
        <span className="insight-ic">💡</span>
        <p>{insight}</p>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <h2>Today's ticks</h2>
        {goals && goals.length ? (
          <ul className="ticks">
            {goals.map(g => (
              <li key={g.id}>
                <TickButton goalId={g.id} on={tickedIds.has(g.id)} />
                <div><b>{g.title}</b><br /><span className="small muted">{g.action}</span></div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <b>No plans yet</b>
            <span className="muted">Start a plan and tick it off here each day.</span>
            <Link className="btn small" href="/dashboard/plans">Add a plan</Link>
          </div>
        )}
      </div>

      <div className="folder-grid">
        <Link className="folder folder-y" href="/dashboard/memories" style={{ "--tilt": "-2deg", "--sway-delay": "0s" }}>
          <span className="folder-ic">🗂️</span><b>Memories</b><span>Notes, events & photos</span>
        </Link>
        <Link className="folder folder-g" href="/dashboard/plans" style={{ "--tilt": "1.5deg", "--sway-delay": ".3s" }}>
          <span className="folder-ic">📅</span><b>Plans</b><span>{goals?.length || 0} active</span>
        </Link>
        <Link className="folder folder-b" href="/dashboard/money" style={{ "--tilt": "-1deg", "--sway-delay": ".6s" }}>
          <span className="folder-ic">💰</span><b>Money</b><span>Budget & spending</span>
        </Link>
        <Link className="folder folder-t" href="/dashboard/growth" style={{ "--tilt": "2deg", "--sway-delay": ".9s" }}>
          <span className="folder-ic">🌱</span><b>Growth</b><span>Your patterns</span>
        </Link>
        <Link className="folder folder-o" href="/dashboard/library" style={{ "--tilt": "-1.5deg", "--sway-delay": "1.2s" }}>
          <span className="folder-ic">📚</span><b>Library</b><span>Books & cafe music</span>
        </Link>
        <Link className="folder folder-p" href="/dashboard/connect" style={{ "--tilt": "1deg", "--sway-delay": "1.5s" }}>
          <span className="folder-ic">💬</span><b>Connect</b><span>Quick replies</span>
        </Link>
        <Link className="folder folder-pu" href="/dashboard/games" style={{ "--tilt": "-2.5deg", "--sway-delay": "1.8s" }}>
          <span className="folder-ic">🎮</span><b>Games</b><span>5 quick, colorful games</span>
        </Link>
        <Link className="folder folder-r" href="/dashboard/wrap" style={{ "--tilt": "1.5deg", "--sway-delay": "2.1s" }}>
          <span className="folder-ic">🎁</span><b>Monthly Wrap</b><span>Your month, recapped</span>
        </Link>
      </div>
    </div>
  );
}
