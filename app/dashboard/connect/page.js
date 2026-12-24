"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

function displayPhone(p) {
  if (!p) return "";
  const trimmed = p.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("+") ? trimmed : "+" + trimmed;
}

const SHORTCUTS = [
  { label: "WhatsApp", icon: ICONS.whatsapp, href: "https://wa.me/" },
  { label: "Instagram", icon: ICONS.instagram, href: "https://www.instagram.com/" },
  { label: "YouTube", icon: ICONS.youtube, href: "https://www.youtube.com/" },
  { label: "Google", icon: ICONS.google, href: "https://www.google.com/" },
];

export default function ConnectPage() {
  const supabase = createClient();
  const router = useRouter();
  const [tab, setTab] = useState("chats");
  const [userId, setUserId] = useState(null);
  const [myPhone, setMyPhone] = useState("");

  // quick replies
  const [replies, setReplies] = useState([]);
  const [copiedId, setCopiedId] = useState(null);

  // people / connections
  const [connections, setConnections] = useState([]);
  const [searchPhone, setSearchPhone] = useState("");
  const [searchResult, setSearchResult] = useState(undefined); // undefined=not searched, null=not found
  const [searching, setSearching] = useState(false);
  const [inviteCode, setInviteCode] = useState(null);
  const [inviteCopied, setInviteCopied] = useState(false);

  // chats
  const [chats, setChats] = useState([]);
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatMode, setNewChatMode] = useState("dm"); // 'dm' | 'group'
  const [picked, setPicked] = useState(new Set());
  const [groupName, setGroupName] = useState("");

  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState(true);

  async function load() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user.id);
    const { data: prof, error: profErr } = await supabase.from("profiles").select("phone_number").eq("id", user.id).maybeSingle();
    if (profErr) setDbReady(false);
    setMyPhone(prof?.phone_number || "");
    const { data: r } = await supabase.from("quick_replies").select("*").order("created_at", { ascending: false });
    setReplies(r || []);
    await Promise.all([loadConnections(), loadChats(user.id)]);
    setLoading(false);
  }

  async function getInviteLink() {
    const { data, error } = await supabase.rpc("ensure_invite_code");
    if (error) { alert("Couldn't create your invite link: " + error.message); return; }
    setInviteCode(data);
  }
  function inviteUrl() {
    return `${window.location.origin}/invite/${inviteCode}`;
  }
  async function copyInviteLink() {
    try { await navigator.clipboard.writeText(inviteUrl()); } catch {}
    setInviteCopied(true);
    setTimeout(() => setInviteCopied(false), 2000);
  }
  async function loadConnections() {
    const { data, error } = await supabase.rpc("my_connections");
    if (error) setDbReady(false);
    setConnections(data || []);
  }
  async function loadChats(uid) {
    const { data: memberRows } = await supabase.from("chat_members").select("chat_id").eq("user_id", uid);
    const ids = (memberRows || []).map(m => m.chat_id);
    if (!ids.length) { setChats([]); return; }
    const { data: cs } = await supabase.from("chats").select("*").in("id", ids).order("created_at", { ascending: false });
    const withNames = await Promise.all((cs || []).map(async c => {
      if (c.is_group) return { ...c, display: c.name || "Group chat" };
      const { data: members } = await supabase.rpc("chat_member_profiles", { _chat_id: c.id });
      const other = (members || []).find(m => m.id !== uid);
      return { ...c, display: other?.name || "Chat", avatar: other?.avatar_url, otherId: other?.id };
    }));
    setChats(withNames);
  }
  useEffect(() => { load(); }, []);

  function normalizePhone(raw) {
    const stripped = raw.trim().replace(/[\s\-()]/g, "");
    if (!stripped) return "";
    return stripped.startsWith("+") ? stripped : "+" + stripped;
  }

  async function savePhone(e) {
    e.preventDefault();
    const phone = normalizePhone(e.target.phone.value);
    const { error } = await supabase.from("profiles").update({ phone_number: phone }).eq("id", userId);
    if (error) { alert("Couldn't save your number: " + error.message + "\n\nMake sure migration_007_chat.sql has been run in Supabase SQL Editor."); return; }
    setMyPhone(phone);
  }

  async function searchByPhone() {
    const phone = normalizePhone(searchPhone);
    if (!phone) return;
    setSearching(true);
    const { data, error } = await supabase.rpc("find_user_by_phone", { _phone: phone });
    setSearching(false);
    if (error) { alert("Couldn't search: " + error.message + "\n\nMake sure migration_007_chat.sql has been run in Supabase SQL Editor."); return; }
    setSearchResult(data && data.length ? data[0] : null);
  }
  async function sendRequest(otherId) {
    const { error } = await supabase.from("connections").insert({ requester_id: userId, addressee_id: otherId });
    if (error) { alert("Couldn't send request: " + error.message); return; }
    setSearchResult(undefined); setSearchPhone("");
    loadConnections();
  }
  async function respond(connId, status) {
    const { error } = await supabase.from("connections").update({ status }).eq("id", connId);
    if (error) { alert("Couldn't update that: " + error.message); return; }
    loadConnections();
  }
  async function removeConnection(connId) {
    const { error } = await supabase.from("connections").delete().eq("id", connId);
    if (error) { alert("Couldn't remove that: " + error.message); return; }
    loadConnections();
  }

  const accepted = connections.filter(c => c.status === "accepted");
  const incoming = connections.filter(c => c.status === "pending" && !c.i_am_requester);
  const outgoing = connections.filter(c => c.status === "pending" && c.i_am_requester);

  function togglePick(id) {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function startChat() {
    if (!picked.size) return;
    if (newChatMode === "dm") {
      const otherId = [...picked][0];
      // reuse an existing 1:1 chat if one already exists, instead of creating a duplicate
      const existing = chats.find(c => !c.is_group && c.otherId === otherId);
      if (existing) { router.push(`/dashboard/connect/chat/${existing.id}`); return; }
      const { data: chat, error: chatErr } = await supabase.from("chats").insert({ is_group: false, created_by: userId }).select().single();
      if (chatErr || !chat) { alert("Couldn't start that chat: " + (chatErr?.message || "unknown error")); return; }
      const { error: memErr } = await supabase.from("chat_members").insert([{ chat_id: chat.id, user_id: userId }, { chat_id: chat.id, user_id: otherId }]);
      if (memErr) { alert("Couldn't add you both to the chat: " + memErr.message); return; }
      router.push(`/dashboard/connect/chat/${chat.id}`);
    } else {
      const name = groupName.trim() || "New group";
      const { data: chat, error: chatErr } = await supabase.from("chats").insert({ is_group: true, name, created_by: userId }).select().single();
      if (chatErr || !chat) { alert("Couldn't start that group: " + (chatErr?.message || "unknown error")); return; }
      const rows = [{ chat_id: chat.id, user_id: userId }, ...[...picked].map(id => ({ chat_id: chat.id, user_id: id }))];
      const { error: memErr } = await supabase.from("chat_members").insert(rows);
      if (memErr) { alert("Couldn't add everyone to the group: " + memErr.message); return; }
      router.push(`/dashboard/connect/chat/${chat.id}`);
    }
  }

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

      {!dbReady && (
        <div className="panel" style={{ margin: "14px 0", borderLeft: "4px solid var(--bad)" }}>
          <b style={{ color: "var(--bad)" }}>Chat setup isn't finished yet</b>
          <p className="muted small" style={{ marginTop: 6 }}>
            People and Chats need one more SQL file run in Supabase: open the SQL Editor in your Supabase project and run <code>supabase/migration_007_chat.sql</code> from the app's zip, then reload this page.
          </p>
        </div>
      )}

      <div className="row" style={{ margin: "16px 0", overflowX: "auto", flexWrap: "nowrap" }}>
        {["chats", "people", "shortcuts"].map(t => (
          <button key={t} className={`btn small ${tab === t ? "" : "ghost"}`} onClick={() => setTab(t)} style={{ flex: "none" }}>
            {t === "chats" ? "Chats" : t === "people" ? "People" : "Quick replies"}
          </button>
        ))}
      </div>

      {tab === "chats" && (
        <div>
          {!showNewChat ? (
            <button className="btn small" style={{ marginBottom: 14 }} onClick={() => setShowNewChat(true)}>+ New chat or group</button>
          ) : (
            <div className="panel" style={{ marginBottom: 14 }}>
              <div className="row" style={{ marginBottom: 10 }}>
                <button className={`btn small ${newChatMode === "dm" ? "" : "ghost"}`} onClick={() => { setNewChatMode("dm"); setPicked(new Set()); }}>1:1 chat</button>
                <button className={`btn small ${newChatMode === "group" ? "" : "ghost"}`} onClick={() => { setNewChatMode("group"); setPicked(new Set()); }}>Group</button>
              </div>
              {newChatMode === "group" && (
                <label className="fld"><span>Group name</span><input value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="e.g. Family" /></label>
              )}
              <p className="muted small" style={{ margin: "8px 0 4px" }}>{newChatMode === "dm" ? "Pick one contact" : "Pick contacts to add"}</p>
              <div className="list">
                {accepted.map(c => (
                  <label key={c.connection_id} className="item" style={{ cursor: "pointer" }}>
                    <input
                      type={newChatMode === "dm" ? "radio" : "checkbox"}
                      name="pick"
                      checked={picked.has(c.other_id)}
                      onChange={() => newChatMode === "dm" ? setPicked(new Set([c.other_id])) : togglePick(c.other_id)}
                    />
                    <div className="item-main"><b>{c.other_name}</b></div>
                  </label>
                ))}
                {!accepted.length && <p className="muted small">No contacts yet — add someone in the People tab first.</p>}
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn small" disabled={!picked.size} onClick={startChat}>Start</button>
                <button className="btn small ghost" onClick={() => setShowNewChat(false)}>Cancel</button>
              </div>
            </div>
          )}

          <div className="list">
            {chats.map(c => (
              <div key={c.id} className="item" style={{ cursor: "pointer" }} onClick={() => router.push(`/dashboard/connect/chat/${c.id}`)}>
                <div className="avatar" style={{ width: 38, height: 38, fontSize: ".9rem" }}>
                  {c.avatar ? <img src={c.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} /> : (c.is_group ? "👥" : c.display.slice(0, 1).toUpperCase())}
                </div>
                <div className="item-main"><b>{c.display}</b>{c.is_group && <span className="meta">Group</span>}</div>
              </div>
            ))}
            {!chats.length && (
              <div className="empty">
                <b>No chats yet</b>
                <span className="muted">Tap "+ New chat or group" above to start one.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "people" && (
        <div>
          <div className="panel" style={{ marginBottom: 14 }}>
            <h2>Your number</h2>
            <p className="muted small">Set your phone number so friends can find you, just like saving a contact.</p>
            <form onSubmit={savePhone} className="row">
              <input name="phone" defaultValue={displayPhone(myPhone)} placeholder="+91 98765 43210" style={{ flex: 1 }} />
              <button className="btn small" type="submit">Save</button>
            </form>
          </div>

          <div className="panel" style={{ marginBottom: 14 }}>
            <h2>Invite a friend</h2>
            <p className="muted small">Share your personal link — when they tap it and hit Connect, you're instantly linked. No numbers to type, no requests to accept.</p>
            {!inviteCode ? (
              <button className="btn small" style={{ marginTop: 8 }} onClick={getInviteLink}>Get my invite link</button>
            ) : (
              <div style={{ marginTop: 8 }}>
                <div className="row">
                  <input readOnly value={inviteUrl()} style={{ flex: 1 }} onFocus={e => e.target.select()} />
                  <button className="btn small" onClick={copyInviteLink}>{inviteCopied ? "Copied!" : "Copy"}</button>
                </div>
                <button
                  className="btn small ghost"
                  style={{ marginTop: 8 }}
                  onClick={() => window.open(APPS.WhatsApp.open(`Connect with me on MIOWN: ${inviteUrl()}`), "_blank")}
                >Share on WhatsApp</button>
              </div>
            )}
          </div>

          <div className="panel" style={{ marginBottom: 14 }}>
            <h2>Add a contact</h2>
            <p className="muted small">Type the phone number the way they saved it on MIOWN.</p>
            <div className="row">
              <input value={searchPhone} onChange={e => setSearchPhone(e.target.value)} placeholder="+91 98765 43210" style={{ flex: 1 }} />
              <button className="btn small" onClick={searchByPhone} disabled={searching}>{searching ? "Searching…" : "Find"}</button>
            </div>
            {searchResult === null && <p className="muted small" style={{ marginTop: 8 }}>No MIOWN user with that number yet.</p>}
            {searchResult && (
              <div className="item" style={{ marginTop: 10 }}>
                <div className="item-main"><b>{searchResult.name}</b></div>
                <div className="item-acts"><button className="icon-btn" onClick={() => sendRequest(searchResult.id)}>Send request</button></div>
              </div>
            )}
          </div>

          {!!incoming.length && (
            <div className="panel" style={{ marginBottom: 14 }}>
              <h2>Requests for you</h2>
              <div className="list">
                {incoming.map(c => (
                  <div key={c.connection_id} className="item">
                    <div className="item-main"><b>{c.other_name}</b></div>
                    <div className="item-acts">
                      <button className="icon-btn" onClick={() => respond(c.connection_id, "accepted")}>Accept</button>
                      <button className="icon-btn" onClick={() => removeConnection(c.connection_id)}>Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!!outgoing.length && (
            <div className="panel" style={{ marginBottom: 14 }}>
              <h2>Waiting on them</h2>
              <div className="list">
                {outgoing.map(c => (
                  <div key={c.connection_id} className="item">
                    <div className="item-main"><b>{c.other_name}</b><span className="meta">Pending</span></div>
                    <div className="item-acts"><button className="icon-btn" onClick={() => removeConnection(c.connection_id)}>Cancel</button></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel">
            <h2>Your contacts</h2>
            <div className="list">
              {accepted.map(c => (
                <div key={c.connection_id} className="item">
                  <div className="item-main"><b>{c.other_name}</b></div>
                  <div className="item-acts"><button className="icon-btn" onClick={() => removeConnection(c.connection_id)}>Remove</button></div>
                </div>
              ))}
              {!accepted.length && <p className="muted small">No contacts yet — search their number above.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "shortcuts" && (
        <div>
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
      )}
    </div>
  );
}
