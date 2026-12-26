import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { closeDb, type Db } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import { getEnv } from "@/lib/env";
import { makeCadet } from "@/test-support/dispatch";
import { seedMenuAndStaff, type Fx } from "@/test-support/orders";
import { deliveredOrder, deliveredTakeaway, enRouteOrder } from "@/test-support/settlements";
import { markDelivered } from "@/lib/orders/dispatch";
import { listCadetTrips } from "./trips";

const db = () => testDb();
let fx: Fx;

beforeEach(async () => {
  await resetDb();
  fx = await seedMenuAndStaff();
});
afterAll(closeDb);

const dayOf = async (orderId: number) =>
  (await db().select({ d: s.orders.businessDate }).from(s.orders).where(eq(s.orders.id, orderId)))[0].d;

async function withCountedQueries(fn: (spy: Db, statements: string[]) => Promise<void>) {
  const statements: string[] = [];
  const pool = new Pool({ connectionString: getEnv().DATABASE_URL });
  const spy = drizzle(pool, { logger: { logQuery: (q) => void statements.push(q) } }) as unknown as Db;
  try {
    await fn(spy, statements);
  } finally {
    await pool.end();
  }
}

describe("listCadetTrips", () => {
  it("lists the cadet's delivery orders of that business day, cash and transfer, en camino and delivered, oldest departure first", async () => {
    const cristian = await makeCadet("Cristian");
    const other = await makeCadet("Otro");
    const cash = await deliveredOrder(fx, cristian.id, { units: "two" });
    const transfer = await enRouteOrder(fx, cristian.id, { paymentMethod: "transfer" });
    const r = await markDelivered(db(), { sector: null, orderId: transfer.id, userId: fx.userId });
    expect(r.ok).toBe(true);
    const route = await enRouteOrder(fx, cristian.id);
    await deliveredOrder(fx, other.id); // another cadet
    await deliveredTakeaway(fx); // not a trip
    const day = await dayOf(cash.id);

    const trips = await listCadetTrips(db(), cristian.id, day);
    expect(trips.map((t) => t.number)).toEqual([cash.number, transfer.number, route.number]);
    const [a, b, c] = trips;
    expect(a).toMatchObject({
      status: "entregado",
      customerName: "Juana Pérez",
      whatsapp: "5491155551234",
      address: "Av. Siempreviva 742",
      crossStreets: "Mitre y Sarmiento",
      addressNotes: "timbre roto",
      paymentMethod: "cash",
      transferAmount: null,
    });
    expect(a.items.map((i) => i.quantity).reduce((x, y) => x + y, 0)).toBe(2);
    expect(a.items.every((i) => typeof i.name === "string" && i.name.length > 0)).toBe(true);
    expect(typeof a.departedAt).toBe("string");
    expect(typeof a.deliveredAt).toBe("string");
    expect(Date.parse(a.deliveredAt!)).toBeGreaterThanOrEqual(Date.parse(a.departedAt!));
    expect(b).toMatchObject({ status: "entregado", paymentMethod: "transfer", paymentStatus: "paid" });
    expect(c).toMatchObject({ status: "en_camino", deliveredAt: null });
    expect(typeof c.departedAt).toBe("string");
  });

  it("departedAt is the time of the order's latest move to en camino", async () => {
    const c = await makeCadet();
    const o = await enRouteOrder(fx, c.id);
    const at = new Date("2026-12-23T23:10:00.000Z");
    await db().update(s.orderEvents).set({ at }).where(and(eq(s.orderEvents.orderId, o.id), eq(s.orderEvents.toStatus, "en_camino")));
    const [trip] = await listCadetTrips(db(), c.id, await dayOf(o.id));
    expect(trip.departedAt).toBe(at.toISOString());
  });

  it("another business day, an unknown cadet or a bad date yields nothing", async () => {
    const c = await makeCadet();
    const o = await deliveredOrder(fx, c.id);
    const day = await dayOf(o.id);
    await db().update(s.orders).set({ businessDate: "2026-01-02" }).where(eq(s.orders.id, o.id));
    expect(await listCadetTrips(db(), c.id, day)).toEqual([]);
    expect((await listCadetTrips(db(), c.id, "2026-01-02")).map((t) => t.id)).toEqual([o.id]);
    expect(await listCadetTrips(db(), 999_999, "2026-01-02")).toEqual([]);
    expect(await listCadetTrips(db(), c.id, "no-es-fecha")).toEqual([]);
    expect(await listCadetTrips(db(), -1, "2026-01-02")).toEqual([]);
  });

  it("an order back at the store (listo para despacho) is no longer the cadet's trip", async () => {
    const c = await makeCadet();
    const o = await enRouteOrder(fx, c.id);
    await db().update(s.orders).set({ status: "listo_despacho" }).where(eq(s.orders.id, o.id));
    expect(await listCadetTrips(db(), c.id, await dayOf(o.id))).toEqual([]);
  });

  it("uses a constant number of queries", async () => {
    const c = await makeCadet();
    const first = await deliveredOrder(fx, c.id);
    const day = await dayOf(first.id);
    const count = async () => {
      let n = 0;
      await withCountedQueries(async (spy, statements) => {
        await listCadetTrips(spy, c.id, day);
        n = statements.length;
      });
      return n;
    };
    const few = await count();
    for (let i = 0; i < 4; i++) {
      await deliveredOrder(fx, c.id, { units: "two" });
      await enRouteOrder(fx, c.id, { paymentMethod: "transfer" });
    }
    expect(await count()).toBe(few);
    expect(few).toBeLessThanOrEqual(5);
  });
});
