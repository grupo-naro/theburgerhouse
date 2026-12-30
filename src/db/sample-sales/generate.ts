/**
 * Deterministic sample sales for checking Analíticas and the Historial against an independent oracle (oracle.ts).
 * Pure: no DB. Every order is built FROM its business day and its minutes since the day cutoff, so the expected
 * business date, shift and local hour are known by construction (not computed by the code under test).
 * Amounts in centavos. Buenos Aires is a fixed UTC−03:00.
 */

export type SampleProduct = { id: number; name: string; categoryId: number; price: number; cost: number | null; patties: number };
export type SampleMod = { name: string; delta: number; cost: number | null };
export type SampleItem = { productId: number | null; name: string; categoryId: number | null; price: number; cost: number | null; patties: number; combo: boolean; mods: SampleMod[] };
export type SampleAddon = { status: "confirmado" | "pendiente_pago" | "cancelado"; confirmedBy: number | null; items: SampleItem[] };
export type SampleStatus = "pendiente_aprobacion" | "en_preparacion" | "listo_despacho" | "en_camino" | "para_retirar" | "entregado" | "cancelado";

export type SampleOrder = {
  businessDate: string;
  /** Minutes since the business-day cutoff (0 = 06:00, 1439 = 05:59 of the next calendar day). */
  offset: number;
  createdAt: Date;
  /** Local (Buenos Aires) hour 0-23 and ISO weekday (1 = Mon) of the business date. */
  localHour: number;
  dow: number;
  morning: boolean;
  channel: "counter" | "web";
  fulfillment: "takeaway" | "delivery";
  status: SampleStatus;
  paymentMethod: "cash" | "transfer";
  transferAmount: number | null;
  deliveryFee: number;
  customerName: string;
  approvedBy: number | null;
  cadetId: number | null;
  pagerNumber: number | null;
  items: SampleItem[];
  addons: SampleAddon[];
  /** Sum of the original items and the CONFIRMED add-ons' items (what the order total carries). */
  subtotal: number;
  total: number;
};

export type SampleClock = { cutoff: string; change: string };
export type SampleConfig = {
  seed: number;
  /** First business date, YYYY-MM-DD. */
  from: string;
  days: number;
  ordersPerDay: [number, number];
  clock: SampleClock;
  products: SampleProduct[];
  sellers: number[];
  cadets: number[];
  /** Business dates (YYYY-MM-DD) with no sales at all in the morning shift ("No trabajó"). */
  closedMornings?: string[];
};

const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const DAY_MS = 86_400_000;
const BA_MS = 3 * 3_600_000;

/** mulberry32: small, seedable, good enough for test data. */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)],
    chance: (p: number) => next() < p,
  };
}

const NAMES = ["Lucía", "Martín", "Sofía", "Juan", "Valentina", "Mateo", "Camila", "Tomás", "Julieta", "Bruno", "Mía", "Lautaro", "Ana Pérez", "José Gómez"];

