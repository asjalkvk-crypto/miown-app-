"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";

function todayStr() { return localDateStr(); }
function pad(n) { return String(n).padStart(2, "0"); }
function dateStr(y, m, d) { return `${y}-${pad(m + 1)}-${pad(d)}`; } // m is 0-based
function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FOLDER_COLORS = ["folder-y", "folder-g", "folder-y2", "folder-g2", "folder-neutral"];
const FOLDER_ICONS = ["📖", "💪", "🧘", "🎯", "✍️", "🏃", "🎨", "💤"];
const TILTS = ["-2deg", "1.5deg", "-1deg", "2deg", "-1.5deg", "1deg", "-2.5deg", "1.5deg"];

export default function PlansPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState(null);
  const [goals, setGoals] = useState([]);
  const [ticksByGoal, setTicksByGoal] = useState({}); // goalId -> Set(dateStr)
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-based
  const [yearViewGoal, setYearViewGoal] = useState(null); // goal id currently showing 12-month overview

  async function loadAll() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user.id);
    const { data: gs } = await supabase.from("goals").select("*").eq("archived", false).order("created_at", { ascending: false });
    setGoals(gs || []);
    const { data: ts } = await supabase.from("goal_ticks").select("goal_id, tick_date");
    const map = {};
    (ts || []).forEach(t => {
      if (!map[t.goal_id]) map[t.goal_id] = new Set();
      map[t.goal_id].add(t.tick_date);
    });
    setTicksByGoal(map);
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
    setShowForm(false);
    loadAll();
  }
  async function archiveGoal(id) { await supabase.from("goals").update({ archived: true }).eq("id", id); setOpenId(null); loadAll(); }

  async function toggleDate(goalId, ds) {
    const set = ticksByGoal[goalId] || new Set();
    const on = set.has(ds);
    // optimistic update
    setTicksByGoal(prev => {
      const next = { ...prev };
      const s = new Set(next[goalId] || []);
      if (on) s.delete(ds); else s.add(ds);
      next[goalId] = s;
      return next;
    });
    if (on) await supabase.from("goal_ticks").delete().eq("goal_id", goalId).eq("tick_date", ds);
    else await supabase.from("goal_ticks").insert({ goal_id: goalId, user_id: userId, tick_date: ds });
  }

  function openGoal(g) {
    setOpenId(g.id);
    setYearViewGoal(g.span === "1year" ? g.id : null);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  }

  if (loading) return <div className="muted">Loading…</div>;

  const openGoalObj = goals.find(g => g.id === openId);

  return (
    <div>
      <h1>Plans</h1>
      <p className="muted small" style={{ marginTop: 4 }}>Every plan is a folder — open one to mark your days.</p>

      {!showForm ? (
        <button className="btn small" style={{ margin: "16px 0" }} onClick={() => setShowForm(true)}>+ New plan</button>
      ) : (
        <div className="panel" style={{ margin: "16px 0" }}>
          <form onSubmit={addGoal} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <label className="fld"><span>What do you want to build?</span><input name="title" placeholder="e.g. Read every day" required /></label>
            <div className="row">
              <label className="fld" style={{ flex: 1 }}><span>How often</span><input name="action" placeholder="Daily" /></label>
              <label className="fld" style={{ flex: 1 }}><span>Length</span>
                <select name="span" defaultValue="30day"><option value="30day">1 month</option><option value="1year">1 year</option></select>
              </label>
            </div>
            <label className="fld"><span>Remind me every day at (optional)</span><input type="time" name="remind_time" /></label>
            <div className="row">
              <button className="btn small" type="submit">Add plan</button>
              <button className="btn small ghost" type="button" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="folder-grid">
        {goals.map((g, i) => {
          const set = ticksByGoal[g.id] || new Set();
          const todayOn = set.has(todayStr());
          return (
            <button
              key={g.id}
              className={`folder ${FOLDER_COLORS[i % FOLDER_COLORS.length]}`}
              style={{ "--tilt": TILTS[i % TILTS.length], "--sway-delay": `${(i % 6) * 0.3}s` }}
              onClick={() => openGoal(g)}
            >
              <span className="folder-ic">{todayOn ? "✅" : FOLDER_ICONS[i % FOLDER_ICONS.length]}</span>
              <b>{g.title}</b>
              <span>{set.size} day{set.size === 1 ? "" : "s"} marked</span>
            </button>
          );
        })}
        {!goals.length && (
          <div className="empty" style={{ gridColumn: "1/-1" }}>
            <b>No plans yet</b>
            <span className="muted">Add one above — reading for a month, a year of workouts, anything you want to track day by day.</span>
          </div>
        )}
      </div>

      {openGoalObj && (
        <div className="panel" style={{ marginTop: 22 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2 style={{ margin: 0 }}>{openGoalObj.title}</h2>
            <button className="icon-btn" onClick={() => setOpenId(null)}>Close</button>
          </div>
          <p className="muted small">{openGoalObj.action} · {(ticksByGoal[openGoalObj.id]?.size || 0)} days marked{openGoalObj.remind_time ? ` · 🔔 ${openGoalObj.remind_time} daily` : ""}</p>

          {openGoalObj.span === "1year" && yearViewGoal === openGoalObj.id ? (
            <YearOverview
              goal={openGoalObj}
              ticks={ticksByGoal[openGoalObj.id] || new Set()}
              year={viewYear}
              onYearChange={setViewYear}
              onOpenMonth={(m) => { setViewMonth(m); setYearViewGoal(null); }}
            />
          ) : (
            <MonthView
              year={viewYear}
              month={viewMonth}
              ticks={ticksByGoal[openGoalObj.id] || new Set()}
              onToggle={(ds) => toggleDate(openGoalObj.id, ds)}
              onPrev={() => { const d = new Date(viewYear, viewMonth - 1, 1); setViewYear(d.getFullYear()); setViewMonth(d.getMonth()); }}
              onNext={() => { const d = new Date(viewYear, viewMonth + 1, 1); setViewYear(d.getFullYear()); setViewMonth(d.getMonth()); }}
              onBackToYear={openGoalObj.span === "1year" ? () => setYearViewGoal(openGoalObj.id) : null}
            />
          )}

          <button className="btn small ghost danger" style={{ marginTop: 14 }} onClick={() => archiveGoal(openGoalObj.id)}>Archive this plan</button>
        </div>
      )}
    </div>
  );
}

function MonthView({ year, month, ticks, onToggle, onPrev, onNext, onBackToYear }) {
  const dim = daysInMonth(year, month);
  const first = new Date(year, month, 1).getDay(); // 0=Sun
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(d);
  const td = todayStr();

  return (
    <div>
      <div className="cal-head">
        {onBackToYear
          ? <button className="icon-btn" onClick={onBackToYear}>← Year view</button>
          : <button className="icon-btn" onClick={onPrev}>←</button>}
        <b>{MONTH_NAMES[month]} {year}</b>
        <button className="icon-btn" onClick={onNext}>→</button>
      </div>
      <div className="cal-grid">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i} className="muted small" style={{ textAlign: "center" }}>{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`b${i}`} />;
          const ds = dateStr(year, month, d);
          const on = ticks.has(ds);
          return (
            <button key={ds} className={`cal-day ${on ? "on" : ""} ${ds === td ? "today" : ""}`} onClick={() => onToggle(ds)}>
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function YearOverview({ goal, ticks, year, onYearChange, onOpenMonth }) {
  return (
    <div>
      <div className="cal-head">
        <button className="icon-btn" onClick={() => onYearChange(year - 1)}>←</button>
        <b>{year}</b>
        <button className="icon-btn" onClick={() => onYearChange(year + 1)}>→</button>
      </div>
      <div className="month-grid">
        {MONTH_NAMES.map((name, m) => {
          const dim = daysInMonth(year, m);
          let count = 0;
          for (let d = 1; d <= dim; d++) if (ticks.has(dateStr(year, m, d))) count++;
          const pct = Math.round((count / dim) * 100);
          return (
            <button key={m} className="month-tile" onClick={() => onOpenMonth(m)}>
              <div className="month-ring" style={{ background: `conic-gradient(var(--accent) ${pct}%, var(--line) 0)` }}>
                <span style={{ background: "var(--surface-2)", width: 26, height: 26, borderRadius: "50%", display: "grid", placeItems: "center", color: "var(--ink)" }}>{count}</span>
              </div>
              <b>{name.slice(0, 3)}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}
