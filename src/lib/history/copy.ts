import type { OrderStatus } from "@/domain/order-status";
import { formatARS } from "@/domain/money";
import { STATUS_LABEL } from "@/lib/caja/labels";

/** Texts of the admin «Historial» (spec 2026-12-29-historial). Pure. */

/** How the customer paid: a split names the transfer and the cash parts. */
export function paymentText(o: { paymentMethod: "cash" | "transfer"; transferAmount: number | null; total: number }): string {
  if (o.paymentMethod === "transfer") return "Transferencia";
  if (o.transferAmount) return `Dividido: ${formatARS(o.transferAmount)} transf. + ${formatARS(o.total - o.transferAmount)} efectivo`;
  return "Efectivo";
}

/** One step of an order: creation shows its note; a status change its new status (and note); a same-status event (reprint, tanda…) its note. */
export function eventText(e: { from: OrderStatus | null; to: OrderStatus; note: string | null }): string {
  if (e.from === null) return e.note ?? "Pedido creado";
  if (e.from === e.to) return e.note ?? STATUS_LABEL[e.to];
  return e.note ? `${STATUS_LABEL[e.to]} · ${e.note}` : STATUS_LABEL[e.to];
}

export const CHANNEL_LABEL = { venta: "Venta", retiro: "App retiro", envio: "App envío" } as const;

/** Both parts of what the customer paid (the row's total, envío included): a split's transfer and the rest in cash. */
export function paymentSplit(o: { paymentMethod: "cash" | "transfer"; transferAmount: number | null; total: number }): { cash: number; transfer: number } {
  if (o.paymentMethod === "transfer") return { cash: 0, transfer: o.total };
  const transfer = o.transferAmount ?? 0;
  return { cash: o.total - transfer, transfer };
}
