// Pure spending-analysis helpers, kept on their own so they can be unit-tested
// in isolation (same shape as src/lib/budget.ts).
//
// "Pure" means: these functions only look at the values you pass in and return a
// result. They never touch the database, the network, or the screen. Same input
// in, same answer out, every time. That is what makes them easy to test.
//
// SIGN CONVENTION (Plaid): a POSITIVE amount is money leaving the account
// (spending); a NEGATIVE amount is money coming in (a deposit or refund). The
// "where your money goes" views are about spending, so they look at outflow
// only and quietly ignore income and refunds.

// We only describe the fields each calculation actually needs. Richer rows from
// the database still fit, because they have these fields too.
export type SpendingTxn = {
  amount: number;
  description?: string | null;
  date?: string | null; // ISO date, "YYYY-MM-DD"
  // The accurate source of truth once the import stores it: a real category
  // name from Plaid's personal_finance_category. Null until then.
  category?: string | null;
};

// The friendly categories we group into. Kept small and plain-language on
// purpose (COGA: few, familiar labels). "Other" is the honest catch-all, never
// an error. The order here is also the order the chart assigns its colors in,
// so the list and the legend always agree.
export const CATEGORIES = [
  "Groceries",
  "Dining & coffee",
  "Transport",
  "Shopping",
  "Bills & utilities",
  "Health",
  "Fun",
  "Savings & transfers",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

// Lower-cased keyword -> category. We match against the transaction's
// description. This is the FALLBACK for when a transaction has no real stored
// category yet; see resolveCategory below. Keywords are substrings, so "shell"
// matches "SHELL OIL #123". Deliberately forgiving, never exhaustive.
const KEYWORDS: Array<[string, Category]> = [
  // Groceries
  ["grocery", "Groceries"], ["supermarket", "Groceries"], ["safeway", "Groceries"],
  ["trader joe", "Groceries"], ["whole foods", "Groceries"], ["aldi", "Groceries"],
  ["kroger", "Groceries"], ["costco", "Groceries"], ["market", "Groceries"],
  // Dining & coffee
  ["starbucks", "Dining & coffee"], ["coffee", "Dining & coffee"], ["cafe", "Dining & coffee"],
  ["restaurant", "Dining & coffee"], ["pizza", "Dining & coffee"], ["mcdonald", "Dining & coffee"],
  ["chipotle", "Dining & coffee"], ["doordash", "Dining & coffee"], ["uber eats", "Dining & coffee"],
  ["grubhub", "Dining & coffee"], ["bar ", "Dining & coffee"], ["diner", "Dining & coffee"],
  // Transport
  ["uber", "Transport"], ["lyft", "Transport"], ["shell", "Transport"], ["chevron", "Transport"],
  ["exxon", "Transport"], ["gas", "Transport"], ["fuel", "Transport"], ["transit", "Transport"],
  ["parking", "Transport"], ["bart", "Transport"], ["metro", "Transport"], ["airline", "Transport"],
  // Shopping
  ["amazon", "Shopping"], ["target", "Shopping"], ["walmart", "Shopping"], ["best buy", "Shopping"],
  ["etsy", "Shopping"], ["ebay", "Shopping"], ["store", "Shopping"], ["shop", "Shopping"],
  // Bills & utilities
  ["electric", "Bills & utilities"], ["water", "Bills & utilities"], ["comcast", "Bills & utilities"],
  ["xfinity", "Bills & utilities"], ["at&t", "Bills & utilities"], ["verizon", "Bills & utilities"],
  ["t-mobile", "Bills & utilities"], ["pg&e", "Bills & utilities"], ["utility", "Bills & utilities"],
  ["insurance", "Bills & utilities"], ["rent", "Bills & utilities"], ["mortgage", "Bills & utilities"],
  // Health
  ["pharmacy", "Health"], ["cvs", "Health"], ["walgreens", "Health"], ["clinic", "Health"],
  ["doctor", "Health"], ["dental", "Health"], ["gym", "Health"], ["fitness", "Health"],
  // Fun
  ["netflix", "Fun"], ["spotify", "Fun"], ["hulu", "Fun"], ["disney", "Fun"],
  ["cinema", "Fun"], ["movie", "Fun"], ["steam", "Fun"], ["playstation", "Fun"], ["xbox", "Fun"],
  // More everyday merchants (incl. several Plaid sandbox names like KFC and
  // Madison Bicycle Shop), so fewer real purchases fall through to "Other".
  ["kfc", "Dining & coffee"], ["chick-fil", "Dining & coffee"], ["taco bell", "Dining & coffee"],
  ["wendy", "Dining & coffee"], ["burger king", "Dining & coffee"], ["subway", "Dining & coffee"],
  ["dunkin", "Dining & coffee"], ["panera", "Dining & coffee"], ["domino", "Dining & coffee"],
  ["grill", "Dining & coffee"], ["taqueria", "Dining & coffee"], ["sushi", "Dining & coffee"],
  ["delta air", "Transport"], ["american air", "Transport"], ["southwest", "Transport"],
  ["amtrak", "Transport"], ["taxi", "Transport"], ["toll", "Transport"], ["arco", "Transport"],
  ["mobil", "Transport"], ["bicycle", "Transport"], ["bike", "Transport"],
  ["ikea", "Shopping"], ["home depot", "Shopping"], ["lowe", "Shopping"], ["macy", "Shopping"],
  ["nike", "Shopping"], ["nordstrom", "Shopping"], ["electronic", "Shopping"],
  ["tectra", "Shopping"], // Plaid sandbox vendor, classified under Shops
  ["spectrum", "Bills & utilities"], ["geico", "Bills & utilities"], ["state farm", "Bills & utilities"],
  ["progressive", "Bills & utilities"], ["energy", "Bills & utilities"],
  ["rite aid", "Health"], ["kaiser", "Health"], ["dental", "Health"], ["climbing", "Health"],
  ["yoga", "Health"], ["peloton", "Health"],
  ["amc ", "Fun"], ["regal", "Fun"], ["cinemark", "Fun"], ["ticketmaster", "Fun"], ["hbo", "Fun"],
  // Savings, deposits, and money moved between accounts: not day-to-day spending,
  // but an honest home for it ("where it went") instead of the "Other" bucket.
  ["cd deposit", "Savings & transfers"], ["deposit", "Savings & transfers"],
  ["transfer", "Savings & transfers"], ["withdrawal", "Savings & transfers"],
  ["atm", "Savings & transfers"], ["venmo", "Savings & transfers"],
  ["zelle", "Savings & transfers"], ["wire", "Savings & transfers"],
  ["savings", "Savings & transfers"],
];

/**
 * Best guess at a category from a free-text description. Used only when a
 * transaction has no real stored category. Returns "Other" when nothing matches,
 * which is a calm, honest fallback, not an error.
 */
export function categorize(description?: string | null): Category {
  const text = (description ?? "").toLowerCase();
  if (!text.trim()) return "Other";
  for (const [keyword, category] of KEYWORDS) {
    if (text.includes(keyword)) return category;
  }
  return "Other";
}

/**
 * The category source of truth, in order:
 *   1. A real stored category on the transaction (Plaid's category, once the
 *      import saves it) -- accurate, and preferred the moment it exists.
 *   2. A keyword guess from the description -- today's working fallback.
 * Because callers always go through here, the views upgrade to accurate Plaid
 * categories automatically when the import starts storing them, with no rework.
 */
export function resolveCategory(txn: SpendingTxn): Category | string {
  const stored = txn.category?.trim();
  if (stored) return stored;
  return categorize(txn.description);
}

/** Only the transactions that represent spending (money out). */
export function spendingOnly<T extends { amount: number }>(txns: T[]): T[] {
  return txns.filter((t) => Number(t.amount) > 0);
}

export type CategoryGroup = {
  category: string;
  total: number; // dollars spent in this category
  count: number; // how many transactions
  share: number; // fraction of all spending, 0..1 (for bar widths)
};

/**
 * Group spending by category, largest first, each with its share of the total.
 * Income and refunds (non-positive amounts) are left out. No math is asked of
 * the user: the share is precomputed here so the view can just draw a bar.
 */
export function groupByCategory(txns: SpendingTxn[]): CategoryGroup[] {
  const spending = spendingOnly(txns);
  const total = spending.reduce((sum, t) => sum + Number(t.amount), 0);

  const byCategory = new Map<string, { total: number; count: number }>();
  for (const t of spending) {
    const key = resolveCategory(t);
    const entry = byCategory.get(key) ?? { total: 0, count: 0 };
    entry.total += Number(t.amount);
    entry.count += 1;
    byCategory.set(key, entry);
  }

  return Array.from(byCategory.entries())
    .map(([category, { total: catTotal, count }]) => ({
      category,
      total: catTotal,
      count,
      share: total > 0 ? catTotal / total : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

/** Total spending (money out) across the given transactions. */
export function totalSpending(txns: SpendingTxn[]): number {
  return spendingOnly(txns).reduce((sum, t) => sum + Number(t.amount), 0);
}

// ---------------------------------------------------------------------------
// Spending over time (ticket T18)
// ---------------------------------------------------------------------------

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Parse an ISO "YYYY-MM-DD" into a local date at midnight. We build the date
// from its parts (not new Date(string)) so it never drifts a day across time
// zones.
function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// The Sunday that starts the week a date falls in, at midnight.
function weekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay());
  return d;
}

export type WeekBucket = {
  start: string; // ISO date of the week's Sunday
  label: string; // short, glanceable, e.g. "Nov 23"
  total: number; // dollars spent that week
  count: number; // how many transactions
};

/**
 * Spending bucketed into the last N whole weeks, oldest first. Every week in
 * the window is included, even quiet ones (total 0), so the trend reads as a
 * continuous line of weeks rather than skipping gaps. `asOf` is injectable so
 * the function stays pure and testable; it defaults to today.
 */
export function spendingByWeek(
  txns: SpendingTxn[],
  weeks = 4,
  asOf: Date = new Date()
): WeekBucket[] {
  const thisWeekStart = weekStart(asOf);

  // Build the empty buckets first, oldest -> newest, keyed by week-start ISO.
  const buckets: WeekBucket[] = [];
  const index = new Map<string, WeekBucket>();
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(thisWeekStart);
    start.setDate(start.getDate() - i * 7);
    const iso = toISODate(start);
    const bucket: WeekBucket = {
      start: iso,
      label: `${MONTHS[start.getMonth()]} ${start.getDate()}`,
      total: 0,
      count: 0,
    };
    buckets.push(bucket);
    index.set(iso, bucket);
  }

  for (const t of spendingOnly(txns)) {
    if (!t.date) continue;
    const iso = toISODate(weekStart(parseISODate(t.date)));
    const bucket = index.get(iso);
    if (bucket) {
      bucket.total += Number(t.amount);
      bucket.count += 1;
    }
  }

  return buckets;
}

// ---------------------------------------------------------------------------
// Manual-add validation (ticket T20)
// Pure so it can be unit-tested; the server action calls it before writing.
// ---------------------------------------------------------------------------

export const MAX_DESCRIPTION = 100;
// The amount column is numeric(12,2) (up to ~10 billion). A personal cash entry
// is far smaller, so we cap well under that to reject fat-finger / overflow input.
export const MAX_AMOUNT = 1_000_000;

/** True only for a real calendar date written as "YYYY-MM-DD". */
export function isRealISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export type ManualTxnFieldErrors = {
  description?: string;
  amount?: string;
  date?: string;
};

export type ManualTxnValidation =
  | { ok: true; value: { description: string; amount: number; date: string } }
  | { ok: false; fieldErrors: ManualTxnFieldErrors };

/**
 * Check a by-hand transaction before saving. Returns either the clean, saveable
 * values or a set of calm, field-level prompts. Every message is plain and
 * non-shaming (COGA). Amount and date are required; the description is optional
 * and defaults to "Cash".
 */
export function validateManualTxn(input: {
  description: string;
  amount: string;
  date: string;
}): ManualTxnValidation {
  const fieldErrors: ManualTxnFieldErrors = {};

  const rawAmount = input.amount.trim();
  const amount = Number(rawAmount);
  if (!rawAmount) {
    fieldErrors.amount = "Add an amount so we can save it.";
  } else if (!Number.isFinite(amount) || amount <= 0) {
    fieldErrors.amount = "Enter an amount greater than zero.";
  } else if (amount > MAX_AMOUNT) {
    fieldErrors.amount = "That looks too large. Check the amount?";
  }

  const date = input.date.trim();
  if (!date) {
    fieldErrors.date = "Pick a date for this.";
  } else if (!isRealISODate(date)) {
    fieldErrors.date = "That date does not look right.";
  }

  let description = input.description.replace(/\s+/g, " ").trim();
  if (description.length > MAX_DESCRIPTION) {
    fieldErrors.description = `Keep it under ${MAX_DESCRIPTION} characters.`;
  }
  if (!description) description = "Cash";

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  // Round to cents to match the column and avoid floating-point dust.
  return {
    ok: true,
    value: { description, amount: Math.round(amount * 100) / 100, date },
  };
}
