import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import type { HistoryFilters } from "./filters";
import { listHistory } from "./queries";

const db = () => testDb();
const CLOCK = { cutoff: "06:00", change: "17:00" };
const DAY: HistoryFilters = { from: "2026-11-04", to: "2026-11-04", shift: null, channel: null, q: "" };

let seq = 0;
let fx: { sofia: number; mara: number; cadet: number };

async function insertOrder(over: Partial<typeof s.orders.$inferInsert> = {}) {
  seq++;
  const total = over.total ?? 10_000;
  const [o] = await db()
    .insert(s.orders)
    .values({
      businessDate: "2026-11-04",
      number: seq,
      publicToken: `h-${seq}`,
      channel: "counter",
      fulfillment: "takeaway",
      status: "entregado",
      paymentMethod: "cash",
      pagerNumber: seq,
      customerName: `Cliente ${seq}`,
      subtotal: total,
      total,
      approvedBy: fx.sofia,
      createdAt: new Date("2026-11-04T21:00:00-03:00"),
      ...over,
    })
    .returning();
  return o;
}

const web = (fulfillment: "delivery" | "takeaway") => ({ channel: "web" as const, fulfillment, pagerNumber: null });

beforeEach(async () => {
  await resetDb();
  seq = 0;
  const users = await db()
    .insert(s.users)
    .values([
      { name: "Sofía", username: "sofia", passwordHash: "x", role: "cajera" },
      { name: "Mara", username: "mara", passwordHash: "x", role: "encargada_delivery" },
    ])
    .returning({ id: s.users.id });
  const [cadet] = await db().insert(s.cadets).values({ name: "Tomi" }).returning({ id: s.cadets.id });
  fx = { sofia: users[0].id, mara: users[1].id, cadet: cadet.id };
});
afterAll(closeDb);

describe("listHistory", () => {
  it("lists the range newest first with its shift, channel, who attended and the cadet", async () => {
    await insertOrder({ createdAt: new Date("2026-11-04T11:00:00-03:00") });
    const d = await insertOrder({ ...web("delivery"), approvedBy: fx.mara, cadetId: fx.cadet, createdAt: new Date("2026-11-04T20:00:00-03:00") });
    await insertOrder({ businessDate: "2026-11-05" }); // outside
    const h = await listHistory(db(), DAY, CLOCK);
    expect(h.rows.map((r) => r.number)).toEqual([d.number, 1]);
    expect(h.rows[0]).toMatchObject({ channel: "envio", shift: "tarde", attendedBy: "Mara", cadetName: "Tomi" });
    expect(h.rows[1]).toMatchObject({ channel: "venta", shift: "manana", attendedBy: "Sofía", cadetName: null });
    expect(h.truncated).toBe(false);
  });

  it("filters by shift (after midnight is tarde), channel and search by number or name", async () => {
    await insertOrder({ createdAt: new Date("2026-11-04T11:00:00-03:00"), customerName: "Lucía Pérez" });
    await insertOrder({ createdAt: new Date("2026-11-05T00:30:00-03:00") });
    await insertOrder({ ...web("takeaway"), customerName: "Juan" });
    expect((await listHistory(db(), { ...DAY, shift: "tarde" }, CLOCK)).rows.map((r) => r.number)).toEqual([2, 3]);
    expect((await listHistory(db(), { ...DAY, shift: "manana" }, CLOCK)).rows.map((r) => r.number)).toEqual([1]);
    expect((await listHistory(db(), { ...DAY, channel: "retiro" }, CLOCK)).rows.map((r) => r.number)).toEqual([3]);
    expect((await listHistory(db(), { ...DAY, q: "#2" }, CLOCK)).rows.map((r) => r.number)).toEqual([2]);
    expect((await listHistory(db(), { ...DAY, q: "lucía" }, CLOCK)).rows.map((r) => r.number)).toEqual([1]);
  });

  it("totals count only valid orders, without the envío, with a split payment's cash and transfer", async () => {
    await insertOrder({ total: 10_000 });
    await insertOrder({ total: 6_000, paymentMethod: "transfer" });
    await insertOrder({ ...web("delivery"), subtotal: 8_000, deliveryFee: 1_000, total: 9_000, transferAmount: 3_000 });
    await insertOrder({ total: 7_000, status: "cancelado" });
    await insertOrder({ ...web("takeaway"), total: 99_000, status: "pendiente_aprobacion" });
    const h = await listHistory(db(), DAY, CLOCK);
    expect(h.rows).toHaveLength(5);
    expect(h.totals).toEqual({ orders: 3, revenue: 24_000, cash: 15_000, transfer: 9_000, deliveryFees: 1_000, cancelled: 1 });
  });

  it("each row carries its items with modifiers and its events with the user's name («Cliente» when none)", async () => {
    const o = await insertOrder({ ...web("takeaway"), approvedBy: fx.sofia });
    const [item] = await db().insert(s.orderItems).values({ orderId: o.id, nameSnapshot: "Doble", unitPriceSnapshot: 10_000, notes: "sin sal" }).returning();
    await db().insert(s.orderItemModifiers).values({ orderItemId: item.id, nameSnapshot: "Sin cebolla", kitchenLabel: "S/C", kind: "remove", priceDelta: 0 });
    await db()
      .insert(s.orderEvents)
      .values([
        { orderId: o.id, fromStatus: null, toStatus: "pendiente_aprobacion", userId: null, note: "Pedido web", at: new Date("2026-11-04T21:00:00-03:00") },
        { orderId: o.id, fromStatus: "pendiente_aprobacion", toStatus: "en_preparacion", userId: fx.sofia, at: new Date("2026-11-04T21:02:00-03:00") },
      ]);
    const [row] = (await listHistory(db(), DAY, CLOCK)).rows;
    expect(row.items).toEqual([{ name: "Doble", modifiers: ["Sin cebolla"], note: "sin sal" }]);
    expect(row.events.map((e) => [e.userName, e.from, e.to, e.note])).toEqual([
      [null, null, "pendiente_aprobacion", "Pedido web"],
      ["Sofía", "pendiente_aprobacion", "en_preparacion", null],
    ]);
  });

  it("caps the list but the totals still count every filtered order", async () => {
    const { HISTORY_LIMIT } = await import("./queries");
    await db()
      .insert(s.orders)
      .values(
        Array.from({ length: HISTORY_LIMIT + 1 }, (_, i) => ({
          businessDate: "2026-11-04",
          number: 1000 + i,
          publicToken: `cap-${i}`,
          channel: "web" as const,
          fulfillment: "takeaway" as const,
          status: "entregado" as const,
          paymentMethod: "cash" as const,
          customerName: "X",
          subtotal: 100,
          total: 100,
        })),
      );
    const h = await listHistory(db(), DAY, CLOCK);
    expect(h.rows).toHaveLength(HISTORY_LIMIT);
    expect(h.truncated).toBe(true);
    expect(h.totals.orders).toBe(HISTORY_LIMIT + 1);
  });
});
