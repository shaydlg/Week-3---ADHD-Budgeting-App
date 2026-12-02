import { describe, it, expect } from "vitest";
import {
  isValidRecurrence,
  isAmountWithinCap,
  MAX_BILL_AMOUNT,
} from "./bill-validation";

// Server-side input hardening for bills (PenTest finding F7).

describe("isValidRecurrence", () => {
  it("accepts the allowed values", () => {
    expect(isValidRecurrence("none")).toBe(true);
    expect(isValidRecurrence("weekly")).toBe(true);
    expect(isValidRecurrence("monthly")).toBe(true);
  });

  it("rejects anything not on the allow-list", () => {
    expect(isValidRecurrence("yearly")).toBe(false);
    expect(isValidRecurrence("")).toBe(false);
    expect(isValidRecurrence("DROP TABLE bills")).toBe(false);
  });
});

describe("isAmountWithinCap", () => {
  it("accepts amounts from 0 up to the cap", () => {
    expect(isAmountWithinCap(0)).toBe(true);
    expect(isAmountWithinCap(90)).toBe(true);
    expect(isAmountWithinCap(MAX_BILL_AMOUNT)).toBe(true);
  });

  it("rejects negative, over-cap, and non-finite amounts", () => {
    expect(isAmountWithinCap(-1)).toBe(false);
    expect(isAmountWithinCap(MAX_BILL_AMOUNT + 1)).toBe(false);
    expect(isAmountWithinCap(NaN)).toBe(false);
    expect(isAmountWithinCap(Infinity)).toBe(false);
  });
});
