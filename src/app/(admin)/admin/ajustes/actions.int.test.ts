import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", async () => (await import("@/test-support/next-mocks")).nextNavigationMock);
vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/settings/cache", () => ({ SETTINGS_CACHE_TAG: "settings", invalidateSettings: vi.fn() }));
vi.mock("@/lib/settings/admin", async (importOriginal) => {
  const m = await importOriginal<typeof import("@/lib/settings/admin")>();
  return { ...m, saveSettings: vi.fn(m.saveSettings), saveEstimates: vi.fn(m.saveEstimates), saveOnTheWayMessage: vi.fn(m.saveOnTheWayMessage), setAcceptingOrders: vi.fn(m.setAcceptingOrders) };
});

import { eq } from "drizzle-orm";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import { requireRole } from "@/lib/auth/require-role";
import { assertRole, AuthError, type AuthSession } from "@/lib/auth/roles";
import { getAcceptingOrders, getSettings } from "@/lib/settings";
import * as core from "@/lib/settings/admin";
import { invalidateSettings } from "@/lib/settings/cache";
import { form, redirectOf } from "@/test-support/next-mocks";
import { hasAnalyticsPin } from "@/lib/analytics/pin";
import { resetPinRateLimit } from "@/lib/analytics/pin-rate-limit";
import { hashPassword } from "@/lib/auth/password";
import { saveEstimatesAction, saveOnTheWayMessageAction, saveSettingsAction, setAnalyticsPinAction, toggleAcceptingOrdersAction } from "./actions";

const session = (role: "admin" | "cajera"): AuthSession => ({
  user: { id: 1, name: "U", username: "u", role },
  stationId: null,
  stationKind: null,
  sessionId: "x",
});
const asAdmin = () => vi.mocked(requireRole).mockResolvedValue(session("admin"));
const asCajera = () => vi.mocked(requireRole).mockRejectedValue(new AuthError("FORBIDDEN"));
const anonymous = () => vi.mocked(requireRole).mockRejectedValue(new AuthError("UNAUTHENTICATED"));
const prev = {};

const valid = (over: Record<string, string> = {}) =>
  form({
    storeName: "Burger Local",
    storeAddress: "Calle 1",
    storePhone: "11 5555-1234",
    whatsapp: "5491155551234",
    bankAlias: "burger.828",
    bankCbu: "0123456789012345678901",
    acceptingOrders: "on",
    openingHoursText: "Lun a Dom",
    businessDayCutoff: "06:00",
    shiftChange: "17:00",
    estimateTakeawayLow: "55",
    estimateTakeawayHigh: "65",
    estimateDeliveryLow: "55",
    estimateDeliveryHigh: "65",
    ...over,
  });

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
});
afterAll(closeDb);

const asEncargado = () =>
  vi.mocked(requireRole).mockImplementation(async (...roles) =>
    assertRole({ user: { id: 2, name: "E", username: "e", role: "encargado" }, stationId: null, stationKind: null, sessionId: "x" }, roles),
  );
const estimates = (over: Record<string, string> = {}) =>
  form({ estimateTakeawayLow: "30", estimateTakeawayHigh: "40", estimateDeliveryLow: "50", estimateDeliveryHigh: "70", ...over });

