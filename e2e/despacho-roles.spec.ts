import { expect, test } from "@playwright/test";
import { openDelivery, orderById, orderCard, placeCajaOrder } from "./helpers/caja";
import {
  assignInDb,
  cleanBoard,
  counterOrder,
  dcard,
  ensureCadet,
  lane,
  openDespacho,
  openLlamadores,
  openPedidos,
  placeApproved,
  placeReady,
  routeOrder,
  tag,
  runCleanups,
} from "./helpers/despacho";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";

test.beforeEach(cleanBoard);
test.afterAll(cleanBoard);
test.afterEach(runCleanups);

test.describe("cajera", () => {
  test.use({ storageState: authFile("cajera") });

  test("Mostrador shows app orders (delivery only while in preparation, no Listo, no dispatch); Llamadores has the counter sales and controls their flow", async ({ page }) => {
    const cadet = await ensureCadet(`Ruta ${tag()}`);
    const delivery = await placeReady({ paymentMethod: "cash" });
    const prepDelivery = await placeApproved({ paymentMethod: "cash" });
    const onRoute = await placeReady({ paymentMethod: "cash" });
    await assignInDb([onRoute.id], cadet.id);
    const pos = await counterOrder();
    await openPedidos(page);

    await expect(page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Mostrador" })).toHaveAttribute("aria-current", "page");
    await expect(dcard(page, pos.number)).toHaveCount(0); // counter sales live in Llamadores
    // A delivery order is on the Mostrador board only while it is in preparation, tagged Delivery (she may mark it Listo:
    // she runs the delivery too); once ready it moves to Gestión Delivery, with cadets, cash and the route.
    await expect(dcard(page, delivery.number)).toHaveCount(0);
    await expect(dcard(page, prepDelivery.number)).toBeVisible();
    await expect(dcard(page, prepDelivery.number)).toContainText("Delivery");
    await expect(dcard(page, prepDelivery.number).getByTestId("mark-ready")).toBeVisible();
    await expect(dcard(page, prepDelivery.number).getByTestId("select-order")).toHaveCount(0);
    await expect(dcard(page, prepDelivery.number).getByRole("button", { name: "Agregar productos" })).toBeVisible();
    await expect(dcard(page, prepDelivery.number).getByTestId("cancel-order")).toBeVisible();
    await expect(page.locator(`[data-testid="route-order"][data-order-number="${onRoute.number}"]`)).toHaveCount(0);
    await expect(page.getByTestId("lane-ready-delivery")).toHaveCount(0);
    await expect(page.getByTestId("lane-enroute")).toHaveCount(0);
    await expect(page.getByTestId("cash-pending")).toHaveCount(0);
    await expect(page.getByTestId("select-order")).toHaveCount(0);
    await expect(page.getByTestId("select-all")).toHaveCount(0);
    await expect(page.getByTestId("assign-bar")).toHaveCount(0);
    await expect(page.getByTestId("render-link")).toHaveCount(0);
    await shot(page, "mostrador-pedidos-cajera");

    // Llamadores: the counter sale, with no app order; its flow works end to end.
    await openLlamadores(page);
    await expect(page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Llamadores" })).toHaveAttribute("aria-current", "page");
    await expect(dcard(page, prepDelivery.number)).toHaveCount(0);
    // The customer's name is on the card in every lane, next to the pager.
    // The board shows the first name, as for web pickups (what staff call out).
    const first = pos.customerName.split(" ")[0];
    await expect(dcard(page, pos.number).getByTestId("where-line")).toHaveText(first);
    await dcard(page, pos.number).getByTestId("mark-ready").click();
    await expect(dcard(page, pos.number).getByTestId("pager-number")).toContainText(String(pos.pager));
    await expect(dcard(page, pos.number).getByTestId("pager-name")).toHaveText(first);
    await dcard(page, pos.number).getByTestId("call-pickup").click();
    await expect(dcard(page, pos.number).getByTestId("pager-name")).toHaveText(first);
    await dcard(page, pos.number).getByTestId("deliver").click();
    await expect(dcard(page, pos.number)).toHaveCount(0);
    expect((await orderById(pos.orderId)).status).toBe("entregado");
  });

  test("Gestión Delivery from her Mostrador station: assigns a cadet, delivers, and opens the cadet's Rendición", async ({ page }) => {
    const cadet = await ensureCadet(`Ruta ${tag()}`);
    const a = await placeReady({ paymentMethod: "transfer" });
    const nav = page.getByRole("navigation", { name: "Secciones" });
    await openDelivery(page, "ready");
    await expect(nav.getByRole("link", { name: "Gestión Delivery" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Venta" })).toBeVisible();
    await expect(page.getByTestId("station-name")).toContainText("Mostrador");

    await dcard(page, a.number).getByTestId("select-order").check();
    const bar = page.getByTestId("assign-bar");
    await bar.getByTestId("cadet-select").selectOption(String(cadet.id));
    await bar.getByRole("button", { name: `Asignar a ${cadet.name}` }).click();
    await page.getByTestId("tab-enroute").click();
    await expect(routeOrder(page, a.number)).toBeVisible();
    expect(await orderById(a.id)).toMatchObject({ status: "en_camino", cadetId: cadet.id });

    await routeOrder(page, a.number).getByTestId("deliver").click();
    await expect(routeOrder(page, a.number)).toHaveCount(0);
    expect((await orderById(a.id)).status).toBe("entregado");

    // She approves the app orders, so on Gestión Delivery a new one is still announced (Mostrador badge + tab title).
    const pending = await placeCajaOrder({ fulfillment: "takeaway", paymentMethod: "cash", single: true });
    await expect(nav.locator('a[href="/mostrador/pedidos"]').getByTestId("nav-badge")).toHaveAttribute("data-count", "1");
    await expect(page).toHaveTitle(/^\(1\) /);
    expect((await orderById(pending.id)).status).toBe("pendiente_aprobacion");

    await nav.getByRole("link", { name: "Rendición" }).click();
    await expect(page).toHaveURL(/\/delivery\/rendicion$/);
    await expect(page.getByTestId("rendicion-list")).toBeVisible();
  });
});

test.describe("encargada", () => {
  test.use({ storageState: authFile("encargada") });

  test("the delivery manager's UI has no Aprobar / Editar / Agregar productos / Reimprimir", async ({ page }) => {
    const prep = await placeApproved({ fulfillment: "delivery", paymentMethod: "cash" });
    const pending = await placeCajaOrder({ fulfillment: "delivery", paymentMethod: "cash", single: true });
    await openDelivery(page);
    await expect(dcard(page, prep.number)).toBeVisible();
    await expect(page.getByTestId("approve")).toHaveCount(0);
    await expect(page.getByTestId("tab-pending")).toHaveCount(0);
    await expect(orderCard(page, pending.number)).toHaveCount(0);
    await expect(dcard(page, prep.number).getByTestId("mark-ready")).toBeVisible();
    await expect(dcard(page, prep.number).getByRole("button", { name: "Agregar productos" })).toHaveCount(0);
    await expect(dcard(page, prep.number).getByRole("button", { name: /Editar pedido/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Reimprimir/ })).toHaveCount(0);
  });

  test("Gestión Delivery: checkboxes and the assign bar on Listos, Rendir on En camino; no counter orders", async ({ page }) => {
    const cadet = await ensureCadet(`Ruta ${tag()}`);
    const a = await placeReady({ paymentMethod: "cash" });
    const b = await placeReady({ paymentMethod: "cash" });
    await assignInDb([b.id], cadet.id);
    const pos = await counterOrder();
    await openDelivery(page, "ready");
    await expect(page.getByTestId("select-order")).toHaveCount(1);
    await dcard(page, a.number).getByTestId("select-order").check();
    await expect(page.getByTestId("assign-bar")).toBeVisible();
    await page.getByTestId("tab-enroute").click();
    await expect(page.getByTestId("render-link")).toBeVisible();
    await expect(dcard(page, pos.number)).toHaveCount(0);
    await expect(lane(page, "pickup")).toHaveCount(0);
    await page.getByTestId("render-link").click();
    await expect(page).toHaveURL(new RegExp(`/delivery/rendicion\\?cadet=${cadet.id}$`));
    // Whatever Task 8.5 renders there, the link must not 404.
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByText("could not be found")).toHaveCount(0);
  });
});

test.describe("admin", () => {
  test.use({ storageState: authFile("admin") });

  test("the general board /despacho shows checkboxes, the assign bar and Rendir", async ({ page }) => {
    const cadet = await ensureCadet(`Ruta ${tag()}`);
    const a = await placeReady({ paymentMethod: "cash" });
    const b = await placeReady({ paymentMethod: "cash" });
    await assignInDb([b.id], cadet.id);
    await openDespacho(page);
    await expect(page.getByTestId("select-order")).toHaveCount(1);
    await dcard(page, a.number).getByTestId("select-order").check();
    await expect(page.getByTestId("assign-bar")).toBeVisible();
    await expect(page.getByTestId("render-link")).toBeVisible();
    await page.getByTestId("render-link").click();
    await expect(page).toHaveURL(new RegExp(`/delivery/rendicion\\?cadet=${cadet.id}$`));
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByText("could not be found")).toHaveCount(0);
  });
});

test.describe("anonymous", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("is sent to /login", async ({ page }) => {
    await page.goto("/despacho");
    await expect(page).toHaveURL(/\/login/);
  });
});
