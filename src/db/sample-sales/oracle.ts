import type { SampleItem, SampleOrder } from "./generate";

/**
 * Independent oracle for Analíticas and the Historial: the business rules written as plain TypeScript over the sample
 * orders (no SQL, no code under test). Rules (specs 2026-11-07 analíticas, 2026-12-29 turnos / historial):
 *  - a sale counts when its status is en_preparacion, listo_despacho, en_camino, para_retirar or entregado;
 *  - the store's revenue is the order total minus the envío (the envío is the cadet's);
 *  - cash = a cash order's total minus its transferred part minus the envío (never below 0); transfer = revenue − cash;
 *  - a period is a range of business dates; "hoy"-style periods cut the previous range at the same time of day;
 *  - a shift comes from the minutes since the day cutoff (built into each sample order).
 */

export type Range = { from: string; to: string; prevFrom: string; prevTo: string; prevCutAt: Date | null };
export type ShiftPick = "manana" | "tarde" | null;

const VALID = new Set(["en_preparacion", "listo_despacho", "en_camino", "para_retirar", "entregado"]);
export const isValid = (o: SampleOrder) => VALID.has(o.status);
export const storeAmount = (o: SampleOrder) => o.total - o.deliveryFee;
export const cashAmount = (o: SampleOrder) => (o.paymentMethod === "cash" ? Math.max(o.total - (o.transferAmount ?? 0) - o.deliveryFee, 0) : 0);
const inShift = (o: SampleOrder, s: ShiftPick) => s === null || (s === "manana") === o.morning;
const avg = (rev: number, n: number) => (n ? Math.round(rev / n) : 0);

export const inCur = (r: Range, s: ShiftPick) => (o: SampleOrder) => o.businessDate >= r.from && o.businessDate <= r.to && inShift(o, s);
export const inPrev = (r: Range, s: ShiftPick) => (o: SampleOrder) =>
  o.businessDate >= r.prevFrom && o.businessDate <= r.prevTo && (!r.prevCutAt || o.businessDate < r.prevTo || o.createdAt < r.prevCutAt) && inShift(o, s);

export function kpis(orders: SampleOrder[]) {
  const ok = orders.filter(isValid);
  const cancelled = orders.filter((o) => o.status === "cancelado");
  const revenue = ok.reduce((s, o) => s + storeAmount(o), 0);
  const cash = ok.reduce((s, o) => s + cashAmount(o), 0);
  return {
    revenue,
    orders: ok.length,
    avgTicket: avg(revenue, ok.length),
    cancelledCount: cancelled.length,
    cancelledAmount: cancelled.reduce((s, o) => s + storeAmount(o), 0),
    cash,
    transfer: revenue - cash,
  };
}

/** Every unit sold in the orders: the original items and the confirmed add-ons' items. */
const units = (orders: SampleOrder[]): SampleItem[] => orders.flatMap((o) => [...o.items, ...o.addons.filter((a) => a.status === "confirmado").flatMap((a) => a.items)]);
const unitAmount = (i: SampleItem) => i.price + i.mods.reduce((s, m) => s + m.delta, 0);
const unitCost = (i: SampleItem) => (i.cost ?? 0) + i.mods.reduce((s, m) => s + (m.cost ?? 0), 0);
/** Costed: the unit has a cost and no PAID extra lacks one. */
const costed = (i: SampleItem) => i.cost !== null && !i.mods.some((m) => m.delta > 0 && m.cost === null);

export function profit(orders: SampleOrder[]) {
  const us = units(orders.filter(isValid));
  const c = us.filter(costed);
  const p = c.reduce((s, i) => s + unitAmount(i) - unitCost(i), 0);
  const costedRevenue = c.reduce((s, i) => s + unitAmount(i), 0);
  return { profit: p, costedRevenue, margin: costedRevenue === 0 ? null : Math.round((p / costedRevenue) * 100), uncostedUnits: us.length - c.length };
}

