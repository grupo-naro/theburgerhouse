import { describe, expect, it } from "vitest";
import { groupByCategory, type ItemCategory } from "./category-groups";

const triples: ItemCategory = { id: 7, name: "Hamburguesas triples +1 papa chica", sort: 2 };
const bebidas: ItemCategory = { id: 3, name: "Bebidas", sort: 5 };
const combos: ItemCategory = { id: 9, name: "Combos", sort: 2 }; // same sort as triples: the lower id goes first

describe("groupByCategory", () => {
  it("groups the lines under their category, in menu order (sort, then id), keeping the order inside each group", () => {
    const items = [
      { n: "coca", category: bebidas },
      { n: "bacon", category: triples },
      { n: "combo", category: combos },
      { n: "cheddar", category: triples },
    ];
    expect(groupByCategory(items).map((g) => [g.category?.name, g.items.map((i) => i.n)])).toEqual([
      ["Hamburguesas triples +1 papa chica", ["bacon", "cheddar"]],
      ["Combos", ["combo"]],
      ["Bebidas", ["coca"]],
    ]);
  });

  it("lines without a category (product gone) go last, in one group without a title", () => {
    const items = [{ n: "x", category: null }, { n: "coca", category: bebidas }, { n: "y" }];
    expect(groupByCategory(items).map((g) => [g.category, g.items.map((i) => i.n)])).toEqual([
      [bebidas, ["coca"]],
      [null, ["x", "y"]],
    ]);
  });

  it("no lines, no groups", () => {
    expect(groupByCategory([])).toEqual([]);
  });
});
