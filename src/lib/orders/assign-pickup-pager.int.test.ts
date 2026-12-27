import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import { cancelOrder } from "@/lib/orders/cancel-order";
import { markDelivered, markPickup, markReady } from "@/lib/orders/dispatch";
import { listActivePagers } from "@/lib/orders/pagers";
import { orderEventsOf, orderRow, preparingCounterOrder, preparingWebOrder } from "@/test-support/dispatch";
import { placeWebOrder, seedMenuAndStaff, type Fx } from "@/test-support/orders";
import { assignPickupPager, type AssignPickupPagerInput } from "./assign-pickup-pager";

const db = () => testDb();
let fx: Fx;

beforeEach(async () => {
  await resetDb();
  fx = await seedMenuAndStaff();
});
afterAll(closeDb);

const give = (orderId: number, pagerNumber: number, over: Partial<AssignPickupPagerInput> = {}) =>
  assignPickupPager(db(), { orderId, pagerNumber, userId: fx.userId, sector: null, ...over });
const takeaway = () => preparingWebOrder(fx, { fulfillment: "takeaway" });

describe("assignPickupPager", () => {
  it("gives the pager to an app takeaway order and records who attended (the session user) with an event", async () => {
    const o = await takeaway();
    const r = await give(o.id, 12);
    expect(r).toMatchObject({ ok: true, data: { orderId: o.id, pagerNumber: 12 } });
    expect(await orderRow(o.id)).toMatchObject({ pagerNumber: 12, attendedBy: fx.userId, status: "en_preparacion" });
    const [ev] = (await orderEventsOf(o.id)).slice(-1);
    expect(ev).toMatchObject({ userId: fx.userId, fromStatus: "en_preparacion", toStatus: "en_preparacion", note: "Llamador 12 · llegó el cliente" });
  });

  it("works while ready and waiting at the counter; the same number again on the same order is fine; it can be corrected", async () => {
    const o = await takeaway();
    await markReady(db(), { sector: null, orderId: o.id, userId: fx.userId });
    expect(await give(o.id, 5)).toMatchObject({ ok: true });
    await markPickup(db(), { sector: null, orderId: o.id, userId: fx.userId });
    expect(await give(o.id, 5)).toMatchObject({ ok: true });
    expect(await give(o.id, 6)).toMatchObject({ ok: true });
    expect((await orderRow(o.id)).pagerNumber).toBe(6);
  });

  it("a pager held by a counter sale or another app order is refused with who holds it; a counter sale cannot take an app order's pager", async () => {
    const sale = await preparingCounterOrder(fx, { pagerNumber: 7 });
    const a = await takeaway();
    expect(await give(a.id, 7)).toEqual({ ok: false, code: "PAGER_IN_USE", message: `El llamador 7 ya está en uso por el pedido #${sale.number}` });
    expect(await give(a.id, 8)).toMatchObject({ ok: true });
    const b = await takeaway();
    expect(await give(b.id, 8)).toMatchObject({ ok: false, code: "PAGER_IN_USE", message: `El llamador 8 ya está en uso por el pedido #${a.number}` });
    await expect(preparingCounterOrder(fx, { pagerNumber: 8 })).rejects.toThrow("PAGER_IN_USE");
    expect((await listActivePagers(db())).map((p) => p.pagerNumber)).toEqual([7, 8]);
  });

  it("the pager frees up when the order is delivered or cancelled", async () => {
    const a = await takeaway();
    await give(a.id, 3);
    await markReady(db(), { sector: null, orderId: a.id, userId: fx.userId });
    await markPickup(db(), { sector: null, orderId: a.id, userId: fx.userId });
    const d = await markDelivered(db(), { sector: null, orderId: a.id, userId: fx.userId, collected: true });
    expect(d.ok).toBe(true);
    const b = await takeaway();
    expect(await give(b.id, 3)).toMatchObject({ ok: true });
    const c = await cancelOrder(db(), { sector: null, orderId: b.id, userId: fx.userId, reason: "Se fue" });
    expect(c.ok).toBe(true);
    expect(await preparingCounterOrder(fx, { pagerNumber: 3 })).toBeTruthy();
  });

  it("refuses counter sales, delivery orders, orders not approved yet and out-of-range numbers", async () => {
    const sale = await preparingCounterOrder(fx, { pagerNumber: 1 });
    expect(await give(sale.id, 2)).toMatchObject({ ok: false, code: "VALIDATION" });
    const delivery = await preparingWebOrder(fx, { fulfillment: "delivery" });
    expect(await give(delivery.id, 2)).toMatchObject({ ok: false, code: "VALIDATION" });
    const pending = await placeWebOrder(fx, { fulfillment: "takeaway" });
    expect(await give(pending.id, 2)).toMatchObject({ ok: false, code: "INVALID_STATE" });
    const o = await takeaway();
    for (const n of [0, 1000, 1.5]) expect(await give(o.id, n)).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await give(999_999, 2)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    const [row] = await db().select({ p: s.orders.pagerNumber }).from(s.orders).where(eq(s.orders.id, o.id));
    expect(row.p).toBeNull();
  });

  it("is counter work: a delivery-station actor is refused", async () => {
    const o = await takeaway();
    expect(await give(o.id, 4, { sector: "delivery" })).toMatchObject({ ok: false, code: "WRONG_SECTOR" });
    expect(await give(o.id, 4, { sector: "mostrador" })).toMatchObject({ ok: true });
  });
});
