import { whatsappHref } from "@/lib/caja/labels";
import { DEFAULT_ON_THE_WAY_MESSAGE } from "@/lib/settings/on-the-way-message";

export { DEFAULT_ON_THE_WAY_MESSAGE };

/**
 * wa.me link to the customer with the on-the-way message prefilled (the one saved in Ajustes; blank -> the factory
 * text); null without a usable number (same rule as the caja link). Line breaks and emojis are URL-encoded.
 */
export function onTheWayHref(whatsapp: string | null, message?: string): string | null {
  const base = whatsappHref(whatsapp);
  if (!base) return null;
  const text = message?.trim() ? message.trim() : DEFAULT_ON_THE_WAY_MESSAGE;
  return `${base}?text=${encodeURIComponent(text)}`;
}
