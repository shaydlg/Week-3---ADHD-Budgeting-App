import { describe, it, expect } from "vitest";
import {
  clampSettings,
  addDays,
  addMonths,
  daysUntil,
  nextDueDate,
  rollForwardBill,
  isRollForwardOf,
  billTiming,
  bucketBillsByTiming,
  cycleMonthLabel,
  reminderFor,
  selectReminders,
  dismissalKey,
  DEFAULT_REMINDER_SETTINGS,
  SHOW_ALL_PER_WEEK,
  type BillForReminder,
  type ReminderSettings,
} from "./reminders";

// Same idea as budget.test.ts: each `it(...)` is one promise the code must keep.
// If every expect passes it's green; if one breaks it tells you which promise.

// A small helper so each test only writes the fields it cares about.
function bill(overrides: Partial<BillForReminder> = {}): BillForReminder {
  return {
    id: "b1",
    name: "Electric",
    amount: 90,
    due_date: "2026-12-10",
    recurrence: "none",
    status: "upcoming",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
describe("clampSettings", () => {
  it("fills in gentle defaults when nothing is set", () => {
    expect(clampSettings()).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(clampSettings(null)).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(clampSettings({})).toEqual(DEFAULT_REMINDER_SETTINGS);
  });

  it("keeps sensible values the user chose", () => {
    expect(clampSettings({ enabled: false, leadDays: 7, maxPerWeek: 1 })).toEqual({
      enabled: false,
      leadDays: 7,
      maxPerWeek: 1,
    });
  });

  it("clamps numbers that are out of range instead of trusting them", () => {
    expect(clampSettings({ leadDays: 999 }).leadDays).toBe(30); // capped at MAX_LEAD_DAYS
    expect(clampSettings({ leadDays: -5 }).leadDays).toBe(0); // never negative
    expect(clampSettings({ maxPerWeek: -3 }).maxPerWeek).toBe(0); // never negative
    expect(clampSettings({ maxPerWeek: 50_000 }).maxPerWeek).toBe(SHOW_ALL_PER_WEEK); // capped
  });

  it("keeps the 'show all' value as a valid setting", () => {
    expect(clampSettings({ maxPerWeek: SHOW_ALL_PER_WEEK }).maxPerWeek).toBe(SHOW_ALL_PER_WEEK);
  });

  it("falls back to the default when a number is garbled", () => {
    expect(clampSettings({ leadDays: NaN }).leadDays).toBe(3);
    expect(clampSettings({ maxPerWeek: Number("abc") }).maxPerWeek).toBe(2);
  });
});

// ---------------------------------------------------------------------------
describe("date helpers", () => {
  it("adds and subtracts whole days", () => {
    expect(addDays("2026-12-10", 7)).toBe("2026-12-17");
    expect(addDays("2026-12-10", -3)).toBe("2026-12-07");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); // crosses the year
  });

  it("adds a calendar month, clamping to the month's last day", () => {
    expect(addMonths("2026-01-15", 1)).toBe("2026-02-15");
    // Jan 31 + 1 month has no Feb 31, so it lands on the last day of Feb.
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-12-10", 1)).toBe("2027-01-10"); // crosses the year
  });

  it("measures days until a date (future positive, past negative)", () => {
    expect(daysUntil("2026-12-13", "2026-12-10")).toBe(3);
    expect(daysUntil("2026-12-10", "2026-12-10")).toBe(0);
    expect(daysUntil("2026-12-08", "2026-12-10")).toBe(-2);
  });
});

// ---------------------------------------------------------------------------
describe("nextDueDate / rollForwardBill (T27)", () => {
  it("rolls a weekly bill forward 7 days", () => {
    expect(nextDueDate("2026-12-10", "weekly")).toBe("2026-12-17");
  });

  it("rolls a monthly bill forward one month", () => {
    expect(nextDueDate("2026-12-10", "monthly")).toBe("2027-01-10");
  });

  it("does not recur a one-off bill", () => {
    expect(nextDueDate("2026-12-10", "none")).toBeNull();
    expect(rollForwardBill(bill({ recurrence: "none" }))).toBeNull();
  });

  it("returns the next occurrence, set back to upcoming, for a recurring bill", () => {
    expect(rollForwardBill(bill({ due_date: "2026-12-10", recurrence: "monthly" }))).toEqual({
      due_date: "2027-01-10",
      status: "upcoming",
    });
  });
});

// ---------------------------------------------------------------------------
describe("isRollForwardOf (undo mark-paid, T26)", () => {
  const original = { name: "Rent", amount: 1200, due_date: "2026-12-01", recurrence: "monthly" };

  it("matches the auto-created next occurrence", () => {
    const next = { ...original, due_date: "2027-01-01", status: "upcoming" };
    expect(isRollForwardOf(original, next)).toBe(true);
  });

  it("does not match a one-off bill (nothing was rolled forward)", () => {
    const oneOff = { ...original, recurrence: "none" };
    expect(isRollForwardOf(oneOff, { ...oneOff, due_date: "2027-01-01", status: "upcoming" })).toBe(
      false
    );
  });

  it("does not match a bill the user has since paid", () => {
    const next = { ...original, due_date: "2027-01-01", status: "paid" };
    expect(isRollForwardOf(original, next)).toBe(false);
  });

  it("does not match on a different amount, name, or due date", () => {
    expect(isRollForwardOf(original, { ...original, due_date: "2027-01-01", amount: 999, status: "upcoming" })).toBe(false);
    expect(isRollForwardOf(original, { ...original, due_date: "2027-01-01", name: "Car", status: "upcoming" })).toBe(false);
    expect(isRollForwardOf(original, { ...original, due_date: "2027-02-01", status: "upcoming" })).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe("billTiming / bucketBillsByTiming (coming up later, T28)", () => {
  const today = "2026-12-08"; // a day in December 2026

  it("keeps a bill due this month in the main list", () => {
    expect(billTiming("2026-12-25", today)).toBe("now");
  });

  it("keeps an overdue bill (an earlier month) in the main list", () => {
    expect(billTiming("2026-11-30", today)).toBe("now");
  });

  it("treats a bill due later this same month as now, not later", () => {
    // Same calendar month, even if it is weeks away, still counts as now.
    expect(billTiming("2026-12-31", today)).toBe("now");
  });

  it("holds a bill due next month until that month starts", () => {
    expect(billTiming("2027-01-01", today)).toBe("later");
  });

  it("counts January of next year as later than December (not a smaller month)", () => {
    // Guards against comparing month numbers alone (1 < 12 would be wrong).
    expect(billTiming("2027-01-05", today)).toBe("later");
  });

  it("falls back to 'now' for a malformed date, so a bill is never hidden", () => {
    expect(billTiming("not-a-date", today)).toBe("now");
  });

  it("splits a list into now and later, keeping each bill's order", () => {
    const bills = [
      bill({ id: "thisMonth", due_date: "2026-12-20" }),
      bill({ id: "overdue", due_date: "2026-11-15" }),
      bill({ id: "nextMonth", due_date: "2027-01-10" }),
      bill({ id: "farOut", due_date: "2027-03-01" }),
    ];
    const { now, later } = bucketBillsByTiming(bills, today);
    expect(now.map((b) => b.id)).toEqual(["thisMonth", "overdue"]);
    expect(later.map((b) => b.id)).toEqual(["nextMonth", "farOut"]);
  });

  it("returns empty buckets for an empty list", () => {
    expect(bucketBillsByTiming([], today)).toEqual({ now: [], later: [] });
  });
});

// ---------------------------------------------------------------------------
describe("cycleMonthLabel (the 'Paid ✓ for [Month]' confirmation)", () => {
  it("names the due date's month", () => {
    expect(cycleMonthLabel("2026-12-10", "2026-12-08")).toBe("December");
  });

  it("adds the year once the cycle is in a different year than today", () => {
    expect(cycleMonthLabel("2027-01-10", "2026-12-08")).toBe("January 2027");
  });

  it("names the month in UTC, so a late-in-the-month day does not slip", () => {
    // Nov 30 must read as November, not slip to December under a timezone.
    expect(cycleMonthLabel("2026-11-30", "2026-12-08")).toBe("November");
  });
});

// ---------------------------------------------------------------------------
describe("reminderFor (T24)", () => {
  const settings: ReminderSettings = { enabled: true, leadDays: 3, maxPerWeek: 2 };

  it("shows nothing while the due date is still beyond the lead window", () => {
    // Due in 5 days, lead is 3 -> too early, stay quiet.
    expect(reminderFor(bill({ due_date: "2026-12-10" }), settings, "2026-12-05")).toBeNull();
  });

  it("starts reminding once inside the lead window, before the due date", () => {
    const r = reminderFor(bill({ due_date: "2026-12-10" }), settings, "2026-12-08");
    expect(r?.tone).toBe("ahead");
    expect(r?.daysUntilDue).toBe(2);
  });

  it("marks a bill due today", () => {
    expect(reminderFor(bill({ due_date: "2026-12-10" }), settings, "2026-12-10")?.tone).toBe(
      "today"
    );
  });

  it("keeps showing an unpaid bill after its due date, marked overdue", () => {
    const r = reminderFor(bill({ due_date: "2026-12-10" }), settings, "2026-12-12");
    expect(r?.tone).toBe("overdue");
    expect(r?.daysUntilDue).toBe(-2);
  });

  it("never reminds about a paid bill", () => {
    expect(
      reminderFor(bill({ due_date: "2026-12-10", status: "paid" }), settings, "2026-12-10")
    ).toBeNull();
  });

  it("shows nothing at all when reminders are turned off", () => {
    const off: ReminderSettings = { ...settings, enabled: false };
    expect(reminderFor(bill({ due_date: "2026-12-10" }), off, "2026-12-10")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
describe("selectReminders (sorting, cap, dismissal)", () => {
  const settings: ReminderSettings = { enabled: true, leadDays: 5, maxPerWeek: 2 };
  const today = "2026-12-10";

  const bills: BillForReminder[] = [
    bill({ id: "soon", due_date: "2026-12-13" }), // due in 3
    bill({ id: "overdue", due_date: "2026-12-08" }), // 2 days late
    bill({ id: "today", due_date: "2026-12-10" }), // due today
  ];

  it("puts the most urgent first (overdue, then today, then soonest)", () => {
    const ids = selectReminders(bills, { ...settings, maxPerWeek: 7 }, today).map((r) => r.bill.id);
    expect(ids).toEqual(["overdue", "today", "soon"]);
  });

  it("caps how many reminders show at once", () => {
    // maxPerWeek is 2, so only the two most urgent show.
    expect(selectReminders(bills, settings, today).map((r) => r.bill.id)).toEqual([
      "overdue",
      "today",
    ]);
  });

  it("shows nothing when the cap is zero", () => {
    expect(selectReminders(bills, { ...settings, maxPerWeek: 0 }, today)).toEqual([]);
  });

  it("shows every due reminder when the cap is 'show all'", () => {
    const ids = selectReminders(bills, { ...settings, maxPerWeek: SHOW_ALL_PER_WEEK }, today).map(
      (r) => r.bill.id
    );
    expect(ids).toEqual(["overdue", "today", "soon"]); // all three, none capped
  });

  it("hides a reminder the user dismissed for this occurrence", () => {
    const dismissed = [dismissalKey("today", "2026-12-10")];
    const ids = selectReminders(bills, { ...settings, maxPerWeek: 7 }, today, dismissed).map(
      (r) => r.bill.id
    );
    expect(ids).toEqual(["overdue", "soon"]); // "today" was dismissed
  });

  it("lets a dismissed recurring bill remind again at its next due date", () => {
    // Dismissed the Dec 10 occurrence; after roll-forward the due date is Jan 10,
    // so the old dismissal key no longer matches and the reminder may return.
    const recurring = bill({ id: "rent", due_date: "2027-01-10", recurrence: "monthly" });
    const dismissed = [dismissalKey("rent", "2026-12-10")]; // last month's dismissal
    const r = selectReminders([recurring], { ...settings, maxPerWeek: 7 }, "2027-01-08", dismissed);
    expect(r.map((x) => x.bill.id)).toEqual(["rent"]);
  });
});
