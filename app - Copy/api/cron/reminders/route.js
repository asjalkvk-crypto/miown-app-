import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

// Called on a schedule by a free external cron service (e.g. cron-job.org)
// every ~10-15 minutes. Mirrors the checks that app/dashboard/notification-engine.js
// already does in the browser (so reminders still work there if the app happens
// to be open), but runs them here too so events/goal reminders reach people as a
// real background push notification even when MIOWN isn't open at all — the same
// way chat messages already do via /api/push/notify.
//
// Auth: either a `key` query param or an `x-cron-secret` header must match
// REMINDERS_CRON_SECRET, whichever is easier to set up on the cron service used.
//
// Time: this app has no per-user timezone column — every date/time a user enters
// (event_date, event_time, remind_time) is in India time. The server this runs on
// may be in UTC, so "today" and "now" below are always computed in IST
// (UTC+5:30), not the server's own clock, to match what users typed.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istNow() {
  return new Date(Date.now() + IST_OFFSET_MS);
}
function dateStr(d) {
  // d must already be IST-shifted (from istNow()); read its UTC fields so the
  // +5:30 shift above isn't re-applied by the local server's own timezone.
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
function timeStr(d) {
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}
function addDays(ds, n) {
  const [y, m, day] = ds.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}
function nextOccurrence(ds, freq) {
  if (freq === "daily") return addDays(ds, 1);
  if (freq === "weekly") return addDays(ds, 7);
  if (freq === "monthly") {
    const [y, m, day] = ds.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m, day));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
  }
  return ds;
}

function authorized(req) {
  const want = process.env.REMINDERS_CRON_SECRET;
  if (!want) return false;
  const header = req.headers.get("x-cron-secret");
  const query = new URL(req.url).searchParams.get("key");
  return header === want || query === want;
}

async function sendPush(admin, userId, payload) {
  const { data: subs } = await admin.from("push_subscriptions").select("*").eq("user_id", userId);
  let sent = 0;
  await Promise.all((subs || []).map(async (s) => {
    const sub = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
    try {
      await webpush.sendNotification(sub, JSON.stringify(payload));
      sent++;
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("user_id", s.user_id).eq("endpoint", s.endpoint);
      }
    }
  }));
  return sent;
}

async function handle(req) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.VAPID_PRIVATE_KEY || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
    return NextResponse.json({ error: "Push isn't fully configured on this deployment yet." }, { status: 500 });
  }

  webpush.setVapidDetails(
    "mailto:support@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );

  const admin = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const now = istNow();
  const today = dateStr(now);
  const nowTime = timeStr(now);
  const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);

  let sent = 0;

  // One-time event reminders: 1 hour before event_date + event_time.
  const { data: events } = await admin
    .from("events")
    .select("*")
    .eq("remind", true)
    .eq("notified", false)
    .eq("event_date", today);
  for (const ev of events || []) {
    if (!ev.event_time || !ev.user_id) continue;
    const evDateTime = new Date(`${ev.event_date}T${ev.event_time}`);
    if (evDateTime > now && evDateTime <= inOneHour) {
      sent += await sendPush(admin, ev.user_id, {
        title: "Upcoming: " + ev.title,
        body: ev.event_time + (ev.location ? " · " + ev.location : ""),
        url: "/dashboard",
        tag: `event-${ev.id}`,
      });
      await admin.from("events").update({ notified: true }).eq("id", ev.id);
    }
  }

  // "1 day before" reminders.
  const { data: dayBeforeEvents } = await admin
    .from("events")
    .select("*")
    .eq("remind_day_before", true)
    .eq("notified_day_before", false)
    .eq("event_date", addDays(today, 1));
  for (const ev of dayBeforeEvents || []) {
    if (!ev.user_id) continue;
    sent += await sendPush(admin, ev.user_id, {
      title: "Tomorrow: " + ev.title,
      body: (ev.event_time ? ev.event_time : "All day") + (ev.location ? " · " + ev.location : ""),
      url: "/dashboard",
      tag: `event-day-before-${ev.id}`,
    });
    await admin.from("events").update({ notified_day_before: true }).eq("id", ev.id);
  }

  // Repeating events: roll a past-due date forward to its next occurrence.
  const { data: pastRepeating } = await admin
    .from("events")
    .select("*")
    .neq("repeat_freq", "none")
    .lt("event_date", today);
  for (const ev of pastRepeating || []) {
    const next = nextOccurrence(ev.event_date, ev.repeat_freq);
    await admin.from("events").update({
      event_date: next, notified: false, notified_day_before: false,
    }).eq("id", ev.id);
  }

  // Debt due-date reminders: "1 day before" and "due today", once each.
  const { data: dayBeforeDebts } = await admin
    .from("debts")
    .select("*")
    .eq("archived", false)
    .eq("remind", true)
    .eq("notified_day_before", false)
    .eq("due_date", addDays(today, 1));
  for (const d of dayBeforeDebts || []) {
    if (!d.user_id) continue;
    const verb = d.direction === "owe" ? "You owe" : "Owed to you";
    sent += await sendPush(admin, d.user_id, {
      title: "Due tomorrow: " + d.party_name,
      body: `${verb} — due ${d.due_date}`,
      url: "/dashboard/money",
      tag: `debt-day-before-${d.id}`,
    });
    await admin.from("debts").update({ notified_day_before: true }).eq("id", d.id);
  }

  const { data: dueTodayDebts } = await admin
    .from("debts")
    .select("*")
    .eq("archived", false)
    .eq("remind", true)
    .eq("notified_due", false)
    .eq("due_date", today);
  for (const d of dueTodayDebts || []) {
    if (!d.user_id) continue;
    const verb = d.direction === "owe" ? "You owe" : "Owed to you";
    sent += await sendPush(admin, d.user_id, {
      title: "Due today: " + d.party_name,
      body: verb,
      url: "/dashboard/money",
      tag: `debt-due-${d.id}`,
    });
    await admin.from("debts").update({ notified_due: true }).eq("id", d.id);
  }

  // Daily plan/goal reminders.
  const { data: goals } = await admin
    .from("goals")
    .select("*")
    .eq("archived", false)
    .not("remind_time", "is", null);
  for (const g of goals || []) {
    if (!g.user_id || g.last_notified_date === today) continue;
    if (g.remind_time && nowTime >= g.remind_time) {
      sent += await sendPush(admin, g.user_id, {
        title: "Daily reminder",
        body: g.title,
        url: "/dashboard",
        tag: `goal-${g.id}-${today}`,
      });
      await admin.from("goals").update({ last_notified_date: today }).eq("id", g.id);
    }
  }

  return NextResponse.json({ ok: true, sent, checked_at_ist: `${today} ${nowTime}` });
}

export async function GET(req) { return handle(req); }
export async function POST(req) { return handle(req); }
