import { expect, test } from "@playwright/test";
import { inArray } from "drizzle-orm";
import * as s from "../src/db/schema";
import { db, findUser } from "./helpers/db";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";

// A past range no other spec writes to: 2025-03-10 (Mon) and 2025-03-11 (Tue).
const URL = "/admin/analiticas?p=custom&desde=2025-03-10&hasta=2025-03-11";
const created: number[] = [];

/** `total` in centavos. */
async function sale(o: { date: string; at: string; total: number; method?: "cash" | "transfer"; seller: number }) {
  const [row] = await db()
    .insert(s.orders)
    .values({
      businessDate: o.date,
      number: 900 + created.length,
      publicToken: `turnos-${Date.now()}-${created.length}`,
      channel: "counter",
      fulfillment: "takeaway",
      status: "entregado",
      paymentMethod: o.method ?? "cash",
      paymentStatus: "paid",
      customerName: "Turnos E2E",
      pagerNumber: 1 + created.length, // closed orders: never an active pager
      subtotal: o.total,
      total: o.total,
      approvedBy: o.seller,
      createdAt: new Date(o.at),
    })
    .returning({ id: s.orders.id });
  created.push(row.id);
}

test.describe("admin", () => {
  test.use({ storageState: authFile("admin") });

  test.afterEach(async () => {
    if (created.length) await db().delete(s.orders).where(inArray(s.orders.id, created.splice(0)));
    await db().update(s.sessions).set({ analyticsUnlockedUntil: null }); // never leave the shared session unlocked
  });

  test("Analíticas by shift: «Por turno» per day with «No trabajó», sellers with cash and transfer, and the Turno tarde filter", async ({ page }) => {
    const cajera = await findUser("cajera");
    await sale({ date: "2025-03-10", at: "2025-03-10T11:00:00-03:00", total: 400_000, seller: cajera.id }); // mañana
    await sale({ date: "2025-03-11", at: "2025-03-11T19:00:00-03:00", total: 1_000_000, seller: cajera.id }); // tarde
    await sale({ date: "2025-03-11", at: "2025-03-12T00:30:00-03:00", total: 500_000, method: "transfer", seller: cajera.id }); // tarde, after midnight
    await db().update(s.sessions).set({ analyticsUnlockedUntil: new Date(Date.now() + 10 * 60_000) });

    await page.goto(URL);
    const block = page.getByTestId("shift-days");
    const day = (d: string) => block.locator(`[data-testid="shift-day"][data-date="${d}"]`);
    await expect(day("2025-03-11").getByTestId("shift-manana")).toHaveText("No trabajó");
    await expect(day("2025-03-11").getByTestId("shift-tarde")).toContainText("15.000");
    await expect(day("2025-03-11").getByTestId("shift-tarde")).toContainText(/Efectivo \$\s?10\.000 · Transf\. \$\s?5\.000/);
    await expect(day("2025-03-10").getByTestId("shift-manana")).toContainText("4.000");
    await expect(day("2025-03-10").getByTestId("shift-tarde")).toHaveText("No trabajó");

    await expect(page.getByTestId("kpi-revenue-split")).toHaveText(/Efectivo \$\s?14\.000 · Transf\. \$\s?5\.000/);
    const seller = page.getByRole("row").filter({ hasText: "Cajera E2E" });
    await expect(seller.getByTestId("seller-cash")).toContainText("14.000");
    await expect(seller.getByTestId("seller-transfer")).toContainText("5.000");
    await shot(page, "analiticas-turnos");

    await page.getByTestId("shift-filter").getByRole("link", { name: /Turno tarde/ }).click();
    await expect(page).toHaveURL(/t=tarde/);
    await expect(page.getByTestId("kpis")).toContainText("15.000");
    await expect(seller.getByTestId("seller-cash")).toContainText("10.000");

    await page.goto("/admin/ajustes");
    await expect(page.getByLabel("Cambio de turno")).toHaveValue(/^\d\d:\d\d$/);
  });
});
