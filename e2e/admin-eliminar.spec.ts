import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import * as s from "../src/db/schema";
import { db } from "./helpers/db";
import { gotoStore, waitForCard } from "./helpers/store";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";

// "Eliminar" (soft delete) from the admin panel: ask first, then gone from the panel (and the store); refusals in place.
test.use({ storageState: authFile("admin") });

const uid = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

async function category(name: string) {
  const [c] = await db().insert(s.categories).values({ name, slug: `cat-${uid()}`, sort: 900 }).returning();
  return c.id;
}
async function product(categoryId: number, name: string, extra: Partial<typeof s.products.$inferInsert> = {}) {
  const [p] = await db().insert(s.products).values({ categoryId, name, price: 100000, ...extra }).returning();
  return p.id;
}

/** Taps "Eliminar <name>", checks the question, and confirms. */
async function confirmDelete(page: Page, name: string, warning?: string) {
  await page.getByRole("button", { name: `Eliminar ${name}`, exact: true }).locator("visible=true").click();
  const ask = page.getByRole("group", { name: `Confirmar eliminar ${name}` });
  await expect(ask).toContainText(`¿Eliminar ${name}? No se puede deshacer.`);
  if (warning) await expect(ask).toContainText(warning);
  await ask.getByRole("button", { name: "Sí, eliminar" }).click();
}

test("product: Eliminar asks first (Cancelar keeps it); confirmed, it leaves the panel and the store", async ({ page, browser }) => {
  const name = `Borrable ${uid()}`;
  const catName = `Cat ${uid()}`;
  await category(catName);
  // Created from the panel (as the admin does): that refreshes the store's cached menu.
  await page.goto("/admin/menu/productos/nuevo");
  await page.getByLabel("Categoría").selectOption({ label: catName });
  await page.getByLabel("Nombre").fill(name);
  await page.getByLabel("Precio (pesos)").fill("1000");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page).toHaveURL(/\/admin\/menu\?producto=\d+$/);
  const id = (await db().select().from(s.products).where(eq(s.products.name, name)))[0].id;
  const store = await browser.newPage({ storageState: { cookies: [], origins: [] } });
  await gotoStore(store);
  await waitForCard(store, name, true);

  await page.goto("/admin/menu");
  const row = page.locator(`[data-product-id="${id}"]`).locator("visible=true");
  await row.getByRole("button", { name: `Eliminar ${name}` }).click();
  await expect(page.getByRole("group", { name: `Confirmar eliminar ${name}` })).toBeVisible();
  await shot(page, "admin-eliminar-confirmar");
  await page.getByRole("group", { name: `Confirmar eliminar ${name}` }).getByRole("button", { name: "Cancelar" }).click();
  await expect(row).toBeVisible();
  expect((await db().select().from(s.products).where(eq(s.products.id, id)))[0].deletedAt).toBeNull();

  await confirmDelete(page, name);
  await expect(page.locator(`[data-product-id="${id}"]`)).toHaveCount(0);
  expect((await db().select().from(s.products).where(eq(s.products.id, id)))[0].deletedAt).not.toBeNull();
  await waitForCard(store, name, false);
  await store.close();
});

test("a product inside a combo: the refusal shows in place and nothing is deleted", async ({ page }) => {
  const c = await category(`Cat ${uid()}`);
  const name = `Dentro ${uid()}`;
  const inside = await product(c, name);
  const combo = await product(c, `Combo ${uid()}`);
  await db().insert(s.comboItems).values({ comboId: combo, productId: inside, quantity: 2 });
  await page.goto("/admin/menu");
  await confirmDelete(page, name);
  await expect(page.locator(`[data-product-id="${inside}"]`).locator("visible=true").getByRole("alert")).toContainText(
    "dentro del combo",
  );
  expect((await db().select().from(s.products).where(eq(s.products.id, inside)))[0].deletedAt).toBeNull();
});

test("category: the question says how many products go with it", async ({ page }) => {
  const catName = `Cat ${uid()}`;
  const c = await category(catName);
  await product(c, `Uno ${uid()}`);
  await product(c, `Dos ${uid()}`);
  await page.goto("/admin/menu");
  await confirmDelete(page, `la categoría ${catName}`, "También se eliminan sus 2 productos.");
  await expect(page.getByRole("heading", { name: catName, level: 2 })).toHaveCount(0);
  expect((await db().select().from(s.products).where(eq(s.products.categoryId, c))).every((p) => p.deletedAt !== null)).toBe(true);
});

test("stock: an item linked to an active product is refused naming it; once paused, the item is deleted", async ({ page }) => {
  const itemName = `Bebida ${uid()}`;
  const productName = `Gaseosa ${uid()}`;
  const [item] = await db().insert(s.stockItems).values({ name: itemName, kind: "bebida", unit: "u" }).returning();
  const p = await product(await category(`Cat ${uid()}`), productName, { stockItemId: item.id });
  await page.goto(`/admin/stock/articulos/${item.id}`);
  await confirmDelete(page, itemName);
  await expect(page.getByText(`Hay un producto que actualmente está vinculado a este stock: ${productName}`, { exact: true })).toBeVisible();
  await shot(page, "admin-eliminar-stock-vinculado");

  await db().update(s.products).set({ active: false }).where(eq(s.products.id, p));
  await page.reload();
  await confirmDelete(page, itemName);
  await expect(page).toHaveURL(/\/admin\/stock\/articulos$/);
  await expect(page.getByText(itemName)).toHaveCount(0);
  expect((await db().select().from(s.products).where(eq(s.products.id, p)))[0].stockItemId).toBeNull();
});

test("modifier group and cadet: deleted from their pages", async ({ page }) => {
  const groupName = `Grupo ${uid()}`;
  const [g] = await db().insert(s.modifierGroups).values({ name: groupName }).returning();
  await db().insert(s.modifiers).values({ groupId: g.id, name: `Extra ${uid()}`, kind: "add", kitchenLabel: "EXTRA" });
  await page.goto("/admin/modificadores");
  await confirmDelete(page, `el grupo ${groupName}`, "También se elimina su modificador y ningún producto lo va a ofrecer más.");
  await expect(page.getByRole("heading", { name: groupName, level: 2 })).toHaveCount(0);

  const cadetName = `Cadete ${uid()}`;
  await db().insert(s.cadets).values({ name: cadetName });
  await page.goto("/admin/cadetes");
  await confirmDelete(page, cadetName);
  await expect(page.getByText(cadetName)).toHaveCount(0);
});
