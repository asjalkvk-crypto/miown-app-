"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const APPS = {
  WhatsApp: { open: (t) => `https://api.whatsapp.com/send?text=${encodeURIComponent(t)}` },
  Gmail: { open: (t) => `https://mail.google.com/mail/?view=cm&fs=1&body=${encodeURIComponent(t)}` },
  Instagram: { open: () => `https://www.instagram.com/direct/inbox/` },
};

const ICONS = {
  whatsapp: (
    <svg viewBox="0 0 32 32" width="26" height="26"><circle cx="16" cy="16" r="16" fill="#25D366"/><path fill="#fff" d="M16 7a9 9 0 0 0-7.7 13.6L7 25l4.5-1.2A9 9 0 1 0 16 7Zm0 1.6a7.4 7.4 0 0 1 6.1 11.6l-.2.3.9 3.2-3.3-.9-.3.2A7.4 7.4 0 1 1 16 8.6Zm-3.6 3.7c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.1 1.8 2.9 4.5 4 .6.3 1.1.4 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.5-.3l-1.9-.9c-.3-.1-.5-.1-.6.1l-.7.9c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.5-1.5-1.8-.1-.2 0-.4.1-.5l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.4-.5-.6-.5h-.3Z"/></svg>
  ),
  instagram: (
    <svg viewBox="0 0 32 32" width="26" height="26"><defs><linearGradient id="ig" x1="0" y1="32" x2="32" y2="0"><stop offset="0" stopColor="#FFDC80"/><stop offset=".3" stopColor="#FCAF45"/><stop offset=".6" stopColor="#E1306C"/><stop offset="1" stopColor="#5851DB"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#ig)"/><rect x="9" y="9" width="14" height="14" rx="4.5" fill="none" stroke="#fff" strokeWidth="1.8"/><circle cx="16" cy="16" r="3.6" fill="none" stroke="#fff" strokeWidth="1.8"/><circle cx="21.2" cy="10.8" r="1.1" fill="#fff"/></svg>
  ),
  youtube: (
    <svg viewBox="0 0 32 32" width="26" height="26"><rect width="32" height="32" rx="8" fill="#FF0000"/><path fill="#fff" d="M13 11.5v9l8-4.5Z"/></svg>
  ),
  google: (
    <svg viewBox="0 0 32 32" width="26" height="26"><circle cx="16" cy="16" r="16" fill="#fff"/><path fill="#4285F4" d="M25.9 16.3c0-.7-.1-1.4-.2-2.1H16v4h5.6c-.2 1.3-1 2.4-2.1 3.2v2.6h3.4c2-1.8 3.1-4.5 3.1-7.7Z"/><path fill="#34A853" d="M16 26c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H6.7v2.7A10 10 0 0 0 16 26Z"/><path fill="#FBBC05" d="M10.2 17.6c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V11H6.7a10 10 0 0 0 0 10l3.5-2.4Z"/><path fill="#EA4335" d="M16 9.7c1.5 0 2.9.5 4 1.5l3-3A10 10 0 0 0 6.7 11l3.5 2.6c.8-2.5 3.1-4.3 5.8-3.9Z"/></svg>
  ),
};

const SHORTCUTS = [
  { label: "WhatsApp", icon: ICONS.whatsapp, href: "https://wa.me/" },
  { label: "Instagram", icon: ICONS.instagram, href: "https://www.instagram.com/" },
  { label: "YouTube", icon: ICONS.youtube, href: "https://www.youtube.com/" },
  { label: "Google", icon: ICONS.google, href: "https://www.google.com/" },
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
