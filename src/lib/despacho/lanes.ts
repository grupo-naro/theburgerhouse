import type { DispatchBoard, DispatchOrder } from "@/lib/orders/dispatch-queries";
import type { Sector } from "@/lib/orders/sector";

export type LaneCounts = {
  preparing: number;
  ready: number;
  readyDelivery: number;
  readyCounter: number;
  pickup: number;
  enRoute: number;
};

/** An order of the app the customer picks up at the counter. */
export const isAppPickup = (o: Pick<DispatchOrder, "channel" | "fulfillment">): boolean => o.channel === "web" && o.fulfillment === "takeaway";

/**
 * An accepted app takeaway order waits in «Listos · Mostrador / Retiro» (tagged «En cocina») instead of «En preparación»,
 * so the cashier finds it apart from the delivery orders. Presentation only: its status stays en_preparacion.
 * Only where that lane exists: the delivery sector has no counter lane.
 */
export const appPickupMovesToReady = (sector: Sector | null): boolean => sector !== "delivery";

export function splitPreparing(preparing: DispatchOrder[], move: boolean): { kitchen: DispatchOrder[]; appPickup: DispatchOrder[] } {
  if (!move) return { kitchen: preparing, appPickup: [] };
  const kitchen: DispatchOrder[] = [];
  const appPickup: DispatchOrder[] = [];
  for (const o of preparing) (isAppPickup(o) ? appPickup : kitchen).push(o);
  return { kitchen, appPickup };
}

/** Cards per lane, counted where they show (`moveAppPickup`: see appPickupMovesToReady). */
export function laneCounts(b: DispatchBoard, opts: { moveAppPickup?: boolean } = {}): LaneCounts {
  const { kitchen, appPickup } = splitPreparing(b.preparing, opts.moveAppPickup ?? false);
  const readyCounter = b.ready.takeaway.length + appPickup.length;
  return {
    preparing: kitchen.length,
    ready: b.ready.delivery.length + readyCounter,
    readyDelivery: b.ready.delivery.length,
    readyCounter,
    pickup: b.pickup.length,
    enRoute: b.enRoute.reduce((n, g) => n + g.orders.length, 0),
  };
}
