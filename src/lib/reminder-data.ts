// Server-side reads for reminders: the user's settings and their dismissals.
//
// This is the thin "data source" layer (ADR-0017 keeps the rules in reminders.ts
// and the database reads here). It runs as the logged-in user, so Row Level
// Security limits every query to that user's own rows.
//
// It degrades gracefully: if the 0007 migration has not been applied yet, the
// settings/dismissals tables do not exist and the queries return an error. We
// treat that as "nothing set" and fall back to the gentle defaults, so the app
// keeps working and simply does not remember changes until the table is there.

import { createClient } from "@/lib/supabase/server";
import {
  clampSettings,
  dismissalKey,
  DEFAULT_REMINDER_SETTINGS,
  type ReminderSettings,
} from "@/lib/reminders";

export type ReminderState = {
  settings: ReminderSettings;
  dismissedKeys: string[];
};

export async function getReminderState(userId: string): Promise<ReminderState> {
  const supabase = await createClient();

  // Settings: at most one row per user. maybeSingle() returns null (not an error)
  // when the user has none yet.
  let settings = DEFAULT_REMINDER_SETTINGS;
  const { data: s, error: settingsError } = await supabase
    .from("reminder_settings")
    .select("enabled, lead_days, max_per_week")
    .eq("user_id", userId)
    .maybeSingle();

  if (!settingsError && s) {
    settings = clampSettings({
      enabled: s.enabled,
      leadDays: s.lead_days,
      maxPerWeek: s.max_per_week,
    });
  }

  // Dismissals: the bill-occurrences this user has waved away.
  let dismissedKeys: string[] = [];
  const { data: d, error: dismissalError } = await supabase
    .from("reminder_dismissals")
    .select("bill_id, due_date")
    .eq("user_id", userId);

  if (!dismissalError && d) {
    dismissedKeys = d.map((row) => dismissalKey(row.bill_id, row.due_date));
  }

  return { settings, dismissedKeys };
}
