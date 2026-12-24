import { eq, inArray } from "drizzle-orm";
import { z } from "@/lib/zod";
import type { Db, DbTransaction } from "@/db/client";
import * as s from "@/db/schema";
import { ORDERS_CHANNEL } from "@/lib/events/channels";
import { notifyInTx } from "@/lib/events/notify";
import { fail, fromTransition, STATE_LABEL, unexpected, type DispatchFailure, type DispatchFailureDetail, type DispatchResult, type SectorInput } from "./dispatch";
import { MAX_ASSIGN_ORDERS } from "./dispatch-schemas";
import { decideTask, type Sector } from "./sector";
import { transitionOrder } from "./transition";

/**
 * Correcting an assignment after the fact (the kitchen sent another tanda first, cadets swapped orders): move
 * en-camino orders to another cadet, or send them back to Listos without recording a failed delivery. Same locks
 * as `assignCadet` (cadet first, then the orders by id), all or nothing. No next/*.
 */

export const UNDO_NOTE = "Volvió a Listos (corrección de asignación)";

const INT4_MAX = 2_147_483_647;
const id = (msg: string) => z.number({ error: msg }).int(msg).positive(msg).max(INT4_MAX, msg);
const orderIds = z
  .array(id("Pedido inválido"), { error: "Elegí al menos un pedido" })
  .min(1, "Elegí al menos un pedido")
  .max(MAX_ASSIGN_ORDERS, `Podés mover hasta ${MAX_ASSIGN_ORDERS} pedidos a la vez`)
  .transform((ids) => [...new Set(ids)].sort((a, b) => a - b));
const changeSchema = z.object({ orderIds, cadetId: id("Cadete inválido"), userId: id("Solicitud inválida") });
const undoSchema = z.object({ orderIds, userId: id("Solicitud inválida") });

export type ChangeCadetData = { cadet: { id: number; name: string }; moved: number[] };
export type UndoAssignmentData = { returned: number[] };

type Locked = { id: number; number: number; status: (typeof s.orders.$inferSelect)["status"]; fulfillment: "delivery" | "takeaway"; cadetId: number | null };

