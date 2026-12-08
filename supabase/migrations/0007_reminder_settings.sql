-- 0007_reminder_settings.sql
-- Epic 4 (bill reminders), ADR-0017.
--
-- Adds two NEW tables. It does not touch any existing table, so it is safe to
-- apply alongside other work. Apply it in the Supabase SQL Editor (this repo has
-- no Supabase CLI; see CLAUDE.md). Tables and index use "if not exists", and each
-- policy is dropped-if-exists before being recreated, so re-running is harmless.
-- (CREATE POLICY has no "if not exists", so that drop is what makes it idempotent.
-- Supabase warns about the DROP; it only refreshes the policy, no data is touched.)
--
-- Security (A01 Broken Access Control): both tables turn ON Row Level Security
-- and allow a user to touch only their own rows (auth.uid() = user_id), exactly
-- like every other table in 0001_init_schema.sql.

-- 1. REMINDER SETTINGS: one row per user — their reminder preferences (T25).
create table if not exists public.reminder_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null default true,          -- reminders on/off
  lead_days int not null default 3,               -- days before due to start reminding
  max_per_week int not null default 2,            -- cap, so reminders never pile up
  updated_at timestamptz not null default now()
);

-- 2. REMINDER DISMISSALS: which reminders a user has waved away (T24).
-- Keyed by bill + due date (the specific occurrence), so when a recurring bill
-- rolls to its next due date (T27) the reminder is allowed to come back.
create table if not exists public.reminder_dismissals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  bill_id uuid not null references public.bills (id) on delete cascade,
  due_date date not null,
  created_at timestamptz not null default now(),
  unique (user_id, bill_id, due_date)
);

create index if not exists reminder_dismissals_user_idx
  on public.reminder_dismissals (user_id);

-- Turn ON Row Level Security for both new tables.
alter table public.reminder_settings enable row level security;
alter table public.reminder_dismissals enable row level security;

-- Each user can read and write ONLY their own rows. Drop-then-create so the whole
-- script is safe to re-run (CREATE POLICY on its own is not idempotent).
drop policy if exists "Own reminder settings" on public.reminder_settings;
create policy "Own reminder settings" on public.reminder_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Own reminder dismissals" on public.reminder_dismissals;
create policy "Own reminder dismissals" on public.reminder_dismissals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
