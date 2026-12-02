// Server-side bill input hardening (PenTest finding F7).
//
// Kept in its own module so these security rules have one tested home and do not
// sit inside the budgeting math in budget.ts. The server actions call these on
// top of isValidBill so bad input never reaches the database.

/** Bills above this amount are rejected as implausible input. */
export const MAX_BILL_AMOUNT = 1_000_000;

/** The only recurrence values the app understands. */
export const ALLOWED_RECURRENCE = ["none", "weekly", "monthly"] as const;

/** Whether a recurrence value is one the app allows. */
export function isValidRecurrence(recurrence: string): boolean {
  return (ALLOWED_RECURRENCE as readonly string[]).includes(recurrence);
}

/** Whether an amount is a real number within the allowed 0..MAX range. */
export function isAmountWithinCap(amount: number): boolean {
  return Number.isFinite(amount) && amount >= 0 && amount <= MAX_BILL_AMOUNT;
}
