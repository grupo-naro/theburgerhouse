import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { asc, eq } from "drizzle-orm";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import { formatARS } from "@/domain/money";
import { assignCadet, markDelivered, markReady } from "@/lib/orders/dispatch";
import { makeCadet, orderEventsOf, orderRow, preparingCounterOrder, preparingWebOrder } from "@/test-support/dispatch";
import { placeWebOrder, seedMenuAndStaff, type Fx } from "@/test-support/orders";
import { changePayment, type ChangePaymentInput } from "./change-payment";

const db = () => testDb();
let fx: Fx;

beforeEach(async () => {
  await resetDb();
  fx = await seedMenuAndStaff();
});
afterAll(closeDb);

const change = (orderId: number, over: Partial<ChangePaymentInput> = {}) =>
  changePayment(db(), { orderId, method: "split", transferAmount: 1000_000, verified: true, userId: fx.userId, sector: null, stationId: fx.stationId, ...over });

const deliveryJobs = async (orderId: number) =>
  (await db().select().from(s.printJobs).where(eq(s.printJobs.orderId, orderId)).orderBy(asc(s.printJobs.id))).filter((j) => j.type === "delivery");

describe("changePayment", () => {
  it("transfer order waiting for approval -> split: cash + transferred part, cash still pending, logged", async () => {
    const o = await placeWebOrder(fx, { paymentMethod: "transfer" });
    const r = await change(o.id);
    expect(r).toMatchObject({ ok: true, data: { orderId: o.id, paymentMethod: "cash", paymentStatus: "pending", transferAmount: 1000_000 } });
    expect(await orderRow(o.id)).toMatchObject({ paymentMethod: "cash", paymentStatus: "pending", transferAmount: 1000_000 });
    const [ev] = (await orderEventsOf(o.id)).slice(-1);
    expect(ev).toMatchObject({ userId: fx.userId, fromStatus: "pendiente_aprobacion", toStatus: "pendiente_aprobacion" });
    expect(ev.note).toBe(`Pago cambiado: transferencia ${formatARS(1000_000)} + efectivo ${formatARS(o.total - 1000_000)}`);
    // Not approved yet: nothing printed (the tickets come out at approval, with the split).
    expect(await deliveryJobs(o.id)).toHaveLength(0);
  });

  it("after approval (delivery): the delivery ticket is re-printed, marked updated, with what to collect", async () => {
    const o = await preparingWebOrder(fx);
    const before = (await deliveryJobs(o.id)).length;
    const r = await change(o.id);
    expect(r.ok && r.data.printJobIds).toHaveLength(1);
    const jobs = await deliveryJobs(o.id);
    expect(jobs).toHaveLength(before + 1);
    const doc = JSON.stringify(jobs.at(-1)!.payload);
    expect(doc).toContain("TICKET ACTUALIZADO");
    expect(doc).toContain(`Pagó por transferencia: ${formatARS(1000_000)}`);
    expect(doc).toContain(`Efectivo: cobrar ${formatARS(o.total - 1000_000)}`);
  });

  it("to transfer: needs the verification tick; then paid and the transferred part is cleared", async () => {
    const o = await preparingWebOrder(fx);
    await change(o.id);
    expect(await change(o.id, { method: "transfer", verified: false })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await change(o.id, { method: "transfer", transferAmount: undefined })).toMatchObject({ ok: true });
    expect(await orderRow(o.id)).toMatchObject({ paymentMethod: "transfer", paymentStatus: "paid", transferAmount: null });
  });

  it("to cash: pending, transferred part cleared; a split needs the tick too", async () => {
    const o = await preparingWebOrder(fx, { paymentMethod: "transfer" });
    expect(await change(o.id, { verified: false })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await change(o.id, { method: "cash", transferAmount: undefined, verified: false })).toMatchObject({ ok: true });
    expect(await orderRow(o.id)).toMatchObject({ paymentMethod: "cash", paymentStatus: "pending", transferAmount: null });
  });

  it("split: the transfer must be below the total; a missing amount is refused", async () => {
    const o = await placeWebOrder(fx);
    expect(await change(o.id, { transferAmount: o.total })).toMatchObject({
      ok: false,
      code: "VALIDATION",
      message: "La transferencia tiene que ser menor que el total",
    });
    expect(await change(o.id, { transferAmount: undefined })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await orderRow(o.id)).toMatchObject({ paymentMethod: "cash", transferAmount: null });
  });

  it("only while the order is not on its way: en camino / delivered / cancelled are refused", async () => {
    const cadet = await makeCadet();
    const o = await preparingWebOrder(fx);
    must(await markReady(db(), { sector: null, orderId: o.id, userId: fx.userId }));
    must(await assignCadet(db(), { sector: null, orderIds: [o.id], cadetId: cadet.id, userId: fx.userId }));
    expect(await change(o.id)).toMatchObject({ ok: false, code: "INVALID_STATE" });
    must(await markDelivered(db(), { sector: null, orderId: o.id, userId: fx.userId }));
    expect(await change(o.id)).toMatchObject({ ok: false, code: "INVALID_STATE" });
  });

  it("counter sales are charged at the Venta: refused", async () => {
    const c = await preparingCounterOrder(fx);
    expect(await change(c.id)).toMatchObject({ ok: false, code: "VALIDATION" });
  });

  it("sector: a delivery order may be changed from either sector; a takeaway only from the counter", async () => {
    const d = await placeWebOrder(fx);
    expect(await change(d.id, { sector: "delivery", stationId: fx.otherStationId })).toMatchObject({ ok: true });
    const t = await placeWebOrder(fx, { fulfillment: "takeaway" });
    expect(await change(t.id, { sector: "delivery", stationId: fx.otherStationId })).toMatchObject({ ok: false, code: "WRONG_SECTOR" });
    expect(await change(t.id, { sector: "mostrador" })).toMatchObject({ ok: true });
  });

  it("changed from a Delivery station after approval: the ticket prints at the order's Mostrador station", async () => {
    const o = await preparingWebOrder(fx);
    const r = await change(o.id, { sector: "delivery", stationId: fx.otherStationId });
    expect(r.ok).toBe(true);
    expect((await deliveryJobs(o.id)).at(-1)!.stationId).toBe(fx.stationId);
  });

  it("unknown order -> NOT_FOUND", async () => {
    expect(await change(999_999)).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});

function must(r: { ok: boolean; code?: string }) {
  if (!r.ok) throw new Error(`step failed: ${r.code}`);
}
