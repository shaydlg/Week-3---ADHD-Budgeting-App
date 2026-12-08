// Pure reminder logic, kept on its own so it can be unit-tested in isolation.
//
// "Pure" means the same thing it means in budget.ts: these functions only look at
// the values you pass in and return an answer. They never touch the database, the
// network, the clock, or the screen. You hand them the bills, the user's settings,
// and what day it is "today"; they hand back which reminders to show and where a
// recurring bill lands next. That is what makes them easy to test and lets the
// same rules power both the in-app view today and an email job later (ADR-0017).
//
// Dates are plain "YYYY-MM-DD" strings, matching the `date` columns in the
// database. We do the date math in UTC so a bill's calendar day never slips by one
// depending on the viewer's timezone.

// ---------------------------------------------------------------------------
// Settings: the three dials a user can turn (T25).
// ---------------------------------------------------------------------------

export type ReminderSettings = {
  // Turn reminders off entirely. Off means off — the app never nags.
  enabled: boolean;
  // How many days before the due date the first reminder may appear.
  leadDays: number;
  // The most reminders the user will ever be shown at once, so a pile of bills
  // never becomes a wall of nagging. ("per week" in the ticket; in the in-app
  // view this is the cap on how many reminder cards show at a time.)
  maxPerWeek: number;
};

// Sensible, gentle defaults, used when a user has not set anything yet.
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  leadDays: 3,
  maxPerWeek: 2,
};

// Outer limits, so a stored or submitted value can never be absurd.
export const MAX_LEAD_DAYS = 30;
// The numbered dials go up to 3. "Show all" posts SHOW_ALL_PER_WEEK, which is
// large enough that no realistic number of reminders is ever hidden — it acts as
// "no cap." MAX_PER_WEEK is the clamp ceiling that lets that value through.
export const SHOW_ALL_PER_WEEK = 999;
export const MAX_PER_WEEK = SHOW_ALL_PER_WEEK;

/**
 * Normalize whatever we were given (from a form, or an old database row) into a
 * valid settings object. Missing or nonsensical values fall back to the gentle
 * defaults, and numbers are clamped into a sane range. This is the one tested
 * home for "what is a valid setting," mirroring isValidBill in budget.ts.
 */
