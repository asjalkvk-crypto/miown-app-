"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const APPS = {
  WhatsApp: { open: (t) => `https://api.whatsapp.com/send?text=${encodeURIComponent(t)}` },
  Gmail: { open: (t) => `https://mail.google.com/mail/?view=cm&fs=1&body=${encodeURIComponent(t)}` },
  Instagram: { open: () => `https://www.instagram.com/direct/inbox/` },
};

const SHORTCUTS = [
  { label: "WhatsApp", icon: "🟢", href: "https://wa.me/" },
  { label: "Instagram", icon: "📷", href: "https://www.instagram.com/" },
  { label: "YouTube", icon: "▶️", href: "https://www.youtube.com/" },
  { label: "Google", icon: "🔎", href: "https://www.google.com/" },
];

export default function ConnectPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState(null);
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    setUserId(user.id);
    const { data } = await supabase.from("quick_replies").select("*").order("created_at", { ascending: false });
    setReplies(data || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function addReply(e) {
    e.preventDefault();
    const app = e.target.app.value;
    const text = e.target.text.value.trim();
    if (!text) return;
    await supabase.from("quick_replies").insert({ user_id: userId, app, text });
    e.target.reset();
    load();
  }
  async function delReply(id) { await supabase.from("quick_replies").delete().eq("id", id); load(); }

  async function useReply(r) {
    try { await navigator.clipboard.writeText(r.text); } catch {}
    setCopiedId(r.id);
    setTimeout(() => setCopiedId(null), 2000);
    window.open(APPS[r.app].open(r.text), "_blank");
  }

  if (loading) return <div className="muted">Loading…</div>;

  return (
    <div>
      <h1>Connect</h1>
      <p className="muted small" style={{ marginTop: 4 }}>
        Save quick replies for the apps you use most. Tapping one copies the text and opens the app — Instagram doesn't let us pre-fill a message, so it's copied to your clipboard ready to paste.
      </p>

      <div className="shortcut-row">
        {SHORTCUTS.map((s) => (
          <a key={s.label} className="shortcut" href={s.href} target="_blank" rel="noreferrer">
            <span className="shortcut-ic">{s.icon}</span>
            <span className="shortcut-lb">{s.label}</span>
          </a>
        ))}
      </div>

      <div className="panel" style={{ margin: "16px 0" }}>
        <form onSubmit={addReply} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <label className="fld">
            <span>App</span>
            <select name="app" defaultValue="WhatsApp">
              {Object.keys(APPS).map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <label className="fld"><span>Message</span><textarea name="text" placeholder="On my way, be there in 10!" required /></label>
          <button className="btn small" type="submit">Save quick reply</button>
        </form>
      </div>

      <div className="list">
        {replies.map(r => (
          <div key={r.id} className="item">
            <div className="item-main">
              <b>{r.app}</b>
              <span className="meta">{r.text}</span>
              {copiedId === r.id && <span className="ok small">Copied — opening {r.app}…</span>}
            </div>
            <div className="item-acts">
              <button className="icon-btn" onClick={() => useReply(r)}>Use</button>
              <button className="icon-btn" onClick={() => delReply(r.id)}>Delete</button>
            </div>
          </div>
        ))}
        {!replies.length && <p className="muted small">No quick replies yet — add one above.</p>}
      </div>
    </div>
  );
}
