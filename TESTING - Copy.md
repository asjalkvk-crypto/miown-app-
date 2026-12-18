# MIOWN v1 — testing checklist

Do this after deploying, before telling anyone else about the site. Check
each box yourself; nothing here should be taken on faith.

## Accounts & auth
- [ ] Sign up with a brand-new email + password → lands on the dashboard.
- [ ] Sign up with an email that's already registered → clear error, no
      duplicate account created.
- [ ] Log out, then log back in with the same email/password → works.
- [ ] Log in with a wrong password → clear error, not a crash.
- [ ] "Forgot password" → you receive an email → the link lets you set a
      new password → you can log in with the new one and NOT the old one.
- [ ] Open the dashboard in a private/incognito window while signed out →
      you're redirected to the login page, not shown any data.

## Data isolation — the most important check
- [ ] Create **two** separate accounts (Account A and Account B) using two
      different emails.
- [ ] Add a note, an event, a photo, a plan, and a transaction as Account A.
- [ ] Log out, log in as Account B. Confirm Account B sees **none** of
      Account A's data anywhere (dashboard, memories, plans, money, growth).
- [ ] Add different data as Account B, then switch back to Account A and
      confirm Account A still only sees its own data, unchanged.
- [ ] (For the technically curious) In Supabase's SQL Editor, you can prove
      this at the database level too, not just in the app — RLS blocks
      cross-user reads even for a hand-written query run as a regular user.

## Core features (as each account)
- [ ] Add/edit/delete a note.
- [ ] Add/edit/delete an event.
- [ ] Upload a photo, see it appear, delete it (confirm the file is also
      gone from Supabase Storage, not just the app).
- [ ] Add a plan, tick it done today, see the streak count update.
- [ ] Add income and expense transactions, confirm the monthly total and
      budget bar update correctly.
- [ ] Set a monthly budget, confirm the progress bar reflects it.
- [ ] Check the Growth page shows correct counts/streaks for that account.
- [ ] Edit your name/tagline on Profile, confirm it's saved after a refresh.

## Account management
- [ ] Export my data → downloads a JSON file containing only that
      account's own notes/events/photos/plans/transactions.
- [ ] Delete my account → confirm (tap twice) → account, profile, and all
      of that account's rows are gone; you're logged out; signing up again
      with the same email works as if you were new (since the old account
      no longer exists).

## Founder dashboard
- [ ] A normal (non-founder) account cannot see or reach `/founder` at all
      — typing the URL directly redirects them to the dashboard.
- [ ] As the founder: user list shows real counts and every registered
      user, with no private note/transaction/photo content visible.
- [ ] Suspend a test account → log in as that account → see the
      "Account suspended" screen, no access to data. Reactivate → access
      restored.
- [ ] Change the app name / welcome message in Settings → reload the
      logged-out landing page → change appears immediately.
- [ ] Turn on Maintenance mode → log in as a normal account → see the
      maintenance message instead of the dashboard. As the founder, you
      still get in. Turn it back off.
- [ ] Toggle a feature flag on/off → confirm no errors (v1 doesn't read
      these yet to show/hide anything, since those features aren't built;
      this just confirms the control itself works for later phases).
- [ ] Create an announcement as a draft → confirm it's NOT visible to a
      normal account. Publish it → confirm it now appears as a banner for
      normal accounts. Unpublish → disappears again. Delete it.

## Mobile / responsiveness
- [ ] Open the site on an actual phone (or your browser's device-emulation
      mode) and confirm every page above is usable — forms, buttons, and
      the bottom navigation all fit and work on a small screen.

## Before real users arrive
- [ ] Re-read the "A note on email" section of DEPLOY.md and raise
      Supabase's email sending limit (or connect your own sender) if you
      expect more than a few sign-ups.
- [ ] Confirm you (and only you) are listed in Supabase's `admin_users`
      table.
