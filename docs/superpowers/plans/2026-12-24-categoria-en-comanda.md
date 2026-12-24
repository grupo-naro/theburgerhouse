# Categoría en la comanda y en las tarjetas — plan

**Spec:** docs/superpowers/specs/2026-12-24-categoria-en-comanda-design.md

## Global Constraints
- Sin migración. Categoría leída en vivo con left join (product_id NULL → sin categoría).
- Orden de grupos: `categories.sort` asc, luego `categories.id`; sin categoría al final.

### Task 1: agrupador puro
- Create `src/domain/category-groups.ts`: `type ItemCategory = { id: number; name: string; sort: number }`;
  `groupByCategory<T extends { category?: ItemCategory | null }>(items: readonly T[]): { category: ItemCategory | null; items: T[] }[]`
  (estable dentro del grupo). Test: `category-groups.test.ts` (orden por sort/id, sin categoría al final, estable, vacío).

### Task 2: comanda
- `PrintableItem.category?: ItemCategory | null`; `kitchenItemBlocks` agrupa, título en mayúsculas negrita tamaño 1,
  numeración corrida. Tests en `print-document.test.ts`.
- `PrintableItemRow.category`, `loadPrintableOrder` con left join products/categories. Int test.

### Task 3: tarjetas
- `SnapshotItem.category?` / `TrackingGroup.category?` (solo vistas del personal); `hydrate` con left join.
  Int test en caja-queries.
- `OrderItems` e `ItemsSummary` renderizan grupos con título `data-testid="category-heading"`. E2E en despacho.
