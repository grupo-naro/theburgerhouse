import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { generateSampleSales, type SampleOrder } from "@/db/sample-sales/generate";
import { insertSampleSales } from "@/db/sample-sales/insert";
import * as oracle from "@/db/sample-sales/oracle";
import { resetDb, testDb } from "@/db/test-utils";
import { listHistory } from "@/lib/history/queries";
import { resolvePeriod, type Period } from "./period";
import { getHeatmap, getKpis, getPatties, getProfit, getSellers, getShiftDays, getTopProducts } from "./queries";
import type { Shift } from "./shift";

/**
 * Analíticas and the Historial against an independent oracle (src/db/sample-sales/oracle.ts) over ~500 generated sales:
 * every channel, cash / transfer / split payments, envíos, cancelled and pending orders, add-ons (confirmed, pending,
 * cancelled), combos, patties, units with and without cost, deleted products, and sales on the shift edges every day
 * (06:00, 16:59, 17:00, 00:00, 05:59). Each block, each period and each shift must match the oracle to the centavo.
 */

const db = () => testDb();
const CLOCK = { cutoff: "06:00", change: "17:00" };
const NOW = new Date("2026-10-20T19:30:00-03:00"); // a Tuesday evening, mid-data
const SHIFTS: (Shift | null)[] = [null, "manana", "tarde"];

let orders: SampleOrder[] = [];
let ids: { sellers: number[]; burgers: number };

beforeAll(async () => {
  await resetDb();
  const users = await db()
    .insert(s.users)
    .values([
      { name: "Sofía", username: "sofia", passwordHash: "x", role: "cajera" },
      { name: "Camila", username: "camila", passwordHash: "x", role: "cajera" },
      { name: "Enzo", username: "enzo", passwordHash: "x", role: "encargado" },
    ])
    .returning({ id: s.users.id });
  const cadets = await db().insert(s.cadets).values([{ name: "Tomi" }, { name: "Nico" }]).returning({ id: s.cadets.id });
  const [burgers, drinks] = await db()
    .insert(s.categories)
    .values([
      { name: "Burgers", slug: "burgers" },
      { name: "Bebidas", slug: "bebidas" },
    ])
    .returning({ id: s.categories.id });
  const prods = await db()
    .insert(s.products)
    .values([
      { categoryId: burgers.id, name: "Simple", price: 850_000, cost: 400_000, patties: 1 },
      { categoryId: burgers.id, name: "Doble", price: 1_050_000, cost: 520_000, patties: 2 },
      { categoryId: burgers.id, name: "Triple", price: 1_250_000, cost: null, patties: 3 },
      { categoryId: drinks.id, name: "Coca", price: 250_000, cost: 120_000, patties: 0 },
      { categoryId: drinks.id, name: "Agua", price: 180_000, cost: 60_000, patties: 0 },
    ])
    .returning();
  ids = { sellers: users.map((u) => u.id), burgers: burgers.id };
  orders = generateSampleSales({
    seed: 828,
    from: "2026-10-01",
    days: 50,
    ordersPerDay: [6, 14],
    clock: CLOCK,
    products: prods.map((p) => ({ id: p.id, name: p.name, categoryId: p.categoryId, price: p.price, cost: p.cost, patties: p.patties })),
    sellers: ids.sellers,
    cadets: cadets.map((c) => c.id),
    closedMornings: ["2026-10-13", "2026-10-14", "2026-10-20"],
  });
  await insertSampleSales(db(), orders, "oracle-");
}, 60_000);
afterAll(closeDb);

const PERIODS: [string, Period][] = [
  ["hoy", resolvePeriod({ p: "hoy" }, NOW, CLOCK.cutoff)],
  ["semana", resolvePeriod({ p: "semana" }, NOW, CLOCK.cutoff)],
  ["mes", resolvePeriod({ p: "mes" }, NOW, CLOCK.cutoff)],
  ["custom week", resolvePeriod({ p: "custom", desde: "2026-10-12", hasta: "2026-10-18" }, NOW, CLOCK.cutoff)],
  ["custom 50 days", resolvePeriod({ p: "custom", desde: "2026-10-01", hasta: "2026-11-19" }, NOW, CLOCK.cutoff)],
];

const cur = (p: Period, sh: Shift | null) => orders.filter(oracle.inCur(p, sh));
const prev = (p: Period, sh: Shift | null) => orders.filter(oracle.inPrev(p, sh));
const scope = (sh: Shift | null) => ({ ...CLOCK, shift: sh });
const byKey = <T extends { key: string }>(xs: T[]) => [...xs].sort((a, b) => a.key.localeCompare(b.key));
const byUser = <T extends { userId: number | null }>(xs: T[]) => [...xs].sort((a, b) => (a.userId ?? -1) - (b.userId ?? -1));
const byCell = <T extends { dow: number; hour: number }>(xs: T[]) => [...xs].sort((a, b) => a.dow - b.dow || a.hour - b.hour);

describe("the sample data covers what it must", () => {
  it("has every case the rules distinguish", () => {
    const has = (f: (o: SampleOrder) => boolean, what: string) => expect(orders.some(f), what).toBe(true);
    expect(orders.length).toBeGreaterThan(400);
    has((o) => o.offset === 0 && o.morning, "06:00 in the morning");
    has((o) => o.offset === 659 && o.morning, "16:59 in the morning");
    has((o) => o.offset === 660 && !o.morning, "17:00 in the evening");
    has((o) => o.offset === 1439 && !o.morning, "05:59 of the next day, still that business day");
    has((o) => o.transferAmount !== null && o.transferAmount > o.total - o.deliveryFee, "a split whose transfer covers part of the envío");
    has((o) => o.transferAmount !== null && o.deliveryFee > 0, "a split delivery");
    has((o) => o.status === "cancelado", "cancelled");
    has((o) => o.status === "pendiente_aprobacion", "pending approval");
    has((o) => o.addons.some((a) => a.status === "confirmado"), "confirmed add-on");
    has((o) => o.addons.some((a) => a.status !== "confirmado"), "pending / cancelled add-on");
    has((o) => o.items.some((i) => i.combo), "combo");
    has((o) => o.items.some((i) => i.productId === null), "deleted product");
    has((o) => o.items.some((i) => i.mods.some((m) => m.delta > 0 && m.cost === null)), "paid extra without cost");
    has((o) => o.approvedBy === null && oracle.isValid(o), "a valid sale with no seller");
  });
});

