import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import { DEFAULT_CLOSED_MESSAGE, DEFAULT_ON_THE_WAY_MESSAGE, DEFAULT_SETTINGS, getAcceptingOrders, getClosedMessage, getOnTheWayMessage, getSettings } from "./index";
import { saveEstimates, saveOnTheWayMessage, saveSettings, setAcceptingOrders } from "./admin";

const db = () => testDb();
const input = (over: Record<string, unknown> = {}) => ({
  storeName: "Burger Local",
  storeAddress: "Av. Siempreviva 742",
  storePhone: "+54 11 5555-1234",
  whatsapp: "5491155551234",
  bankAlias: "burger.828",
  bankCbu: "0123456789012345678901",
  acceptingOrders: true,
  openingHoursText: "Lun a Dom 20 a 00",
  businessDayCutoff: "06:00",
  shiftChange: "16:00",
  estimateTakeawayLow: 55,
  estimateTakeawayHigh: 65,
  estimateDeliveryLow: 55,
  estimateDeliveryHigh: 65,
  closedMessage: "Hoy no abrimos. ¡Te esperamos mañana!",
  instagram: "@theburgerhouse_828",
  ...over,
});

beforeEach(resetDb);
afterAll(closeDb);

describe("getSettings", () => {
  it("returns the defaults on an empty table", async () => {
    expect(await getSettings(db())).toEqual(DEFAULT_SETTINGS);
    expect(await getAcceptingOrders(db())).toBe(true);
    expect(await getClosedMessage(db())).toBe(DEFAULT_CLOSED_MESSAGE);
  });
  it("tolerates garbage jsonb in the table", async () => {
    await db()
      .insert(s.settings)
      .values([
        { key: "delivery_fee", value: "oops" },
        { key: "accepting_orders", value: 7 },
        { key: "store_name", value: { x: 1 } },
        { key: "bank_alias", value: "ok.alias" },
      ]);
    expect(await getSettings(db())).toEqual({ ...DEFAULT_SETTINGS, bankAlias: "ok.alias" });
    expect(await getAcceptingOrders(db())).toBe(true);
  });
});

describe("saveSettings", () => {
  it("round-trips every field and stores the fee in cents", async () => {
    expect(await saveSettings(db(), input())).toEqual({ ok: true, data: null });
    expect(await getSettings(db())).toEqual({
      storeName: "Burger Local",
      storeAddress: "Av. Siempreviva 742",
      storePhone: "+54 11 5555-1234",
      whatsapp: "5491155551234",
      bankAlias: "burger.828",
      bankCbu: "0123456789012345678901",
      deliveryFee: 0, // not a form field anymore (the envío is typed by the cashier, by zone)
      acceptingOrders: true,
      openingHoursText: "Lun a Dom 20 a 00",
      businessDayCutoff: "06:00",
      shiftChange: "16:00",
      estimateTakeawayLow: 55,
      estimateTakeawayHigh: 65,
      estimateDeliveryLow: 55,
      estimateDeliveryHigh: 65,
      closedMessage: "Hoy no abrimos. ¡Te esperamos mañana!",
      instagram: "theburgerhouse_828",
      onTheWayMessage: DEFAULT_ON_THE_WAY_MESSAGE, // its own card, not part of the general save
    });
    expect(await db().select().from(s.settings).where(eq(s.settings.key, "delivery_fee"))).toHaveLength(0);
  });
  it("the closed message is read back uncached; saving it blank brings back the default", async () => {
    await saveSettings(db(), input());
    expect(await getClosedMessage(db())).toBe("Hoy no abrimos. ¡Te esperamos mañana!");
    await saveSettings(db(), input({ closedMessage: "   " }));
    expect(await getClosedMessage(db())).toBe(DEFAULT_CLOSED_MESSAGE);
    expect((await getSettings(db())).closedMessage).toBe(DEFAULT_CLOSED_MESSAGE);
  });
  it("leaves an old stored delivery_fee untouched (ignored, kept for a rollback)", async () => {
    await db().insert(s.settings).values({ key: "delivery_fee", value: 150000 });
    await saveSettings(db(), input({ deliveryFeePesos: 9 }));
    const [fee] = await db().select().from(s.settings).where(eq(s.settings.key, "delivery_fee"));
    expect(fee.value).toBe(150000);
  });
  it("overwrites on a second save (upsert, one row per key)", async () => {
    await saveSettings(db(), input());
    await saveSettings(db(), input({ acceptingOrders: false, bankAlias: "" }));
    const got = await getSettings(db());
    expect(got).toMatchObject({ acceptingOrders: false, bankAlias: "" });
    expect(await db().select().from(s.settings)).toHaveLength(16);
  });
  it("rejects an invalid CBU / alias with field errors and writes nothing", async () => {
    const r = await saveSettings(db(), input({ bankCbu: "123", bankAlias: "no valido" }));
    expect(r).toMatchObject({
      ok: false,
      fieldErrors: { bankCbu: expect.any(String), bankAlias: expect.any(String) },
    });
    expect(await db().select().from(s.settings)).toHaveLength(0);
  });
  it("rejects out-of-range minutes with field errors", async () => {
    expect(await saveSettings(db(), input({ estimateTakeawayLow: 4, estimateDeliveryHigh: 241 }))).toMatchObject({
      ok: false,
      fieldErrors: { estimateTakeawayLow: expect.any(String), estimateDeliveryHigh: expect.any(String) },
    });
  });
});

