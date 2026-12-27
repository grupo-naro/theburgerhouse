import { expect, test } from "@playwright/test";
import { openDelivery, openRetiro, orderById, printJobsOf } from "./helpers/caja";
import { findUser } from "./helpers/db";
import { cleanBoard, counterOrder, dcard, placeApproved, readyInDb, runCleanups } from "./helpers/despacho";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";

test.beforeEach(cleanBoard);
test.afterAll(cleanBoard);
test.afterEach(runCleanups);

test.describe("cajera", () => {
  test.use({ storageState: authFile("cajera") });

  test("Llegó el cliente: an app takeaway order gets a pager (a taken one is refused) and records who attended", async ({ page }) => {
    const sale = await counterOrder(); // a Venta sale holding a pager
    const o = await placeApproved({ fulfillment: "takeaway", paymentMethod: "cash" });
    await openRetiro(page);
    const card = dcard(page, o.number);
    await expect(card.getByTestId("attended-by")).toHaveCount(0);
    await card.getByTestId("pickup-pager").click();
    const dialog = page.getByTestId("pickup-pager-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("pickup-pager-input")).not.toHaveValue(String(sale.pager)); // suggests a free one

    await dialog.getByTestId("pickup-pager-input").fill(String(sale.pager));
    await dialog.getByTestId("pickup-pager-confirm").click();
    await expect(dialog.getByTestId("pickup-pager-error")).toHaveText(`El llamador ${sale.pager} ya está en uso por el pedido #${sale.number}`);

    const free = sale.pager === 999 ? 998 : sale.pager + 1;
    await dialog.getByTestId("pickup-pager-input").fill(String(free));
    await dialog.getByTestId("pickup-pager-confirm").click();
    await expect(dialog).toHaveCount(0);
    await expect(card.getByTestId("pager-chip")).toHaveText(`LLAMADOR ${free}`);
    await expect(card.getByTestId("attended-by")).toHaveText("Atendió: Cajera E2E");
    const cajera = await findUser("cajera");
    expect(await orderById(o.id)).toMatchObject({ pagerNumber: free, attendedBy: cajera.id });

    // Ready: the big call sign is the pager now, with who attended; the button corrects the number.
    await readyInDb(o.id);
    await page.reload();
    const ready = dcard(page, o.number);
    await expect(ready.getByTestId("pager-number")).toContainText(String(free));
    await expect(ready.getByTestId("attended-by")).toHaveText("Atendió: Cajera E2E");
    await expect(ready.getByTestId("pickup-pager")).toHaveText("Cambiar llamador");
    await shot(page, "llamador-retiro-app");
  });

  test("Reimprimir on the preparing card, for takeaway and delivery orders", async ({ page }) => {
    const takeaway = await placeApproved({ fulfillment: "takeaway", paymentMethod: "cash" });
    const delivery = await placeApproved({ fulfillment: "delivery", paymentMethod: "cash" });

    await openRetiro(page);
    const before = (await printJobsOf(takeaway.id)).length;
    await dcard(page, takeaway.number).getByRole("button", { name: `Reimprimir pedido #${takeaway.number}` }).click();
    await page.getByRole("group", { name: "Qué reimprimir" }).getByRole("button", { name: "Ticket cliente" }).click();
    await expect(dcard(page, takeaway.number).getByText("Enviado a imprimir (ticket cliente)")).toBeVisible();
    await expect.poll(async () => (await printJobsOf(takeaway.id)).length).toBe(before + 1);
    expect((await printJobsOf(takeaway.id)).at(-1)!.type).toBe("customer");

    await openDelivery(page, "preparing");
    const dBefore = (await printJobsOf(delivery.id)).length;
    await dcard(page, delivery.number).getByRole("button", { name: `Reimprimir pedido #${delivery.number}` }).click();
    await page.getByRole("group", { name: "Qué reimprimir" }).getByRole("button", { name: "Ticket delivery" }).click();
    await expect.poll(async () => (await printJobsOf(delivery.id)).length).toBe(dBefore + 1);
    expect((await printJobsOf(delivery.id)).at(-1)!.type).toBe("delivery");
  });
});

test.describe("encargada (delivery)", () => {
  test.use({ storageState: authFile("encargada") });

  test("the Delivery PC does not print: no Reimprimir on the preparing card", async ({ page }) => {
    const delivery = await placeApproved({ fulfillment: "delivery", paymentMethod: "cash" });
    await openDelivery(page, "preparing");
    await expect(dcard(page, delivery.number)).toBeVisible();
    await expect(dcard(page, delivery.number).getByTestId("preparing-reprint")).toHaveCount(0);
  });
});

test.describe("cajera · retiros de la app en Listos", () => {
  test.use({ storageState: authFile("cajera") });

  test("an accepted app takeaway order waits in Listos · Mostrador / Retiro, tagged En cocina, and stays there once ready", async ({ page }) => {
    const takeaway = await placeApproved({ fulfillment: "takeaway", paymentMethod: "cash" });
    const delivery = await placeApproved({ fulfillment: "delivery", paymentMethod: "cash" });
    await openRetiro(page);

    const counterLane = page.getByTestId("lane-ready-counter");
    const preparingLane = page.getByTestId("lane-preparing");
    const card = dcard(counterLane, takeaway.number);
    await expect(card.getByTestId("in-kitchen-chip")).toHaveText("En cocina");
    await expect(card.getByTestId("pickup-pager")).toHaveText("Asignar llamador");
    await expect(dcard(preparingLane, takeaway.number)).toHaveCount(0);
    await expect(dcard(preparingLane, delivery.number)).toBeVisible();
    expect((await orderById(takeaway.id)).status).toBe("en_preparacion"); // presentation only

    await card.getByTestId("mark-ready").click();
    const ready = dcard(counterLane, takeaway.number);
    await expect(ready.getByTestId("call-pickup")).toBeVisible();
    await expect(ready.getByTestId("in-kitchen-chip")).toHaveCount(0);
    await expect.poll(async () => (await orderById(takeaway.id)).status).toBe("listo_despacho");
    await shot(page, "retiro-app-en-listos");
  });
});
