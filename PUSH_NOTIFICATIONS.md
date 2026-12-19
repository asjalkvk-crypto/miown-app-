# Setting up real background push notifications (new chat messages)

This is optional, but once set up, MIOWN will send a real notification for a
new chat message even when the app/browser tab is completely closed — the
same way WhatsApp does — once someone has installed MIOWN to their home
screen. It costs nothing.

Right now, only **new chat messages** trigger this. Event/plan reminders
still only work while the app is open (that's a separate, bigger project —
see the note at the bottom).

## 1. Add three new environment variables in Vercel

Go to your Vercel project → **Settings** → **Environment Variables** and add
these three (keys already generated for you — you can use these as-is, or
generate your own later if you ever want to):

```
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BEJ8AUlYMSnhp_Ee-RXZkWfyfpMtN-0HhZGZiZUttsOgmnhGRiElXCOwB0ppvFXqIVjhtasXLEoix1UFuOP_CvI
VAPID_PRIVATE_KEY=GgxDDRHVsYnu6MSAzC_zhRX6PME3AwyUR_a4CvHfzTc
PUSH_WEBHOOK_SECRET=
```

For `PUSH_WEBHOOK_SECRET`, make up your own long random password (like a
second site password — just type 20-30 random characters). Save it
somewhere, you'll paste the exact same value into Supabase in step 3.

After adding these, redeploy (Vercel usually prompts you, or just push any
small change to GitHub to trigger a redeploy).

## 2. Run the database setup

Run `supabase/migration_008_push.sql` in Supabase SQL Editor (same way as
every other migration file) — this adds the table that remembers which
devices should be notified.

## 3. Create the Supabase Database Webhook

This is the piece that tells your app "hey, a new message just arrived, go
notify people":

1. In Supabase, go to **Database** → **Webhooks** in the left sidebar.
2. Click **Create a new hook**.
3. Fill in:
   - **Name**: `notify-new-message` (or anything)
   - **Table**: `messages`
   - **Events**: check only **Insert**
   - **Type**: `HTTP Request`
   - **Method**: `POST`
   - **URL**: `https://YOUR-LIVE-SITE.vercel.app/api/push/notify`
     (replace with your actual live MIOWN URL)
   - **HTTP Headers**: add one header:
     - Key: `x-push-secret`
     - Value: the exact same password you made up for `PUSH_WEBHOOK_SECRET`
       in step 1
4. Click **Create webhook**.

That's it. From now on, whenever anyone sends a chat message, Supabase tells
your app, and your app sends a real notification to everyone else in that
chat who has MIOWN installed and has allowed notifications.

## 4. How a user actually gets background notifications

Just visiting the website isn't enough — this is how any PWA works, not
specific to MIOWN:

1. Open MIOWN in their phone's browser.
2. **Android (Chrome)**: tap the menu (⋮) → "Add to Home screen" / "Install app".
   **iPhone (Safari)**: tap the Share icon → "Add to Home Screen".
3. Open MIOWN from that new home screen icon (not the browser) at least
   once, and tap "Enable reminders" when asked, allowing notifications.

From then on, that device will get real notifications even with MIOWN fully
closed.

## What this does NOT cover yet

Event reminders and daily plan reminders are still foreground-only (the app
has to be open) — turning those into real background push too would need a
scheduled job (something that runs every few minutes on a timer, not just in
response to a new row being added), which is a separate, bigger piece of
infrastructure not built yet.
