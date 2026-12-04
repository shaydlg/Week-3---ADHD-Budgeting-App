import { describe, it, expect } from "vitest";
import {
  categorize,
  resolveCategory,
  spendingOnly,
  groupByCategory,
  totalSpending,
  spendingByWeek,
  isRealISODate,
  validateManualTxn,
} from "./spending";

// Each test is one promise the spending math must keep. If every expect passes,
// the file is green; if one breaks, it names the promise that broke.

describe("categorize", () => {
  it("maps a known merchant to its category", () => {
    expect(categorize("SHELL OIL #4821")).toBe("Transport");
    expect(categorize("Starbucks Store 123")).toBe("Dining & coffee");
    expect(categorize("AMAZON MKTPLACE")).toBe("Shopping");
  });

  it("falls back to Other when nothing matches, never throwing", () => {
    expect(categorize("ZZQ Unknown Vendor")).toBe("Other");
  });

  it("recognises more merchants, including common sandbox names", () => {
    expect(categorize("KFC")).toBe("Dining & coffee");
    expect(categorize("Madison Bicycle Shop")).toBe("Shopping"); // a store
    expect(categorize("Delta Air Lines")).toBe("Transport");
    expect(categorize("IKEA")).toBe("Shopping");
  });

  it("sorts deposits and transfers into Savings & transfers, not Other", () => {
    expect(categorize("CD DEPOSIT .INITIAL.")).toBe("Savings & transfers");
    expect(categorize("Online Transfer to savings")).toBe("Savings & transfers");
    expect(categorize("Zelle payment")).toBe("Savings & transfers");
  });

  it("treats a missing or blank description as Other", () => {
    expect(categorize(null)).toBe("Other");
    expect(categorize("   ")).toBe("Other");
  });
});

describe("resolveCategory", () => {
  it("prefers a real stored category over the description guess", () => {
    // Description would guess Transport, but the stored category wins.
    const txn = { amount: 20, description: "SHELL OIL", category: "Groceries" };
    expect(resolveCategory(txn)).toBe("Groceries");
  });

  it("falls back to the description when there is no stored category", () => {
    expect(resolveCategory({ amount: 20, description: "Starbucks" })).toBe(
      "Dining & coffee"
    );
  });
});

describe("spendingOnly", () => {
  it("keeps money that left the account and drops income and refunds", () => {
    const txns = [
      { amount: 12 }, // spending
      { amount: -500 }, // paycheck in
      { amount: -8 }, // refund in
      { amount: 40 }, // spending
    ];
    expect(spendingOnly(txns)).toEqual([{ amount: 12 }, { amount: 40 }]);
  });
});

describe("groupByCategory", () => {
  it("groups spending by category, largest first, with each one's share", () => {
    const txns = [
      { amount: 100, description: "Safeway" }, // Groceries
      { amount: 50, description: "Trader Joe's" }, // Groceries
      { amount: 50, description: "Starbucks" }, // Dining & coffee
      { amount: -900, description: "Payroll" }, // income, ignored
    ];

    const groups = groupByCategory(txns);

    // Two categories, Groceries ($150) ahead of Dining & coffee ($50).
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ category: "Groceries", total: 150, count: 2 });
    expect(groups[1]).toMatchObject({ category: "Dining & coffee", total: 50, count: 1 });

    // Shares are of the $200 spent (income excluded), so 0.75 and 0.25.
    expect(groups[0].share).toBeCloseTo(0.75);
    expect(groups[1].share).toBeCloseTo(0.25);
  });

  it("returns an empty list when there is no spending", () => {
    expect(groupByCategory([])).toEqual([]);
    expect(groupByCategory([{ amount: -200, description: "Refund" }])).toEqual([]);
  });
});

describe("totalSpending", () => {
  it("adds up only the money that went out", () => {
    const txns = [{ amount: 30 }, { amount: 70 }, { amount: -500 }];
    expect(totalSpending(txns)).toBe(100);
  });
});

