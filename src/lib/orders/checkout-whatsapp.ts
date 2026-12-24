import { formatARS } from "@/domain/money";

/** What the customer's WhatsApp to the store says about the order just placed (from the SAVED order, not the cart). */
export type CheckoutMessage = {
  /** Full name as typed. */
  name: string;
  fulfillment: "delivery" | "takeaway";
  address: string | null;
  crossStreets: string | null;
  notes: string | null;
  lines: { quantity: number; name: string; modifiers: string[]; note: string | null; lineTotal: number }[];
  /** Centavos (products; the envío is arranged apart). */
  total: number;
  paymentMethod: "cash" | "transfer";
};

// WhatsApp shows a plain space; Intl puts a no-break space after "$".
const money = (cents: number) => formatARS(cents).replace(/\u00a0/g, " ");

/** The message, WhatsApp-formatted (*bold*), with no order number (same rule as the "consultar" message). */
export function checkoutWhatsappText(m: CheckoutMessage, trackingUrl: string): string {
  const out = ["¡Hola! Hice un pedido por la web 🍔", "", `*Nombre:* ${m.name.trim()}`];
  if (m.fulfillment === "delivery") {
    out.push("*Entrega:* Delivery");
    if (m.address?.trim()) out.push(`*Dirección:* ${m.address.trim()}`);
    if (m.crossStreets?.trim()) out.push(`*Entre calles:* ${m.crossStreets.trim()}`);
    if (m.notes?.trim()) out.push(`*Indicaciones:* ${m.notes.trim()}`);
  } else {
    out.push("*Entrega:* Retiro en el local");
  }
  out.push("", "*Pedido:*");
  for (const l of m.lines) {
    const mods = l.modifiers.length > 0 ? ` (${l.modifiers.join(", ")})` : "";
    out.push(`• ${l.quantity}x ${l.name}${mods} — ${money(l.lineTotal)}`);
    if (l.note?.trim()) out.push(`  Nota: ${l.note.trim()}`);
  }
  out.push("", `*Total:* ${money(m.total)}`);
  if (m.fulfillment === "delivery") out.push("*Envío:* aparte, según la zona");
  out.push(`*Pago:* ${m.paymentMethod === "cash" ? "Efectivo" : "Transferencia"}`, "", `*Seguí tu pedido:* ${trackingUrl}`);
  return out.join("\n");
}

/** wa.me link to the STORE with the order prefilled; null when the store has no WhatsApp number. */
export function checkoutWhatsappLink(storeWhatsapp: string, m: CheckoutMessage, trackingUrl: string): string | null {
  const digits = storeWhatsapp.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(checkoutWhatsappText(m, trackingUrl))}`;
}
