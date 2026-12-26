import type { OrderUnitInput } from "@/lib/cart/types";
import { cartSignature } from "@/lib/checkout/idempotency";

export type PosSignatureInput = {
  units: readonly OrderUnitInput[];
  payment: "cash" | "transfer" | "split" | null;
  /** Split only: centavos transferred (another amount = another sale). */
  transferCents?: number | null;
  pager: number | null;
  name: string;
};

const squash = (v: string) => v.replace(/\s+/g, " ").trim();

/**
 * Identity of the WHOLE counter sale: contents, payment (with a split's transferred amount), pager and name. Changing any of them gives
 * a new idempotency key (a new sale); an unchanged retry keeps it. Line order is irrelevant.
 */
export function posSignature(i: PosSignatureInput): string {
  const payment = i.payment === "split" ? `split:${i.transferCents ?? ""}` : i.payment;
  return JSON.stringify([cartSignature(i.units), payment, i.pager, squash(i.name)]);
}
