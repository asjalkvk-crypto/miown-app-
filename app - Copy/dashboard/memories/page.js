"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";
import { compressImage } from "@/lib/compress-image";

function startOfCalendar(viewDate) {
  const first = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return start;
}

export default function MemoriesPage() {
  const supabase = createClient();
  const [tab, setTab] = useState("notes");
  const [userId, setUserId] = useState(null);
  const [notes, setNotes] = useState([]);
  const [events, setEvents] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [calView, setCalView] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => localDateStr());

  async function loadAll() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user.id);
    const [n, e, p] = await Promise.all([
      supabase.from("notes").select("*").order("created_at", { ascending: false }),
      supabase.from("events").select("*").order("event_date", { ascending: true }),
      supabase.from("photos").select("*").order("created_at", { ascending: false }),
    ]);
    setNotes(n.data || []);
    setEvents(e.data || []);
    const withUrls = await Promise.all((p.data || []).map(async ph => {
      const { data } = await supabase.storage.from("photos").createSignedUrl(ph.storage_path, 3600);
      return { ...ph, url: data?.signedUrl };
    }));
    setPhotos(withUrls);
    setLoading(false);
  }
  useEffect(() => { loadAll(); }, []);

  async function addNote(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const body = e.target.body.value.trim();
    if (!title && !body) return;
    await supabase.from("notes").insert({ user_id: userId, title, body });
    e.target.reset();
    loadAll();
  }
  async function delNote(id) { await supabase.from("notes").delete().eq("id", id); loadAll(); }

  async function addEvent(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const event_date = e.target.event_date.value;
    if (!title || !event_date) return;
    const { error } = await supabase.from("events").insert({
      user_id: userId, title, event_date,
      event_time: e.target.event_time.value || null,
      location: e.target.location.value || null,
      remind: !!e.target.remind.checked,
      remind_day_before: !!e.target.remind_day_before.checked,
      repeat_freq: e.target.repeat_freq.value || "none",
    });
    if (error) { alert("Couldn't save that — if this is a new feature, make sure migration_009_events_v2.sql has been run in Supabase."); return; }
    e.target.reset();
    loadAll();
  }
  async function delEvent(id) { await supabase.from("events").delete().eq("id", id); loadAll(); }

  async function addPhoto(e) {
    const raw = e.target.files?.[0];
    if (!raw) return;
    const file = await compressImage(raw);
    const path = `${userId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error } = await supabase.storage.from("photos").upload(path, file);
    if (error) { alert("Couldn't upload that photo: " + error.message); return; }
    await supabase.from("photos").insert({ user_id: userId, storage_path: path, photo_date: localDateStr() });
    loadAll();
  }
  async function delPhoto(p) {
    await supabase.storage.from("photos").remove([p.storage_path]);
    await supabase.from("photos").delete().eq("id", p.id);
    loadAll();
  }
  async function saveCaption(p, caption) {
    await supabase.from("photos").update({ caption }).eq("id", p.id);
    setPhotos(prev => prev.map(x => x.id === p.id ? { ...x, caption } : x));
  }

  // --- month calendar for Events ---
  const calDays = useMemo(() => {
    const start = startOfCalendar(calView);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [calView]);
  const eventsByDay = useMemo(() => {
    const m = {};
    for (const ev of events) { (m[ev.event_date] ||= []).push(ev); }
    return m;
  }, [events]);
  const monthLabel = calView.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const todayKey = localDateStr();
  const selectedEvents = eventsByDay[selectedDay] || [];

  // --- photos grouped by date ---
  const photosByDate = useMemo(() => {
    const groups = {};
    for (const p of photos) {
      const key = p.photo_date || p.created_at?.slice(0, 10) || "Unknown date";
      (groups[key] ||= []).push(p);
    }
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [photos]);

  if (loading) return <div className="muted">Loading…</div>;

  return (
    <div>
      <h1>Memories</h1>
      <div className="row" style={{ margin: "16px 0" }}>
        {["notes", "events", "photos"].map(t => (
          <button key={t} className={`btn small ${tab === t ? "" : "ghost"}`} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      {tab === "notes" && (
        <div className="panel">
          <form onSubmit={addNote} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <label className="fld"><span>Title</span><input name="title" placeholder="A quick title" /></label>
            <label className="fld"><span>Note</span><textarea name="body" placeholder="What's on your mind?" /></label>
            <button className="btn small" type="submit">Add note</button>
          </form>
          <div className="list">
            {notes.map(n => (
              <div key={n.id} className="item">
                <div className="item-main"><b>{n.title || "Untitled"}</b><span className="meta">{n.body}</span></div>
                <div className="item-acts"><button className="icon-btn" onClick={() => delNote(n.id)}>Delete</button></div>
              </div>
            ))}
            {!notes.length && <p className="muted small">No notes yet.</p>}
          </div>
        </div>
      )}

      {tab === "events" && (
        <div>
          <div className="panel" style={{ marginBottom: 14 }}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <button className="icon-btn" onClick={() => setCalView(d => { const n = new Date(d); n.setMonth(n.getMonth() - 1); return n; })}>‹</button>
              <b>{monthLabel}</b>
              <button className="icon-btn" onClick={() => setCalView(d => { const n = new Date(d); n.setMonth(n.getMonth() + 1); return n; })}>›</button>
            </div>
            <div className="cal-grid" style={{ marginTop: 10 }}>
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <div key={i} className="cal-dow">{d}</div>
              ))}
              {calDays.map((d, i) => {
                const key = localDateStr(d);
                const inMonth = d.getMonth() === calView.getMonth();
                const hasEvents = !!eventsByDay[key]?.length;
                return (
                  <button
                    key={i}
                    type="button"
                    className={`cal-day ${inMonth ? "" : "cal-day-dim"} ${key === selectedDay ? "cal-day-sel" : ""} ${key === todayKey ? "cal-day-today" : ""}`}
                    onClick={() => setSelectedDay(key)}
                  >
                    {d.getDate()}
                    {hasEvents && <i className="cal-dot" />}
                  </button>
                );
              })}
            </div>
            <div className="list" style={{ marginTop: 10 }}>
              {selectedEvents.map(ev => (
                <div key={ev.id} className="item">
                  <div className="item-main">
                    <b>{ev.title}</b>
                    <span className="meta">{ev.event_time ? ev.event_time : "All day"}{ev.location ? " · " + ev.location : ""}{ev.repeat_freq && ev.repeat_freq !== "none" ? " · repeats " + ev.repeat_freq : ""}</span>
                  </div>
                  <div className="item-acts"><button className="icon-btn" onClick={() => delEvent(ev.id)}>Delete</button></div>
                </div>
              ))}
              {!selectedEvents.length && <p className="muted small">Nothing on {selectedDay}.</p>}
            </div>
          </div>

          <div className="panel">
            <h2>Add an event</h2>
            <form onSubmit={addEvent} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <label className="fld"><span>Title</span><input name="title" required /></label>
              <div className="row">
                <label className="fld" style={{ flex: 1 }}><span>Date</span><input type="date" name="event_date" defaultValue={selectedDay} required /></label>
                <label className="fld" style={{ flex: 1 }}><span>Time</span><input type="time" name="event_time" /></label>
              </div>
              <label className="fld"><span>Location</span><input name="location" /></label>
              <label className="fld">
                <span>Repeats</span>
                <select name="repeat_freq" defaultValue="none">
                  <option value="none">Doesn't repeat</option>
                  <option value="daily">Every day</option>
                  <option value="weekly">Every week</option>
                  <option value="monthly">Every month</option>
                </select>
              </label>
              <label className="row" style={{ alignItems: "center", gap: 8 }}>
                <input type="checkbox" name="remind" style={{ width: "auto" }} />
                <span className="small">Notify me 1 hour before (needs a time set above)</span>
              </label>
              <label className="row" style={{ alignItems: "center", gap: 8 }}>
                <input type="checkbox" name="remind_day_before" style={{ width: "auto" }} />
                <span className="small">Also notify me 1 day before</span>
              </label>
              <button className="btn small" type="submit">Add event</button>
            </form>
          </div>
        </div>
      )}

      {tab === "photos" && (
        <div className="panel">
          <label className="btn small ghost" style={{ display: "inline-block", cursor: "pointer" }}>
            Add a photo
            <input type="file" accept="image/*" onChange={addPhoto} style={{ display: "none" }} />
          </label>
          {photosByDate.map(([date, group]) => (
            <div key={date} style={{ marginTop: 16 }}>
              <p className="muted small" style={{ fontWeight: 600, textTransform: "uppercase", letterSpacing: ".04em" }}>{date}</p>
              <div className="photo-grid">
                {group.map(p => (
                  <div key={p.id} className="photo-cell">
                    {p.url && <img src={p.url} alt="" />}
                    <input
                      className="photo-caption"
                      defaultValue={p.caption || ""}
                      placeholder="Add a caption…"
                      onBlur={e => { if (e.target.value !== (p.caption || "")) saveCaption(p, e.target.value); }}
                    />
                    <button className="icon-btn" style={{ marginTop: 4 }} onClick={() => delPhoto(p)}>Delete</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!photos.length && <p className="muted small" style={{ marginTop: 12 }}>No photos yet.</p>}
        </div>
      )}
    </div>
  );
}
