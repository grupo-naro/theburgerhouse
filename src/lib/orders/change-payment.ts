import { eq } from "drizzle-orm";
import { z } from "@/lib/zod";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { formatARS } from "@/domain/money";
import type { OrderStatus } from "@/domain/order-status";
import { ORDERS_CHANNEL } from "@/lib/events/channels";
import { notifyInTx } from "@/lib/events/notify";
import { pgErrorCode } from "./create-order";
import { hasDeliveryTicket } from "./print-kinds";
import { enqueueUpdatedDeliveryTicket, printStationFor } from "./print-jobs";
import { decideTask, type Sector } from "./sector";
import { SPLIT_MESSAGES, splitFits, transferAmountSchema } from "./split-payment";
import { currentStateMessage, failure, UNEXPECTED_MESSAGE, type OrderResult } from "./transition";

/**
 * «Cambiar pago»: staff switch how a WEB order is paid when the customer asks (usually by WhatsApp): cash, transfer, or
 * split (part transfer, the rest cash). The customer never picks a split in the store. Allowed until the order leaves
 * (waiting approval, preparing, ready, waiting at the counter). Transfer and split need the staff's "I verified the
 * transfer" tick; a transfer order is then paid, a split one keeps its cash part pending. An order whose delivery
 * ticket was already printed (approved, delivery) gets it re-printed, marked updated, with the new amounts.
 * Permission: whoever may cancel the order (delivery: both sectors; takeaway: the counter). No next/* imports.
 */

export const CHANGEABLE_STATUSES: readonly OrderStatus[] = ["pendiente_aprobacion", "en_preparacion", "listo_despacho", "para_retirar"];

export const CHANGE_PAYMENT_MESSAGES = {
  NOT_VERIFIED: "Confirmá que verificaste la transferencia",
  COUNTER: "Las ventas de mostrador se cobran en la Venta: este pago no se cambia.",
} as const;

const id = z.number().int().positive().max(2_147_483_647);

/** What the browser may send (the action adds the trusted userId / sector / stationId from the session). */
export const changePaymentClientSchema = z.object({
  orderId: id,
  method: z.enum(["cash", "transfer", "split"]),
  transferAmount: transferAmountSchema.optional(),
  verified: z.boolean(),
});

export type ChangePaymentInput = z.input<typeof changePaymentClientSchema> & {
  userId: number;
  /** Sector of the acting station (null = manager or the cajera at the counter: exempt). */
  sector: Sector | null;
  stationId: number | null;
};
export type ChangePaymentData = {
  orderId: number;
  paymentMethod: "cash" | "transfer";
  paymentStatus: "pending" | "paid";
  transferAmount: number | null;
  printJobIds: number[];
};

function noteFor(method: "cash" | "transfer" | "split", total: number, transferAmount: number | null): string {
  if (method === "cash") return "Pago cambiado: efectivo";
  if (method === "transfer") return "Pago cambiado: transferencia";
  return `Pago cambiado: transferencia ${formatARS(transferAmount!)} + efectivo ${formatARS(total - transferAmount!)}`;
}

export async function changePayment(db: Db, raw: ChangePaymentInput): Promise<OrderResult<ChangePaymentData>> {
  const parsed = changePaymentClientSchema.safeParse(raw);
  if (!parsed.success || !id.safeParse(raw.userId).success) return failure("VALIDATION", "Solicitud inválida");
  const { orderId, method, verified } = parsed.data;
  if (method === "split" && parsed.data.transferAmount === undefined) return failure("VALIDATION", SPLIT_MESSAGES.AMOUNT_REQUIRED);
  if (method !== "cash" && !verified) return failure("VALIDATION", CHANGE_PAYMENT_MESSAGES.NOT_VERIFIED);
  const transferAmount = method === "split" ? parsed.data.transferAmount! : null;

  try {
    return await db.transaction(async (tx): Promise<OrderResult<ChangePaymentData>> => {
      const [order] = await tx
        .select({
          status: s.orders.status,
          channel: s.orders.channel,
          fulfillment: s.orders.fulfillment,
          total: s.orders.total,
          stationId: s.orders.stationId,
        })
        .from(s.orders)
        .where(eq(s.orders.id, orderId))
        .for("update");
      if (!order) return failure("NOT_FOUND", "El pedido no existe");
      const sectorOk = decideTask(raw.sector, "cancel", order.fulfillment);
      if (!sectorOk.ok) return failure("WRONG_SECTOR", sectorOk.message);
      if (order.channel === "counter") return failure("VALIDATION", CHANGE_PAYMENT_MESSAGES.COUNTER);
      if (!CHANGEABLE_STATUSES.includes(order.status)) return failure("INVALID_STATE", currentStateMessage(order.status));
      if (transferAmount !== null && !splitFits(order.total, transferAmount)) return failure("VALIDATION", SPLIT_MESSAGES.AMOUNT_TOO_HIGH);

      const paymentMethod = method === "transfer" ? "transfer" : "cash";
      const paymentStatus = method === "transfer" ? "paid" : "pending";
      await tx.update(s.orders).set({ paymentMethod, paymentStatus, transferAmount }).where(eq(s.orders.id, orderId));
      await tx.insert(s.orderEvents).values({
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        userId: raw.userId,
        note: noteFor(method, order.total, transferAmount),
      });

      // The cadet's paper says what to collect: once printed (after approval) it is re-printed with the new amounts.
      let printJobIds: number[] = [];
      if (order.status !== "pendiente_aprobacion" && hasDeliveryTicket(order)) {
        const stationId = await printStationFor(tx, raw.stationId, order.stationId);
        if (stationId !== null) printJobIds = await enqueueUpdatedDeliveryTicket(tx, { orderId, stationId });
      }
      await notifyInTx(tx, ORDERS_CHANNEL, { orderId, status: order.status, event: "updated" });
      return { ok: true, data: { orderId, paymentMethod, paymentStatus, transferAmount, printJobIds } };
    });
  } catch (err) {
    console.error("[orders] changePayment failed", pgErrorCode(err) ?? "");
    return failure("UNEXPECTED", UNEXPECTED_MESSAGE);
  }
}
