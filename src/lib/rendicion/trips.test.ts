import { describe, expect, it } from "vitest";
import type { CadetTrip } from "@/lib/settlements/trips";
import { parseTripDay, tripAddress, tripPaymentLabel, tripsSummary, tripTime } from "./trips";

const norm = (s: string) => s.replace(/\s/g, " ");
const trip = (o: Partial<CadetTrip> = {}): CadetTrip => ({
  id: 1,
  number: 21,
  status: "entregado",
  customerName: "Ma y Filiberto",
  whatsapp: null,
  address: "Belgrano 123",
  crossStreets: "Mitre y Sarmiento",
  addressNotes: null,
  items: [{ name: "Combo Bacon Doble", quantity: 2 }],
  total: 23_900_00,
  deliveryFee: 0,
  paymentMethod: "cash",
  paymentStatus: "paid",
  transferAmount: null,
  departedAt: "2026-12-24T00:10:00.000Z",
  deliveredAt: "2026-12-24T00:34:00.000Z",
  ...o,
});

describe("parseTripDay", () => {
  it("keeps a real past or present date", () => {
    expect(parseTripDay("2026-12-23", "2026-12-26")).toBe("2026-12-23");
    expect(parseTripDay("2026-12-26", "2026-12-26")).toBe("2026-12-26");
  });
  it("falls back to today for absent, garbage, impossible, repeated or future dates", () => {
    for (const raw of [undefined, "", "ayer", "2026-02-30", "2026-12-27", ["2026-12-23", "2026-12-24"], "2026-12-23x"]) {
      expect(parseTripDay(raw, "2026-12-26")).toBe("2026-12-26");
    }
  });
});

describe("tripPaymentLabel", () => {
  it("cash, transfer and split", () => {
    expect(norm(tripPaymentLabel(trip()))).toBe("Efectivo $ 23.900");
    expect(tripPaymentLabel(trip({ paymentMethod: "transfer" }))).toBe("Transferencia");
    expect(norm(tripPaymentLabel(trip({ transferAmount: 10_000_00 })))).toBe("Transferencia $ 10.000 + efectivo $ 13.900");
  });
});

describe("tripsSummary", () => {
  it("counts trips and adds the cash part of the delivered cash orders only", () => {
    const s = tripsSummary([
      trip(),
      trip({ id: 2, transferAmount: 10_000_00 }),
      trip({ id: 3, paymentMethod: "transfer" }),
      trip({ id: 4, status: "en_camino", deliveredAt: null }),
    ]);
    expect(s).toEqual({ count: 4, delivered: 3, inRoute: 1, cashCollected: 23_900_00 + 13_900_00 });
  });
  it("empty", () => {
    expect(tripsSummary([])).toEqual({ count: 0, delivered: 0, inRoute: 0, cashCollected: 0 });
  });
});

describe("tripAddress / tripTime", () => {
  it("joins address and cross streets; no address says so", () => {
    expect(tripAddress(trip())).toBe("Belgrano 123 (entre Mitre y Sarmiento)");
    expect(tripAddress(trip({ crossStreets: null }))).toBe("Belgrano 123");
    expect(tripAddress(trip({ address: null, crossStreets: null }))).toBe("Sin dirección");
  });
  it("HH:MM in Buenos Aires, or a dash", () => {
    expect(tripTime("2026-12-24T00:34:00.000Z")).toBe("21:34");
    expect(tripTime(null)).toBe("—");
  });
});
