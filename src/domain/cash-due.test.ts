import { describe, expect, it } from "vitest";
import { cashDue, cashPortion, cashToStore, storeShare, type CashDueOrder } from "./cash-due";

const o = (over: Partial<CashDueOrder> = {}): CashDueOrder => ({
  fulfillment: "delivery",
  paymentMethod: "cash",
  paymentStatus: "pending",
  total: 4_000_000,
  deliveryFee: 0,
  transferAmount: null,
  ...over,
});

describe("split payment (transfer part + cash part)", () => {
  it("the cash part is the total minus what was transferred", () => {
    expect(cashPortion(o({ transferAmount: 2_000_000 }))).toBe(2_000_000);
    expect(cashPortion(o())).toBe(4_000_000);
  });
  it("never negative: a transfer covering the whole total leaves no cash", () => {
    expect(cashPortion(o({ transferAmount: 5_000_000 }))).toBe(0);
  });
  it("the cadet collects only the cash part; the store gets it minus the envío", () => {
    const split = o({ transferAmount: 2_000_000, deliveryFee: 300_000 });
    expect(cashDue(split)).toBe(2_000_000);
    expect(cashToStore(split)).toBe(1_700_000);
    expect(storeShare(split)).toBe(1_700_000);
  });
  it("after the total grows (an add-on), the transfer stays and the cash part grows", () => {
    expect(cashDue(o({ transferAmount: 2_000_000, total: 4_500_000 }))).toBe(2_500_000);
  });
  it("a paid split order owes nothing", () => {
    expect(cashDue(o({ transferAmount: 2_000_000, paymentStatus: "paid" }))).toBe(0);
    expect(cashToStore(o({ transferAmount: 2_000_000, paymentStatus: "paid" }))).toBe(0);
  });
  it("plain cash and transfer orders behave as before", () => {
    expect(cashDue(o())).toBe(4_000_000);
    expect(cashToStore(o({ deliveryFee: 300_000 }))).toBe(3_700_000);
    expect(cashDue(o({ paymentMethod: "transfer", deliveryFee: 300_000 }))).toBe(300_000);
    expect(cashToStore(o({ paymentMethod: "transfer" }))).toBe(0);
  });
});
