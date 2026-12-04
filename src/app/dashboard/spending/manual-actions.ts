"use server";

// Server action for the optional "add a transaction by hand" feature (T20).
//
// This is a NEW action file on purpose: the security chat owns the existing
// dashboard actions (actions.ts, plaid-actions.ts), so the spending work keeps
// its one write here, out of their files. If they later want all writes in one
// place, this is a clean lift-and-shift.
//
// Security notes ("name the threat, then the defense"):
// - Input touched: a free-text description, an amount, and a date, all typed by
//   the user into a form. All of it is untrusted.
// - A01 Broken Access Control: we re-check the logged-in user on the server and
//   force user_id to THAT user (never a value from the form). Supabase Row Level
//   Security also re-checks `auth.uid() = user_id` on insert, so a tampered
//   request still cannot write to anyone else's data.
// - A03 Injection: the insert goes through Supabase's query builder, which sends
//   values as parameters. We never glue user text into a SQL string.
// - Input validation: amount must be a real, positive, sensibly-capped number;
//   the date must be a real calendar date; the description is trimmed and length
//   -capped. Anything else is rejected with a calm prompt, not saved.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateManualTxn } from "@/lib/spending";
import type { AddTxnState } from "./manual-add-state";

export async function addManualTransaction(
  _prev: AddTxnState,
  formData: FormData
): Promise<AddTxnState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Validate with the pure, unit-tested checker (src/lib/spending.ts). It also
  // normalizes: trims the note, defaults it to "Cash", rounds the amount.
  const result = validateManualTxn({
    description: String(formData.get("description") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    date: String(formData.get("date") ?? ""),
  });

  if (!result.ok) {
    return {
      status: "error",
      message: "Almost there, just fix the note below.",
      fieldErrors: result.fieldErrors,
      successCount: _prev.successCount, // unchanged: nothing was saved
    };
  }

  const { description, amount, date } = result.value;

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id, // from the session, never from the form (A01)
    amount,
    description,
    date,
    is_manual: true,
    // account_id and category_id stay null: cash has no bank account, and the
    // category is resolved for display from the description for now.
  });

  if (error) {
    return {
      status: "error",
      message: "We could not save that just now. Please try again.",
      successCount: _prev.successCount, // unchanged: nothing was saved
    };
  }

  // Refresh the spending view and the dashboard's recent-spending list.
  revalidatePath("/dashboard/spending");
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: `Added ${description}. It is in your spending now.`,
    successCount: _prev.successCount + 1,
  };
}
