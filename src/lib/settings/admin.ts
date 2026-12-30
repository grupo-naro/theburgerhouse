import { sql } from "drizzle-orm";
import type { Db, DbTransaction } from "@/db/client";
import * as s from "@/db/schema";
import { UNEXPECTED, zodFieldErrors, type Result } from "@/lib/menu/admin";
import { SETTING_KEYS, type Settings } from "./index";
import { estimatesInputSchema, onTheWayMessageInputSchema, settingsInputSchema } from "./schemas";

/** Admin settings writes. No next/* imports. All values are upserted (one row per key). */

type Conn = Db | DbTransaction;
const asDb = (c: Conn) => c as Db;

async function upsert(tx: Conn, entries: [string, unknown][]) {
  await tx
    .insert(s.settings)
    .values(entries.map(([key, value]) => ({ key, value })))
    .onConflictDoUpdate({ target: s.settings.key, set: { value: sql`excluded.value` } });
}

export async function saveSettings(db: Conn, input: unknown): Promise<Result<null>> {
  const parsed = settingsInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error.issues) };
  const v = parsed.data;
  // The envío is not a setting anymore (the cashier types it by zone): the stored delivery_fee is left as it is.
  // The on-the-way message has its own card (admin and encargado): the general save never writes it.
  const values: Omit<Settings, "deliveryFee" | "onTheWayMessage"> = {
    storeName: v.storeName,
    storeAddress: v.storeAddress,
    storePhone: v.storePhone,
    whatsapp: v.whatsapp,
    bankAlias: v.bankAlias,
    bankCbu: v.bankCbu,
    acceptingOrders: v.acceptingOrders,
    openingHoursText: v.openingHoursText,
    businessDayCutoff: v.businessDayCutoff,
    shiftChange: v.shiftChange,
    estimateTakeawayLow: v.estimateTakeawayLow,
    estimateTakeawayHigh: v.estimateTakeawayHigh,
    estimateDeliveryLow: v.estimateDeliveryLow,
    estimateDeliveryHigh: v.estimateDeliveryHigh,
    closedMessage: v.closedMessage,
    instagram: v.instagram,
  };
  try {
    await asDb(db).transaction((tx) =>
      upsert(
        tx,
        (Object.keys(values) as (keyof typeof values)[]).map((field) => [SETTING_KEYS[field], values[field]]),
      ),
    );
    return { ok: true, data: null };
  } catch {
    console.error("[settings] saveSettings failed");
    return { ok: false, error: UNEXPECTED };
  }
}

/** The encargado's estimate card: writes ONLY the four estimate keys (any other field sent along is dropped by the schema). */
export async function saveEstimates(db: Conn, input: unknown): Promise<Result<null>> {
  const parsed = estimatesInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error.issues) };
  const v = parsed.data;
  try {
    await asDb(db).transaction((tx) =>
      upsert(tx, [
        [SETTING_KEYS.estimateTakeawayLow, v.estimateTakeawayLow],
        [SETTING_KEYS.estimateTakeawayHigh, v.estimateTakeawayHigh],
        [SETTING_KEYS.estimateDeliveryLow, v.estimateDeliveryLow],
        [SETTING_KEYS.estimateDeliveryHigh, v.estimateDeliveryHigh],
      ]),
    );
    return { ok: true, data: null };
  } catch {
    console.error("[settings] saveEstimates failed");
    return { ok: false, error: UNEXPECTED };
  }
}

/** The «Avisar que salió» card (admin and encargado): writes ONLY `on_the_way_message` (blank = back to the factory text). */
export async function saveOnTheWayMessage(db: Conn, input: unknown): Promise<Result<null>> {
  const parsed = onTheWayMessageInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error.issues) };
  try {
    await upsert(db, [[SETTING_KEYS.onTheWayMessage, parsed.data.onTheWayMessage]]);
    return { ok: true, data: null };
  } catch {
    console.error("[settings] saveOnTheWayMessage failed");
    return { ok: false, error: UNEXPECTED };
  }
}

/** The quick open/closed switch: writes only `accepting_orders`. */
export async function setAcceptingOrders(db: Conn, accepting: boolean): Promise<Result<null>> {
  if (typeof accepting !== "boolean") return { ok: false, error: "Valor inválido" };
  try {
    await upsert(db, [[SETTING_KEYS.acceptingOrders, accepting]]);
    return { ok: true, data: null };
  } catch {
    console.error("[settings] setAcceptingOrders failed");
    return { ok: false, error: UNEXPECTED };
  }
}

export { settingsInputSchema } from "./schemas";
