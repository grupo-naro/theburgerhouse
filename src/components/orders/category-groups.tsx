import type { ReactNode } from "react";
import { groupByCategory, type ItemCategory } from "@/domain/category-groups";

/**
 * The order lines grouped under their menu category ("HAMBURGUESA SIMPLE + PAPA CHICA" above "Ranchita simple"), the
 * way the kitchen read orders in the old system. Lines without a category (product gone) go last, untitled.
 */
export function CategoryGroups<T extends { category?: ItemCategory | null }>({
  items,
  className = "space-y-2",
  listClassName,
  renderLine,
}: {
  items: readonly T[];
  className?: string;
  listClassName?: string;
  renderLine: (item: T, index: number) => ReactNode;
}) {
  let index = 0;
  return (
    <div role="group" aria-label="Productos" className={className}>
      {groupByCategory(items).map((g) => (
        <section key={g.category?.id ?? "none"} data-testid="category-group" aria-label={g.category?.name}>
          {g.category && (
            <p data-testid="category-heading" className="mb-1.5 border-b-2 border-ink/15 pb-0.5 text-sm font-extrabold tracking-wide text-ink uppercase">
              {g.category.name}
            </p>
          )}
          <ul className={listClassName}>{g.items.map((item) => renderLine(item, index++))}</ul>
        </section>
      ))}
    </div>
  );
}