export function topProducts(orders: SampleOrder[], categoryId?: number) {
  const by = new Map<string, { key: string; name: string; units: number; revenue: number; profit: number | null; uncostedUnits: number }>();
  for (const i of units(orders.filter(isValid))) {
    if (categoryId !== undefined && i.categoryId !== categoryId) continue;
    const key = i.productId === null ? `n${i.name}` : `p${i.productId}`;
    const row = by.get(key) ?? { key, name: i.name, units: 0, revenue: 0, profit: null, uncostedUnits: 0 };
    row.units++;
    row.revenue += unitAmount(i);
    if (costed(i)) row.profit = (row.profit ?? 0) + unitAmount(i) - unitCost(i);
    else row.uncostedUnits++;
    by.set(key, row);
  }
  return [...by.values()];
}

export function patties(orders: SampleOrder[]) {
  const byLevel: Partial<Record<number, number>> = {};
  let total = 0;
  for (const i of units(orders.filter(isValid))) {
    total += i.patties;
    if (!i.combo && i.patties > 0) byLevel[i.patties] = (byLevel[i.patties] ?? 0) + 1;
  }
  return { total, byLevel };
}

export function heatmap(orders: SampleOrder[]) {
  const m = new Map<string, { dow: number; hour: number; orders: number }>();
  for (const o of orders.filter(isValid)) {
    const k = `${o.dow}|${o.localHour}`;
    const c = m.get(k) ?? { dow: o.dow, hour: o.localHour, orders: 0 };
    c.orders++;
    m.set(k, c);
  }
  return [...m.values()];
}

/** Per seller (approvedBy; null = «Sin asignar») plus confirmed add-ons per confirming user. */
export function sellers(orders: SampleOrder[]) {
  const by = new Map<number | null, { userId: number | null; orders: number; revenue: number; cash: number; addons: number }>();
  const row = (id: number | null) => {
    const r = by.get(id) ?? { userId: id, orders: 0, revenue: 0, cash: 0, addons: 0 };
    by.set(id, r);
    return r;
  };
  for (const o of orders.filter(isValid)) {
    const r = row(o.approvedBy);
    r.orders++;
    r.revenue += storeAmount(o);
    r.cash += cashAmount(o);
    for (const a of o.addons) if (a.status === "confirmado" && a.confirmedBy !== null) row(a.confirmedBy).addons++;
  }
  return [...by.values()].map((r) => ({ ...r, avgTicket: avg(r.revenue, r.orders), transfer: r.revenue - r.cash }));
}

/** «Por turno»: both shifts of one business date; null when the shift has no valid sale. */
export function shiftDay(orders: SampleOrder[], date: string) {
  const one = (morning: boolean) => {
    const os = orders.filter((o) => isValid(o) && o.businessDate === date && o.morning === morning);
    if (!os.length) return null;
    const revenue = os.reduce((s, o) => s + storeAmount(o), 0);
    const cash = os.reduce((s, o) => s + cashAmount(o), 0);
    return { orders: os.length, revenue, cash, transfer: revenue - cash };
  };
  return { date, manana: one(true), tarde: one(false) };
}

export type Channel = "venta" | "retiro" | "envio" | null;
const channelOf = (o: SampleOrder): Channel => (o.channel === "counter" ? "venta" : o.fulfillment === "delivery" ? "envio" : "retiro");

/** Historial: every order of the dates / shift / channel (any status) and the totals of the valid ones. */
export function history(orders: SampleOrder[], f: { from: string; to: string; shift: ShiftPick; channel: Channel }) {
  const os = orders.filter((o) => o.businessDate >= f.from && o.businessDate <= f.to && inShift(o, f.shift) && (f.channel === null || channelOf(o) === f.channel));
  const k = kpis(os);
  return {
    count: os.length,
    totals: { orders: k.orders, revenue: k.revenue, cash: k.cash, transfer: k.transfer, deliveryFees: os.filter(isValid).reduce((s, o) => s + o.deliveryFee, 0), cancelled: k.cancelledCount },
  };
}