describe("authorization", () => {
  const managerCalls: [string, () => Promise<unknown>, () => unknown][] = [
    [
      "toggleAcceptingOrdersAction",
      () => toggleAcceptingOrdersAction(prev, form({ value: "false" })),
      () => core.setAcceptingOrders,
    ],
    ["saveEstimatesAction", () => saveEstimatesAction(prev, estimates()), () => core.saveEstimates],
    ["saveOnTheWayMessageAction", () => saveOnTheWayMessageAction(prev, form({ onTheWayMessage: "Sale ya" })), () => core.saveOnTheWayMessage],
  ];
  const calls: [string, () => Promise<unknown>, () => unknown][] = [
    ["saveSettingsAction", () => saveSettingsAction(prev, valid()), () => core.saveSettings],
    ...managerCalls,
  ];
  it.each(calls)("%s: cajera gets an error and the core is never called", async (_n, run, spy) => {
    asCajera();
    expect(((await run()) as { error?: string }).error).toBeTruthy();
    expect(spy()).not.toHaveBeenCalled();
    expect(invalidateSettings).not.toHaveBeenCalled();
    expect(await testDb().select().from(s.settings)).toHaveLength(0);
  });
  it("saveSettingsAction: encargado is refused by the real role check and nothing is stored", async () => {
    // The role list passed to requireRole decides: the full form is admin only.
    asEncargado();
    expect((await saveSettingsAction(prev, valid())).error).toBeTruthy();
    expect(core.saveSettings).not.toHaveBeenCalled();
    expect(await testDb().select().from(s.settings)).toHaveLength(0);
  });
  it.each(managerCalls)("%s: the encargado passes the real role check", async (_n, run, spy) => {
    asEncargado();
    expect(((await run()) as { error?: string }).error).toBeUndefined();
    expect(spy()).toHaveBeenCalledTimes(1);
    expect(invalidateSettings).toHaveBeenCalledTimes(1);
  });
  it.each(calls)("%s: anonymous is sent to /login", async (_n, run, spy) => {
    anonymous();
    expect(await redirectOf(run())).toBe("/login");
    expect(spy()).not.toHaveBeenCalled();
    expect(invalidateSettings).not.toHaveBeenCalled();
  });
});

describe("saveSettingsAction", () => {
  it("saves, invalidates once and reports success; the envío is not a setting anymore", async () => {
    asAdmin();
    expect(await saveSettingsAction(prev, valid())).toEqual({ message: "Ajustes guardados" });
    expect(invalidateSettings).toHaveBeenCalledTimes(1);
    expect(await getSettings(testDb())).toMatchObject({
      bankAlias: "burger.828",
      bankCbu: "0123456789012345678901",
      acceptingOrders: true,
    });
    expect(await testDb().select().from(s.settings).where(eq(s.settings.key, "delivery_fee"))).toHaveLength(0);
  });
  it("an unchecked box means not accepting orders", async () => {
    asAdmin();
    const fd = valid();
    fd.delete("acceptingOrders");
    await saveSettingsAction(prev, fd);
    expect(await getAcceptingOrders(testDb())).toBe(false);
  });
  it("validation failure: field errors, values echoed, nothing invalidated or stored", async () => {
    asAdmin();
    const r = await saveSettingsAction(prev, valid({ bankCbu: "123", storeName: "" }));
    expect(r.fieldErrors).toMatchObject({
      bankCbu: expect.any(String),
      storeName: expect.any(String),
    });
    expect(r.values?.bankCbu).toBe("123");
    expect(invalidateSettings).not.toHaveBeenCalled();
    expect(await testDb().select().from(s.settings)).toHaveLength(0);
  });
});

describe("toggleAcceptingOrdersAction", () => {
  it("flips the switch, strongly consistent, and invalidates once", async () => {
    asAdmin();
    expect(await toggleAcceptingOrdersAction(prev, form({ value: "false" }))).toEqual({});
    expect(invalidateSettings).toHaveBeenCalledTimes(1);
    expect(await getAcceptingOrders(testDb())).toBe(false);
    expect(await toggleAcceptingOrdersAction(prev, form({ value: "true" }))).toEqual({});
    expect(await getAcceptingOrders(testDb())).toBe(true);
  });
  it("garbage input returns an error without touching the core or invalidating", async () => {
    asAdmin();
    expect((await toggleAcceptingOrdersAction(prev, form({ value: "maybe" }))).error).toBeTruthy();
    expect(core.setAcceptingOrders).not.toHaveBeenCalled();
    expect(invalidateSettings).not.toHaveBeenCalled();
  });
});

