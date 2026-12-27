import { expect, test, type Page } from "@playwright/test";
import { orderById, parkPendingOrders, placeCajaOrder } from "./helpers/caja";
import { db } from "./helpers/db";
import { assignInDb, cleanBoard, dcard, ensureCadet, placeApproved, readyInDb, routeOrder, runCleanups, tag } from "./helpers/despacho";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";
import * as s from "../src/db/schema";
import { eq } from "drizzle-orm";

test.beforeEach(async () => {
  await cleanBoard();
  await parkPendingOrders();
});
test.afterAll(cleanBoard);
test.afterEach(runCleanups);

const pendingCard = (page: Page, n: number) => page.locator(`[data-testid="order-card"][data-order-number="${n}"]`);
const closedRow = (page: Page, n: number) => page.getByTestId("closed-today").locator(`[data-testid="recent-row"][data-order-number="${n}"]`);

/** The menu offers it (checked on the workspace), then a fresh load (a client navigation keeps the previous screen mounted, hidden). */
async function openTablero(page: Page, from: string): Promise<void> {
  await page.goto(from);
  await expect(page.getByRole("link", { name: "Tablero general" }).first()).toHaveAttribute("href", "/despacho");
  await page.goto("/despacho");
  await expect(page).toHaveURL(/\/despacho$/);
  await expect(page.getByTestId("dispatch-board")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "En vivo" })).toBeVisible();
}

test.describe("cajera", () => {
  test.use({ storageState: authFile("cajera") });

  test("the Tablero general has every order and a search that filters it in place (number or name), delivered ones included", async ({ page }) => {
    const pending = await placeCajaOrder({ fulfillment: "delivery" });
    const cooking = await placeApproved({ fulfillment: "delivery" });
    const route = await placeApproved({ fulfillment: "delivery" });
    await readyInDb(route.id);
    const cadet = await ensureCadet(`Busca ${tag()}`);
    await assignInDb([route.id], cadet.id);
    const done = await placeApproved({ fulfillment: "takeaway" });
    await db().update(s.orders).set({ status: "entregado" }).where(eq(s.orders.id, done.id));

    await openTablero(page, "/mostrador/pedidos");
    await expect(pendingCard(page, pending.number)).toBeVisible();
    await expect(pendingCard(page, pending.number).getByTestId("approve")).toBeVisible();
    await expect(dcard(page, cooking.number)).toBeVisible();
    await expect(routeOrder(page, route.number)).toBeVisible();
    await expect(page.getByTestId("closed-today")).toHaveCount(0); // delivered ones only while searching

    const search = page.getByTestId("board-search");
    await search.fill(`#${route.number}`);
    await expect(routeOrder(page, route.number)).toBeVisible();
    await expect(dcard(page, cooking.number)).toHaveCount(0);
    await expect(pendingCard(page, pending.number)).toHaveCount(0);

    await search.fill(cooking.name.toUpperCase());
    await expect(dcard(page, cooking.number)).toBeVisible();
    await expect(routeOrder(page, route.number)).toHaveCount(0);

    await search.fill(String(done.number));
    await expect(closedRow(page, done.number)).toBeVisible();
    await expect(page.getByTestId("closed-today")).toContainText("Entregados y cancelados de hoy");

    await search.fill("zzz-nadie");
    await expect(page.getByTestId("board-search-empty")).toHaveText("No hay pedidos con «zzz-nadie».");

    await page.getByTestId("board-search-clear").click();
    await expect(search).toHaveValue("");
    await expect(dcard(page, cooking.number)).toBeVisible();
    await expect(pendingCard(page, pending.number)).toBeVisible();

    await search.fill(String(pending.number));
    await search.press("Escape");
    await expect(search).toHaveValue("");
    await shot(page, "tablero-general-buscador");
    expect((await orderById(cooking.id)).status).toBe("en_preparacion");
  });
});

test.describe("encargada de delivery", () => {
  test.use({ storageState: authFile("encargada") });

  test("opens the Tablero general from her menu and sees the orders awaiting approval without approve buttons", async ({ page }) => {
    const pending = await placeCajaOrder({ fulfillment: "delivery" });
    await openTablero(page, "/delivery");
    const card = pendingCard(page, pending.number);
    await expect(card).toBeVisible();
    await expect(card.getByTestId("approve-readonly")).toHaveText("La aprueba la cajera");
    await expect(card.getByTestId("approve")).toHaveCount(0);
    await expect(card.getByTestId("reject")).toHaveCount(0);
  });
});
