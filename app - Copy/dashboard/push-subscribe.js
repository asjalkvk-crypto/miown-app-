"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// Registers the service worker (so MIOWN can be "Added to Home Screen") and,
// once notification permission is granted, subscribes this device to real
// push notifications that arrive even while the app is closed. Right now
// only new chat messages trigger a push (see /api/push/notify); event/plan
// reminders are still foreground-only, same as before.
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

export default function PushSubscribe() {
  const supabase = createClient();

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});

    let subscribed = false;
    async function maybeSubscribe() {
      if (subscribed) return;
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      if (!("PushManager" in window)) return;
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) return;

      try {
        const reg = await navigator.serviceWorker.ready;
        const desiredKey = urlBase64ToUint8Array(vapidKey);
        let sub = await reg.pushManager.getSubscription();
        // If this device already subscribed under an older VAPID key (e.g. after
        // a server migration rotated it), that stale subscription silently fails
        // forever — drop it and subscribe fresh instead of reusing it.
        if (sub) {
          const existingRaw = sub.options?.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
          const matches = existingRaw && existingRaw.length === desiredKey.length && existingRaw.every((b, i) => b === desiredKey[i]);
          if (!matches) {
            await sub.unsubscribe().catch(() => {});
            sub = null;
          }
        }
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: desiredKey,
          });
        }
        const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
        if (!user) return;
        const json = sub.toJSON();
        await supabase.from("push_subscriptions").upsert({
          user_id: user.id, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth,
        }, { onConflict: "user_id,endpoint" });
        subscribed = true;
      } catch { /* permission or browser support edge cases — fail quietly */ }
    }

    maybeSubscribe();
    // Re-check if permission changes later (e.g. the person enables it mid-session), until subscribed.
    const id = setInterval(maybeSubscribe, 10_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
