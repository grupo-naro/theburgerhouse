import { expect, test, type Page } from "@playwright/test";
import { formatARS } from "../src/domain/money";
import { openDelivery, openRetiro, orderById, placeCajaOrder, printJobsOf } from "./helpers/caja";
import { cleanBoard, dcard, pickupInDb, placeApproved, readyInDb, runCleanups } from "./helpers/despacho";
import { authFile } from "./helpers/users";

test.beforeEach(cleanBoard);
test.afterAll(cleanBoard);
test.afterEach(runCleanups);

/** About half the total, in whole pesos (the cashier types pesos). */
const half = (total: number) => Math.floor(total / 200) * 100;

/** Opens «Cambiar pago» on a card, picks Dividido with the transfer, ticks the verification and saves. */
async function splitFrom(page: Page, card: ReturnType<Page["locator"]>, total: number) {
  await card.getByTestId("change-payment").click();
  const dialog = page.getByTestId("change-payment-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByTestId("change-pay-split").click();
  const save = dialog.getByTestId("change-pay-confirm");
  await expect(save).toBeDisabled();
  // A transfer covering the whole total is not a split.
  await dialog.getByTestId("change-pay-amount").fill(String(total / 100));
  await expect(dialog.getByTestId("change-pay-cash-part")).toHaveText("La transferencia tiene que ser menor que el total");
  await dialog.getByTestId("change-pay-amount").fill(String(half(total) / 100));
  await expect(dialog.getByTestId("change-pay-cash-part")).toHaveText(`En efectivo: ${formatARS(total - half(total))}`);
  await expect(save).toBeDisabled(); // the transfer tick is mandatory
  await dialog.getByTestId("change-pay-verified").check();
  await save.click();
  await expect(dialog).toHaveCount(0);
}

test.describe("cajera", () => {
  test.use({ storageState: authFile("cajera") });

  test("before approval: a transfer delivery order becomes split; approved without a transfer tick; the delivery ticket says what to collect", async ({ page }) => {
    const o = await placeCajaOrder({ paymentMethod: "transfer" });
    await openRetiro(page); // the cajera approves web orders from Mostrador
    const TRANSFER = half(o.total);
    const card = page.locator(`[data-testid="order-card"]`).filter({ hasText: `#${o.number}` }).first();
    await splitFrom(page, card, o.total);
    await expect(card.getByTestId("payment-chip")).toHaveText(`Transferencia ${formatARS(TRANSFER)} + efectivo ${formatARS(o.total - TRANSFER)}`);
    expect(await orderById(o.id)).toMatchObject({ paymentMethod: "cash", paymentStatus: "pending", transferAmount: TRANSFER });

    // The split is a cash order now: approval asks for no transfer tick.
    await card.getByTestId("approve").click();
    await expect.poll(async () => (await orderById(o.id)).status).toBe("en_preparacion");
    const delivery = (await printJobsOf(o.id)).filter((j) => j.type === "delivery").at(-1)!;
    const doc = JSON.stringify(delivery.payload);
    expect(doc).toContain(`Pagó por transferencia: ${formatARS(TRANSFER)}`);
    expect(doc).toContain(`Efectivo: cobrar ${formatARS(o.total - TRANSFER)}`);
  });

  test("web takeaway waiting at the counter: split, then Entregado charges only the cash part", async ({ page }) => {
    const o = await placeApproved({ fulfillment: "takeaway", paymentMethod: "cash" });
    const TRANSFER = half(o.total);
    await readyInDb(o.id);
    await pickupInDb(o.id);
    await openRetiro(page);
    const card = dcard(page, o.number);
    await splitFrom(page, card, o.total);
    await expect(card.getByTestId("payment-chip")).toContainText(`Transferencia ${formatARS(TRANSFER)} + efectivo`);
    await card.getByTestId("deliver").click();
    await expect(page.getByTestId("collect-dialog")).toContainText(`Cobrá ${formatARS(o.total - TRANSFER)} antes de entregar`);
  });
});

test.describe("encargada (delivery)", () => {
  test.use({ storageState: authFile("encargada") });

  test("after approval: split from the Delivery station; the delivery ticket is re-printed as updated; the customer sees it", async ({ page, browser }) => {
    const o = await placeApproved({ paymentMethod: "transfer" });
    const TRANSFER = half(o.total);
    const before = (await printJobsOf(o.id)).filter((j) => j.type === "delivery").length;
    await openDelivery(page, "preparing");
    await splitFrom(page, dcard(page, o.number), o.total);
    // The preparing card shows no payment (it is the kitchen's view): the order row carries it.
    await expect.poll(async () => (await orderById(o.id)).transferAmount).toBe(TRANSFER);
    expect(await orderById(o.id)).toMatchObject({ paymentMethod: "cash", paymentStatus: "pending" });
    const jobs = (await printJobsOf(o.id)).filter((j) => j.type === "delivery");
    expect(jobs).toHaveLength(before + 1);
    const doc = JSON.stringify(jobs.at(-1)!.payload);
    expect(doc).toContain("TICKET ACTUALIZADO");
    expect(doc).toContain(`Efectivo: cobrar ${formatARS(o.total - TRANSFER)}`);

    const customer = await browser.newPage();
    await customer.goto(`/pedido/${o.token}`);
    await expect(customer.getByTestId("payment-split")).toContainText(`Ya transferiste ${formatARS(TRANSFER)}`);
    await expect(customer.getByTestId("payment-split")).toContainText(formatARS(o.total - TRANSFER));
    await customer.close();
  });
});
