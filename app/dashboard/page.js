import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import TickButton from "./tick-button";

function firstName(n) { return String(n || "").trim().split(/\s+/)[0] || "there"; }
function today() { return new Date().toISOString().slice(0, 10); }

export default async function HomePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const { data: goals } = await supabase.from("goals").select("*").eq("user_id", user.id).eq("archived", false).order("created_at");
  const { data: ticksToday } = await supabase.from("goal_ticks").select("goal_id").eq("user_id", user.id).eq("tick_date", today());
  const tickedIds = new Set((ticksToday || []).map(t => t.goal_id));

  const h = new Date().getHours();
  const greet = h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";

  return (
    <div>
      <div className="top">
        <div>
          <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>{greet}, {firstName(profile?.name)}</h1>
        </div>
        <div className="avatar">{(profile?.name || "M").slice(0, 1).toUpperCase()}</div>
      </div>

      <div className="panel">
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

      <div className="spaces">
        <Link className="space" href="/dashboard/memories"><b>Memories</b><span>Notes, events & photos</span></Link>
        <Link className="space" href="/dashboard/plans"><b>Plans</b><span>{goals?.length || 0} active</span></Link>
        <Link className="space" href="/dashboard/money"><b>Money</b><span>Budget & spending</span></Link>
        <Link className="space" href="/dashboard/growth"><b>Growth</b><span>Your patterns</span></Link>
        <Link className="space" href="/dashboard/library"><b>Library</b><span>Books & cafe music</span></Link>
        <Link className="space" href="/dashboard/connect"><b>Connect</b><span>Quick replies</span></Link>
      </div>
    </div>
  );
}
