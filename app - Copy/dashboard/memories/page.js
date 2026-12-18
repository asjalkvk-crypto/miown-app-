"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function MemoriesPage() {
  const supabase = createClient();
  const [tab, setTab] = useState("notes");
  const [userId, setUserId] = useState(null);
  const [notes, setNotes] = useState([]);
  const [events, setEvents] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    const { data: { user } } = await supabase.auth.getUser();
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
    await supabase.from("events").insert({ user_id: userId, title, event_date, event_time: e.target.event_time.value || null, location: e.target.location.value || null, remind: !!e.target.remind.checked });
    e.target.reset();
    loadAll();
  }
  async function delEvent(id) { await supabase.from("events").delete().eq("id", id); loadAll(); }

  async function addPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const path = `${userId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error } = await supabase.storage.from("photos").upload(path, file);
    if (error) { alert("Couldn't upload that photo: " + error.message); return; }
    await supabase.from("photos").insert({ user_id: userId, storage_path: path });
    loadAll();
  }
  async function delPhoto(p) {
    await supabase.storage.from("photos").remove([p.storage_path]);
    await supabase.from("photos").delete().eq("id", p.id);
    loadAll();
  }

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
        <div className="panel">
          <form onSubmit={addEvent} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <label className="fld"><span>Title</span><input name="title" required /></label>
            <div className="row">
              <label className="fld" style={{ flex: 1 }}><span>Date</span><input type="date" name="event_date" required /></label>
              <label className="fld" style={{ flex: 1 }}><span>Time</span><input type="time" name="event_time" /></label>
            </div>
            <label className="fld"><span>Location</span><input name="location" /></label>
            <label className="row" style={{ alignItems: "center", gap: 8 }}>
              <input type="checkbox" name="remind" style={{ width: "auto" }} />
              <span className="small">Notify me 1 hour before (needs a time set above)</span>
            </label>
            <button className="btn small" type="submit">Add event</button>
          </form>
          <div className="list">
            {events.map(ev => (
              <div key={ev.id} className="item">
                <div className="item-main"><b>{ev.title}</b><span className="meta">{ev.event_date}{ev.event_time ? " · " + ev.event_time : ""}{ev.location ? " · " + ev.location : ""}{ev.remind ? " · 🔔 reminder set" : ""}</span></div>
                <div className="item-acts"><button className="icon-btn" onClick={() => delEvent(ev.id)}>Delete</button></div>
              </div>
            ))}
            {!events.length && <p className="muted small">No events yet.</p>}
          </div>
        </div>
      )}

      {tab === "photos" && (
        <div className="panel">
          <label className="btn small ghost" style={{ display: "inline-block", cursor: "pointer" }}>
            Add a photo
            <input type="file" accept="image/*" onChange={addPhoto} style={{ display: "none" }} />
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            {photos.map(p => (
              <div key={p.id} style={{ width: 100 }}>
                {p.url && <img src={p.url} alt="" style={{ width: 100, height: 100, objectFit: "cover", borderRadius: 14 }} />}
                <button className="icon-btn" style={{ marginTop: 6 }} onClick={() => delPhoto(p)}>Delete</button>
              </div>
            ))}
            {!photos.length && <p className="muted small">No photos yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
