# MIOWN — public v1

The real, deployable, multi-user version of MIOWN: individual accounts with
email/password login, private cloud storage per person, and a founder
dashboard to run the platform. Built with Next.js and Supabase.

**Start here:**
- `DEPLOY.md` — step-by-step setup and launch, written for someone with no
  programming background.
- `TESTING.md` — a checklist to work through before inviting real users.
- `supabase/schema.sql` — the whole database, security rules, and photo
  storage setup, run once in Supabase.

## What's in v1 (this phase)

Profile, Notes & Events, Photo memories, Plans with daily ticks & streaks,
Money (budget + transactions), Growth stats, and a Founder dashboard (user
management, app settings, feature flags, announcements, basic analytics).

## What's deliberately NOT in v1, and why

AI features (daily coach, Discover feed, Play's puzzle), Team spaces (live
chat), and the AI-assisted side of Connect are left out of this phase on
purpose — not forgotten. They need a paid Anthropic API key wired in before
they can run outside Claude's own app, which is a real ongoing cost that
hadn't been agreed to yet. The database already has `feature_flags` rows
for each of these, OFF by default, so adding them later is a new feature
module plus flipping a switch — never a rebuild of what's here.

## Project layout

```
app/
  page.js                 Public landing page
  login/ signup/          Auth pages
  forgot-password/
  update-password/
  dashboard/              Everything behind login
    layout.js             Bottom nav, announcements banner, suspension/maintenance checks
    page.js               Home
    memories/ plans/ money/ growth/ profile/
  founder/                Founder-only dashboard (server-verified, never by a browser flag)
  api/account/            Data export + account deletion routes
lib/supabase/
  client.js               Browser Supabase client (anon key only)
  server.js                Server Supabase client + founder role check
middleware.js             Session refresh + route protection
supabase/schema.sql        Full database schema + Row Level Security policies
```

## Local development

```
npm install
cp .env.example .env.local   # then fill in your Supabase project's values
npm run dev
```

## Security notes worth knowing

- Every user table enforces Row Level Security: the database itself
  refuses to return or change another user's rows, regardless of what the
  app's code does or doesn't check.
- Founder status lives only in the `admin_users` table, checked server-side
  on every request. There is no "isAdmin" flag the browser can send.
- The Supabase service-role key (which bypasses all security rules) is used
  in exactly one file in this entire project — the account-deletion route —
  and only to delete the exact account making that authenticated request.
