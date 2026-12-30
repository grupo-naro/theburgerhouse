import path from "node:path";
import { and, eq, inArray, isNull, like, not, sql } from "drizzle-orm";
import { closeDb, getDb, type Db } from "@/db/client";
import { businessDateFor } from "@/db/order-number";
import * as s from "@/db/schema";
import { formatARS } from "@/domain/money";
import { resolvePeriod } from "@/lib/analytics/period";
import { getKpis, getSellers, getShiftDays } from "@/lib/analytics/queries";
import type { Shift } from "@/lib/analytics/shift";
import { getBusinessDayCutoff, getShiftChange } from "@/lib/settings";
import { generateSampleSales } from "./sample-sales/generate";
import { deleteSampleSales, insertSampleSales } from "./sample-sales/insert";
import * as oracle from "./sample-sales/oracle";
import { assertSeedAllowed } from "./seed";

/**
 * `pnpm db:sample-sales` — loads ~60 days of SAMPLE sales (up to today) into the DEVELOPMENT database to look at
 * Analíticas and the Historial with real-looking numbers, then checks Analíticas against the independent oracle and
 * prints the expected totals. `pnpm db:sample-sales --borrar` takes them out. Never in production.
 * Sample orders carry the public token prefix `muestra-`; every run replaces the previous ones.
 */

const PREFIX = "muestra-";
const DAYS = 60;

async function assertNotProductionDb(db: Db): Promise<void> {
  const [row] = await db.select({ value: sql<string>`${s.settings.value}::text` }).from(s.settings).where(eq(s.settings.key, "deployment"));
  if (row?.value === '"production"') throw new Error("SE RECHAZA: esta base está marcada como PRODUCCIÓN. Las ventas de muestra son solo para desarrollo.");
}

async function main(): Promise<void> {
  assertSeedAllowed({ NODE_ENV: process.env.NODE_ENV }); // no ALLOW_DEMO_SEED override here
  const db = getDb();
  await assertNotProductionDb(db);

  const removed = await deleteSampleSales(db, PREFIX);
  if (removed) console.log(`Borré ${removed} ventas de muestra anteriores.`);
  if (process.argv.includes("--borrar")) return;

  const [cutoff, change] = await Promise.all([getBusinessDayCutoff(db), getShiftChange(db)]);
  const clock = { cutoff, change };
  const now = new Date();
  const today = businessDateFor(now, cutoff);
  const from = new Date(Date.parse(`${today}T12:00:00Z`) - (DAYS - 1) * 86_400_000).toISOString().slice(0, 10);

  const products = await db
    .select({ id: s.products.id, name: s.products.name, categoryId: s.products.categoryId, price: s.products.price, cost: s.products.cost, patties: s.products.patties })
    .from(s.products)
    .where(isNull(s.products.deletedAt));
  const sellers = (await db.select({ id: s.users.id }).from(s.users).where(and(eq(s.users.active, true), inArray(s.users.role, ["cajera", "encargado", "admin"])))).map((u) => u.id);
  const cadets = (await db.select({ id: s.cadets.id }).from(s.cadets).where(and(eq(s.cadets.active, true), isNull(s.cadets.deletedAt)))).map((c) => c.id);
  if (!products.length || !sellers.length) throw new Error("Faltan productos o usuarios: corré primero pnpm db:seed.");

  // Products without a loaded cost get a sample cost (~45 % of the price) in the SALE snapshot only, so Ganancia has numbers.
  const sample = products.map((p) => ({ ...p, cost: p.cost ?? Math.round((p.price * 0.45) / 100) * 100 }));
  // The two days before today the morning did not open: «Por turno» shows «No trabajó».
  const closedMornings = [1, 2].map((n) => new Date(Date.parse(`${today}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10));
  // Nothing in the future: today's sales only up to now.
  const orders = generateSampleSales({ seed: 828, from, days: DAYS, ordersPerDay: [12, 30], clock, products: sample, sellers, cadets, closedMornings }).filter((o) => o.createdAt <= now);
  // A sample order still «in flight» would sit on today's boards: on past days they are closed (entregado).
  for (const o of orders) if (o.businessDate !== today && !["entregado", "cancelado"].includes(o.status)) o.status = "entregado";
  await insertSampleSales(db, orders, PREFIX);
  console.log(`Cargué ${orders.length} ventas de muestra del ${from} al ${today}.`);

  // ---- check Analíticas against the oracle, and print what the screen must show
  const others = await db.$count(s.orders, and(not(like(s.orders.publicToken, `${PREFIX}%`)), sql`${s.orders.businessDate} BETWEEN ${from} AND ${today}`));
  if (others) console.log(`Aviso: hay ${others} pedidos que no son de muestra en esas fechas; los números de abajo cuentan solo los de muestra.`);
  let failures = 0;
  const shifts: [Shift | null, string][] = [
    [null, "Todo"],
    ["manana", "Mañana"],
    ["tarde", "Tarde"],
  ];
  console.log("\nLo que tiene que mostrar Analíticas (facturación sin envío):");
  for (const p of ["hoy", "semana", "mes"] as const) {
    const period = resolvePeriod({ p }, now, cutoff);
    for (const [sh, label] of shifts) {
      const want = oracle.kpis(orders.filter(oracle.inCur(period, sh)));
      const got = (await getKpis(db, period, { ...clock, shift: sh })).cur;
      const ok = others === 0 ? JSON.stringify(got) === JSON.stringify(want) : true;
      if (!ok) failures++;
      console.log(
        `${ok ? "✓" : "✗"} ${p.padEnd(6)} ${label.padEnd(6)}  ${String(want.orders).padStart(4)} pedidos  Facturación ${formatARS(want.revenue).padStart(12)}  Efectivo ${formatARS(want.cash).padStart(12)}  Transf. ${formatARS(want.transfer).padStart(12)}  Cancelados ${want.cancelledCount}`,
      );
    }
    if (others === 0) {
      const sel = await getSellers(db, period);
      const wantSel = oracle.sellers(orders.filter(oracle.inCur(period, null)));
      for (const w of wantSel) {
        const g = sel.find((r) => r.userId === w.userId);
        if (!g || g.revenue !== w.revenue || g.cash !== w.cash || g.orders !== w.orders || g.addons !== w.addons) failures++;
      }
      const days = await getShiftDays(db, period, clock, now);
      for (const d of days) if (JSON.stringify(d) !== JSON.stringify(oracle.shiftDay(orders, d.date))) failures++;
    }
  }
  console.log(failures ? `\n✗ ${failures} diferencias entre Analíticas y la cuenta independiente.` : "\n✓ Analíticas coincide con la cuenta independiente (KPIs, vendedoras y «Por turno»).");
  if (failures) process.exitCode = 1;
}

if (process.argv[1] && path.basename(process.argv[1]) === "seed-sample-sales.ts") {
  try {
    process.loadEnvFile?.();
  } catch {
    // no .env file; rely on the existing environment
  }
  main()
    .catch((err) => {
      console.error((err as Error).message ?? err);
      process.exitCode = 1;
    })
    .finally(() => closeDb());
}
