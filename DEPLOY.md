# Deploying MIOWN — step by step

You don't need to know how to code to do this. Just follow each step in order.
This covers Phase 5 from the plan: creating accounts, pasting in configuration,
deploying, and becoming the founder.

## 1. Create a Supabase project (your database + login system)

1. Go to https://supabase.com and sign up (free).
2. Click **New project**. Pick any name (e.g. "miown"), a strong database
   password (save it somewhere safe — you likely won't need it again, but
   keep it), and the region closest to your users.
3. Wait a minute or two for it to finish setting up.

## 2. Run the database setup script

1. In your Supabase project, click **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Open the file `supabase/schema.sql` from this project, copy its *entire*
   contents, and paste it into the SQL Editor.
4. Click **Run**. You should see "Success. No rows returned."
   - This creates every table MIOWN needs, turns on Row Level Security
     (the database-level rule that a user can only ever see their own
     data), and creates a private storage folder for photos.
   - It's safe to run more than once if you're not sure it worked.

## 3. Get your API keys

1. In Supabase, click **Project Settings** (gear icon) → **API**.
2. You'll see:
   - **Project URL** — copy this.
   - **anon public** key — copy this.
   - **service_role** key — copy this too, but treat it like a master
     password. Never share it, never paste it anywhere except the one
     place in step 5 below.

## 4. Create a Vercel account and connect this project

1. Go to https://vercel.com and sign up (free) — signing up with your
   GitHub account is easiest.
2. Put this project's code in a GitHub repository (if you're not sure how,
   ask me and I'll walk you through it) — Vercel deploys from GitHub.
3. In Vercel, click **Add New → Project**, and select that GitHub repo.

## 5. Paste in your configuration (environment variables)

Still in Vercel, before clicking Deploy, open **Environment Variables** and
add these three (names must match exactly):

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | the Project URL from step 3 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the anon public key from step 3 |
| `SUPABASE_SERVICE_ROLE_KEY` | the service_role key from step 3 |

Then click **Deploy**. After a minute or two, Vercel gives you a live
public link like `https://miown-xyz.vercel.app` — that's your real,
public MIOWN.

## 6. Make yourself the founder

This is the one manual, one-time step — deliberately not a button in the
app, so nobody can ever make themselves founder by clicking something.

1. Open your live MIOWN link and **sign up** for an account normally, with
   your own email and a password.
2. Back in Supabase, click **Authentication** in the sidebar → **Users**.
   Find your new account and copy its **User UID**.
3. Click **Table Editor** → `admin_users` → **Insert row**.
4. Set `user_id` to the UID you copied, and `role` to `founder`. Save.
5. Reload your MIOWN site and log back in — you'll now see a **Founder**
   tab in the bottom navigation.

## 7. (Optional) Add a custom domain

In Vercel, open your project → **Settings → Domains**, and follow the
instructions there to connect a domain you own. Vercel tells you exactly
what to change at your domain registrar (usually one or two DNS records).

## A note on email

By default, Supabase sends signup-confirmation and password-reset emails
itself, using a shared address, with a daily sending limit meant for
testing, not for real traffic. Before inviting real users, go to
**Supabase → Authentication → Email Templates / SMTP Settings** and either
raise that limit or connect your own email sending service (Supabase's
docs link one in directly) — otherwise people may not receive their
confirmation or reset emails once you have more than a handful of
sign-ups.

## Updating MIOWN later

- **Configuration changes** (branding, announcements, feature flags,
  maintenance mode) — made directly in the Founder dashboard inside the
  app. These take effect immediately for everyone, no redeploy needed.
- **Software changes** (new features, bug fixes, design changes) — these
  need real code changes. Push the updated code to the same GitHub repo,
  and Vercel automatically redeploys the new version for everyone within
  a minute or two. I can make these changes with you whenever you're ready
  for the next phase.
