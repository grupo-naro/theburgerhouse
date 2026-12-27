# Tablero general con buscador — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/despacho` («Tablero general») opens for cajera and encargada_delivery, shows approval + every lane + (when searching) today's delivered/cancelled, with a search bar that filters it all in place.

**Architecture:** client-side filter over what the page already loads. A pure `src/lib/despacho/search.ts` (match + board filter), a server query for today's closed orders, a client `GeneralBoard` wrapper that holds the query and renders CajaBoard (pending only) + DispatchBoard (`query` prop) + closed list. Alerts always read the unfiltered data.

**Tech Stack:** Next.js 16 / React 19, Drizzle, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-27-tablero-general-buscador-design.md`

## Global Constraints
- Copy: placeholder «Buscar pedido: número o nombre»; empty result «No hay pedidos con «{q}».»; read-only approval note «La aprueba la cajera»; closed section title «Entregados y cancelados de hoy».
- Match: `^#?\d+$` → exact number; otherwise case- and accent-insensitive substring of customerName or deliveryName. Blank → everything.
- Permissions unchanged server-side; buttons follow `capabilitiesFor(role)`. Encargada: pending cards without actions.
- Station: cajera needs a Mostrador station, encargada a Delivery station (same as their workspaces); managers none.
- Ready / new-order alerts never react to the filter.
- `/caja` keeps redirecting staff (unchanged).

## Review Focus
1. Clearing the search must not flash/sound ready orders as new (alerts use unfiltered board).
2. Delivery selection / assign bar while filtering: selection must not be pruned by the filter.
3. En camino groups with no matching order disappear while searching.
4. Encargada at a Mostrador station / cajera at a Delivery station → /estacion like the workspaces.
5. `#30` and `30` and ` 30 ` all find order 30; `30` does not match a name containing "30" ... (number rule wins).

---

### Task 1: search rule (pure)
**Files:** Create `src/lib/despacho/search.ts`, test `src/lib/despacho/search.test.ts`.
**Produces:** `normalizeQuery(q: string): string`; `matchesOrder(o: { number: number; customerName: string | null; deliveryName?: string | null }, q: string): boolean`; `filterBoard(b: DispatchBoard, q: string): DispatchBoard` (filters preparing, ready.delivery/takeaway, pickup, enRoute orders and drops empty groups; tandas/cadets/freePager untouched; blank q returns `b` itself).
- [ ] tests: `#30`/`30`/` 30 ` match number 30 only; `jose` matches «José Pérez»; deliveryName matches; blank matches all; filterBoard drops a cadet group with no match and returns same object for blank.
- [ ] RED → implement → GREEN.

### Task 2: today's closed orders
**Files:** `src/lib/orders/caja-queries.ts` (+ int test in `caja-queries.int.test.ts`).
**Produces:** `listClosedToday(db, { now?: Date }): Promise<CajaOrder[]>` — status entregado|cancelado, `business_date = businessDateFor(now, await getBusinessDayCutoff(db))`, newest first, limit 300, every channel.
- [ ] int test: an entregado and a cancelado of today are listed newest first; yesterday's and an en_preparacion are not.
- [ ] RED → implement → GREEN.

### Task 3: access and nav
**Files:** `src/lib/caja/workspaces.ts` (+test), `src/lib/caja/nav.ts` (+test), `src/lib/auth/workspace.ts` (`requireGeneralBoard(path)`), `src/app/(staff)/despacho/page.tsx`, e2e that expected the redirect (`caja-chrome.spec.ts:101`, `sector-workspaces.spec.ts:157/165`).
- `legacyRedirectTarget("despacho", cajera|encargada_delivery)` → null; `"caja"` unchanged.
- nav: cajera (Mostrador station or none) and encargada get «Tablero general» (`/despacho`) after Pantalla.
- `requireGeneralBoard`: session (cajera, encargada_delivery, admin, encargado); managers pass; staff → `requireWorkspace(ownSector, …)` station rule.
- [ ] unit RED → GREEN; update the two e2e expectations.

### Task 4: GeneralBoard UI
**Files:** Create `src/components/despacho/general-board.tsx`; modify `dispatch-board.tsx` (`query?: string` prop → render from `filterBoard(board, query)`, alerts/prune/title from `board`), `caja-board.tsx` / `pending-section.tsx` / `order-card.tsx` (`readOnly` → «La aprueba la cajera», testid `approve-readonly`), `despacho/page.tsx` (loads menu, pending `listPendingApproval(db,{now})`, closed `listClosedToday`, wraps in `EditorMenuProvider`).
- Search input testid `board-search`, clear button `board-search-clear`, Esc clears; empty message testid `board-search-empty`; closed section testid `closed-today` (only while searching) using RecentSection cards.
- [ ] e2e `e2e/tablero-general.spec.ts`: cajera opens /despacho from the nav; searching `#N` shows only that card (pending, preparing or en camino); a name finds it; an entregado order appears in «Entregados y cancelados de hoy» only while searching; ✕ restores; encargada sees the pending card with «La aprueba la cajera» and no Aprobar.
- [ ] RED → implement → GREEN; related e2e (despacho-*, caja-chrome, sector-workspaces) green; docs (guías cajera + encargada, UAT row G1); commit.
