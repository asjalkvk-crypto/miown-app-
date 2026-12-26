"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/compress-image";
import { useCall, CallOverlay } from "../../webrtc-call";

function fmtTime(ts) { return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }

export default function ChatPage({ params }) {
  const chatId = params.id;
  const supabase = createClient();
  const router = useRouter();

  const [userId, setUserId] = useState(null);
  const [myName, setMyName] = useState("");
  const [chat, setChat] = useState(null);
  const [members, setMembers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [readsByMessage, setReadsByMessage] = useState({}); // messageId -> Set(userId)
  const [mediaUrls, setMediaUrls] = useState({}); // path -> signed url
  const [loading, setLoading] = useState(true);

  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [typingNames, setTypingNames] = useState({}); // userId -> name
  const [recording, setRecording] = useState(false);

  const channelRef = useRef(null);
  const typingTimeout = useRef(null);
  const lastTypingSent = useRef(0);
  const scrollRef = useRef(null);
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunks = useRef([]);

  function send(payload) {
    channelRef.current?.send({ type: "broadcast", event: "call-signal", payload });
  }
  const call = useCall({ send, selfId: userId, selfName: myName });

  const otherMember = members.find(m => m.id !== userId);

  async function signUrl(path) {
    if (!path || mediaUrls[path]) return;
    const { data } = await supabase.storage.from("chat-media").createSignedUrl(path, 3600);
    if (data?.signedUrl) setMediaUrls(prev => ({ ...prev, [path]: data.signedUrl }));
  }

  async function markRead(msgs) {
    const unread = msgs.filter(m => m.sender_id !== userId && !(readsByMessage[m.id]?.has(userId)));
    for (const m of unread) {
      await supabase.from("message_reads").upsert({ message_id: m.id, user_id: userId }, { onConflict: "message_id,user_id", ignoreDuplicates: true });
    }
  }

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setUserId(user.id);
    const { data: prof } = await supabase.from("profiles").select("name").eq("id", user.id).maybeSingle();
    setMyName(prof?.name || "Someone");

    const { data: c } = await supabase.from("chats").select("*").eq("id", chatId).maybeSingle();
    if (!c) { router.push("/dashboard/connect"); return; }
    setChat(c);

    const { data: mem } = await supabase.rpc("chat_member_profiles", { _chat_id: chatId });
    setMembers(mem || []);

    const { data: msgs } = await supabase.from("messages").select("*").eq("chat_id", chatId).order("created_at", { ascending: true });
    setMessages(msgs || []);
    (msgs || []).filter(m => m.kind === "image").forEach(m => signUrl(m.media_path));

    const ids = (msgs || []).map(m => m.id);
    if (ids.length) {
      const { data: reads } = await supabase.from("message_reads").select("*").in("message_id", ids);
      const map = {};
      (reads || []).forEach(r => { if (!map[r.message_id]) map[r.message_id] = new Set(); map[r.message_id].add(r.user_id); });
      setReadsByMessage(map);
    }
    await markRead(msgs || []);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`chat-${chatId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chatId}` }, (payload) => {
        setMessages(prev => prev.some(m => m.id === payload.new.id) ? prev : [...prev, payload.new]);
        if (payload.new.kind === "image") signUrl(payload.new.media_path);
        if (payload.new.sender_id !== userId) markRead([payload.new]);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `chat_id=eq.${chatId}` }, (payload) => {
        setMessages(prev => prev.map(m => m.id === payload.new.id ? payload.new : m));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "message_reads" }, (payload) => {
        setReadsByMessage(prev => {
          const next = { ...prev };
          const s = new Set(next[payload.new.message_id] || []);
          s.add(payload.new.user_id);
          next[payload.new.message_id] = s;
          return next;
        });
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.userId === userId) return;
        setTypingNames(prev => ({ ...prev, [payload.userId]: payload.name }));
        setTimeout(() => setTypingNames(prev => { const n = { ...prev }; delete n[payload.userId]; return n; }), 3000);
      })
      .on("broadcast", { event: "call-signal" }, ({ payload }) => call.handleSignal(payload))
      .subscribe();
    channelRef.current = channel;
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, userId]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length]);

  function notifyTyping() {
    const now = Date.now();
    if (now - lastTypingSent.current < 2000) return;
    lastTypingSent.current = now;
    channelRef.current?.send({ type: "broadcast", event: "typing", payload: { userId, name: myName } });
  }

  async function sendMessage() {
    const body = text.trim();
    if (!body) return;
    setText("");
    const replyId = replyTo?.id || null;
    setReplyTo(null);
    if (editingId) {
      await supabase.from("messages").update({ body, edited_at: new Date().toISOString() }).eq("id", editingId);
      setEditingId(null);
      return;
    }
    await supabase.from("messages").insert({ chat_id: chatId, sender_id: userId, kind: "text", body, reply_to: replyId });
  }

  async function deleteForEveryone(msg) {
    await supabase.from("messages").update({ deleted_at: new Date().toISOString(), body: "", media_path: null }).eq("id", msg.id);
  }

  function startEdit(msg) { setEditingId(msg.id); setText(msg.body); setReplyTo(null); }

  async function uploadImage(e) {
    const raw = e.target.files?.[0];
    if (!raw) return;
    const file = await compressImage(raw);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${chatId}/${userId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("chat-media").upload(path, file);
    if (error) { alert("Couldn't send that photo: " + error.message); return; }
    await supabase.from("messages").insert({ chat_id: chatId, sender_id: userId, kind: "image", body: "", media_path: path, reply_to: replyTo?.id || null });
    setReplyTo(null);
    e.target.value = "";
  }

  async function toggleRecording() {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      audioChunks.current = [];
      rec.ondataavailable = (e) => audioChunks.current.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunks.current, { type: "audio/webm" });
        const path = `${chatId}/${userId}-${Date.now()}.webm`;
        const { error } = await supabase.storage.from("chat-media").upload(path, blob);
        if (!error) {
          await supabase.from("messages").insert({ chat_id: chatId, sender_id: userId, kind: "audio", body: "", media_path: path, reply_to: replyTo?.id || null });
          setReplyTo(null);
        }
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch { alert("Couldn't access your microphone."); }
  }

  if (loading) return <div className="muted">Loading…</div>;

  const title = chat.is_group ? (chat.name || "Group chat") : (otherMember?.name || "Chat");
  const typingList = Object.values(typingNames);

  return (
    <div className="chat-wrap">
      <div className="chat-header">
        <button className="icon-btn" onClick={() => router.push("/dashboard/connect")}>← Back</button>
        <b>{title}</b>
        {!chat.is_group && (
          <div className="chat-header-acts">
            <button className="icon-btn" onClick={() => call.startCall(false)} title="Voice call">📞</button>
            <button className="icon-btn" onClick={() => call.startCall(true)} title="Video call">🎥</button>
          </div>
        )}
      </div>

      <div className="chat-scroll" ref={scrollRef}>
        {messages.map(m => {
          const mine = m.sender_id === userId;
          const sender = members.find(mm => mm.id === m.sender_id);
          const repliedTo = m.reply_to ? messages.find(mm => mm.id === m.reply_to) : null;
          const readers = readsByMessage[m.id] || new Set();
          const othersCount = members.length - 1;
          const readByAll = othersCount > 0 && [...readers].filter(id => id !== m.sender_id).length >= othersCount;
          return (
            <div key={m.id} className={`bubble-row ${mine ? "me" : ""}`}>
              <div>
                <div className={`bubble ${m.deleted_at ? "deleted" : ""}`}>
                  {chat.is_group && !mine && <span className="sender">{sender?.name || "Member"}</span>}
                  {repliedTo && !m.deleted_at && (
                    <div className="reply-preview">{repliedTo.deleted_at ? "Message deleted" : (repliedTo.kind === "text" ? repliedTo.body : repliedTo.kind === "image" ? "📷 Photo" : "🎙️ Voice note")}</div>
                  )}
                  {m.deleted_at ? (
                    <span>This message was deleted</span>
                  ) : m.kind === "image" ? (
                    mediaUrls[m.media_path] ? <img className="chat-img" src={mediaUrls[m.media_path]} alt="" /> : <span className="small muted">Loading photo…</span>
                  ) : m.kind === "audio" ? (
                    <AudioBubble supabase={supabase} path={m.media_path} />
                  ) : (
                    <span>{m.body}</span>
                  )}
                  <div className="bubble-meta">
                    {m.edited_at && !m.deleted_at && <span>edited ·</span>}
                    <span>{fmtTime(m.created_at)}</span>
                    {mine && !m.deleted_at && <span className={readByAll ? "tick-blue" : ""}>{readByAll ? "✓✓" : readers.size ? "✓✓" : "✓"}</span>}
                  </div>
                </div>
                {mine && !m.deleted_at && (
                  <div className="bubble-acts">
                    <button className="icon-btn" onClick={() => setReplyTo(m)}>Reply</button>
                    {m.kind === "text" && <button className="icon-btn" onClick={() => startEdit(m)}>Edit</button>}
                    <button className="icon-btn" onClick={() => deleteForEveryone(m)}>Delete</button>
                  </div>
                )}
                {!mine && !m.deleted_at && (
                  <div className="bubble-acts"><button className="icon-btn" onClick={() => setReplyTo(m)}>Reply</button></div>
                )}
              </div>
            </div>
          );
        })}
        {!messages.length && <p className="muted small">Say hello 👋</p>}
      </div>

      {!!typingList.length && <div className="typing-row">{typingList.join(", ")} typing…</div>}

      {replyTo && (
        <div className="reply-bar">
          <span>Replying to: {replyTo.kind === "text" ? replyTo.body.slice(0, 60) : replyTo.kind === "image" ? "📷 Photo" : "🎙️ Voice note"}</span>
          <button className="icon-btn" onClick={() => setReplyTo(null)}>✕</button>
        </div>
      )}
      {editingId && (
        <div className="reply-bar">
          <span>Editing message</span>
          <button className="icon-btn" onClick={() => { setEditingId(null); setText(""); }}>Cancel</button>
        </div>
      )}

      <div className="chat-input-row">
        <input type="file" accept="image/*" ref={fileInputRef} style={{ display: "none" }} onChange={uploadImage} />
        <button className="icon-btn" onClick={() => fileInputRef.current?.click()} title="Send a photo">📷</button>
        <button className={`icon-btn ${recording ? "ok" : ""}`} onClick={toggleRecording} title="Record a voice note">{recording ? "⏹️ Stop" : "🎙️"}</button>
        <textarea
          rows={1}
          value={text}
          placeholder="Message…"
          onChange={e => { setText(e.target.value); notifyTyping(); }}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
        />
        <button className="btn small" onClick={sendMessage}>Send</button>
      </div>

      <CallOverlay call={call} otherName={otherMember?.name} />
    </div>
  );
}

function AudioBubble({ supabase, path }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let active = true;
    supabase.storage.from("chat-media").createSignedUrl(path, 3600).then(({ data }) => {
      if (active && data?.signedUrl) setUrl(data.signedUrl);
    });
    return () => { active = false; };
  }, [path, supabase]);
  if (!url) return <span className="small muted">Loading voice note…</span>;
  return <audio controls src={url} style={{ maxWidth: "100%" }} />;
}
