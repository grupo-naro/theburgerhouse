import { whatsappHref } from "@/lib/caja/labels";

/** What the customer reads when dispatch tells them the order left (fixed text, no greeting or name). */
export const ON_THE_WAY_MESSAGE = "Tu pedido de The Burger House ya salió y va en camino 🛵";

/** wa.me link to the customer with the on-the-way message prefilled; null without a usable number (same rule as the caja link). */
export function onTheWayHref(whatsapp: string | null): string | null {
  const base = whatsappHref(whatsapp);
  return base ? `${base}?text=${encodeURIComponent(ON_THE_WAY_MESSAGE)}` : null;
}
