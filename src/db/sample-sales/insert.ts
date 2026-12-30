import { inArray, like, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { SampleItem, SampleOrder } from "./generate";

/**
 * Writes sample orders (generate.ts) with their items, modifiers, add-ons and two events (created / closed).
 * Every order's public token starts with `tokenPrefix`, so `deleteSampleSales` can take them out again.
 * Numbers continue after any order already on that business date, and daily_counters moves past them.
 */

const ACTIVE = new Set(["en_preparacion", "listo_despacho", "para_retirar"]);
const chunks = <T>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export async function insertSampleSales(db: Db, orders: SampleOrder[], tokenPrefix: string): Promise<number[]> {
  const dates = [...new Set(orders.map((o) => o.businessDate))];
  const { rows: maxRows } = await db.execute<{ d: string; n: number }>(
    sql`SELECT business_date::text AS d, MAX(number)::int AS n FROM orders WHERE business_date IN (${sql.join(dates.map((d) => sql`${d}`), sql`, `)}) GROUP BY 1`,
  );
  const next = new Map(maxRows.map((r) => [r.d, r.n]));
  let activePager = 900;
  const orderValues = orders.map((o, i) => {
    const number = (next.get(o.businessDate) ?? 0) + 1;
    next.set(o.businessDate, number);
    const needsPager = o.channel === "counter";
    const pagerNumber = needsPager ? (ACTIVE.has(o.status) ? activePager++ : (i % 800) + 1) : null;
    return {
      businessDate: o.businessDate,
      number,
      publicToken: `${tokenPrefix}${i}-${Math.random().toString(36).slice(2, 10)}`,
      channel: o.channel,
      fulfillment: o.fulfillment,
      status: o.status,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.status === "entregado" ? ("paid" as const) : ("pending" as const),
      transferAmount: o.transferAmount,
      customerName: o.customerName,
      address: o.fulfillment === "delivery" ? "Av. Siempre Viva 742" : null,
      pagerNumber,
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      total: o.total,
      cadetId: o.cadetId,
      approvedBy: o.approvedBy,
      approvedAt: o.approvedBy === null ? null : o.createdAt,
      createdAt: o.createdAt,
      deliveredAt: o.status === "entregado" ? new Date(o.createdAt.getTime() + 30 * 60_000) : null,
    };
  });
  if (activePager > 999) throw new Error("too many active sample orders for the pager range");

  const ids: number[] = [];
  for (const part of chunks(orderValues, 400)) ids.push(...(await db.insert(s.orders).values(part).returning({ id: s.orders.id })).map((r) => r.id));

  // Add-ons (one per order at most), then every unit.
  const addonRows = orders.flatMap((o, i) =>
    o.addons.map((a, k) => ({
      orderId: ids[i],
      seq: k + 1,
      status: a.status,
      units: [],
      subtotal: a.items.reduce((t, it) => t + it.price + it.mods.reduce((m, x) => m + x.delta, 0), 0),
      createdBy: a.confirmedBy,
      confirmedBy: a.status === "confirmado" ? a.confirmedBy : null,
      confirmedAt: a.status === "confirmado" ? o.createdAt : null,
      cancelledAt: a.status === "cancelado" ? o.createdAt : null,
    })),
  );
  const addonIds: number[] = [];
  for (const part of chunks(addonRows, 400)) addonIds.push(...(await db.insert(s.orderAddons).values(part).returning({ id: s.orderAddons.id })).map((r) => r.id));

  type Unit = { orderId: number; addonId: number | null; it: SampleItem };
  const unitsList: Unit[] = [];
  let a = 0;
  orders.forEach((o, i) => {
    for (const it of o.items) unitsList.push({ orderId: ids[i], addonId: null, it });
    for (const ad of o.addons) {
      const addonId = addonIds[a++];
      // Only a confirmed add-on has order_items; a pending / cancelled one keeps its units in the jsonb snapshot.
      if (ad.status === "confirmado") for (const it of ad.items) unitsList.push({ orderId: ids[i], addonId, it });
    }
  });
  for (const part of chunks(unitsList, 400)) {
    const itemIds = await db
      .insert(s.orderItems)
      .values(
        part.map((u) => ({
          orderId: u.orderId,
          addonId: u.addonId,
          productId: u.it.productId,
          nameSnapshot: u.it.name,
          unitPriceSnapshot: u.it.price,
          unitCostSnapshot: u.it.cost,
          pattiesSnapshot: u.it.patties,
          comboSnapshot: u.it.combo ? [{ name: u.it.name, quantity: 2 }] : null,
        })),
      )
      .returning({ id: s.orderItems.id });
    const mods = part.flatMap((u, k) =>
      u.it.mods.map((m) => ({ orderItemId: itemIds[k].id, nameSnapshot: m.name, kitchenLabel: m.name.toUpperCase(), kind: m.delta > 0 ? ("add" as const) : ("remove" as const), priceDelta: m.delta, costSnapshot: m.cost })),
    );
    if (mods.length) await db.insert(s.orderItemModifiers).values(mods);
  }

  const events = orders.flatMap((o, i) => {
    const first = o.channel === "counter" ? "en_preparacion" : "pendiente_aprobacion";
    const list: (typeof s.orderEvents.$inferInsert)[] = [
      { orderId: ids[i], fromStatus: null, toStatus: first, userId: o.channel === "counter" ? o.approvedBy : null, note: o.channel === "counter" ? "Venta de mostrador" : "Pedido web", at: o.createdAt },
    ];
    if (o.status !== first) list.push({ orderId: ids[i], fromStatus: first, toStatus: o.status, userId: o.approvedBy, note: null, at: new Date(o.createdAt.getTime() + 30 * 60_000) });
    return list;
  });
  for (const part of chunks(events, 400)) await db.insert(s.orderEvents).values(part);

  for (const [d, n] of next)
    await db
      .insert(s.dailyCounters)
      .values({ businessDate: d, lastNumber: n })
      .onConflictDoUpdate({ target: s.dailyCounters.businessDate, set: { lastNumber: sql`GREATEST(${s.dailyCounters.lastNumber}, ${n})` } });
  return ids;
}

/** Removes every sample order of that prefix (items, modifiers, add-ons and events cascade). */
export async function deleteSampleSales(db: Db, tokenPrefix: string): Promise<number> {
  const rows = await db.select({ id: s.orders.id }).from(s.orders).where(like(s.orders.publicToken, `${tokenPrefix}%`));
  for (const part of chunks(rows.map((r) => r.id), 500)) {
    // order_items.addon_id is "no action": drop the units before their add-ons.
    await db.delete(s.orderItems).where(inArray(s.orderItems.orderId, part));
    await db.delete(s.orders).where(inArray(s.orders.id, part));
  }
  return rows.length;
}
