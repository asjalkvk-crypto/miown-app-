import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

// Called by a Supabase Database Webhook whenever a row is inserted into
// "messages" (configure this in Supabase: Database -> Webhooks). Looks up
// everyone else in that chat, sends each of their devices a real background
// push notification. This is the second (and only other) place in the whole
// project that uses the service-role key, alongside /api/account/delete — it
// never deletes or exposes anything, only reads chat membership/profile
// names and push subscription rows to address notifications.
export async function POST(req) {
  const secret = req.headers.get("x-push-secret");
  if (!process.env.PUSH_WEBHOOK_SECRET || secret !== process.env.PUSH_WEBHOOK_SECRET) {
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

  const body = await req.json().catch(() => null);
  const message = body?.record; // Supabase webhook payload shape: { type, table, record, ... }
  if (!message?.chat_id || !message?.sender_id) {
    return NextResponse.json({ error: "Malformed payload" }, { status: 400 });
  }

  const admin = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const [{ data: sender }, { data: members }] = await Promise.all([
    admin.from("profiles").select("name").eq("id", message.sender_id).maybeSingle(),
    admin.from("chat_members").select("user_id").eq("chat_id", message.chat_id),
  ]);

  const recipientIds = (members || []).map(m => m.user_id).filter(id => id !== message.sender_id);
  if (!recipientIds.length) return NextResponse.json({ ok: true, sent: 0 });

  const { data: subs } = await admin.from("push_subscriptions").select("*").in("user_id", recipientIds);
  const preview = message.kind === "image" ? "📷 Photo" : message.kind === "audio" ? "🎙️ Voice note" : (message.body || "New message");

  let sent = 0;
  await Promise.all((subs || []).map(async (s) => {
    const sub = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
    const payload = JSON.stringify({
      title: sender?.name || "New message",
      body: preview,
      url: `/dashboard/connect/chat/${message.chat_id}`,
      tag: `chat-${message.chat_id}`,
    });
    try {
      await webpush.sendNotification(sub, payload);
      sent++;
    } catch (err) {
      // Subscription is gone/expired (user uninstalled, cleared data, etc.) — remove it.
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("user_id", s.user_id).eq("endpoint", s.endpoint);
      }
    }
  }));

  return NextResponse.json({ ok: true, sent });
}
