import { describe, expect, it } from "vitest";
import { eventText, paymentText } from "./copy";

const n = (s: string) => s.replace(/\s/g, " ");

describe("paymentText", () => {
  it("names cash, transfer and a split with both amounts", () => {
    expect(paymentText({ paymentMethod: "cash", transferAmount: null, total: 10_000 })).toBe("Efectivo");
    expect(paymentText({ paymentMethod: "transfer", transferAmount: null, total: 10_000 })).toBe("Transferencia");
    expect(n(paymentText({ paymentMethod: "cash", transferAmount: 3_000, total: 10_000 }))).toBe("Dividido: $ 30 transf. + $ 70 efectivo");
  });
});

describe("eventText", () => {
  it("creation shows its note, a status change its new status (plus the note), a same-status event its note", () => {
    expect(eventText({ from: null, to: "en_preparacion", note: "Venta de mostrador" })).toBe("Venta de mostrador");
    expect(eventText({ from: null, to: "pendiente_aprobacion", note: null })).toBe("Pedido creado");
    expect(eventText({ from: "pendiente_aprobacion", to: "en_preparacion", note: null })).toBe("En preparación");
    expect(eventText({ from: "listo_despacho", to: "en_camino", note: "Asignado a Tomi" })).toBe("En camino · Asignado a Tomi");
    expect(eventText({ from: "en_preparacion", to: "en_preparacion", note: "Reimpresión (ticket)" })).toBe("Reimpresión (ticket)");
    expect(eventText({ from: "en_preparacion", to: "cancelado", note: "No contesta" })).toBe("Cancelado · No contesta");
  });
});

describe("paymentSplit", () => {
  it("always gives both parts of what the customer paid", async () => {
    const { paymentSplit } = await import("./copy");
    expect(paymentSplit({ paymentMethod: "cash", transferAmount: null, total: 10_000 })).toEqual({ cash: 10_000, transfer: 0 });
    expect(paymentSplit({ paymentMethod: "transfer", transferAmount: null, total: 10_000 })).toEqual({ cash: 0, transfer: 10_000 });
    expect(paymentSplit({ paymentMethod: "cash", transferAmount: 3_000, total: 10_000 })).toEqual({ cash: 7_000, transfer: 3_000 });
  });
});
