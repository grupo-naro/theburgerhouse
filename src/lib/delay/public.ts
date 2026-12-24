import type { Db } from "@/db/client";
import { getSettings } from "@/lib/settings";
import { estimateFor } from "./estimate";
import { getActiveDelay } from "./notices";

/**
 * What customers may know about the wait: the two ranges set by hand in Ajustes (plus an active Demora) and whether
 * it is longer than usual. Explicit allow-list: no reason, no ids, no staff names.
 */
export type PublicDelay = {
  takeaway: { low: number; high: number };
  delivery: { low: number; high: number };
  delayed: boolean;
};

export async function getPublicDelay(db: Db): Promise<PublicDelay> {
  const [settings, active] = await Promise.all([getSettings(db), getActiveDelay(db)]);
  const extra = active?.extraMinutes ?? 0;
  const takeaway = estimateFor({ low: settings.estimateTakeawayLow, high: settings.estimateTakeawayHigh }, extra);
  const delivery = estimateFor({ low: settings.estimateDeliveryLow, high: settings.estimateDeliveryHigh }, extra);
  return {
    takeaway: { low: takeaway.low, high: takeaway.high },
    delivery: { low: delivery.low, high: delivery.high },
    delayed: takeaway.delayed,
  };
}
