import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import * as s from "../src/db/schema";
import { markDelivered } from "../src/lib/orders/dispatch";
import { db, findUser } from "./helpers/db";
import { assignInDb, placeReady } from "./helpers/despacho";
import { deliveredFor, ensureCadet, openDetail, retireCadets, tag } from "./helpers/rendicion";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";

test.use({ storageState: authFile("encargada") });

const cadets: number[] = [];
test.afterAll(() => retireCadets(cadets));

const orderRow = async (id: number) => (await db().select().from(s.orders).where(eq(s.orders.id, id)))[0];

test("Viajes del día: cash and transfer orders with customer and address; another day is empty; the receipt names the customer", async ({ page }) => {
  const cadet = await ensureCadet(`Viajes ${tag()}`);
  cadets.push(cadet.id);

  // A cash delivery settled automatically on delivery (the real flow) + a transfer one + one still en camino.
  const cash = await placeReady({ fulfillment: "delivery", paymentMethod: "cash" });
  await assignInDb([cash.id], cadet.id);
  const encargada = await findUser("encargada");
  const r = await markDelivered(db(), { sector: null, orderId: cash.id, userId: encargada.id });
  expect(r.ok).toBe(true);
  const transfer = await deliveredFor(cadet.id, { paymentMethod: "transfer" });
  const route = await deliveredFor(cadet.id, { delivered: false });
  const cashRow = await orderRow(cash.id);

  await openDetail(page, cadet.id);
  const trips = page.getByTestId("trips");
  await expect(trips.getByRole("heading")).toHaveText("Viajes de hoy");
  await expect(trips.getByTestId("trip")).toHaveCount(3);
  await expect(trips.getByTestId("trips-summary")).toContainText("3 viajes (1 en camino)");

  const cashTrip = trips.locator(`[data-testid="trip"][data-order-number="${cash.number}"]`);
  await expect(cashTrip.getByTestId("trip-customer")).toHaveText(cashRow.customerName!);
  await expect(cashTrip.getByTestId("trip-address")).toContainText(cashRow.address!);
  await expect(cashTrip.getByTestId("trip-status")).toContainText("Entregado");
  await expect(cashTrip.getByTestId("trip-payment")).toContainText("Efectivo");
  await expect(trips.locator(`[data-testid="trip"][data-order-number="${transfer.number}"]`).getByTestId("trip-payment")).toHaveText("Transferencia");
  await expect(trips.locator(`[data-testid="trip"][data-order-number="${route.number}"]`).getByTestId("trip-status")).toHaveText("En camino");
  await expect(trips.getByTestId("trips-next")).toHaveCount(0);
  await shot(page, "rendicion-viajes");
  // The owner checks it on her phone: no sideways scroll there.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await shot(page, "rendicion-viajes-telefono");
  await page.setViewportSize({ width: 1280, height: 800 });

  // The automatic settlement's receipt lists the customer and the address.
  const [link] = await db().select().from(s.settlementOrders).where(eq(s.settlementOrders.orderId, cash.id));
  await page.locator(`[data-testid="history-row"][data-settlement-id="${link.settlementId}"]`).getByTestId("view-receipt").click();
  const line = page.getByTestId("receipt-modal").getByTestId("receipt-order-line");
  await expect(line).toContainText(`#${cash.number}`);
  await expect(line).toContainText(cashRow.customerName!);
  await expect(line).toContainText(cashRow.address!);
  await page.keyboard.press("Escape");

  // The previous day has none of today's trips; from there «Día siguiente» comes back to today.
  await trips.getByTestId("trips-prev").click();
  await expect(page).toHaveURL(/dia=\d{4}-\d{2}-\d{2}/);
  await expect(page.getByTestId("trips-empty")).toBeVisible();
  await page.getByTestId("trips-next").click();
  await expect(page.getByTestId("trips").getByTestId("trip")).toHaveCount(3);

  // A future or garbage day falls back to today.
  await page.goto(`/delivery/rendicion?cadet=${cadet.id}&dia=2999-01-01`);
  await expect(page.getByTestId("trips").getByTestId("trip")).toHaveCount(3);
});