describe("setAnalyticsPinAction", () => {
  const pinForm = (password: string) => form({ pin: "2468", pinConfirm: "2468", password });
  const seedAdmin = async () =>
    testDb()
      .insert(s.users)
      .values({ name: "U", username: "u", passwordHash: await hashPassword("secreta"), role: "admin" });
  beforeEach(resetPinRateLimit);

  it("encargado is refused and no settings row is written", async () => {
    vi.mocked(requireRole).mockImplementation(async (...roles) =>
      assertRole({ user: { id: 1, name: "E", username: "e", role: "encargado" }, stationId: null, stationKind: null, sessionId: "x" }, roles),
    );
    await seedAdmin();
    expect((await setAnalyticsPinAction(prev, pinForm("secreta"))).error).toBeTruthy();
    expect(await testDb().select().from(s.settings)).toHaveLength(0);
  });
  it("wrong password returns a field error and never echoes the secrets", async () => {
    asAdmin();
    await seedAdmin();
    const r = await setAnalyticsPinAction(prev, pinForm("otra"));
    expect(r.fieldErrors?.password).toBe("Contraseña incorrecta");
    expect(r.values?.pin).toBeUndefined();
    expect(r.values?.pinConfirm).toBeUndefined();
    expect(r.values?.password).toBeUndefined();
    expect(await hasAnalyticsPin(testDb())).toBe(false);
  });
  it("saves the pin with the right password", async () => {
    asAdmin();
    await seedAdmin();
    expect(await setAnalyticsPinAction(prev, pinForm("secreta"))).toEqual({ message: "PIN de analíticas guardado" });
    expect(await hasAnalyticsPin(testDb())).toBe(true);
  });
});

describe("saveEstimatesAction", () => {
  it("saves only the estimates, invalidates once and reports success", async () => {
    asAdmin();
    expect(await saveEstimatesAction(prev, estimates({ bankCbu: "9999999999999999999999" }))).toEqual({ message: "Tiempo estimado guardado" });
    const st = await getSettings(testDb());
    expect(st).toMatchObject({ estimateTakeawayLow: 30, estimateTakeawayHigh: 40, estimateDeliveryLow: 50, estimateDeliveryHigh: 70 });
    expect(st.bankCbu).not.toBe("9999999999999999999999");
    expect(invalidateSettings).toHaveBeenCalledTimes(1);
  });
  it("validation failure: field errors, values echoed, nothing invalidated or stored", async () => {
    asAdmin();
    const r = await saveEstimatesAction(prev, estimates({ estimateDeliveryHigh: "40" }));
    expect(r.fieldErrors?.estimateDeliveryHigh).toBeTruthy();
    expect(r.values?.estimateDeliveryHigh).toBe("40");
    expect(invalidateSettings).not.toHaveBeenCalled();
    expect(await testDb().select().from(s.settings)).toHaveLength(0);
  });
});

describe("saveOnTheWayMessageAction", () => {
  it("saves only the message (line breaks kept), invalidates once and reports success", async () => {
    asEncargado();
    expect(await saveOnTheWayMessageAction(prev, form({ onTheWayMessage: "Sale ya 🛵\nGracias", bankCbu: "9999999999999999999999" }))).toEqual({ message: "Mensaje guardado" });
    const st = await getSettings(testDb());
    expect(st.onTheWayMessage).toBe("Sale ya 🛵\nGracias");
    expect(st.bankCbu).not.toBe("9999999999999999999999");
    expect(invalidateSettings).toHaveBeenCalledTimes(1);
  });
  it("too long: field error, value echoed, nothing invalidated or stored", async () => {
    asAdmin();
    const r = await saveOnTheWayMessageAction(prev, form({ onTheWayMessage: "x".repeat(501) }));
    expect(r.fieldErrors?.onTheWayMessage).toBeTruthy();
    expect(r.values?.onTheWayMessage).toBe("x".repeat(501));
    expect(invalidateSettings).not.toHaveBeenCalled();
    expect(await testDb().select().from(s.settings)).toHaveLength(0);
  });
});
