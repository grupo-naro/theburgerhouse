import { z } from "@/lib/zod";

/**
 * Split payment (part transfer, part cash): one shape for the Venta and «Cambiar pago». A split order is stored as a
 * CASH order with `transferAmount` = the part the customer already transferred; the cash part is the rest of the total.
 */

const INT4_MAX = 2_147_483_647;

export const SPLIT_MESSAGES = {
  AMOUNT_REQUIRED: "Ingresá cuánto transfirió",
  AMOUNT_INVALID: "Ingresá un monto válido",
  AMOUNT_TOO_HIGH: "La transferencia tiene que ser menor que el total",
} as const;

/** Centavos transferred: a whole, positive amount. */
export const transferAmountSchema = z
  .number({ error: SPLIT_MESSAGES.AMOUNT_INVALID })
  .int(SPLIT_MESSAGES.AMOUNT_INVALID)
  .positive(SPLIT_MESSAGES.AMOUNT_INVALID)
  .max(INT4_MAX, SPLIT_MESSAGES.AMOUNT_INVALID);

/** "split" demands a transfer amount; any other method drops a stray one (it only means something for a split). */
export function withSplitAmount<T extends { paymentMethod: string; transferAmount?: number }>(v: T, ctx: z.RefinementCtx) {
  if (v.paymentMethod === "split" && v.transferAmount === undefined) {
    ctx.addIssue({ code: "custom", path: ["transferAmount"], message: SPLIT_MESSAGES.AMOUNT_REQUIRED });
  }
}
export function dropStrayAmount<T extends { paymentMethod: string; transferAmount?: number }>(v: T): T {
  if (v.paymentMethod === "split") return v;
  const rest = { ...v };
  delete rest.transferAmount;
  return rest;
}

/** A split needs SOME cash: the transfer must be below the order's total. */
export function splitFits(total: number, transferAmount: number): boolean {
  return transferAmount < total;
}