/** Locks the orders (by id) and checks each is an en-camino delivery order of this sector; a failure lists every offender. */
async function lockOnRoute(tx: DbTransaction, ids: number[], sector: Sector | null, action: string): Promise<Locked[] | DispatchFailure> {
  const rows: Locked[] = await tx
    .select({ id: s.orders.id, number: s.orders.number, status: s.orders.status, fulfillment: s.orders.fulfillment, cadetId: s.orders.cadetId })
    .from(s.orders)
    .where(inArray(s.orders.id, ids))
    .orderBy(s.orders.id)
    .for("update");
  const byId = new Map(rows.map((r) => [r.id, r]));
  const details: DispatchFailureDetail[] = [];
  let code: "NOT_FOUND" | "WRONG_SECTOR" | "INVALID_TRANSITION" = "INVALID_TRANSITION";
  for (const orderId of ids) {
    const o = byId.get(orderId);
    if (!o) {
      code = "NOT_FOUND";
      details.push({ orderId, orderNumber: null, reason: "El pedido no existe" });
    } else if (!decideTask(sector, "logistics", o.fulfillment).ok) {
      if (code !== "NOT_FOUND") code = "WRONG_SECTOR";
      details.push({ orderId, orderNumber: o.number, reason: "Es de otro sector: lo gestiona la otra estación" });
    } else if (o.fulfillment !== "delivery" || o.status !== "en_camino") {
      details.push({ orderId, orderNumber: o.number, reason: `Está ${STATE_LABEL[o.status]}; tiene que estar en camino` });
    }
  }
  if (details.length === 0) return rows;
  const list = details.map((d) => `${d.orderNumber === null ? `#${d.orderId}` : `#${d.orderNumber}`} (${d.reason})`).join("; ");
  return fail(code, `No se ${action} ningún pedido. ${list}`, details);
}

/** en_camino orders -> another active cadet (they stay en_camino; the cash to hand in follows the orders). */
export async function changeCadet(
  db: Db,
  raw: { orderIds: number[]; cadetId: number; userId: number } & SectorInput,
): Promise<DispatchResult<ChangeCadetData>> {
  const input = changeSchema.safeParse(raw);
  if (!input.success) return fail("VALIDATION", input.error.issues[0]?.message ?? "Solicitud inválida");
  const { orderIds: ids, cadetId, userId } = input.data;
  try {
    return await db.transaction(async (tx): Promise<DispatchResult<ChangeCadetData>> => {
      const [cadet] = await tx
        .select({ id: s.cadets.id, name: s.cadets.name, active: s.cadets.active })
        .from(s.cadets)
        .where(eq(s.cadets.id, cadetId))
        .for("update");
      if (!cadet) return fail("CADET_NOT_FOUND", "El cadete no existe");
      if (!cadet.active) return fail("CADET_INACTIVE", `El cadete ${cadet.name} está inactivo y no puede recibir pedidos`);

      const rows = await lockOnRoute(tx, ids, raw.sector, "movió");
      if (!Array.isArray(rows)) return rows;
      const toMove = rows.filter((o) => o.cadetId !== cadet.id);
      if (toMove.length === 0) return fail("VALIDATION", `Esos pedidos ya los lleva ${cadet.name}.`);

      const previousIds = [...new Set(toMove.map((o) => o.cadetId).filter((c): c is number => c !== null))];
      const previous = new Map(
        previousIds.length > 0
          ? (await tx.select({ id: s.cadets.id, name: s.cadets.name }).from(s.cadets).where(inArray(s.cadets.id, previousIds))).map((c) => [c.id, c.name])
          : [],
      );
      for (const o of toMove) {
        await tx.update(s.orders).set({ cadetId: cadet.id }).where(eq(s.orders.id, o.id));
        const before = o.cadetId === null ? "sin cadete" : (previous.get(o.cadetId) ?? "otro cadete");
        await tx.insert(s.orderEvents).values({ orderId: o.id, fromStatus: "en_camino", toStatus: "en_camino", userId, note: `Cambio de cadete: ${cadet.name} (antes: ${before})` });
        await notifyInTx(tx, ORDERS_CHANNEL, { orderId: o.id, status: "en_camino", event: "updated" });
      }
      return { ok: true, data: { cadet: { id: cadet.id, name: cadet.name }, moved: toMove.map((o) => o.id) } };
    });
  } catch (err) {
    return unexpected("changeCadet", err);
  }
}

class AbortUndo extends Error {
  constructor(readonly failure: DispatchFailure) {
    super("abort-undo");
  }
}

/** en_camino orders -> listo_despacho without a cadet: an assignment correction, NOT a failed delivery. */
export async function undoAssignment(
  db: Db,
  raw: { orderIds: number[]; userId: number } & SectorInput,
): Promise<DispatchResult<UndoAssignmentData>> {
  const input = undoSchema.safeParse(raw);
  if (!input.success) return fail("VALIDATION", input.error.issues[0]?.message ?? "Solicitud inválida");
  const { orderIds: ids, userId } = input.data;
  try {
    return await db.transaction(async (tx): Promise<DispatchResult<UndoAssignmentData>> => {
      const rows = await lockOnRoute(tx, ids, raw.sector, "devolvió");
      if (!Array.isArray(rows)) return rows;
      for (const o of rows) {
        const moved = await transitionOrder(tx, { task: "logistics", sector: raw.sector, orderId: o.id, from: ["en_camino"], to: "listo_despacho", userId, note: UNDO_NOTE, patch: { cadetId: null } });
        if (!moved.ok) throw new AbortUndo(fromTransition(moved));
      }
      return { ok: true, data: { returned: rows.map((o) => o.id) } };
    });
  } catch (err) {
    if (err instanceof AbortUndo) return err.failure;
    return unexpected("undoAssignment", err);
  }
}
