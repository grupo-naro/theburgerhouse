import type { Db, DbTransaction } from "@/db/client";
import * as s from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { cutoffMinutes, DEFAULT_BUSINESS_DAY_CUTOFF } from "@/db/order-number";
import { DEFAULT_CLOSED_MESSAGE } from "./closed-message";
import { DEFAULT_ON_THE_WAY_MESSAGE } from "./on-the-way-message";
import { DEFAULT_SHIFT_CHANGE } from "./shift-default";

/**
 * Typed view over the key/value `settings` table (jsonb values). No next/*
 * imports. Money is integer centavos (`deliveryFee`).
 *
 * Keys -> field (default):
 *  store_name -> storeName ("The Burger House 828")   store_address -> storeAddress ("")
 *  store_phone -> storePhone ("")                     whatsapp -> whatsapp ("")
 *  bank_alias -> bankAlias ("")                       bank_cbu -> bankCbu ("")
 *  delivery_fee -> deliveryFee (0, centavos)          accepting_orders -> acceptingOrders (true)
 *  opening_hours_text -> openingHoursText ("")
 *  business_day_cutoff -> businessDayCutoff ("06:00", HH:MM Buenos Aires: orders numbering and business date roll here)
 *  shift_change -> shiftChange ("17:00", HH:MM Buenos Aires: turno mañana = cutoff..change, turno tarde = change..cutoff)
 *  estimate_takeaway_low / _high -> estimateTakeawayLow / High (40 / 50) \ the wait the customer is told, set by hand
 *  estimate_delivery_low / _high -> estimateDeliveryLow / High (55 / 65)  / (integers 5-240, low < high; never computed)
 *  instagram -> instagram ("", the bare handle: shown in the store footer)
 *  closed_message -> closedMessage (DEFAULT_CLOSED_MESSAGE; blank falls back to it): what the store shows while orders are paused
 *  on_the_way_message -> onTheWayMessage (DEFAULT_ON_THE_WAY_MESSAGE; blank falls back to it): the «Avisar que salió» WhatsApp text
 */

export { DEFAULT_CLOSED_MESSAGE, DEFAULT_ON_THE_WAY_MESSAGE };
export { DEFAULT_SHIFT_CHANGE };

export type Settings = {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  whatsapp: string;
  bankAlias: string;
  bankCbu: string;
  /** Centavos. */
  deliveryFee: number;
  acceptingOrders: boolean;
  openingHoursText: string;
  /** "HH:MM" (America/Argentina/Buenos_Aires): the business day and the order numbering roll over at this time. */
  businessDayCutoff: string;
  /** "HH:MM" (Buenos Aires) where the morning shift ends and the evening one starts (Analíticas, Historial). */
  shiftChange: string;
  /** Minutes the customer is told for a pickup order, set by hand in Ajustes (5-240, low < high). */
  estimateTakeawayLow: number;
  estimateTakeawayHigh: number;
  /** Minutes the customer is told for a delivery order, set by hand in Ajustes (5-240, low < high). */
  estimateDeliveryLow: number;
  estimateDeliveryHigh: number;
  /** Shown to customers while orders are paused (never blank: a blank one falls back to the default). */
  closedMessage: string;
  /** Instagram user (no @), or "". */
  instagram: string;
  /** WhatsApp text of «Avisar que salió» (never blank: a blank one falls back to the factory text). Line breaks kept. */
  onTheWayMessage: string;
};

export const DEFAULT_SETTINGS: Settings = {
  storeName: "The Burger House 828",
  storeAddress: "",
  storePhone: "",
  whatsapp: "",
  bankAlias: "",
  bankCbu: "",
  deliveryFee: 0,
  acceptingOrders: true,
  openingHoursText: "",
  businessDayCutoff: DEFAULT_BUSINESS_DAY_CUTOFF,
  shiftChange: DEFAULT_SHIFT_CHANGE,
  estimateTakeawayLow: 40,
  estimateTakeawayHigh: 50,
  estimateDeliveryLow: 55,
  estimateDeliveryHigh: 65,
  closedMessage: DEFAULT_CLOSED_MESSAGE,
  instagram: "",
  onTheWayMessage: DEFAULT_ON_THE_WAY_MESSAGE,
};

/** DB key of each field. */
export const SETTING_KEYS = {
  storeName: "store_name",
  storeAddress: "store_address",
  storePhone: "store_phone",
  whatsapp: "whatsapp",
  bankAlias: "bank_alias",
  bankCbu: "bank_cbu",
  deliveryFee: "delivery_fee",
  acceptingOrders: "accepting_orders",
  openingHoursText: "opening_hours_text",
  businessDayCutoff: "business_day_cutoff",
  shiftChange: "shift_change",
  estimateTakeawayLow: "estimate_takeaway_low",
  estimateTakeawayHigh: "estimate_takeaway_high",
  estimateDeliveryLow: "estimate_delivery_low",
  estimateDeliveryHigh: "estimate_delivery_high",
  closedMessage: "closed_message",
  instagram: "instagram",
  onTheWayMessage: "on_the_way_message",
} as const satisfies Record<keyof Settings, string>;

type Conn = Db | DbTransaction;

