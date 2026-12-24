import type { Db } from "@/db/client";
import type { Range } from "@/lib/delay/estimate";
import { getActiveDelay, type ActiveDelay } from "@/lib/delay/notices";
import { getSettings } from "@/lib/settings";

export type DelayPanelData = {
  /** The wait set by hand in Ajustes (before any Demora). */
  configured: { takeaway: Range; delivery: Range };
  active: ActiveDelay | null;
};

export async function getDelayPanelData(db: Db): Promise<DelayPanelData> {
  const [settings, active] = await Promise.all([getSettings(db), getActiveDelay(db)]);
  return {
    configured: {
      takeaway: { low: settings.estimateTakeawayLow, high: settings.estimateTakeawayHigh },
      delivery: { low: settings.estimateDeliveryLow, high: settings.estimateDeliveryHigh },
    },
    active,
  };
}
