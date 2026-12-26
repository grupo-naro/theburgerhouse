import { assertCents } from "@/domain/money";

export type CashDueOrder = {
  fulfillment: "delivery" | "takeaway";
  paymentMethod: "cash" | "transfer";
  paymentStatus: "pending" | "paid";
  total: number;
  deliveryFee: number;
  /**
   * Split payment: the part of a CASH order the customer already transferred (verified by staff), in centavos; null or
   * absent = a plain order. The rest of the total is paid in cash.
   */
  transferAmount?: number | null;
};

type Split = Pick<CashDueOrder, "total" | "transferAmount">;

/** Centavos of a cash order paid in cash: the total minus the transferred part (never negative). */
export function cashPortion(o: Split): number {
  assertCents(o.total);
  const transferred = o.transferAmount ?? 0;
  assertCents(transferred);
  return Math.max(0, o.total - transferred);
}

/**
 * The store's share of a cash order's cash: the cash part minus the envío (the envío is the cadet's: it pays the
 * trip). Never negative. The one rule behind cashToStore, the cadet's balance and the settlement amount.
 */
export function storeShare(o: Split & { deliveryFee: number }): number {
  assertCents(o.deliveryFee);
  return Math.max(0, cashPortion(o) - o.deliveryFee);
}

/**
 * Centavos to collect in cash for ONE order: a cash order still to pay -> its cash part (the whole total, or what is
 * left after a split's transfer); a transfer delivery order -> only its envío (the transfer covers the products; the
 * cadet collects the envío in cash); anything else -> 0. Only meaningful before delivery: after it the money is settled.
 */
export function cashDue(o: CashDueOrder): number {
  assertCents(o.total);
  assertCents(o.deliveryFee);
  if (o.paymentMethod === "cash") return o.paymentStatus === "pending" ? cashPortion(o) : 0;
  return o.fulfillment === "delivery" ? o.deliveryFee : 0;
}

/**
 * Centavos the cadet hands in to the STORE for one order: a cash order still to pay -> its store share (cash part
 * minus the envío); a transfer order or a paid one -> 0 (the transfer covered the products, the envío collected in
 * cash stays with the cadet). Never negative: a row whose envío exceeds its cash must not block a delivery.
 */
export function cashToStore(o: CashDueOrder): number {
  assertCents(o.total);
  return o.paymentMethod === "cash" && o.paymentStatus === "pending" ? storeShare(o) : 0;
}