const asString = (v: unknown, fallback: string) => (typeof v === "string" ? v : fallback);
const asCents = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : fallback;
export const ESTIMATE_MIN = 5;
export const ESTIMATE_MAX = 240;
const isEstimateMinutes = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= ESTIMATE_MIN && v <= ESTIMATE_MAX;
/** A stored range is used only whole and right side up; otherwise that range falls back to its default, as a pair. */
const asRange = (low: unknown, high: unknown, fallback: [number, number]): [number, number] =>
  isEstimateMinutes(low) && isEstimateMinutes(high) && low < high ? [low, high] : fallback;
const asCutoff = (v: unknown, fallback: string) => (typeof v === "string" && cutoffMinutes(v) !== null ? v : fallback);
const asText = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() !== "" ? v.trim() : fallback);
const asBool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

/** Merges rows over the defaults; a missing or garbage value falls back to that key's default. */
export function parseSettings(rows: { key: string; value: unknown }[]): Settings {
  const raw = new Map(rows.map((r) => [r.key, r.value]));
  const d = DEFAULT_SETTINGS;
  const k = SETTING_KEYS;
  const [estimateTakeawayLow, estimateTakeawayHigh] = asRange(raw.get(k.estimateTakeawayLow), raw.get(k.estimateTakeawayHigh), [d.estimateTakeawayLow, d.estimateTakeawayHigh]);
  const [estimateDeliveryLow, estimateDeliveryHigh] = asRange(raw.get(k.estimateDeliveryLow), raw.get(k.estimateDeliveryHigh), [d.estimateDeliveryLow, d.estimateDeliveryHigh]);
  return {
    estimateTakeawayLow,
    estimateTakeawayHigh,
    estimateDeliveryLow,
    estimateDeliveryHigh,
    storeName: asString(raw.get(k.storeName), d.storeName),
    storeAddress: asString(raw.get(k.storeAddress), d.storeAddress),
    storePhone: asString(raw.get(k.storePhone), d.storePhone),
    whatsapp: asString(raw.get(k.whatsapp), d.whatsapp),
    bankAlias: asString(raw.get(k.bankAlias), d.bankAlias),
    bankCbu: asString(raw.get(k.bankCbu), d.bankCbu),
    deliveryFee: asCents(raw.get(k.deliveryFee), d.deliveryFee),
    acceptingOrders: asBool(raw.get(k.acceptingOrders), d.acceptingOrders),
    openingHoursText: asString(raw.get(k.openingHoursText), d.openingHoursText),
    businessDayCutoff: asCutoff(raw.get(k.businessDayCutoff), d.businessDayCutoff),
    shiftChange: asCutoff(raw.get(k.shiftChange), d.shiftChange),
    closedMessage: asText(raw.get(k.closedMessage), d.closedMessage),
    instagram: asString(raw.get(k.instagram), d.instagram),
    onTheWayMessage: asText(raw.get(k.onTheWayMessage), d.onTheWayMessage),
  };
}

/**
 * Reads values as TEXT and parses them here. Drizzle's jsonb decoder runs
 * JSON.parse on values the pg driver already parsed, so a stored string such
 * as "5491155551234" or a 22-digit CBU would come back as a (rounded) number.
 */
const valueText = sql<string>`${s.settings.value}::text`;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function getSettings(db: Conn): Promise<Settings> {
  const rows = await db.select({ key: s.settings.key, value: valueText }).from(s.settings);
  return parseSettings(rows.map((r) => ({ key: r.key, value: parseJson(r.value) })));
}

/**
 * Strongly consistent read of the "accepting orders" switch, straight from the
 * DB (never from a cache). Order creation (Task 4.3) must use this one.
 */
export async function getAcceptingOrders(db: Conn): Promise<boolean> {
  const [row] = await db
    .select({ value: valueText })
    .from(s.settings)
    .where(eq(s.settings.key, SETTING_KEYS.acceptingOrders));
  return asBool(row ? parseJson(row.value) : undefined, DEFAULT_SETTINGS.acceptingOrders);
}

/** Strongly consistent read of the business-day cutoff (order creation uses it inside its transaction). */
export async function getBusinessDayCutoff(db: Conn): Promise<string> {
  const [row] = await db
    .select({ value: valueText })
    .from(s.settings)
    .where(eq(s.settings.key, SETTING_KEYS.businessDayCutoff));
  return asCutoff(row ? parseJson(row.value) : undefined, DEFAULT_SETTINGS.businessDayCutoff);
}

/** Strongly consistent read of the «Cambio de turno» time (Analíticas and Historial split the day there). */
export async function getShiftChange(db: Conn): Promise<string> {
  const [row] = await db
    .select({ value: valueText })
    .from(s.settings)
    .where(eq(s.settings.key, SETTING_KEYS.shiftChange));
  return asCutoff(row ? parseJson(row.value) : undefined, DEFAULT_SETTINGS.shiftChange);
}

/** Strongly consistent read of the message shown while orders are paused (the server refusals use it). */
export async function getClosedMessage(db: Conn): Promise<string> {
  const [row] = await db
    .select({ value: valueText })
    .from(s.settings)
    .where(eq(s.settings.key, SETTING_KEYS.closedMessage));
  return asText(row ? parseJson(row.value) : undefined, DEFAULT_CLOSED_MESSAGE);
}

/** Strongly consistent read of the «Avisar que salió» text (the staff boards read it on every load). */
export async function getOnTheWayMessage(db: Conn): Promise<string> {
  const [row] = await db
    .select({ value: valueText })
    .from(s.settings)
    .where(eq(s.settings.key, SETTING_KEYS.onTheWayMessage));
  return asText(row ? parseJson(row.value) : undefined, DEFAULT_ON_THE_WAY_MESSAGE);
}