describe("setAcceptingOrders", () => {
  it("flips only that key and is read back immediately", async () => {
    await saveSettings(db(), input());
    expect((await setAcceptingOrders(db(), false)).ok).toBe(true);
    expect(await getAcceptingOrders(db())).toBe(false);
    expect(await getSettings(db())).toMatchObject({ acceptingOrders: false, storeName: "Burger Local" });
    expect((await setAcceptingOrders(db(), true)).ok).toBe(true);
    expect(await getAcceptingOrders(db())).toBe(true);
  });
  it("works on an empty table", async () => {
    expect((await setAcceptingOrders(db(), false)).ok).toBe(true);
    expect(await getAcceptingOrders(db())).toBe(false);
    expect(await getSettings(db())).toEqual({ ...DEFAULT_SETTINGS, acceptingOrders: false });
  });
  it("rejects non-booleans", async () => {
    expect((await setAcceptingOrders(db(), "yes" as unknown as boolean)).ok).toBe(false);
  });
});

describe("numeric-looking strings", () => {
  it("a 22-digit CBU and a numeric WhatsApp come back as exact strings", async () => {
    await saveSettings(db(), input({ bankCbu: "0000003100012345678901", whatsapp: "5491155551234" }));
    expect(await getSettings(db())).toMatchObject({ bankCbu: "0000003100012345678901", whatsapp: "5491155551234" });
  });
});

describe("getBusinessDayCutoff", () => {
  it("defaults to 06:00, reads the saved value and ignores garbage", async () => {
    const { getBusinessDayCutoff } = await import("./index");
    expect(await getBusinessDayCutoff(db())).toBe("06:00");
    await saveSettings(db(), input({ businessDayCutoff: "04:30" }));
    expect(await getBusinessDayCutoff(db())).toBe("04:30");
    await db().update(s.settings).set({ value: "banana" }).where(eq(s.settings.key, "business_day_cutoff"));
    expect(await getBusinessDayCutoff(db())).toBe("06:00");
  });
});

describe("saveEstimates (the encargado's card)", () => {
  const est = { estimateTakeawayLow: 30, estimateTakeawayHigh: 40, estimateDeliveryLow: 50, estimateDeliveryHigh: 70 };
  it("writes only the four estimate keys and leaves every other setting as it was", async () => {
    expect(await saveSettings(db(), input())).toEqual({ ok: true, data: null });
    const before = await getSettings(db());
    expect(await saveEstimates(db(), est)).toEqual({ ok: true, data: null });
    expect(await getSettings(db())).toEqual({ ...before, ...est });
  });
  it("ignores any other field sent along", async () => {
    expect(await saveSettings(db(), input())).toEqual({ ok: true, data: null });
    expect(await saveEstimates(db(), { ...est, bankCbu: "9999999999999999999999", acceptingOrders: false })).toMatchObject({ ok: true });
    const after = await getSettings(db());
    expect(after.bankCbu).toBe("0123456789012345678901");
    expect(after.acceptingOrders).toBe(true);
  });
  it("applies the same rules as Ajustes (range, «hasta» greater than «desde») and writes nothing on error", async () => {
    expect(await saveEstimates(db(), { ...est, estimateTakeawayLow: 2 })).toMatchObject({ ok: false, fieldErrors: { estimateTakeawayLow: expect.any(String) } });
    expect(await saveEstimates(db(), { ...est, estimateDeliveryHigh: 50 })).toMatchObject({ ok: false, fieldErrors: { estimateDeliveryHigh: expect.any(String) } });
    expect(await getSettings(db())).toEqual(DEFAULT_SETTINGS);
  });
});

describe("saveOnTheWayMessage (admin and encargado card)", () => {
  it("the factory text until someone saves one", async () => {
    expect(await getOnTheWayMessage(db())).toBe(DEFAULT_ON_THE_WAY_MESSAGE);
  });
  it("writes only that key (line breaks kept, ends trimmed) and leaves every other setting as it was", async () => {
    expect(await saveSettings(db(), input())).toEqual({ ok: true, data: null });
    const before = await getSettings(db());
    expect(await saveOnTheWayMessage(db(), { onTheWayMessage: "  Sale ya 🛵\nGracias  ", bankCbu: "9999999999999999999999" })).toEqual({ ok: true, data: null });
    expect(await getOnTheWayMessage(db())).toBe("Sale ya 🛵\nGracias");
    expect(await getSettings(db())).toEqual({ ...before, onTheWayMessage: "Sale ya 🛵\nGracias" });
  });
  it("a browser textarea's \\r\\n line breaks are stored as \\n", async () => {
    expect(await saveOnTheWayMessage(db(), { onTheWayMessage: "Sale ya\r\nGracias\rChau" })).toMatchObject({ ok: true });
    expect(await getOnTheWayMessage(db())).toBe("Sale ya\nGracias\nChau");
  });
  it("saving it blank brings the factory text back", async () => {
    await saveOnTheWayMessage(db(), { onTheWayMessage: "Otro" });
    expect(await saveOnTheWayMessage(db(), { onTheWayMessage: "   " })).toMatchObject({ ok: true });
    expect(await getOnTheWayMessage(db())).toBe(DEFAULT_ON_THE_WAY_MESSAGE);
  });
  it("more than 500 characters is a field error and nothing is written", async () => {
    expect(await saveOnTheWayMessage(db(), { onTheWayMessage: "x".repeat(501) })).toMatchObject({ ok: false, fieldErrors: { onTheWayMessage: expect.any(String) } });
    expect(await saveOnTheWayMessage(db(), {})).toMatchObject({ ok: false });
    expect(await testDb().select().from(s.settings).where(eq(s.settings.key, "on_the_way_message"))).toHaveLength(0);
  });
  it("the general Ajustes save does not touch it", async () => {
    await saveOnTheWayMessage(db(), { onTheWayMessage: "Mío" });
    expect(await saveSettings(db(), input())).toMatchObject({ ok: true });
    expect(await getOnTheWayMessage(db())).toBe("Mío");
  });
});
