"use server";

// Server actions for reminders (Epic 4, ADR-0017). These run on the SERVER.
// Each one checks who is logged in first, then writes under Row Level Security,
// so a person can only ever change their own rows (A01 Broken Access Control).
//
// Kept in this NEW file on purpose: the security-owned actions.ts, plaid-actions.ts
// and existing migrations are left untouched.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { clampSettings, rollForwardBill, isRollForwardOf, nextDueDate } from "@/lib/reminders";

// A plain YYYY-MM-DD date, so a bad "due_date" value never reaches the database
// (A03 Injection / bad-input hardening, same spirit as bill-validation.ts).
function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Save the user's reminder preferences (T25). The three dials are normalized by
 * clampSettings first, so an out-of-range or garbled value can never be stored.
 * Upsert on user_id keeps it to one row per user.
 */
export async function saveReminderSettings(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // A switch posts its value only when on, so "missing" means off.
  const enabled = formData.get("enabled") === "on" || formData.get("enabled") === "true";
  const clean = clampSettings({
    enabled,
    leadDays: Number(formData.get("lead_days")),
    maxPerWeek: Number(formData.get("max_per_week")),
  });

  await supabase.from("reminder_settings").upsert(
    {
      user_id: user.id,
      enabled: clean.enabled,
      lead_days: clean.leadDays,
      max_per_week: clean.maxPerWeek,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  revalidatePath("/dashboard");
}

/**
 * Dismiss one reminder (T24). Recorded against the bill + this occurrence's due
 * date, so a recurring bill's reminder may return at its next due date. Upsert on
 * the unique (user, bill, date) makes a repeat dismiss a harmless no-op.
 */
export async function dismissReminder(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const bill_id = String(formData.get("bill_id") ?? "");
  const due_date = String(formData.get("due_date") ?? "");
  if (!bill_id || !isISODate(due_date)) return;

  await supabase
    .from("reminder_dismissals")
    .upsert(
      { user_id: user.id, bill_id, due_date },
      { onConflict: "user_id,bill_id,due_date" }
    );

  revalidatePath("/dashboard");
}

/**
 * Mark a bill paid AND, if it recurs, create its next occurrence (T27). This is a
 * new action so the security-owned markBillPaid in actions.ts stays untouched;
 * when the reserve-and-release mark-paid refactor (T62) lands, roll-forward can be
 * folded into that single path.
 *
 * The next occurrence is inserted as a fresh "upcoming" bill, so the paid one
 * stays as history and the repeat shows up ready to track again.
 */
export async function markBillPaidAndRollForward(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  // Read the bill (scoped to this user) so we know its recurrence and details.
  const { data: bill } = await supabase
    .from("bills")
    .select("name, amount, due_date, recurrence")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  // Mark it paid (RLS keeps this to the user's own row).
  await supabase.from("bills").update({ status: "paid" }).eq("id", id).eq("user_id", user.id);

  // If it recurs, add the next occurrence as a fresh upcoming bill.
  if (bill) {
    const rolled = rollForwardBill({ due_date: bill.due_date, recurrence: bill.recurrence });
    if (rolled) {
      // Idempotency guard: never insert a next occurrence that already exists.
      // A recurring bill marked paid twice (a double tap), or one whose next
      // occurrence was already created, must not spawn a duplicate. We match the
      // same conservative shape as an undo would remove (isRollForwardOf): same
      // name, amount, recurrence, landing on the exact next due date, still
      // unpaid. If one is already there, the insert is skipped.
      const { data: existing } = await supabase
        .from("bills")
        .select("name, amount, due_date, recurrence, status")
        .eq("user_id", user.id)
        .eq("name", bill.name)
        .eq("due_date", rolled.due_date)
        .neq("id", id);

      const alreadyThere = (existing ?? []).some((candidate) =>
        isRollForwardOf(bill, candidate)
      );

      if (!alreadyThere) {
        await supabase.from("bills").insert({
          user_id: user.id,
          name: bill.name,
          amount: bill.amount,
          due_date: rolled.due_date,
          recurrence: bill.recurrence,
        });
      }
    }
  }

  revalidatePath("/dashboard");
}

/**
 * Undo a mark-paid (T26): put the bill back to "upcoming" so a mistaken tap is
 * easy to recover from, with no time pressure (COGA: forgive errors).
 *
 * For a recurring bill, marking it paid also created its next occurrence
 * (markBillPaidAndRollForward). Undo removes that auto-created occurrence too, so
 * the dashboard returns exactly to its pre-paid state instead of leaving a
 * duplicate. The match is conservative (isRollForwardOf): a next occurrence the
 * user has since paid or edited is left alone.
 */
export async function undoBillPaid(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const { data: original } = await supabase
    .from("bills")
    .select("name, amount, due_date, recurrence")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!original) return;

  // Put the bill back to upcoming.
  await supabase.from("bills").update({ status: "upcoming" }).eq("id", id).eq("user_id", user.id);

  // Remove the next occurrence that marking paid created, if it is still there
  // untouched. Narrow by name + exact next due date in the query, then confirm
  // with isRollForwardOf, and remove only the most recent match.
  const next = nextDueDate(original.due_date, original.recurrence);
  if (next) {
    const { data: candidates } = await supabase
      .from("bills")
      .select("id, name, amount, due_date, recurrence, status, created_at")
      .eq("user_id", user.id)
      .eq("name", original.name)
      .eq("due_date", next)
      .neq("id", id)
      .order("created_at", { ascending: false });

    const match = (candidates ?? []).find((c) => isRollForwardOf(original, c));
    if (match) {
      await supabase.from("bills").delete().eq("id", match.id).eq("user_id", user.id);
    }
  }

  revalidatePath("/dashboard");
}