export function generateSampleSales(cfg: SampleConfig): SampleOrder[] {
  const r = rng(cfg.seed);
  const cutoff = hm(cfg.clock.cutoff);
  const morningLen = (hm(cfg.clock.change) - cutoff + 1440) % 1440;
  const closed = new Set(cfg.closedMornings ?? []);
  const start = Date.parse(`${cfg.from}T00:00:00Z`);
  const out: SampleOrder[] = [];

  const item = (): SampleItem => {
    const p = r.pick(cfg.products);
    const combo = p.patties > 0 && r.chance(0.12);
    const mods: SampleMod[] = [];
    const nMods = r.chance(0.4) ? r.int(1, 2) : 0;
    for (let i = 0; i < nMods; i++) {
      const paid = r.chance(0.6);
      // A paid extra sometimes lacks a cost (the unit becomes "sin costo"); a free one (remove/swap) never matters.
      mods.push({ name: paid ? "Extra cheddar" : "Sin cebolla", delta: paid ? r.pick([500, 800, 1_200]) * 100 : 0, cost: paid && r.chance(0.8) ? 30_000 : null });
    }
    // Some rows lost their product (deleted later): only the snapshot name is left.
    const orphan = r.chance(0.03);
    return {
      productId: orphan ? null : p.id,
      name: orphan ? `${p.name} (viejo)` : p.name,
      categoryId: orphan ? null : p.categoryId,
      price: p.price,
      cost: p.cost === null ? null : r.chance(0.9) ? p.cost : null,
      patties: combo ? p.patties * 2 : p.patties,
      combo,
      mods,
    };
  };
  const amount = (i: SampleItem) => i.price + i.mods.reduce((s, m) => s + m.delta, 0);

  for (let d = 0; d < cfg.days; d++) {
    const date = new Date(start + d * DAY_MS).toISOString().slice(0, 10);
    const dow = ((new Date(start + d * DAY_MS).getUTCDay() + 6) % 7) + 1;
    const n = r.int(cfg.ordersPerDay[0], cfg.ordersPerDay[1]);
    // The shift edges every day: 06:00, 16:59, 17:00, 00:00 and 05:59 (next calendar day).
    const edges = [0, morningLen - 1, morningLen, (24 * 60 - cutoff) % 1440, 1439];
    for (let k = 0; k < n; k++) {
      let offset = k < edges.length ? edges[k] : r.int(4 * 60, 20 * 60); // 10:00 .. 02:00 most of the time
      const morning = offset < morningLen;
      if (morning && closed.has(date)) offset = morningLen + r.int(0, 8 * 60); // that morning did not open
      const isMorning = offset < morningLen;
      const localMin = (cutoff + offset) % 1440;
      const createdAt = new Date(Date.parse(`${date}T00:00:00Z`) + (cutoff + offset) * 60_000 + BA_MS);

      const channel = r.chance(0.45) ? "counter" : "web";
      const fulfillment = channel === "counter" ? (r.chance(0.15) ? "delivery" : "takeaway") : r.chance(0.6) ? "delivery" : "takeaway";
      const roll = r.next();
      const status: SampleStatus =
        roll < 0.08 ? "cancelado" : roll < 0.1 ? "pendiente_aprobacion" : roll < 0.12 ? r.pick(["en_preparacion", "listo_despacho", "en_camino", "para_retirar"] as const) : "entregado";
      const items = Array.from({ length: r.int(1, 4) }, item);
      const addons: SampleAddon[] = [];
      if (status !== "pendiente_aprobacion" && r.chance(0.1)) {
        const st = r.pick(["confirmado", "confirmado", "pendiente_pago", "cancelado"] as const);
        addons.push({ status: st, confirmedBy: st === "confirmado" ? r.pick(cfg.sellers) : null, items: Array.from({ length: r.int(1, 2) }, item) });
      }
      const subtotal = items.reduce((s, i) => s + amount(i), 0) + addons.filter((a) => a.status === "confirmado").flatMap((a) => a.items).reduce((s, i) => s + amount(i), 0);
      const deliveryFee = fulfillment === "delivery" ? r.pick([0, 1_000, 1_500, 2_000]) * 100 : 0;
      const total = subtotal + deliveryFee;
      const paymentMethod = r.chance(0.55) ? "cash" : "transfer";
      // A split: part transferred, the rest in cash. Sometimes the transfer covers the food and part of the envío.
      const split = paymentMethod === "cash" && r.chance(0.2) ? Math.min(total, Math.max(100, Math.round(total * r.pick([0.3, 0.5, 0.9, 1]) / 100) * 100)) : null;

      out.push({
        businessDate: date,
        offset,
        createdAt,
        localHour: Math.floor(localMin / 60),
        dow,
        morning: isMorning,
        channel,
        fulfillment,
        status,
        paymentMethod,
        transferAmount: split && split > 0 ? split : null,
        deliveryFee,
        customerName: r.pick(NAMES),
        approvedBy: status === "pendiente_aprobacion" ? null : r.chance(0.04) ? null : r.pick(cfg.sellers),
        cadetId: fulfillment === "delivery" && cfg.cadets.length && status !== "pendiente_aprobacion" ? r.pick(cfg.cadets) : null,
        pagerNumber: null, // set on insert (unique among active orders)
        items,
        addons,
        subtotal,
        total,
      });
    }
  }
  return out;
}
