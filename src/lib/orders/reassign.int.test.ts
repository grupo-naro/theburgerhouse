import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import { makeCadet, orderEventsOf, orderRow, preparingWebOrder } from "@/test-support/dispatch";
import { seedMenuAndStaff, type Fx } from "@/test-support/orders";
import { assignCadet, markDelivered, markReady } from "./dispatch";
import { getDispatchBoard } from "./dispatch-queries";
import { changeCadet, undoAssignment } from "./reassign";
import { setOrderTanda } from "./tanda";

const db = () => testDb();
let fx: Fx;

beforeEach(async () => {
  await resetDb();
  fx = await seedMenuAndStaff();
});
afterAll(closeDb);

/** A delivery order out with `cadetId`. */
async function onRoute(cadetId: number, paymentMethod: "cash" | "transfer" = "cash") {
  const o = await preparingWebOrder(fx, { fulfillment: "delivery", paymentMethod });
  expect((await markReady(db(), { sector: null, orderId: o.id, userId: fx.userId })).ok).toBe(true);
  expect((await assignCadet(db(), { sector: null, orderIds: [o.id], cadetId, userId: fx.userId })).ok).toBe(true);
  return o;
}
const groupOf = async (cadetId: number) => (await getDispatchBoard(db())).enRoute.find((g) => g.cadet.id === cadetId);

describe("changeCadet", () => {
  it("moves en-camino orders to another cadet, cash included, and leaves an event without restarting the clock", async () => {
    const pedro = await makeCadet("Pedro");
    const juan = await makeCadet("Juan");
    const a = await onRoute(pedro.id, "cash");
    const b = await onRoute(pedro.id, "transfer");
    const before = (await groupOf(pedro.id))!.orders.find((o) => o.id === a.id)!.statusSince;

    const r = await changeCadet(db(), { sector: null, orderIds: [a.id, b.id], cadetId: juan.id, userId: fx.userId });
    expect(r).toEqual({ ok: true, data: { cadet: { id: juan.id, name: "Juan" }, moved: [a.id, b.id].sort((x, y) => x - y) } });

    expect((await orderRow(a.id)).cadetId).toBe(juan.id);
    expect((await orderRow(a.id)).status).toBe("en_camino");
    const last = (await orderEventsOf(a.id)).at(-1)!;
    expect(last).toMatchObject({ fromStatus: "en_camino", toStatus: "en_camino", note: "Cambio de cadete: Juan (antes: Pedro)" });
    expect(await groupOf(pedro.id)).toBeUndefined();
    const juanGroup = (await groupOf(juan.id))!;
    expect(juanGroup.orders.map((o) => o.id).sort()).toEqual([a.id, b.id].sort());
    expect(juanGroup.cashToStore).toBe(a.total);
    expect(juanGroup.orders.find((o) => o.id === a.id)!.statusSince).toBe(before);
  });

  it("is all or nothing: one order that is no longer en camino stops the whole move", async () => {
    const pedro = await makeCadet("Pedro");
    const juan = await makeCadet("Juan");
    const a = await onRoute(pedro.id);
    const b = await onRoute(pedro.id);
    expect((await markDelivered(db(), { sector: null, orderId: b.id, userId: fx.userId, collected: true })).ok).toBe(true);

    const r = await changeCadet(db(), { sector: null, orderIds: [a.id, b.id], cadetId: juan.id, userId: fx.userId });
    expect(r).toMatchObject({ ok: false, code: "INVALID_TRANSITION" });
    expect(!r.ok && r.message).toContain(`#${b.number}`);
    expect((await orderRow(a.id)).cadetId).toBe(pedro.id);
  });

  it("refuses an inactive cadet and says when they already carry them", async () => {
    const pedro = await makeCadet("Pedro");
    const off = await makeCadet("Lucas", { active: false });
    const a = await onRoute(pedro.id);
    expect(await changeCadet(db(), { sector: null, orderIds: [a.id], cadetId: off.id, userId: fx.userId })).toMatchObject({ ok: false, code: "CADET_INACTIVE" });
    const same = await changeCadet(db(), { sector: null, orderIds: [a.id], cadetId: pedro.id, userId: fx.userId });
    expect(same).toEqual({ ok: false, code: "VALIDATION", message: "Esos pedidos ya los lleva Pedro." });
    expect((await orderEventsOf(a.id)).filter((e) => e.note?.startsWith("Cambio de cadete"))).toHaveLength(0);
  });

  it("applies the sector rule (the counter station cannot move delivery orders)", async () => {
    const pedro = await makeCadet("Pedro");
    const juan = await makeCadet("Juan");
    const a = await onRoute(pedro.id);
    expect(await changeCadet(db(), { sector: "mostrador", orderIds: [a.id], cadetId: juan.id, userId: fx.userId })).toMatchObject({ ok: false, code: "WRONG_SECTOR" });
  });
});

describe("undoAssignment", () => {
  it("sends en-camino orders back to Listos without a cadet and with a correction event", async () => {
    const pedro = await makeCadet("Pedro");
    const a = await onRoute(pedro.id);
    const b = await onRoute(pedro.id);
    const r = await undoAssignment(db(), { sector: null, orderIds: [a.id, b.id], userId: fx.userId });
    expect(r).toEqual({ ok: true, data: { returned: [a.id, b.id].sort((x, y) => x - y) } });
    for (const id of [a.id, b.id]) {
      expect(await orderRow(id)).toMatchObject({ status: "listo_despacho", cadetId: null });
      expect((await orderEventsOf(id)).at(-1)).toMatchObject({ fromStatus: "en_camino", toStatus: "listo_despacho", note: "Volvió a Listos (corrección de asignación)" });
    }
    const board = await getDispatchBoard(db());
    expect(board.enRoute).toEqual([]);
    expect(board.ready.delivery.map((o) => o.id).sort()).toEqual([a.id, b.id].sort());
  });

  it("is all or nothing", async () => {
    const pedro = await makeCadet("Pedro");
    const a = await onRoute(pedro.id);
    const ready = await preparingWebOrder(fx, { fulfillment: "delivery" });
    await markReady(db(), { sector: null, orderId: ready.id, userId: fx.userId });
    expect(await undoAssignment(db(), { sector: null, orderIds: [a.id, ready.id], userId: fx.userId })).toMatchObject({ ok: false, code: "INVALID_TRANSITION" });
    expect((await orderRow(a.id)).status).toBe("en_camino");
  });
});

describe("tanda on the way", () => {
  it("can be corrected while the order is en camino", async () => {
    const pedro = await makeCadet("Pedro");
    const a = await onRoute(pedro.id);
    expect((await setOrderTanda(db(), { sector: null, orderId: a.id, userId: fx.userId, tanda: 5 })).ok).toBe(true);
    expect((await db().select({ tanda: s.orders.tanda }).from(s.orders).where(eq(s.orders.id, a.id)))[0].tanda).toBe(5);
  });
});
