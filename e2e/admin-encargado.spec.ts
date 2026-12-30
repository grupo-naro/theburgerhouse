import { expect, test, type Page } from "@playwright/test";
import { currentSettings, findCadet, findProduct, findUser, setAcceptingOrders, settingValue } from "./helpers/db";
import { placeReady } from "./helpers/despacho";
import { authFile } from "./helpers/users";

const uid = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const MANAGER_SECTIONS = ["Menú", "Modificadores", "Cadetes", "Stock", "Usuarios", "Ajustes"];
const ADMIN_ONLY_SECTIONS = ["Estaciones", "Promoción", "Nosotros", "Analíticas", "Historial"];
const ADMIN_ONLY_URLS = ["/admin/estaciones", "/admin/promocion", "/admin/nosotros"];

async function expectSections(nav: ReturnType<Page["getByRole"]>, visible: string[], hidden: string[]): Promise<void> {
  for (const label of visible) await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
  for (const label of hidden) await expect(nav.getByRole("link", { name: label, exact: true })).toHaveCount(0);
}

test.describe("encargado", () => {
  test.use({ storageState: authFile("encargado") });

  test("sees Menú, Modificadores, Cadetes, Stock, Usuarios and Ajustes in the sidebar, not the admin-only ones", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/admin/menu");
    await expect(page.getByRole("heading", { name: "Menú", level: 1 })).toBeVisible();
    await expectSections(page.getByRole("navigation", { name: "Administración" }), MANAGER_SECTIONS, ADMIN_ONLY_SECTIONS);
  });

  test("the admin-only zones are refused by direct URL", async ({ page }) => {
    for (const url of ADMIN_ONLY_URLS) {
      await page.goto(url);
      await expect(page, url).not.toHaveURL(/\/admin\/(estaciones|promocion|nosotros)/);
      await expect(page.getByRole("heading", { name: /^(Estaciones|Promoción|Nosotros)$/, level: 1 })).toHaveCount(0);
    }
  });

  test("can pause a product and edit a cadet", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const product = "Ranchita simple";
    // Leave the seeded product active whatever happened before (other specs depend on it).
    const ensureActive = async () => {
      await page.goto("/admin/menu");
      const row = page.getByRole("row").filter({ hasText: product });
      await expect(row).toBeVisible();
      if (await row.getByText("Inactivo").isVisible()) await page.getByRole("button", { name: `Activar ${product}` }).click();
      await expect(page.getByRole("row").filter({ hasText: product }).getByText("Activo", { exact: true })).toBeVisible();
    };
    await ensureActive();
    try {
      await page.getByRole("button", { name: `Desactivar ${product}` }).click();
      await expect(page.getByRole("row").filter({ hasText: product }).getByText("Inactivo")).toBeVisible();
      expect((await findProduct(product)).active).toBe(false);
    } finally {
      await ensureActive();
    }

    const name = `Cadete enc ${uid()}`;
    await page.goto("/admin/cadetes/nuevo");
    await page.getByLabel("Nombre").fill(name);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page).toHaveURL(/\/admin\/cadetes$/);
    await page.getByRole("row").filter({ hasText: name }).getByRole("link", { name: "Editar" }).click();
    await expect(page.getByRole("heading", { name: "Editar cadete", level: 1 })).toBeVisible();
    await page.getByLabel("Teléfono").fill("11 4444-5555");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page).toHaveURL(/\/admin\/cadetes$/);
    expect((await findCadet(name)).phone).toBe("11 4444-5555");
  });

  test("Ajustes shows only the open/closed switch, the estimate card and the on-the-way message, and they work", async ({ page }) => {
    const before = await currentSettings();
    try {
      await page.goto("/admin/ajustes");
      await expect(page.getByRole("heading", { name: "Ajustes", level: 1 })).toBeVisible();
      // Nothing of the admin's form: store data, bank, hours, closed message, PIN.
      for (const label of ["Nombre del local", "Alias", "CBU / CVU", "Horarios", "Mensaje cuando los pedidos están pausados"]) {
        await expect(page.getByLabel(label, { exact: true })).toHaveCount(0);
      }
      await expect(page.getByRole("button", { name: "Guardar ajustes" })).toHaveCount(0);

      await page.getByRole("button", { name: "Pausar pedidos" }).click();
      await expect(page.getByText("Pedidos pausados", { exact: true })).toBeVisible();
      expect(await settingValue("accepting_orders")).toBe(false);
      await page.getByRole("button", { name: "Reanudar pedidos" }).click();
      await expect(page.getByText("Recibiendo pedidos", { exact: true })).toBeVisible();
      expect(await settingValue("accepting_orders")).toBe(true);

      await page.getByLabel("Retiro: desde").fill("21");
      await page.getByLabel("Retiro: hasta").fill("31");
      await page.getByRole("button", { name: "Guardar tiempo estimado" }).click();
      await expect(page.getByText("Tiempo estimado guardado")).toBeVisible();
      const after = await currentSettings();
      expect([after.estimateTakeawayLow, after.estimateTakeawayHigh]).toEqual([21, 31]);
      expect(after.bankCbu).toBe(before.bankCbu);
    } finally {
      await setAcceptingOrders(true);
      await page.goto("/admin/ajustes");
      await page.getByLabel("Retiro: desde").fill(String(before.estimateTakeawayLow));
      await page.getByLabel("Retiro: hasta").fill(String(before.estimateTakeawayHigh));
      await page.getByRole("button", { name: "Guardar tiempo estimado" }).click();
      await expect(page.getByText("Tiempo estimado guardado")).toBeVisible();
    }
  });

  test("edits the «Avisar que salió» message in Ajustes and the delivery board's WhatsApp link carries it", async ({ page, context }) => {
    const DEFAULT = "TU PEDIDO ESTÁ EN CAMINO🛵\nPor favor esperar atentx al delivery, te lo agradecemos, que lo disfrutes y no olvides etiquetarnos en instagram*🍔🍟\nTheburgerhouse_828📲";
    const mine = `Sale ya ${uid()} 🛵\nGracias por elegirnos`;
    await context.route("https://wa.me/**", (r) => r.fulfill({ body: "ok" }));
    try {
      await page.goto("/admin/ajustes");
      const box = page.getByLabel("Mensaje", { exact: true });
      await expect(box).toHaveValue(DEFAULT);
      await box.fill(mine);
      await page.getByRole("button", { name: "Guardar mensaje" }).click();
      await expect(page.getByText("Mensaje guardado")).toBeVisible();
      expect(await settingValue("on_the_way_message")).toBe(mine);

      const o = await placeReady({ fulfillment: "delivery", paymentMethod: "cash" });
      await page.goto("/delivery?tab=ready");
      const notify = page.locator(`[data-testid="dispatch-card"][data-order-number="${o.number}"]`).getByTestId("notify-customer");
      await expect(notify).toHaveAttribute("href", `https://wa.me/${o.whatsappDigits}?text=${encodeURIComponent(mine)}`);
    } finally {
      // Blank = back to the factory text (other specs expect it).
      await page.goto("/admin/ajustes");
      await page.getByLabel("Mensaje", { exact: true }).fill("");
      await page.getByRole("button", { name: "Guardar mensaje" }).click();
      await expect(page.getByText("Mensaje guardado")).toBeVisible();
    }
  });

  test("Usuarios lists only floor staff; creates a cajera; an admin is not reachable", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/admin/usuarios");
    const table = page.getByRole("table", { name: "Usuarios" });
    await expect(table.getByRole("cell", { name: "cajera", exact: true })).toBeVisible();
    await expect(table.getByRole("cell", { name: "admin", exact: true })).toHaveCount(0);
    await expect(table.getByRole("cell", { name: "encargado", exact: true })).toHaveCount(0);

    await page.getByRole("link", { name: "Nuevo usuario" }).click();
    await expect(page.getByRole("heading", { name: "Nuevo usuario", level: 1 })).toBeVisible();
    await expect(page.getByLabel("Rol").locator("option")).toHaveCount(3);
    const options = await page.getByLabel("Rol").locator("option").allTextContents();
    expect(options).toEqual(["Cajera", "Encargada de delivery", "Cocina"]);
    const username = `caja${uid()}`;
    await page.getByLabel("Nombre").fill("Cajera nueva");
    await page.getByLabel("Usuario", { exact: true }).fill(username);
    await page.getByLabel("Contraseña").fill("clave-segura-1");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page).toHaveURL(/\/admin\/usuarios$/);
    expect((await findUser(username))?.role).toBe("cajera");

    const admin = await findUser("admin");
    // Same answer as a missing id (the page streams, so the not-found screen comes with a 200).
    await page.goto(`/admin/usuarios/${admin.id}`);
    await expect(page.getByRole("heading", { name: "No encontramos esa página" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Editar usuario", level: 1 })).toHaveCount(0);
  });

  test("the pages of modificadores load for the encargado", async ({ page }) => {
    await page.goto("/admin/modificadores");
    await expect(page.getByRole("heading", { name: "Modificadores", level: 1 })).toBeVisible();
  });

  test("@mobile the drawer lists the same sections plus the way back and logout", async ({ page }) => {
    await page.goto("/admin/menu");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    const drawer = page.getByRole("dialog", { name: "Menú de administración" });
    await expectSections(drawer.getByRole("navigation", { name: "Secciones de administración" }), MANAGER_SECTIONS, ADMIN_ONLY_SECTIONS);
    await expect(drawer.getByRole("link", { name: "Volver a operación" })).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
  });
});

test.describe("admin", () => {
  test.use({ storageState: authFile("admin") });

  test("still sees every section", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/admin/menu");
    await expectSections(page.getByRole("navigation", { name: "Administración" }), [...MANAGER_SECTIONS, ...ADMIN_ONLY_SECTIONS], []);
  });

  test("@mobile the drawer lists every section", async ({ page }) => {
    await page.goto("/admin/menu");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    const drawer = page.getByRole("dialog", { name: "Menú de administración" });
    await expectSections(drawer.getByRole("navigation", { name: "Secciones de administración" }), [...MANAGER_SECTIONS, ...ADMIN_ONLY_SECTIONS], []);
  });
});
