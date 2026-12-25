import { expect, test } from "@playwright/test";
import { and, desc, eq, inArray } from "drizzle-orm";
import * as s from "../src/db/schema";
import { formatARS } from "../src/domain/money";
import { orderById, toStore } from "./helpers/caja";
import { db } from "./helpers/db";
import {
  assignInDb,
  cadetGroup,
  cleanBoard,
  counterOrder,
  dcard,
  ensureCadet,
  lane,
  openDespacho,
  pickupInDb,
  placeApproved,
  placeReady,
  routeOrder,
  tag,
  runCleanups,
} from "./helpers/despacho";
import { shot, shotViewport } from "./helpers/shots";
import { authFile } from "./helpers/users";

// The full board (every lane, counters) is the admin general view /despacho; the sector workspaces reuse its components
// and are covered by sector-workspaces.spec.ts and delivery-workspace.spec.ts.
test.use({ storageState: authFile("admin") });
test.beforeEach(cleanBoard);
test.afterAll(cleanBoard);
test.afterEach(runCleanups);

const eventsTo = async (orderId: number, to: (typeof s.orderEvents.$inferSelect)["toStatus"]) =>
  db().select().from(s.orderEvents).where(and(eq(s.orderEvents.orderId, orderId), eq(s.orderEvents.toStatus, to)));

test("delivery flow without reloading: prepare, ready, select three, assign to a cadet", async ({ page }) => {
  const cadet = await ensureCadet(`Nahuel ${tag()}`);
  await openDespacho(page);
  await shot(page, "despacho-empty");
  await expect(page.getByTestId("lane-preparing-empty")).toBeVisible();

  const a = await placeApproved({ paymentMethod: "cash" });
  const b = await placeApproved({ paymentMethod: "cash" });
  const c = await placeApproved({ paymentMethod: "transfer" });
  for (const o of [a, b, c]) await expect(lane(page, "preparing").locator(`[data-order-number="${o.number}"]`)).toBeVisible();
  await expect(page.getByTestId("counter-preparing-n")).toHaveText("3");

  for (const o of [a, b, c]) {
    await dcard(page, o.number).getByTestId("mark-ready").click();
    await expect(lane(page, "ready-delivery").locator(`[data-order-number="${o.number}"]`)).toBeVisible();
  }
  await expect(page).toHaveTitle("(3) Despacho");
  await expect(page.getByTestId("assign-bar")).toHaveCount(0);
  await expect(dcard(page, c.number).getByTestId("payment-chip")).toHaveText("Transferencia pagada");
  await expect(dcard(page, a.number).getByTestId("payment-chip")).toHaveText("Efectivo pendiente");

  await page.getByTestId("select-all").click();
  const bar = page.getByTestId("assign-bar");
  await expect(bar.getByTestId("assign-summary")).toContainText("3 pedidos");
  await expect(bar.getByTestId("assign-cash")).toContainText(`Efectivo a cobrar ${formatARS(a.total + b.total)}`);
  await expect(bar.getByTestId("assign-button")).toBeDisabled();
  await expect(bar.getByTestId("assign-hint")).toBeVisible();
  await expect(bar.getByTestId("assign-hint")).toHaveText("Elegí un cadete");
  await expect(bar.getByTestId("assign-button")).toHaveAttribute("aria-describedby", "assign-reason");
  await shotViewport(page, "despacho-selected-bar");

  await bar.getByTestId("cadet-select").selectOption(String(cadet.id));
  const assign = bar.getByRole("button", { name: `Asignar a ${cadet.name}` });
  await expect(assign).toBeEnabled();
  await assign.click();

  await expect(page.getByTestId("toast")).toContainText(`3 pedidos en camino con ${cadet.name} · Efectivo a rendir ${formatARS(toStore(a) + toStore(b))}`);
  await expect(page.getByTestId("assign-bar")).toHaveCount(0);
  const group = cadetGroup(page, cadet.id);
  await expect(group.getByTestId("route-count")).toHaveText("3 pedidos");
  // the envío is arranged outside the system: what the cadet collects for the store is what comes back to it
  await expect(group.getByTestId("cash-pending")).toHaveText(formatARS(toStore(a) + toStore(b)));
  await expect(group.getByTestId("cash-collect")).toHaveCount(0);
  await expect(page.getByTestId("lane-ready-delivery-empty")).toBeVisible();
  await expect(page).toHaveTitle("Despacho");
  await shot(page, "despacho-en-camino");

  for (const o of [a, b, c]) {
    const row = await orderById(o.id);
    expect(row.status).toBe("en_camino");
    expect(row.cadetId).toBe(cadet.id);
    expect(await eventsTo(o.id, "en_camino")).toHaveLength(1);
  }
});

