# ADR-0017: Bill reminders are delivered in-app now, with Vercel Cron as the path to email

## Date and status
December 4, 2026. Accepted. Supports Epic 4 (T24 pre-due reminder, T25 reminder
settings, T27 recurring roll-forward). Uses the `reminders` table from
migration `0001_init_schema.sql` and the reserve-and-release model recorded in
ADR-0012.

## Context
A reminder is a message with a clock attached: "this bill is due soon." The value
is in the timing, so the real question is not *what* a reminder says but *how* it
reaches the user at the right moment. Two delivery styles are possible:

- **In-app:** the reminder appears inside the app when the user opens it. It needs
  nothing running in the background, because it is computed from the bills the user
  already has whenever a page is rendered.
- **Push (email / SMS / notification):** the app contacts the user when the app is
  *closed*. This needs two things the app does not have yet: a message-sending
  service (an email provider) and something that runs on a timer even when no one
  is using the app.

The `reminders` table already exists (`bill_id`, `remind_at`, `channel`, `sent`),
which anticipates timed delivery. But the app's whole promise is *calm, never
nagging, never shaming* (see the MVP vision and COGA "Content Usable"). A reminder
system that mails people on a schedule is exactly where an ADHD-hostile app would
start to nag, so the delivery mechanism has to be chosen deliberately, not grabbed.

A timed push also raises a layering and security question: a background job is not
a logged-in user, so it cannot rely on Row Level Security (which scopes queries to
`auth.uid()`). It would have to use the service-role client (`src/lib/supabase/
admin.ts`, ADR-0013), which bypasses RLS and must filter `user_id` by hand. That is
a real cost to take on, and it should not be paid before the feature that needs it
(email) is actually being built.

## Options

- **A. In-app reminders computed on read; Vercel Cron reserved for email later
  (chosen).** The dashboard (a server component) already loads the user's bills
  under RLS. A pure logic module decides which bills are "due for a reminder" right
  now and the page renders calm, dismissable cards. No background job, no
  service-role access, no email provider needed to ship T24/T25/T27. The `reminders`
  table stays the home for *timed* delivery, switched on later by a Vercel Cron job
  that calls an authenticated route handler which reuses the same pure logic.
- **B. Vercel Cron from the start.** A daily job materializes reminder rows and
  sends email. Rejected *for now*: it needs an email provider (not configured) and
  the service-role client running unattended, and it delivers no visible value over
  option A until email exists. It becomes the right choice the moment email is on
  the roadmap, which is why it is the documented next step, not a discarded one.
- **C. Supabase scheduled function (pg_cron / Edge Function).** A timer inside the
  database. Rejected: hosting lives on Vercel (ADR-0002), so the scheduler should
  live next to the app, not split across two platforms. It also keeps the delivery
  logic out of the tested TypeScript module and down in SQL, away from the
  reminder rules the rest of the app shares.

## Decision
**Deliver reminders in-app, computed on read. Choose Vercel Cron as the single
path for timed/email delivery when email is built.**

- **One source of reminder truth.** All reminder rules (when a bill is due for a
  reminder, the per-week cap, the next due date for a recurring bill) live in a
  pure, unit-tested module, `src/lib/reminders.ts`, mirroring `src/lib/budget.ts`.
  It touches no database, network, or screen, so it is testable in isolation and is
  reused by both the in-app view today and the Cron job later.
- **In-app rendering.** The dashboard server component passes the user's bills and
  settings to the pure module and renders the resulting reminders as calm cards.
  No new read path, no service-role access.
- **Settings and dismissals have a server home.** Reminder preferences (on/off,
  how many days ahead, how many per week) and per-reminder dismissals are stored
  per user, protected by Row Level Security, in a new migration
  (`0007_reminder_settings.sql`). Storing them on the account (not in browser
  local storage) is the safe choice: the setting follows the user across devices,
  so turning reminders *off* on a phone is still off on a laptop. A reminder system
  that forgets "leave me alone" would nag, which this app must never do.
- **Writes stay in new, user-scoped server actions.** Saving settings, dismissing
  a reminder, and rolling a recurring bill forward go in a new server action file
  (`src/app/dashboard/reminder-actions.ts`), each checking the logged-in user and
  writing under RLS. The security-owned `actions.ts`, `plaid-actions.ts`, and
  existing migrations are left untouched.
- **Graceful default.** If the settings table or a user's row is absent, the app
  falls back to safe defaults (reminders on, 3 days ahead, at most 2 per week) and
  keeps working. The app never crashes because a preference has not been set.
- **Email is a switch, not a rebuild.** When email is added, a Vercel Cron entry
  (in `vercel.json`) calls an authenticated route handler (guarded by a
  `CRON_SECRET`) that uses the service-role client to read due reminders across
  users and the *same* `src/lib/reminders.ts` logic to decide what to send. The
  `channel` column already distinguishes `in_app` from `email`.

## Consequences
- T24, T25, and T27 ship and are fully demoable today with no email provider and
  no background infrastructure.
- Reminder timing is "when you next open the app," not "at 9am sharp." For an
  always-open-the-app flow this is enough; punctual delivery is explicitly deferred
  to the email/Cron step. This trade-off is the point of choosing calm over
  insistent.
- **New dependency for the email step (handed to the security chat):** a
  `CRON_SECRET` env var and a confirmation that the service-role client (ADR-0013)
  may be used from the reminder route handler. No new secret is introduced now.
- **Shared-database change:** the new `0007_reminder_settings.sql` migration must be
  applied in the Supabase SQL Editor (there is no CLI in this repo; see CLAUDE.md).
  It is purely additive (one new table, `CREATE TABLE IF NOT EXISTS`) and does not
  alter existing tables, so it is safe to apply alongside other chats' work.
- **Open items:** the exact per-week cap default (set to 2, revisit with real use),
  and whether a dismissed reminder should reappear if the bill is still unpaid at
  the due date (current rule: a dismissal hides that bill's reminder until its next
  occurrence).
