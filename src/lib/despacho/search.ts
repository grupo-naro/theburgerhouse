import type { DispatchBoard } from "@/lib/orders/dispatch-queries";

/** Lowercase, no accents, trimmed: "  José " -> "jose". */
export function normalizeQuery(q: string): string {
  return q.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

type Searchable = { number: number; customerName: string | null; deliveryName?: string | null };

/**
 * The Tablero general search: "30" / "#30" is that exact order number (never a name that contains it);
 * anything else is a substring of the customer's name or of who receives the delivery. Blank matches all.
 */
export function matchesOrder(o: Searchable, q: string): boolean {
  const n = normalizeQuery(q);
  if (n === "") return true;
  const num = /^#?\s*(\d+)$/.exec(n);
  if (num) return o.number === Number(num[1]);
  return [o.customerName, o.deliveryName].some((name) => name != null && normalizeQuery(name).includes(n));
}

/** The board with only the matching orders (cadet groups left empty are dropped). Blank query -> the same board. */
export function filterBoard(b: DispatchBoard, q: string): DispatchBoard {
  if (normalizeQuery(q) === "") return b;
  const m = (o: Searchable) => matchesOrder(o, q);
  return {
    ...b,
    preparing: b.preparing.filter(m),
    ready: { delivery: b.ready.delivery.filter(m), takeaway: b.ready.takeaway.filter(m) },
    pickup: b.pickup.filter(m),
    enRoute: b.enRoute.map((g) => ({ ...g, orders: g.orders.filter(m) })).filter((g) => g.orders.length > 0),
  };
}