export function clampSettings(input?: Partial<ReminderSettings> | null): ReminderSettings {
  const enabled =
    typeof input?.enabled === "boolean" ? input.enabled : DEFAULT_REMINDER_SETTINGS.enabled;

  const leadDays = clampInt(input?.leadDays, DEFAULT_REMINDER_SETTINGS.leadDays, 0, MAX_LEAD_DAYS);
  const maxPerWeek = clampInt(input?.maxPerWeek, DEFAULT_REMINDER_SETTINGS.maxPerWeek, 0, MAX_PER_WEEK);

  return { enabled, leadDays, maxPerWeek };
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

// ---------------------------------------------------------------------------
// Date helpers (calendar math in UTC, so the day never drifts by timezone).
// ---------------------------------------------------------------------------

function toUTC(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The date `n` days after (or before, if negative) an ISO date. */
export function addDays(iso: string, n: number): string {
  const dt = toUTC(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return toISO(dt);
}

/**
 * The date `n` months after an ISO date, clamping the day to the target month's
 * length. So the 31st of a month + 1 month lands on the last day of the next
 * month (e.g. Jan 31 -> Feb 28), never spilling into the month after.
 */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const targetIndex = m - 1 + n;
  const targetYear = y + Math.floor(targetIndex / 12);
  const targetMonth = ((targetIndex % 12) + 12) % 12; // 0..11, even for negatives
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return toISO(new Date(Date.UTC(targetYear, targetMonth, day)));
}

/**
 * Whole days from `today` to `iso`. Positive means the date is in the future
 * (e.g. 3 = "due in 3 days"), 0 means today, negative means it is past.
 */
export function daysUntil(iso: string, todayISO: string): number {
  const ms = toUTC(iso).getTime() - toUTC(todayISO).getTime();
  return Math.round(ms / 86_400_000);
}

// ---------------------------------------------------------------------------
// Recurrence: where a repeating bill lands next (T27).
// ---------------------------------------------------------------------------

/**
 * The next due date for a recurring bill, or null for a one-off. Weekly adds 7
 * days; monthly adds a calendar month (with the month-end clamp above). Anything
 * else (including "none") does not recur, so it returns null.
 */
export function nextDueDate(due_date: string, recurrence: string): string | null {
  if (recurrence === "weekly") return addDays(due_date, 7);
  if (recurrence === "monthly") return addMonths(due_date, 1);
  return null;
}

export type RolledBill = { due_date: string; status: "upcoming" };

/**
 * What a bill becomes after it is paid, IF it recurs: the same bill, moved to its
 * next due date and set back to "upcoming". A one-off bill returns null — it does
 * not come back. The caller writes this to the database (T27).
 */
export function rollForwardBill(bill: {
  due_date: string;
  recurrence: string;
}): RolledBill | null {
  const next = nextDueDate(bill.due_date, bill.recurrence);
  if (!next) return null;
  return { due_date: next, status: "upcoming" };
}

type BillCore = { name: string; amount: number; due_date: string; recurrence: string };

/**
 * Is `candidate` the occurrence that marking `original` paid would have created
 * (T27 roll-forward)? Used to UNDO a mark-paid (T26): when a recurring bill's
 * "paid" is reversed, the auto-created next occurrence must be removed too, or it
 * would linger as a duplicate. We match conservatively — same name, amount, and
 * recurrence, landing on exactly the next due date, and still unpaid — so a bill
 * the user has since paid or edited is never deleted by an undo.
 */
export function isRollForwardOf(
  original: BillCore,
  candidate: BillCore & { status: string }
): boolean {
  const next = nextDueDate(original.due_date, original.recurrence);
  if (!next) return false; // original doesn't recur, so nothing was rolled forward
  return (
    candidate.status !== "paid" &&
    candidate.name === original.name &&
    Number(candidate.amount) === Number(original.amount) &&
    candidate.recurrence === original.recurrence &&
    candidate.due_date === next
  );
}

// ---------------------------------------------------------------------------
// When a recurring bill surfaces: "now" vs "coming up later" (T28 refinement).
// ---------------------------------------------------------------------------
//
// The problem this solves: marking a monthly bill paid rolls it forward to next
// month (rollForwardBill above). If that next occurrence appeared in the main
// "Bills" list right away, paying this month would instantly surface next month,
// which reads as "did that even work?" and piles future-month worry onto someone
// who just wanted the relief of crossing one thing off. See ADR-0018.
//
// The rule is deliberately about the CALENDAR MONTH, not a day count, so someone
// can pay early the moment a paycheck lands at the start of the month:
//   - due in a LATER calendar month than today  -> "later" (held in a collapsed
//     "Coming up later" section until the 1st of its due month)
//   - due in THIS calendar month, or overdue     -> "now" (stays in the main list)

export type BillTiming = "now" | "later";

// A single number for a year+month, so "later month" is one easy comparison.
// 2026-12 and 2027-01 become 24323 and 24324, so Jan next year correctly counts
// as later than Dec this year (not just a bigger month number).
function monthIndex(iso: string): number {
  const [y, m] = iso.split("-").map(Number);
  return y * 12 + (m - 1);
}

/**
 * Does this bill belong in the main list now, or wait in "Coming up later"?
 * A bill due in a later calendar month than today waits; a bill due this month
 * or already overdue stays in the main list. A malformed date falls back to
 * "now" (NaN comparisons are false), so a bad value never hides a bill.
 */
export function billTiming(dueDate: string, todayISO: string): BillTiming {
  return monthIndex(dueDate) > monthIndex(todayISO) ? "later" : "now";
}

/**
 * Split a list of bills into the two buckets above, keeping each bill's original
 * order. Generic over anything with a `due_date`, so the dashboard's richer bill
 * objects (with id, name, status) fit without a reshape.
 */
export function bucketBillsByTiming<T extends { due_date: string }>(
  bills: T[],
  todayISO: string
): { now: T[]; later: T[] } {
  const now: T[] = [];
  const later: T[] = [];
  for (const bill of bills) {
    if (billTiming(bill.due_date, todayISO) === "later") later.push(bill);
    else now.push(bill);
  }
  return { now, later };
}

/**
 * The month a given due date falls in, named for a human: "December",
 * "January 2027" once it crosses into a different year than today. Used for the
 * "Paid ✓ for [Month]" confirmation so the crossed-off moment names the cycle
 * the user just cleared. Formatting is in UTC to match how due dates are stored,
 * so the month never slips by a timezone.
 */
export function cycleMonthLabel(dueDate: string, todayISO: string): string {
  const [dy, dm, dd] = dueDate.split("-").map(Number);
  const when = new Date(Date.UTC(dy, dm - 1, dd));
  const sameYear = dy === Number(todayISO.slice(0, 4));
  return when.toLocaleDateString("en-US", {
    month: "long",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  });
}

// ---------------------------------------------------------------------------
// Which reminders to show right now (T24).
// ---------------------------------------------------------------------------

export type BillForReminder = {
  id: string;
  name: string;
  amount: number;
  due_date: string; // YYYY-MM-DD
  recurrence: string;
  status: string; // "upcoming" | "paid"
};

// How a reminder should feel, so the UI can word it calmly.
//   "ahead"   -> due in a few days
//   "today"   -> due today
//   "overdue" -> the due date has passed and it is still unpaid
export type ReminderTone = "ahead" | "today" | "overdue";

export type Reminder = {
  bill: BillForReminder;
  // Days until due: positive = upcoming, 0 = today, negative = overdue.
  daysUntilDue: number;
  tone: ReminderTone;
};

/**
 * A stable key for "this reminder, for this occurrence of this bill." Dismissal
 * is tied to the occurrence (bill + due date), not the bill forever, so when a
 * recurring bill rolls to its next due date the reminder is allowed to return.
 */
export function dismissalKey(billId: string, dueDate: string): string {
  return `${billId}:${dueDate}`;
}

/**
 * Should this one bill show a reminder today? Returns the reminder (with its
 * tone) or null. A reminder appears once we are within `leadDays` of the due date
 * and keeps showing while the bill is unpaid, including once it is overdue —
 * hiding an unpaid overdue bill would be the opposite of helpful. Paid bills and
 * reminders that are turned off never show.
 */
export function reminderFor(
  bill: BillForReminder,
  settings: ReminderSettings,
  todayISO: string
): Reminder | null {
  if (!settings.enabled) return null;
  if (bill.status === "paid") return null;

  const daysUntilDue = daysUntil(bill.due_date, todayISO);

  // Not yet inside the lead-time window (still more than leadDays away).
  if (daysUntilDue > settings.leadDays) return null;

  const tone: ReminderTone =
    daysUntilDue > 0 ? "ahead" : daysUntilDue === 0 ? "today" : "overdue";

  return { bill, daysUntilDue, tone };
}

/**
 * The reminders to show right now, already sorted and capped.
 *
 * - Sorted so the most urgent come first (most overdue, then due today, then
 *   soonest upcoming).
 * - Dismissed occurrences are left out (keyed by bill id + due date).
 * - Capped at settings.maxPerWeek so the user never faces a wall of nags; if more
 *   bills qualify, the extras simply wait their turn.
 */
export function selectReminders(
  bills: BillForReminder[],
  settings: ReminderSettings,
  todayISO: string,
  dismissedKeys: Iterable<string> = []
): Reminder[] {
  const dismissed = new Set(dismissedKeys);

  const due = bills
    .map((bill) => reminderFor(bill, settings, todayISO))
    .filter((r): r is Reminder => r !== null)
    .filter((r) => !dismissed.has(dismissalKey(r.bill.id, r.bill.due_date)))
    // Most urgent first: smaller daysUntilDue (incl. negative/overdue) wins.
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  return settings.maxPerWeek > 0 ? due.slice(0, settings.maxPerWeek) : [];
}
