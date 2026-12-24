/**
 * Checkout -> tracking page handoff: the checkout leaves the WhatsApp link for the order just placed and the
 * tracking page opens it ONCE (so coming back from WhatsApp lands on the tracking, without reopening it).
 * The message carries private details (full name, cross streets...) the tracking page never renders, so it travels
 * in the customer's own sessionStorage, not in the URL or the page.
 */
const key = (token: string) => `bh_whatsapp_${token}`;

export function savePendingWhatsapp(storage: Storage, token: string, link: string): void {
  try {
    storage.setItem(key(token), link);
  } catch {
    // storage blocked: the customer just stays on the tracking page
  }
}

export function takePendingWhatsapp(storage: Storage, token: string): string | null {
  try {
    const link = storage.getItem(key(token));
    storage.removeItem(key(token));
    return link && link.startsWith("https://wa.me/") ? link : null;
  } catch {
    return null;
  }
}
