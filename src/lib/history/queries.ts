import { sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db/client";
import type { OrderStatus } from "@/domain/order-status";
import { CASH_AMOUNT, STORE_AMOUNT, VALID } from "@/lib/analytics/queries";
import type { Shift, ShiftClock } from "@/lib/analytics/shift";
import { isMorningSql, shiftSql } from "@/lib/analytics/shift-sql";
import type { HistoryChannel, HistoryFilters } from "./filters";

/** Admin «Historial» reads (spec 2026-12-29-historial). Amounts in centavos. No next/* imports. */

export const HISTORY_LIMIT = 500;

export type HistoryEvent = { at: Date; userName: string | null; from: OrderStatus | null; to: OrderStatus; note: string | null };
export type HistoryItem = { name: string; modifiers: string[]; note: string | null };
export type HistoryRow = {
  id: number;
  number: number;
  businessDate: string;
  createdAt: Date;
  shift: Shift;
  channel: HistoryChannel;
  status: OrderStatus;
  customerName: string | null;
  whatsapp: string | null;
  address: string | null;
  crossStreets: string | null;
  addressNotes: string | null;
  paymentMethod: "cash" | "transfer";
  transferAmount: number | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  pagerNumber: number | null;
  attendedBy: string | null;
  cadetName: string | null;
  items: HistoryItem[];
  events: HistoryEvent[];
};
/** Valid orders only (no cancelled, no pending approval); revenue/cash/transfer without the envío, like Analíticas. */
export type HistoryTotals = { orders: number; revenue: number; cash: number; transfer: number; deliveryFees: number; cancelled: number };
export type History = { rows: HistoryRow[]; truncated: boolean; totals: HistoryTotals };

const CHANNEL_SQL: Record<HistoryChannel, SQL> = {
  venta: sql`o.channel = 'counter'`,
  retiro: sql`o.channel = 'web' AND o.fulfillment = 'takeaway'`,
  envio: sql`o.channel = 'web' AND o.fulfillment = 'delivery'`,
};

function searchSql(q: string): SQL {
  if (!q) return sql`TRUE`;
  const n = /^#?\s*(\d{1,9})$/.exec(q);
  if (n) return sql`o.number = ${Number(n[1])}`;
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return sql`o.customer_name ILIKE ${like}`;
}

function whereFor(f: HistoryFilters, clock: ShiftClock): SQL {
  return sql`o.business_date BETWEEN ${f.from} AND ${f.to}
    AND ${shiftSql({ ...clock, shift: f.shift })}
    AND ${f.channel ? CHANNEL_SQL[f.channel] : sql`TRUE`}
    AND ${searchSql(f.q)}`;
}

type RawRow = {
  id: number;
  number: number;
  business_date: string;
  created_at: Date | string;
  morning: boolean;
  channel: "web" | "counter";
  fulfillment: "delivery" | "takeaway";
  status: OrderStatus;
  customer_name: string | null;
  whatsapp: string | null;
  address: string | null;
  cross_streets: string | null;
  address_notes: string | null;
  payment_method: "cash" | "transfer";
  transfer_amount: number | null;
  subtotal: number;
  delivery_fee: number;
  total: number;
  pager_number: number | null;
  attended_by: string | null;
  cadet_name: string | null;
};

const channelOf = (r: RawRow): HistoryChannel => (r.channel === "counter" ? "venta" : r.fulfillment === "delivery" ? "envio" : "retiro");

export async function listHistory(db: Db, f: HistoryFilters, clock: ShiftClock): Promise<History> {
  const where = whereFor(f, clock);
  const [list, agg] = await Promise.all([
    db.execute<RawRow>(sql`
      SELECT o.id, o.number, o.business_date::text AS business_date, o.created_at, ${isMorningSql(clock)} AS morning,
        o.channel, o.fulfillment, o.status, o.customer_name, o.whatsapp, o.address, o.cross_streets, o.address_notes,
        o.payment_method, o.transfer_amount, o.subtotal, o.delivery_fee, o.total, o.pager_number,
        (SELECT u.name FROM users u WHERE u.id = o.approved_by) AS attended_by,
        (SELECT c.name FROM cadets c WHERE c.id = o.cadet_id) AS cadet_name
      FROM orders o
      WHERE ${where}
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT ${HISTORY_LIMIT + 1}`),
    db.execute<{ orders: number; revenue: string; cash: string; delivery_fees: string; cancelled: number }>(sql`
      SELECT
        COUNT(*) FILTER (WHERE ${VALID})::int AS orders,
        COALESCE(SUM(${STORE_AMOUNT}) FILTER (WHERE ${VALID}), 0)::bigint AS revenue,
        COALESCE(SUM(${CASH_AMOUNT}) FILTER (WHERE ${VALID}), 0)::bigint AS cash,
        COALESCE(SUM(o.delivery_fee) FILTER (WHERE ${VALID}), 0)::bigint AS delivery_fees,
        COUNT(*) FILTER (WHERE o.status = 'cancelado')::int AS cancelled
      FROM orders o
      WHERE ${where}`),
  ]);

  const truncated = list.rows.length > HISTORY_LIMIT;
  const raw = list.rows.slice(0, HISTORY_LIMIT);
  const ids = raw.map((r) => r.id);
  const [items, events] = ids.length ? await Promise.all([loadItems(db, ids), loadEvents(db, ids)]) : [new Map(), new Map()];

  const a = agg.rows[0];
  const revenue = Number(a.revenue);
  const cash = Number(a.cash);
  return {
    truncated,
    totals: { orders: a.orders, revenue, cash, transfer: revenue - cash, deliveryFees: Number(a.delivery_fees), cancelled: a.cancelled },
    rows: raw.map((r) => ({
      id: r.id,
      number: r.number,
      businessDate: r.business_date,
      createdAt: new Date(r.created_at),
      shift: r.morning ? "manana" : "tarde",
      channel: channelOf(r),
      status: r.status,
      customerName: r.customer_name,
      whatsapp: r.whatsapp,
      address: r.address,
      crossStreets: r.cross_streets,
      addressNotes: r.address_notes,
      paymentMethod: r.payment_method,
      transferAmount: r.transfer_amount,
      subtotal: r.subtotal,
      deliveryFee: r.delivery_fee,
      total: r.total,
      pagerNumber: r.pager_number,
      attendedBy: r.attended_by,
      cadetName: r.cadet_name,
      items: items.get(r.id) ?? [],
      events: events.get(r.id) ?? [],
    })),
  };
}

const idList = (ids: number[]) => sql.join(ids.map((id) => sql`${id}`), sql`, `);

async function loadItems(db: Db, ids: number[]): Promise<Map<number, HistoryItem[]>> {
  const { rows } = await db.execute<{ id: number; order_id: number; name: string; note: string | null; modifiers: string[] | null }>(sql`
    SELECT i.id, i.order_id, i.name_snapshot AS name, i.notes AS note,
      (SELECT array_agg(m.name_snapshot ORDER BY m.id) FROM order_item_modifiers m WHERE m.order_item_id = i.id) AS modifiers
    FROM order_items i
    WHERE i.order_id IN (${idList(ids)})
    ORDER BY i.order_id, i.id`);
  const out = new Map<number, HistoryItem[]>();
  for (const r of rows) out.set(r.order_id, [...(out.get(r.order_id) ?? []), { name: r.name, modifiers: r.modifiers ?? [], note: r.note || null }]);
  return out;
}

async function loadEvents(db: Db, ids: number[]): Promise<Map<number, HistoryEvent[]>> {
  const { rows } = await db.execute<{ order_id: number; at: Date | string; user_name: string | null; from_status: OrderStatus | null; to_status: OrderStatus; note: string | null }>(sql`
    SELECT e.order_id, e.at, u.name AS user_name, e.from_status, e.to_status, e.note
    FROM order_events e LEFT JOIN users u ON u.id = e.user_id
    WHERE e.order_id IN (${idList(ids)})
    ORDER BY e.order_id, e.at, e.id`);
  const out = new Map<number, HistoryEvent[]>();
  for (const r of rows) {
    const e: HistoryEvent = { at: new Date(r.at), userName: r.user_name, from: r.from_status, to: r.to_status, note: r.note };
    out.set(r.order_id, [...(out.get(r.order_id) ?? []), e]);
  }
  return out;
}
