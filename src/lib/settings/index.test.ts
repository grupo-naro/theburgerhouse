import { describe, expect, it } from "vitest";
import { DEFAULT_CLOSED_MESSAGE, DEFAULT_SETTINGS, parseSettings } from "./index";
import { DEFAULT_ON_THE_WAY_MESSAGE } from "@/lib/despacho/notify";

describe("parseSettings", () => {
  it("shift_change: a stored HH:MM is used, garbage falls back to 17:00", () => {
    expect(parseSettings([{ key: "shift_change", value: "16:30" }]).shiftChange).toBe("16:30");
    expect(parseSettings([{ key: "shift_change", value: "nope" }]).shiftChange).toBe("17:00");
  });
  it("returns the documented defaults for an empty table", () => {
    expect(parseSettings([])).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({
      storeName: "The Burger House 828",
      storeAddress: "",
      storePhone: "",
      whatsapp: "",
      bankAlias: "",
      bankCbu: "",
      deliveryFee: 0,
      acceptingOrders: true,
      openingHoursText: "",
      businessDayCutoff: "06:00",
      shiftChange: "17:00",
      estimateTakeawayLow: 40,
      estimateTakeawayHigh: 50,
      estimateDeliveryLow: 55,
      estimateDeliveryHigh: 65,
      closedMessage: "Por el momento no estamos tomando pedidos.",
      instagram: "",
      onTheWayMessage: DEFAULT_ON_THE_WAY_MESSAGE,
    });
  });
  it("reads known keys and merges the rest with defaults", () => {
    const s = parseSettings([
      { key: "store_name", value: "Mi local" },
      { key: "delivery_fee", value: 150000 },
      { key: "accepting_orders", value: false },
      { key: "bank_alias", value: "burger.828" },
    ]);
    expect(s).toMatchObject({
      storeName: "Mi local",
      deliveryFee: 150000,
      acceptingOrders: false,
      bankAlias: "burger.828",
      bankCbu: "",
    });
  });
  it("tolerates garbage values by falling back to the default of that key", () => {
    const s = parseSettings([
      { key: "store_name", value: 42 },
      { key: "store_address", value: null },
      { key: "bank_cbu", value: { a: 1 } },
      { key: "delivery_fee", value: "abc" },
      { key: "accepting_orders", value: "yes" },
      { key: "opening_hours_text", value: ["x"] },
    ]);
    expect(s).toEqual(DEFAULT_SETTINGS);
  });
  it("rejects negative, fractional and non-finite fees", () => {
    for (const v of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "100"]) {
      expect(parseSettings([{ key: "delivery_fee", value: v }]).deliveryFee).toBe(0);
    }
  });
  it("reads the estimate ranges set by hand", () => {
    const s = parseSettings([
      { key: "estimate_takeaway_low", value: 55 },
      { key: "estimate_takeaway_high", value: 65 },
      { key: "estimate_delivery_low", value: 70 },
      { key: "estimate_delivery_high", value: 85 },
    ]);
    expect([s.estimateTakeawayLow, s.estimateTakeawayHigh, s.estimateDeliveryLow, s.estimateDeliveryHigh]).toEqual([55, 65, 70, 85]);
  });
  it("a garbage or upside-down range falls back to that range's default, as a pair", () => {
    for (const v of ["abc", 4, 241, 1.5, null]) {
      const s = parseSettings([{ key: "estimate_takeaway_low", value: v }]);
      expect([s.estimateTakeawayLow, s.estimateTakeawayHigh]).toEqual([40, 50]);
    }
    const flipped = parseSettings([
      { key: "estimate_delivery_low", value: 90 },
      { key: "estimate_delivery_high", value: 60 },
    ]);
    expect([flipped.estimateDeliveryLow, flipped.estimateDeliveryHigh]).toEqual([55, 65]);
  });
  it("reads the closed message; a blank or garbage one falls back to the default", () => {
    expect(parseSettings([{ key: "closed_message", value: "Hoy cerramos por inventario." }]).closedMessage).toBe(
      "Hoy cerramos por inventario.",
    );
    for (const v of ["", "   ", 42, null]) {
      expect(parseSettings([{ key: "closed_message", value: v }]).closedMessage).toBe(DEFAULT_CLOSED_MESSAGE);
    }
  });
  it("reads the on-the-way message (line breaks kept); a blank or garbage one falls back to the factory text", () => {
    expect(parseSettings([{ key: "on_the_way_message", value: "  Ya sale 🛵\nGracias  " }]).onTheWayMessage).toBe("Ya sale 🛵\nGracias");
    for (const v of ["", "  \n ", 42, null]) {
      expect(parseSettings([{ key: "on_the_way_message", value: v }]).onTheWayMessage).toBe(DEFAULT_ON_THE_WAY_MESSAGE);
    }
  });
  it("ignores unknown keys", () => {
    expect(parseSettings([{ key: "something_else", value: "x" }])).toEqual(DEFAULT_SETTINGS);
  });
});
