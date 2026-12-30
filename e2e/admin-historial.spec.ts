import { expect, test } from "@playwright/test";
import { inArray } from "drizzle-orm";
import * as s from "../src/db/schema";
import { db, findUser } from "./helpers/db";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";

// A past day no other spec writes to: 2025-04-14 (Mon).
const DAY = "2025-04-14";
const URL = `/admin/historial?desde=${DAY}&hasta=${DAY}`;
const created: number[] = [];
let cadetId: number | null = null;

/** Amounts in centavos. */
async function order(o: Partial<typeof s.orders.$inferInsert> & { at: string; total: number }) {
  const { at, ...rest } = o;
  const [row] = await db()
    .insert(s.orders)
    .values({
      businessDate: DAY,
      number: 950 + created.length,
      publicToken: `historial-${Date.now()}-${created.length}`,
      channel: "counter",
      fulfillment: "takeaway",
      status: "entregado",
      paymentMethod: "cash",
      paymentStatus: "paid",
      customerName: "Historial E2E",
      pagerNumber: 1 + created.length,
      subtotal: o.total,
      createdAt: new Date(at),
      ...rest,
    })
    .returning({ id: s.orders.id, number: s.orders.number });
  created.push(row.id);
  return row;
}

test.describe("admin", () => {
  test.use({ storageState: authFile("admin") });

  test.afterEach(async () => {
    if (created.length) await db().delete(s.orders).where(inArray(s.orders.id, created.splice(0)));
    if (cadetId) await db().delete(s.cadets).where(inArray(s.cadets.id, [cadetId]));
    cadetId = null;
  });

  test("Historial lists the day's sales with totals, payment, who attended and each step; filters by shift, channel and search", async ({ page }) => {
    const cajera = await findUser("cajera");
    const [cadet] = await db().insert(s.cadets).values({ name: "Cadete Historial" }).returning({ id: s.cadets.id });
    cadetId = cadet.id;
    const venta = await order({ at: `${DAY}T11:00:00-03:00`, total: 400_000, customerName: "Lucía Mañana", approvedBy: cajera.id });
    const [item] = await db().insert(s.orderItems).values({ orderId: venta.id, nameSnapshot: "Doble cheddar", unitPriceSnapshot: 400_000 }).returning();
    await db().insert(s.orderItemModifiers).values({ orderItemId: item.id, nameSnapshot: "Sin cebolla", kitchenLabel: "S/C", kind: "remove", priceDelta: 0 });
    await db().insert(s.orderEvents).values({ orderId: venta.id, fromStatus: null, toStatus: "en_preparacion", userId: cajera.id, note: "Venta de mostrador", at: new Date(`${DAY}T11:00:00-03:00`) });
    const envio = await order({
      at: `${DAY}T20:00:00-03:00`,
      channel: "web",
      fulfillment: "delivery",
      pagerNumber: null,
      customerName: "Marcos Envío",
      address: "Calle Falsa 123",
      subtotal: 1_000_000,
      deliveryFee: 100_000,
      total: 1_100_000,
      transferAmount: 500_000,
      approvedBy: cajera.id,
      cadetId: cadet.id,
    });
    await order({ at: `${DAY}T21:00:00-03:00`, total: 300_000, status: "cancelado", customerName: "Cancelado E2E" });

    await page.goto(URL);
    await expect(page.getByRole("heading", { name: "Historial", level: 1 })).toBeVisible();
    const totals = page.getByTestId("history-totals");
    await expect(totals).toContainText("2 pedidos");
    await expect(totals).toContainText(/Facturación \$\s?14\.000/);
    await expect(totals).toContainText(/Efectivo \$\s?9\.000/);
    await expect(totals).toContainText(/Transferencia \$\s?5\.000/);
    await expect(totals).toContainText("1 cancelado");

    const rowFor = (n: number) => page.locator(`[data-testid="history-row"][data-number="${n}"]`);
    const e = rowFor(envio.number);
    await expect(e).toContainText("Marcos Envío");
    await expect(e).toContainText("App envío");
    await expect(e).toContainText("Turno tarde");
    await expect(e).toContainText(/Dividido: \$\s?5\.000 transf\. \+ \$\s?6\.000 efectivo/);
    await expect(e).toContainText("Cadete Historial");
    await expect(e.getByTestId("history-split")).toHaveText(/Efectivo \$\s?6\.000 · Transf\. \$\s?5\.000/);
    await expect(rowFor(venta.number).getByTestId("history-split")).toHaveText(/Efectivo \$\s?4\.000 · Transf\. \$\s?0/);

    const v = rowFor(venta.number);
    await v.getByText("Ver detalle").click();
    const detail = v.getByTestId("history-detail");
    await expect(detail).toContainText("Doble cheddar");
    await expect(detail).toContainText("Sin cebolla");
    await expect(detail.getByTestId("history-events")).toContainText(/11:00.*Cajera E2E.*Venta de mostrador/);
    await shot(page, "admin-historial");

    await page.getByLabel("Turno").selectOption("tarde");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/t=tarde/);
    await expect(rowFor(venta.number)).toHaveCount(0);
    await expect(rowFor(envio.number)).toBeVisible();

    await page.goto(`${URL}&canal=venta`);
    await expect(page.getByTestId("history-row")).toHaveCount(2); // the sale and the cancelled one
    await page.goto(`${URL}&q=${encodeURIComponent("lucía")}`);
    await expect(page.getByTestId("history-row")).toHaveCount(1);
    await page.goto(`${URL}&q=nadie-con-este-nombre`);
    await expect(page.getByTestId("history-empty")).toBeVisible();
  });
});

test.describe("encargado", () => {
  test.use({ storageState: authFile("encargado") });

  test("cannot open the Historial", async ({ page }) => {
    await page.goto("/admin/historial");
    await expect(page).not.toHaveURL(/\/admin\/historial/);
  });
});
