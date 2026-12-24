import { describe, expect, it } from "vitest";
import { checkoutWhatsappLink, checkoutWhatsappText, type CheckoutMessage } from "./checkout-whatsapp";

const delivery: CheckoutMessage = {
  name: "Juana Pérez",
  fulfillment: "delivery",
  address: "Av. Rivadavia 1234, 3B",
  crossStreets: "Mitre y Sarmiento",
  notes: "Timbre roto",
  lines: [
    { quantity: 2, name: "Ranchita simple", modifiers: ["Sin cheddar", "+ Panceta"], note: "bien cocida", lineTotal: 17_000_00 },
    { quantity: 1, name: "Coca-Cola", modifiers: [], note: null, lineTotal: 2_500_00 },
  ],
  total: 19_500_00,
  paymentMethod: "cash",
};
const TRACK = "https://theburgerhouse.example/pedido/abc123";

describe("checkoutWhatsappText", () => {
  it("lists name, delivery details, items, total, envío, payment and the tracking link", () => {
    expect(checkoutWhatsappText(delivery, TRACK)).toBe(
      [
        "¡Hola! Hice un pedido por la web 🍔",
        "",
        "*Nombre:* Juana Pérez",
        "*Entrega:* Delivery",
        "*Dirección:* Av. Rivadavia 1234, 3B",
        "*Entre calles:* Mitre y Sarmiento",
        "*Indicaciones:* Timbre roto",
        "",
        "*Pedido:*",
        "• 2x Ranchita simple (Sin cheddar, + Panceta) — $ 17.000",
        "  Nota: bien cocida",
        "• 1x Coca-Cola — $ 2.500",
        "",
        "*Total:* $ 19.500",
        "*Envío:* aparte, según la zona",
        "*Pago:* Efectivo",
        "",
        `*Seguí tu pedido:* ${TRACK}`,
      ].join("\n"),
    );
  });

  it("takeaway with transfer: no address lines and no envío", () => {
    const text = checkoutWhatsappText(
      { ...delivery, fulfillment: "takeaway", address: null, crossStreets: null, notes: null, paymentMethod: "transfer" },
      TRACK,
    );
    expect(text).toContain("*Entrega:* Retiro en el local");
    expect(text).toContain("*Pago:* Transferencia");
    expect(text).not.toContain("Dirección");
    expect(text).not.toContain("Envío");
  });

  it("leaves out blank cross streets and notes", () => {
    const text = checkoutWhatsappText({ ...delivery, crossStreets: " ", notes: "" }, TRACK);
    expect(text).not.toContain("Entre calles");
    expect(text).not.toContain("Indicaciones");
  });
});

describe("checkoutWhatsappLink", () => {
  it("goes to the store's digits with the text encoded", () => {
    expect(checkoutWhatsappLink("+54 9 2235 12-3456", delivery, TRACK)).toBe(
      `https://wa.me/5492235123456?text=${encodeURIComponent(checkoutWhatsappText(delivery, TRACK))}`,
    );
  });

  it("is null when the store has no number", () => {
    expect(checkoutWhatsappLink("", delivery, TRACK)).toBeNull();
  });
});
