import { and, asc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import type { Db, DbTransaction } from "@/db/client";
import * as s from "@/db/schema";
import { PAGER_MAX, PAGER_MIN } from "./counter-schemas";

/** Statuses in which an order still holds its pager. MUST match the partial unique indexes. */
export const ACTIVE_PAGER_STATUSES = ["en_preparacion", "listo_despacho", "para_retirar"] as const;

export type ActivePager = { pagerNumber: number; orderId: number; orderNumber: number; status: string };

/**
 * ONE query: the pagers held by active orders of ANY channel — counter sales and app takeaway orders whose customer
 * arrived («Llegó el cliente») — same predicate as `orders_active_pager_unique`.
 */
export async function listActivePagers(db: Db): Promise<ActivePager[]> {
  const rows = await db
    .select({
      pagerNumber: s.orders.pagerNumber,
      orderId: s.orders.id,
      orderNumber: s.orders.number,
      status: s.orders.status,
    })
    .from(s.orders)
    .where(and(isNotNull(s.orders.pagerNumber), inArray(s.orders.status, [...ACTIVE_PAGER_STATUSES])))
    .orderBy(asc(s.orders.pagerNumber));
  return rows.map((r) => ({ ...r, pagerNumber: r.pagerNumber! }));
}

/** Serializes everyone who wants pager `n` (Venta and «Llegó el cliente» share the key) until the transaction ends. */
export async function lockPager(tx: DbTransaction, n: number): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`counter-pager:${n}`}))`);
}

/** The ACTIVE order (any channel) holding `pager`, other than `exceptOrderId`. */
export async function activePagerHolder(conn: Db | DbTransaction, pager: number, exceptOrderId?: number): Promise<{ number: number } | undefined> {
  const [row] = await conn
    .select({ number: s.orders.number })
    .from(s.orders)
    .where(
      and(
        eq(s.orders.pagerNumber, pager),
        inArray(s.orders.status, [...ACTIVE_PAGER_STATUSES]),
        exceptOrderId === undefined ? undefined : ne(s.orders.id, exceptOrderId),
      ),
    );
  return row;
}

/** Unique-violation constraint names that mean "that pager is taken". */
export const PAGER_INDEXES: readonly string[] = ["orders_active_counter_pager_unique", "orders_active_pager_unique"];

/** Lowest free pager >= `from`, wrapping after 999; null when every number is taken. Pure. */
export function nextFreePager(active: readonly number[], from: number = PAGER_MIN): number | null {
  const used = new Set(active.filter((n) => Number.isInteger(n) && n >= PAGER_MIN && n <= PAGER_MAX));
  const start = Number.isInteger(from) && from >= PAGER_MIN && from <= PAGER_MAX ? from : PAGER_MIN;
  const size = PAGER_MAX - PAGER_MIN + 1;
  for (let i = 0; i < size; i++) {
    const n = PAGER_MIN + ((start - PAGER_MIN + i) % size);
    if (!used.has(n)) return n;
  }
  return null;
}
