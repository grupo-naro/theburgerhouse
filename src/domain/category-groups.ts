/** The menu category of an order line, read live from the catalog (only for grouping what the staff reads). */
export type ItemCategory = { id: number; name: string; sort: number };

export type CategoryGroup<T> = { category: ItemCategory | null; items: T[] };

/**
 * Groups order lines under their menu category, in menu order (`sort`, then id), so the kitchen reads
 * "HAMBURGUESAS TRIPLES" above "BACON TRIPLE" and never mixes up look-alike names of different sections.
 * Inside a group the lines keep their order; lines without a category (product gone) go last, untitled.
 */
export function groupByCategory<T extends { category?: ItemCategory | null }>(items: readonly T[]): CategoryGroup<T>[] {
  const groups = new Map<number | null, CategoryGroup<T>>();
  for (const item of items) {
    const category = item.category ?? null;
    const key = category?.id ?? null;
    const group = groups.get(key);
    if (group) group.items.push(item);
    else groups.set(key, { category, items: [item] });
  }
  return [...groups.values()].sort((a, b) => {
    if (a.category === null || b.category === null) return a.category === null ? (b.category === null ? 0 : 1) : -1;
    return a.category.sort - b.category.sort || a.category.id - b.category.id;
  });
}
