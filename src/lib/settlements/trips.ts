import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { hydrate, orderColumns } from "@/lib/orders/caja-queries";

/**
 * «Viajes del cadete» (spec 2026-12-26): every delivery order a cadet took on one BUSINESS day (the same day
 * that numbers the orders, so a shift past midnight stays in one day), cash and transfer alike, en camino or
 * delivered. Staff-facing (customer data), serializable, a constant number of queries. No next/*.
 * An order that came back («no se pudo entregar») loses its cadet, so it is not listed.
 */

export type CadetTrip = {
  id: number;
  number: number;
  status: "en_camino" | "entregado";
  customerName: string | null;
  whatsapp: string | null;
  address: string | null;
  crossStreets: string | null;
  addressNotes: string | null;
  items: { name: string; quantity: number }[];
  total: number;
  deliveryFee: number;
  paymentMethod: "cash" | "transfer";
  paymentStatus: "pending" | "paid";
  transferAmount: number | null;
  /** When it last left with the cadet (latest event to en_camino); null for legacy rows without events. */
  departedAt: string | null;
  deliveredAt: string | null;
};

const INT4_MAX = 2_147_483_647;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isRealDate = (d: string) => DATE_RE.test(d) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;

export async function listCadetTrips(db: Db, cadetId: number, businessDate: string, now: Date = new Date()): Promise<CadetTrip[]> {
  if (!Number.isInteger(cadetId) || cadetId <= 0 || cadetId > INT4_MAX || !isRealDate(businessDate)) return [];
  const rows = await db
    .select({ ...orderColumns, deliveredAt: s.orders.deliveredAt })
    .from(s.orders)
    .where(
      and(
        eq(s.orders.cadetId, cadetId),
        eq(s.orders.businessDate, businessDate),
        eq(s.orders.fulfillment, "delivery"),
        inArray(s.orders.status, ["en_camino", "entregado"]),
      ),
    )
    .orderBy(asc(s.orders.id));
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const departures = await db
    .select({ orderId: s.orderEvents.orderId, at: sql<Date>`max(${s.orderEvents.at})` })
    .from(s.orderEvents)
    .where(and(inArray(s.orderEvents.orderId, ids), eq(s.orderEvents.toStatus, "en_camino")))
    .groupBy(s.orderEvents.orderId);
  const departedAt = new Map(departures.map((d) => [d.orderId, new Date(d.at).toISOString()]));
  const deliveredAt = new Map(rows.map((r) => [r.id, r.deliveredAt ? r.deliveredAt.toISOString() : null]));

  const hydrated = await hydrate(db, rows, now);
  const trips: CadetTrip[] = hydrated.map((o) => {
    const byName = new Map<string, number>();
    for (const g of o.items) byName.set(g.name, (byName.get(g.name) ?? 0) + g.quantity);
    return {
      id: o.id,
      number: o.number,
      status: o.status === "entregado" ? "entregado" : "en_camino",
      customerName: o.customerName,
      whatsapp: o.whatsapp,
      address: o.address,
      crossStreets: o.crossStreets,
      addressNotes: o.addressNotes,
      items: [...byName].map(([name, quantity]) => ({ name, quantity })),
      total: o.total,
      deliveryFee: o.deliveryFee,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      transferAmount: o.transferAmount,
      departedAt: departedAt.get(o.id) ?? null,
      deliveredAt: deliveredAt.get(o.id) ?? null,
    };
  });
  // Oldest departure first (the order of the trips); rows without a departure go last, then by id.
  const key = (t: CadetTrip) => (t.departedAt ? Date.parse(t.departedAt) : Number.MAX_SAFE_INTEGER);
  return trips.sort((a, b) => key(a) - key(b) || a.id - b.id);
}
