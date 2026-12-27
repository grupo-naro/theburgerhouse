import { eq } from "drizzle-orm";
import { z } from "@/lib/zod";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { ORDERS_CHANNEL } from "@/lib/events/channels";
import { notifyInTx } from "@/lib/events/notify";
import { PAGER_MAX, PAGER_MIN } from "./counter-schemas";
import { pgErrorCode } from "./create-order";
import { ACTIVE_PAGER_STATUSES, activePagerHolder, lockPager, PAGER_INDEXES } from "./pagers";
import { decideTask, type Sector } from "./sector";
import { currentStateMessage, failure, UNEXPECTED_MESSAGE, type OrderFailureCode } from "./transition";

/**
 * «Llegó el cliente» (spec 2026-12-26): the customer of an APP takeaway order arrives at the counter; staff give a pager
 * and the session user is recorded as who attended. Allowed while the order is in the kitchen, ready or waiting at the
 * counter; the number can be corrected. A pager is unique among active orders of every channel (shared lock and holder
 * check with the Venta; `orders_active_pager_unique` is the backstop). Counter work (task "logistics" of a takeaway
 * order). No next/* imports.
 */

const id = z.number().int().positive().max(2_147_483_647);

/** What the browser may send (the action adds userId / sector from the session). */
export const assignPickupPagerClientSchema = z.object({
  orderId: id,
  pagerNumber: z.number().int().min(PAGER_MIN).max(PAGER_MAX),
});

export const PICKUP_PAGER_MESSAGES = {
  INVALID_PAGER: `El llamador tiene que ser un número del ${PAGER_MIN} al ${PAGER_MAX}`,
  NOT_APP_TAKEAWAY: "El llamador se carga en los pedidos de la app para retirar.",
} as const;

export type AssignPickupPagerInput = z.input<typeof assignPickupPagerClientSchema> & {
  userId: number;
  /** Sector of the acting station (null = manager or the cajera: exempt). */
  sector: Sector | null;
};
export type AssignPickupPagerData = { orderId: number; pagerNumber: number };
export type AssignPickupPagerResult =
  | { ok: true; data: AssignPickupPagerData }
  | { ok: false; code: OrderFailureCode | "PAGER_IN_USE"; message: string };

const inUse = (pager: number, holder: number | null): AssignPickupPagerResult => ({
  ok: false,
  code: "PAGER_IN_USE",
  message: holder === null ? `El llamador ${pager} ya está en uso` : `El llamador ${pager} ya está en uso por el pedido #${holder}`,
});

export async function assignPickupPager(db: Db, raw: AssignPickupPagerInput): Promise<AssignPickupPagerResult> {
  if (!id.safeParse(raw.orderId).success || !id.safeParse(raw.userId).success) return failure("VALIDATION", "Solicitud inválida");
  const parsed = assignPickupPagerClientSchema.safeParse(raw);
  if (!parsed.success) return failure("VALIDATION", PICKUP_PAGER_MESSAGES.INVALID_PAGER);
  const { orderId, pagerNumber } = parsed.data;

  try {
    return await db.transaction(async (tx): Promise<AssignPickupPagerResult> => {
      // Same lock order as the Venta (pager, then the row it writes): no deadlock cycle.
      await lockPager(tx, pagerNumber);
      const [order] = await tx
        .select({ status: s.orders.status, channel: s.orders.channel, fulfillment: s.orders.fulfillment })
        .from(s.orders)
        .where(eq(s.orders.id, orderId))
        .for("update");
      if (!order) return failure("NOT_FOUND", "El pedido no existe");
      const sectorOk = decideTask(raw.sector, "logistics", order.fulfillment);
      if (!sectorOk.ok) return failure("WRONG_SECTOR", sectorOk.message);
      if (order.channel !== "web" || order.fulfillment !== "takeaway") return failure("VALIDATION", PICKUP_PAGER_MESSAGES.NOT_APP_TAKEAWAY);
      if (!(ACTIVE_PAGER_STATUSES as readonly string[]).includes(order.status)) return failure("INVALID_STATE", currentStateMessage(order.status));

      const holder = await activePagerHolder(tx, pagerNumber, orderId);
      if (holder) return inUse(pagerNumber, holder.number);

      await tx.update(s.orders).set({ pagerNumber, attendedBy: raw.userId }).where(eq(s.orders.id, orderId));
      await tx.insert(s.orderEvents).values({
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        userId: raw.userId,
        note: `Llamador ${pagerNumber} · llegó el cliente`,
      });
      await notifyInTx(tx, ORDERS_CHANNEL, { orderId, status: order.status, event: "updated" });
      return { ok: true, data: { orderId, pagerNumber } };
    });
  } catch (err) {
    const pg = err as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
    const c = pg.cause ?? pg;
    if (c.code === "23505" && PAGER_INDEXES.includes(c.constraint ?? "")) {
      const holder = await activePagerHolder(db, pagerNumber, orderId);
      return inUse(pagerNumber, holder?.number ?? null);
    }
    console.error("[orders] assignPickupPager failed", pgErrorCode(err) ?? "");
    return failure("UNEXPECTED", UNEXPECTED_MESSAGE);
  }
}
