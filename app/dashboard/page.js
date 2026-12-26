"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";
import TickButton from "./tick-button";
import WelcomeCard from "./welcome-card";

function firstName(n) { return String(n || "").trim().split(/\s+/)[0] || "there"; }
function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d; }

export default function HomePage() {
  const supabase = createClient();
  const [profile, setProfile] = useState(null);
  const [goals, setGoals] = useState([]);
  const [tickedIds, setTickedIds] = useState(new Set());
  const [insight, setInsight] = useState("");
  const [greet, setGreet] = useState("Hello");
  const [loading, setLoading] = useState(true);

  async function buildInsight(supabase, userId, goals) {
    const today = localDateStr();
    const yesterday = localDateStr(daysAgo(1));

    const { data: allTicks } = await supabase
      .from("goal_ticks").select("tick_date").eq("user_id", userId)
      .gte("tick_date", localDateStr(daysAgo(60))).order("tick_date", { ascending: false });
    const tickDays = new Set((allTicks || []).map(t => t.tick_date));
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const d = localDateStr(daysAgo(i));
      if (tickDays.has(d)) streak++;
      else if (i === 0) continue;
      else break;
    }

    const [{ data: lastNote }, { data: lastPhoto }] = await Promise.all([
      supabase.from("notes").select("created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("photos").select("created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const lastMemoryAt = [lastNote?.created_at, lastPhoto?.created_at].filter(Boolean).sort().reverse()[0];
    const daysSinceMemory = lastMemoryAt ? Math.floor((Date.now() - new Date(lastMemoryAt).getTime()) / 86400000) : null;

    const { data: yesterdayTicks } = await supabase.from("goal_ticks").select("goal_id").eq("user_id", userId).eq("tick_date", yesterday);
    const yCount = yesterdayTicks?.length || 0;

    const { data: txns } = await supabase.from("transactions").select("amount, kind, txn_date").eq("user_id", userId).eq("kind", "expense").gte("txn_date", localDateStr(daysAgo(14)));
    const thisWeek = (txns || []).filter(t => t.txn_date >= localDateStr(daysAgo(7))).reduce((s, t) => s + Number(t.amount), 0);
    const lastWeek = (txns || []).filter(t => t.txn_date < localDateStr(daysAgo(7))).reduce((s, t) => s + Number(t.amount), 0);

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

  async function load() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const { data: profileData } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    setProfile(profileData);
    const { data: goalsData } = await supabase.from("goals").select("*").eq("user_id", user.id).eq("archived", false).order("created_at");
    setGoals(goalsData || []);
    const { data: ticksToday } = await supabase.from("goal_ticks").select("goal_id").eq("user_id", user.id).eq("tick_date", localDateStr());
    setTickedIds(new Set((ticksToday || []).map(t => t.goal_id)));

    const h = new Date().getHours();
    setGreet(h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

    const text = await buildInsight(supabase, user.id, goalsData);
    setInsight(text);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  if (loading) return <div className="muted">Loading…</div>;

  const pct = goals.length ? Math.round((tickedIds.size / goals.length) * 100) : 0;

  return (
    <div>
      <WelcomeCard />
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
        {goals.length ? (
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
          <span className="folder-ic">📅</span><b>Plans</b><span>{goals.length} active</span>
        </Link>
        <Link className="folder folder-y2" href="/dashboard/money" style={{ "--tilt": "-1deg", "--sway-delay": ".6s" }}>
          <span className="folder-ic">💰</span><b>Money</b><span>Budget & spending</span>
        </Link>
        <Link className="folder folder-g2" href="/dashboard/growth" style={{ "--tilt": "2deg", "--sway-delay": ".9s" }}>
          <span className="folder-ic">🌱</span><b>Growth</b><span>Your patterns</span>
        </Link>
        <Link className="folder folder-neutral" href="/dashboard/more" style={{ "--tilt": "-1.5deg", "--sway-delay": "1.2s" }}>
          <span className="folder-ic">⋯</span><b>More</b><span>Library, Connect, Games & Wrap</span>
        </Link>
      </div>
    </div>
  );
}