test("en camino actions: deliver (cash is settled by the same click), fail with a reason, re-assign", async ({ page }) => {
  const c1 = await ensureCadet(`Uno ${tag()}`);
  const c2 = await ensureCadet(`Dos ${tag()}`);
  const a = await placeReady({ paymentMethod: "cash" });
  const b = await placeReady({ paymentMethod: "cash" });
  const c = await placeReady({ paymentMethod: "transfer" });
  const d = await placeReady({ paymentMethod: "cash" });
  await assignInDb([a.id, b.id, c.id, d.id], c1.id);
  await openDespacho(page);
  const group = cadetGroup(page, c1.id);
  await expect(group.getByTestId("cash-pending")).toHaveText(formatARS(toStore(a) + toStore(b) + toStore(d))); // the envíos stay with the cadet
  await expect(group.getByText("El efectivo se rinde solo al marcar Entregado.")).toBeVisible();
  await expect(group.getByTestId("render-link")).toHaveAttribute("href", `/delivery/rendicion?cadet=${c1.id}`);

  // Transfer order: one click, no dialog.
  await routeOrder(page, c.number).getByTestId("deliver").click();
  await expect(routeOrder(page, c.number)).toHaveCount(0);
  expect((await orderById(c.id)).status).toBe("entregado");
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // Cash delivered by the cadet: settled automatically in the same click.
  await routeOrder(page, b.number).getByTestId("deliver").click();
  await expect(routeOrder(page, b.number)).toHaveCount(0);
  const delivered = await orderById(b.id);
  expect(delivered.status).toBe("entregado");
  expect(delivered.paymentStatus).toBe("paid");
  await expect(group.getByTestId("cash-pending")).toHaveText(formatARS(toStore(a) + toStore(d)));

  // Could not deliver: quick reason, back to ready, cadet cleared.
  await routeOrder(page, a.number).getByTestId("return-order").click();
  const dialog = page.getByTestId("return-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId("return-confirm")).toBeDisabled();
  await shotViewport(page, "despacho-return-dialog");
  await dialog.getByRole("button", { name: "No atendió" }).click();
  await dialog.getByTestId("return-confirm").click();
  await expect(lane(page, "ready-delivery").locator(`[data-order-number="${a.number}"]`)).toBeVisible();
  const back = await orderById(a.id);
  expect(back.status).toBe("listo_despacho");
  expect(back.cadetId).toBeNull();
  const notes = (await db().select().from(s.orderEvents).where(eq(s.orderEvents.orderId, a.id))).map((e) => e.note);
  expect(notes).toContain("No atendió");
  await expect(group.getByTestId("cash-pending")).toHaveText(formatARS(toStore(d)));

  // Re-assign it to the other cadet from the board.
  await dcard(page, a.number).getByTestId("select-order").check();
  await page.getByTestId("cadet-select").selectOption(String(c2.id));
  await page.getByTestId("assign-button").click();
  await expect(cadetGroup(page, c2.id).getByTestId("cash-pending")).toHaveText(formatARS(toStore(a)));
  expect((await orderById(a.id)).cadetId).toBe(c2.id);
  expect((await orderById(d.id)).paymentStatus).toBe("pending");
});

test("counter pickup and takeaway cash collection", async ({ page }) => {
  const pos = await counterOrder();
  const web = await placeReady({ fulfillment: "takeaway", paymentMethod: "cash" });
  await openDespacho(page);

  // POS order: Listo -> Llamar / Para retirar (huge pager) -> Entregado in one click (already paid).
  await dcard(page, pos.number).getByTestId("mark-ready").click();
  const ready = lane(page, "ready-counter").locator(`[data-order-number="${pos.number}"]`);
  await expect(ready.getByTestId("pager-number")).toContainText(String(pos.pager));
  await ready.getByTestId("call-pickup").click();
  const picked = lane(page, "pickup").locator(`[data-order-number="${pos.number}"]`);
  await expect(picked).toBeVisible();
  const pagerBox = await picked.getByTestId("pager-number").locator("p").nth(1).boundingBox();
  expect(pagerBox!.height).toBeGreaterThanOrEqual(60);
  await picked.getByTestId("deliver").click();
  await expect(picked).toHaveCount(0);
  expect((await orderById(pos.orderId)).status).toBe("entregado");

  // Web takeaway paid in cash: the collect dialog gates the delivery.
  const card = dcard(page, web.number);
  await expect(card.getByTestId("pickup-name")).toBeVisible();
  await card.getByTestId("call-pickup").click();
  const pickedWeb = lane(page, "pickup").locator(`[data-order-number="${web.number}"]`);
  await pickedWeb.getByTestId("deliver").click();
  const dialog = page.getByTestId("collect-dialog");
  await expect(dialog).toContainText(`Cobrá ${formatARS(web.total)} antes de entregar`);
  const confirm = dialog.getByTestId("collect-confirm");
  await expect(confirm).toBeDisabled();
  await shotViewport(page, "despacho-collect-dialog");
  await dialog.getByRole("checkbox", { name: /Cobré/ }).check();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(pickedWeb).toHaveCount(0);
  const done = await orderById(web.id);
  expect(done.status).toBe("entregado");
  expect(done.paymentStatus).toBe("paid");
});

test("Escape closes the dialog and gives the focus back to the button that opened it", async ({ page }) => {
  const web = await placeReady({ fulfillment: "takeaway", paymentMethod: "cash" });
  await pickupInDb(web.id);
  await openDespacho(page);
  const deliver = dcard(page, web.number).getByTestId("deliver");
  await deliver.click();
  await expect(page.getByTestId("collect-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("collect-dialog")).toHaveCount(0);
  await expect(deliver).toBeFocused();
  expect((await orderById(web.id)).status).toBe("para_retirar");
});

test("Space toggles the selection of a focused delivery card", async ({ page }) => {
  const o = await placeReady({ paymentMethod: "cash" });
  await openDespacho(page);
  const box = dcard(page, o.number).getByTestId("select-order");
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await page.keyboard.press("Space");
  await expect(box).not.toBeChecked();
});

test("Avisar que salió: WhatsApp to the customer from Listos · Delivery and En camino", async ({ page, context }) => {
  const cadet = await ensureCadet(`Aviso ${tag()}`);
  const o = await placeReady({ fulfillment: "delivery", paymentMethod: "cash" });
  // The factory message (nobody changed it in Ajustes): the store's text, line breaks included.
  const text = "TU PEDIDO ESTÁ EN CAMINO🛵\nPor favor esperar atentx al delivery, te lo agradecemos, que lo disfrutes y no olvides etiquetarnos en instagram*🍔🍟\nTheburgerhouse_828📲";
  const href = `https://wa.me/${o.whatsappDigits}?text=${encodeURIComponent(text)}`;
  // the link opens a new tab: keep it from hitting the network
  await context.route("https://wa.me/**", (r) => r.fulfill({ body: "ok" }));
  await openDespacho(page);

  const card = dcard(page, o.number);
  const notify = card.getByTestId("notify-customer");
  await expect(notify).toHaveAttribute("href", href);
  await expect(notify).toHaveAccessibleName(`Avisar al cliente que salió el pedido #${o.number}`);
  await expect(notify).toHaveText("Avisar que salió");
  // the ready card is a selectable label: tapping the link must not select it
  const popup = page.waitForEvent("popup");
  await notify.click();
  await (await popup).close();
  await expect(page.getByTestId("assign-bar")).toHaveCount(0);
  await shot(page, "despacho-avisar-listo");

  await assignInDb([o.id], cadet.id);
  const onRoute = routeOrder(page, o.number).getByTestId("notify-customer");
  await expect(onRoute).toHaveAttribute("href", href);
  await expect(onRoute).toHaveText("Avisar que salió");
  await shot(page, "despacho-avisar-en-camino");
});

test("delivery cards show the customer's name in En preparación, Listos and En camino", async ({ page }) => {
  const cadet = await ensureCadet(`Nombre ${tag()}`);
  const o = await placeApproved({ fulfillment: "delivery", paymentMethod: "cash" });
  await openDespacho(page);

  await expect(lane(page, "preparing").locator(`[data-order-number="${o.number}"]`).getByTestId("customer-name")).toHaveText(o.name);
  await dcard(page, o.number).getByTestId("mark-ready").click();
  await expect(lane(page, "ready-delivery").locator(`[data-order-number="${o.number}"]`).getByTestId("customer-name")).toHaveText(o.name);
  await assignInDb([o.id], cadet.id);
  await expect(routeOrder(page, o.number).getByTestId("customer-name")).toHaveText(o.name);
  await shot(page, "despacho-nombre-en-camino");
});

test("correcting an assignment: a whole tanda changes cadet, one order goes back to Listos, another changes cadet", async ({ page }) => {
  const pedro = await ensureCadet(`Pedro ${tag()}`);
  const juan = await ensureCadet(`Juan ${tag()}`);
  const a = await placeReady({ fulfillment: "delivery", paymentMethod: "cash" });
  const b = await placeReady({ fulfillment: "delivery", paymentMethod: "cash" });
  await db().update(s.orders).set({ tanda: 3 }).where(inArray(s.orders.id, [a.id, b.id]));
  await assignInDb([a.id, b.id], pedro.id);
  await openDespacho(page);

  // The whole tanda 3 passes from Pedro to Juan, cash included.
  const tanda = cadetGroup(page, pedro.id).locator('[data-testid="route-tanda"][data-tanda="3"]');
  await expect(tanda.getByTestId("route-order")).toHaveCount(2);
  await tanda.getByRole("button", { name: "Cambiar cadete de la tanda 3" }).click();
  const dialog = page.getByTestId("change-cadet-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("radio", { name: pedro.name })).toHaveCount(0); // the one who already has it is not offered
  await dialog.getByRole("radio", { name: juan.name }).check();
  await shot(page, "despacho-cambiar-cadete");
  await dialog.getByRole("button", { name: `Pasar a ${juan.name}` }).click();
  await expect(cadetGroup(page, pedro.id)).toHaveCount(0);
  await expect(cadetGroup(page, juan.id).getByTestId("route-order")).toHaveCount(2);
  await expect(cadetGroup(page, juan.id).getByTestId("cash-pending")).toHaveText(formatARS(toStore(a) + toStore(b)));

  // One order goes back to Listos (not a failed delivery): no reason asked.
  await routeOrder(page, a.number).getByRole("button", { name: `Volver a Listos el pedido #${a.number}` }).click();
  const undo = page.getByTestId("undo-dialog");
  await expect(undo).toContainText("Queda sin cadete");
  await undo.getByRole("button", { name: "Volver a Listos" }).click();
  await expect(lane(page, "ready-delivery").locator(`[data-order-number="${a.number}"]`)).toBeVisible();
  await expect(routeOrder(page, a.number)).toHaveCount(0);
  const [event] = await db().select().from(s.orderEvents).where(eq(s.orderEvents.orderId, a.id)).orderBy(desc(s.orderEvents.id)).limit(1);
  expect(event).toMatchObject({ fromStatus: "en_camino", toStatus: "listo_despacho", note: "Volvió a Listos (corrección de asignación)" });

  // A single order changes cadet: back to Pedro.
  await routeOrder(page, b.number).getByRole("button", { name: `Cambiar cadete del pedido #${b.number}` }).click();
  await page.getByTestId("change-cadet-dialog").getByRole("radio", { name: pedro.name }).check();
  await page.getByTestId("change-cadet-dialog").getByRole("button", { name: `Pasar a ${pedro.name}` }).click();
  await expect(cadetGroup(page, pedro.id).getByTestId("route-order")).toHaveCount(1);
  await expect(cadetGroup(page, juan.id)).toHaveCount(0);
});