describe.each(PERIODS)("Analíticas, period %s", (_name, period) => {
  it.each(SHIFTS)("KPIs, profit and patties match the oracle (shift %s), current and previous", async (sh) => {
    const k = await getKpis(db(), period, scope(sh));
    expect(k.cur).toEqual(oracle.kpis(cur(period, sh)));
    expect(k.prev).toEqual(oracle.kpis(prev(period, sh)));
    expect(k.cur.cash + k.cur.transfer).toBe(k.cur.revenue);
    const pr = await getProfit(db(), period, scope(sh));
    expect(pr.cur).toEqual(oracle.profit(cur(period, sh)));
    expect(pr.prev).toEqual(oracle.profit(prev(period, sh)));
    const pa = await getPatties(db(), period, scope(sh));
    expect(pa.cur).toEqual(oracle.patties(cur(period, sh)));
    expect(pa.prev).toEqual(oracle.patties(prev(period, sh)));
  });

  it.each(SHIFTS)("top products (all and one category), heatmap and sellers match the oracle (shift %s)", async (sh) => {
    const top = await getTopProducts(db(), period, { limit: 1000, scope: scope(sh) });
    expect(byKey(top)).toEqual(byKey(oracle.topProducts(cur(period, sh))));
    for (let i = 1; i < top.length; i++) expect(top[i - 1].units).toBeGreaterThanOrEqual(top[i].units);
    const cat = await getTopProducts(db(), period, { limit: 1000, categoryId: ids.burgers, scope: scope(sh) });
    expect(byKey(cat)).toEqual(byKey(oracle.topProducts(cur(period, sh), ids.burgers)));

    const heat = await getHeatmap(db(), period, CLOCK.cutoff, scope(sh));
    expect(byCell(heat.cells)).toEqual(byCell(oracle.heatmap(cur(period, sh))));

    const sel = await getSellers(db(), period, scope(sh));
    const want = oracle.sellers(cur(period, sh));
    expect(byUser(sel.map((r) => ({ userId: r.userId, orders: r.orders, revenue: r.revenue, cash: r.cash, transfer: r.transfer, avgTicket: r.avgTicket, addons: r.addons })))).toEqual(byUser(want));
    expect(sel.reduce((t, r) => t + r.revenue, 0)).toBe(oracle.kpis(cur(period, sh)).revenue);
  });

  it("mañana + tarde = todo, and «Por turno» matches the oracle day by day and adds up to the KPIs", async () => {
    const [all, m, t] = await Promise.all(SHIFTS.map((sh) => getKpis(db(), period, scope(sh))));
    for (const f of ["revenue", "orders", "cash", "transfer", "cancelledCount", "cancelledAmount"] as const) expect(m.cur[f] + t.cur[f], f).toBe(all.cur[f]);

    const days = await getShiftDays(db(), period, CLOCK, NOW);
    expect(days.length).toBeGreaterThan(0);
    for (const d of days) expect(d).toEqual(oracle.shiftDay(orders, d.date));
    const sum = days.flatMap((d) => [d.manana, d.tarde]).reduce((acc, x) => acc + (x?.revenue ?? 0), 0);
    // «Por turno» stops at today: compare with the sales up to that day.
    const upToToday = cur(period, null).filter((o) => o.businessDate <= days[0].date);
    expect(sum).toBe(oracle.kpis(upToToday).revenue);
  });
});

describe("«No trabajó»", () => {
  it("a closed morning reads as no shift (null), not $ 0", async () => {
    const period = resolvePeriod({ p: "custom", desde: "2026-10-13", hasta: "2026-10-14" }, NOW, CLOCK.cutoff);
    const days = await getShiftDays(db(), period, CLOCK, NOW);
    expect(days.map((d) => d.manana)).toEqual([null, null]);
    expect(days.every((d) => d.tarde !== null)).toBe(true);
  });
});

describe("Historial totals", () => {
  const channels = [null, "venta", "retiro", "envio"] as const;
  it.each(SHIFTS)("match the oracle for every channel (shift %s)", async (sh) => {
    for (const channel of channels) {
      const f = { from: "2026-10-05", to: "2026-10-25", shift: sh, channel, q: "" };
      const h = await listHistory(db(), f, CLOCK);
      const want = oracle.history(orders, f);
      expect(h.totals, `${channel}`).toEqual(want.totals);
      expect(h.rows.length, `${channel}`).toBe(Math.min(want.count, 500));
      expect(h.totals.cash + h.totals.transfer).toBe(h.totals.revenue);
    }
  });

  it("each row carries the business day and the shift of its sale", async () => {
    const h = await listHistory(db(), { from: "2026-10-01", to: "2026-10-03", shift: null, channel: null, q: "" }, CLOCK);
    for (const r of h.rows) {
      const want = orders.find((o) => o.businessDate === r.businessDate && o.createdAt.getTime() === r.createdAt.getTime() && o.total === r.total);
      expect(want, `#${r.number}`).toBeDefined();
      expect(r.shift).toBe(want!.morning ? "manana" : "tarde");
    }
  });
});
