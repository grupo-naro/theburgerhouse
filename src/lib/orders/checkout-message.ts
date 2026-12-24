import { eq } from "drizzle-orm";
import * as s from "@/db/schema";
import type { CheckoutMessage } from "./checkout-whatsapp";
import { getOrderForTracking } from "./tracking";

type Db = Parameters<typeof getOrderForTracking>[0];

/** The just-placed order as the WhatsApp to the store describes it (saved data and server prices); null if the token is unknown. */
export async function loadCheckoutMessage(db: Db, token: string): Promise<CheckoutMessage | null> {
  const tracking = await getOrderForTracking(db, token);
  if (!tracking) return null;
  const [row] = await db
    .select({ name: s.orders.customerName, address: s.orders.address, crossStreets: s.orders.crossStreets, notes: s.orders.addressNotes })
    .from(s.orders)
    .where(eq(s.orders.publicToken, token));
  const delivery = tracking.fulfillment === "delivery";
  return {
    name: row?.name ?? "",
    fulfillment: tracking.fulfillment,
    address: delivery ? (row?.address ?? null) : null,
    crossStreets: delivery ? (row?.crossStreets ?? null) : null,
    notes: delivery ? (row?.notes ?? null) : null,
    lines: tracking.groups.map((g) => ({ quantity: g.quantity, name: g.name, modifiers: g.modifiers.map((m) => m.name), note: g.note, lineTotal: g.lineTotal })),
    total: tracking.total,
    paymentMethod: tracking.paymentMethod,
  };
}