describe("spendingByWeek", () => {
  // A fixed "today" so the week math is deterministic. Wed, Nov 26, 2025.
  const asOf = new Date(2025, 10, 26);

  it("returns one bucket per week, oldest first, labelled by week start", () => {
    const weeks = spendingByWeek([], 4, asOf);
    expect(weeks.map((w) => w.start)).toEqual([
      "2025-11-02",
      "2025-11-09",
      "2025-11-16",
      "2025-11-23", // the Sunday of the week containing Nov 26
    ]);
    expect(weeks[3].label).toBe("Nov 23");
  });

  it("sums spending into the right week and ignores income", () => {
    const txns = [
      { amount: 40, date: "2025-11-24" }, // this week
      { amount: 10, date: "2025-11-25" }, // this week
      { amount: 30, date: "2025-11-10" }, // two weeks back
      { amount: -900, date: "2025-11-25" }, // payday, ignored
    ];
    const weeks = spendingByWeek(txns, 4, asOf);
    expect(weeks[3]).toMatchObject({ start: "2025-11-23", total: 50, count: 2 });
    expect(weeks[1]).toMatchObject({ start: "2025-11-09", total: 30, count: 1 });
    expect(weeks[0].total).toBe(0); // a quiet week stays in the list at 0
  });

  it("leaves out spending that falls outside the window", () => {
    const txns = [{ amount: 99, date: "2025-10-01" }]; // older than 4 weeks
    const weeks = spendingByWeek(txns, 4, asOf);
    expect(weeks.reduce((s, w) => s + w.total, 0)).toBe(0);
  });
});

describe("isRealISODate", () => {
  it("accepts a real calendar date", () => {
    expect(isRealISODate("2025-11-26")).toBe(true);
  });
  it("rejects the wrong shape or an impossible date", () => {
    expect(isRealISODate("11/26/2025")).toBe(false);
    expect(isRealISODate("2025-13-01")).toBe(false); // no month 13
    expect(isRealISODate("2025-02-30")).toBe(false); // Feb has no 30th
    expect(isRealISODate("")).toBe(false);
  });
});

describe("validateManualTxn", () => {
  const good = { description: "Coffee", amount: "4.50", date: "2025-11-26" };

  it("accepts a complete entry and normalizes it", () => {
    const result = validateManualTxn(good);
    expect(result).toEqual({
      ok: true,
      value: { description: "Coffee", amount: 4.5, date: "2025-11-26" },
    });
  });

  it("defaults a blank description to Cash", () => {
    const result = validateManualTxn({ ...good, description: "   " });
    expect(result.ok && result.value.description).toBe("Cash");
  });

  it("prompts for a missing or non-positive amount, not an error wall", () => {
    expect(validateManualTxn({ ...good, amount: "" })).toMatchObject({
      ok: false,
      fieldErrors: { amount: expect.stringContaining("Add an amount") },
    });
    expect(validateManualTxn({ ...good, amount: "0" })).toMatchObject({
      ok: false,
      fieldErrors: { amount: expect.stringContaining("greater than zero") },
    });
    expect(validateManualTxn({ ...good, amount: "abc" })).toMatchObject({
      ok: false,
    });
  });

  it("rejects an absurdly large amount", () => {
    const result = validateManualTxn({ ...good, amount: "5000000" });
    expect(result.ok).toBe(false);
  });

  it("prompts for a missing or impossible date", () => {
    expect(validateManualTxn({ ...good, date: "" })).toMatchObject({
      ok: false,
      fieldErrors: { date: expect.stringContaining("Pick a date") },
    });
    expect(validateManualTxn({ ...good, date: "2025-02-30" })).toMatchObject({
      ok: false,
      fieldErrors: { date: expect.stringContaining("does not look right") },
    });
  });

  it("rounds the amount to cents", () => {
    const result = validateManualTxn({ ...good, amount: "4.567" });
    expect(result.ok && result.value.amount).toBe(4.57);
  });
});
