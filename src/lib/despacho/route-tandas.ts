import type { DispatchOrder } from "@/lib/orders/dispatch-queries";

export type RouteTanda = { tanda: number | null; orders: DispatchOrder[] };

/** A cadet's en-camino orders by tanda (by number; the ones without tanda last), each keeping the board's order. */
export function routeTandas(orders: DispatchOrder[]): RouteTanda[] {
  const groups = new Map<number | null, DispatchOrder[]>();
  for (const o of orders) groups.set(o.tanda, [...(groups.get(o.tanda) ?? []), o]);
  return [...groups.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a - b))
    .map(([tanda, list]) => ({ tanda, orders: list }));
}

/** How buttons and dialogs name a group: "la tanda 3" / "los pedidos sin tanda". */
export const tandaLabel = (tanda: number | null): string => (tanda === null ? "los pedidos sin tanda" : `la tanda ${tanda}`);
