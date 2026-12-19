"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function hhmm(d) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function NotificationEngine() {
  const supabase = createClient();
  const audioRef = useRef(null);
  const [permission, setPermission] = useState("default");

  useEffect(() => {
    if (typeof Notification !== "undefined") setPermission(Notification.permission);
  }, []);

  function fire(title, body) {
    try { audioRef.current?.play(); } catch {}
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try { new Notification(title, { body, icon: "/icon.png" }); } catch {}
    } else {
      // Fallback so the person still sees something even without browser permission.
      try {
        const el = document.createElement("div");
        el.textContent = `${title} — ${body}`;
        el.style.cssText = "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:999;background:#2b2420;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;max-width:90vw;box-shadow:0 4px 16px rgba(0,0,0,.25)";
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 5000);
      } catch {}
    }
  }

  async function checkOnce() {
    const now = new Date();
    const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);

    // One-time event reminders: fire once, 1 hour before event_date + event_time.
    const { data: events } = await supabase
      .from("events")
      .select("*")
      .eq("remind", true)
      .eq("notified", false)
      .eq("event_date", now.toISOString().slice(0, 10));
    for (const ev of events || []) {
      if (!ev.event_time) continue;
      const evDateTime = new Date(`${ev.event_date}T${ev.event_time}`);
      if (evDateTime > now && evDateTime <= inOneHour) {
        fire("Upcoming: " + ev.title, ev.event_time + (ev.location ? " · " + ev.location : ""));
        await supabase.from("events").update({ notified: true }).eq("id", ev.id);
      }
    }

    // Daily plan reminders: fire once per day at/after the chosen time.
    const nowTime = hhmm(now);
    const today = todayStr();
    const { data: goals } = await supabase
      .from("goals")
      .select("*")
      .eq("archived", false)
      .not("remind_time", "is", null);
    for (const g of goals || []) {
      if (g.last_notified_date === today) continue;
      if (g.remind_time && nowTime >= g.remind_time) {
        fire("Daily reminder", g.title);
        await supabase.from("goals").update({ last_notified_date: today }).eq("id", g.id);
      }
    }
  }

  useEffect(() => {
    checkOnce();
    const id = setInterval(checkOnce, 45_000);
    return () => clearInterval(id);
  }, []);

  // New chat messages: fire the same chime/banner (or native notification),
  // relying on RLS so only messages in chats this user belongs to arrive here.
  useEffect(() => {
    let myId = null;
    let channel;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      myId = user?.id;
      channel = supabase.channel("global-messages")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async (payload) => {
          const m = payload.new;
          if (!myId || m.sender_id === myId) return;
          const { data: sender } = await supabase.from("profiles").select("name").eq("id", m.sender_id).maybeSingle();
          const preview = m.kind === "image" ? "📷 Photo" : m.kind === "audio" ? "🎙️ Voice note" : m.body;
          fire(sender?.name || "New message", preview);
        })
        .subscribe();
    })();
    return () => { if (channel) supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function enable() {
    if (typeof Notification === "undefined") return;
    Notification.requestPermission().then(setPermission);
  }

  if (permission === "granted" || permission === "denied") {
    return <audio ref={audioRef} src="/notify.wav" style={{ display: "none" }} />;
  }

  return (
    <>
      <audio ref={audioRef} src="/notify.wav" style={{ display: "none" }} />
      <button className="btn small ghost" onClick={enable} style={{ position: "fixed", bottom: "calc(74px + env(safe-area-inset-bottom,0px))", right: 14, zIndex: 30 }}>
        🔔 Enable reminders
      </button>
    </>
  );
}
