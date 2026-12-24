import { describe, expect, it } from "vitest";
import { order } from "./fixtures";
import { routeTandas, tandaLabel } from "./route-tandas";

describe("routeTandas", () => {
  it("groups a cadet's orders by tanda, by number, without tanda last, keeping the order inside", () => {
    const orders = [order({ id: 1, tanda: 5 }), order({ id: 2, tanda: null }), order({ id: 3, tanda: 3 }), order({ id: 4, tanda: 5 })];
    expect(routeTandas(orders).map((g) => [g.tanda, g.orders.map((o) => o.id)])).toEqual([
      [3, [3]],
      [5, [1, 4]],
      [null, [2]],
    ]);
  });

  it("names the group for buttons and dialogs", () => {
    expect(tandaLabel(3)).toBe("la tanda 3");
    expect(tandaLabel(null)).toBe("los pedidos sin tanda");
  });
});
