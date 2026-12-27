# Retiros de la app en «Listos · Mostrador / Retiro» — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** an app takeaway order still in `en_preparacion` shows in the «Listos · Mostrador / Retiro» lane (tagged «En cocina»), not in «En preparación», on every board that has the counter lane.

**Architecture:** presentation only. `getDispatchBoard` and order statuses are untouched (Pantalla, tracking and the ready alert keep working on real statuses). One pure rule in `src/lib/despacho/lanes.ts` partitions `board.preparing`; the board, the lane counts and the phone tab badges all use it.

**Tech Stack:** Next.js 16 / React 19, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-27-retiro-app-en-listos-design.md`

## Global Constraints
- Order status never changes because of this feature (still `en_preparacion` until «Listo»).
- Moves only `channel === "web" && fulfillment === "takeaway"` (same predicate as `takesPickupPager`).
- Moves only where the counter lane exists: `sector !== "delivery"` (Mostrador and admin general view). The delivery sector board is unchanged.
- Chip copy: «En cocina». Lane order: ready cards first, then «En cocina» cards, each oldest first (input order).
- UI copy es-AR.

## Review Focus
1. A phone Mostrador tab showing only «En preparación» must not show the moved order, and the «Listos» tab must (moving is per sector, not per visible tab).
2. Pressing «Listo» on a moved card: it stays in the same lane and becomes the normal ready card (no flicker to «En preparación»).
3. The ready alert / sound must not fire for «En cocina» cards — only when they really become ready.
4. Delivery sector board: a web takeaway in preparation stays in «En preparación».
5. Counter (Venta) takeaway sales in preparation stay in «En preparación».

---

### Task 1: Partition rule and counts

**Files:**
- Modify: `src/lib/despacho/lanes.ts`
- Test: `src/lib/despacho/lanes.test.ts`

**Interfaces:**
- Produces:
  - `appPickupMovesToReady(sector: Sector | null): boolean` — `sector !== "delivery"`.
  - `splitPreparing(preparing: DispatchOrder[], move: boolean): { kitchen: DispatchOrder[]; appPickup: DispatchOrder[] }` — when `move` is false, `appPickup` is `[]`.
  - `laneCounts(b: DispatchBoard, opts?: { moveAppPickup?: boolean }): LaneCounts` — with `moveAppPickup`, `preparing` excludes and `readyCounter` / `ready` include the moved orders. Default false (current behaviour).

- [ ] **Step 1: failing tests** in `lanes.test.ts`:
  - `splitPreparing` with `[web takeaway #1, web delivery #2, counter takeaway #3]`, move=true → `kitchen` ids `[2,3]`, `appPickup` ids `[1]`; move=false → kitchen all three, appPickup `[]`.
  - `laneCounts(b, { moveAppPickup: true })` where preparing = `[web takeaway, web delivery]`, ready.takeaway = 1 → `preparing: 1, readyCounter: 2, ready: readyDelivery + 2`.
  - `appPickupMovesToReady("delivery") === false`, `("mostrador")` and `(null)` true.
- [ ] **Step 2:** `pnpm vitest run src/lib/despacho/lanes.test.ts` → FAIL (not exported).
- [ ] **Step 3:** implement in `lanes.ts` (import `takesPickupPager` predicate logic inline, no client import from a component — define `isAppPickup(o)` in lanes.ts and have `takesPickupPager` keep its own one-liner).
- [ ] **Step 4:** rerun → PASS.

### Task 2: Board and phone tabs use the rule

**Files:**
- Modify: `src/components/despacho/dispatch-board.tsx`, `src/components/despacho/preparing-card.tsx`, `src/components/staff/sector-workspace.tsx`
- Test: `e2e/pickup-pager.spec.ts` (new test)

**Interfaces:** Consumes Task 1. `PreparingCard` gains `inPickupLane?: boolean` → renders `<Chip data-testid="in-kitchen-chip">En cocina</Chip>` and `data-lane="ready-counter-kitchen"` on the article.

- [ ] **Step 1: failing e2e** `"an accepted app takeaway order waits in Listos · Mostrador / Retiro, tagged En cocina, and stays there once ready"` (cajera, `openRetiro`):
  - `placeApproved({ fulfillment: "takeaway" })` and `placeApproved({ fulfillment: "delivery" })`.
  - `page.getByTestId("lane-ready-counter")` contains the takeaway card with `in-kitchen-chip` text «En cocina» and a `pickup-pager` button; `lane-preparing` does not contain it but contains the delivery one.
  - Click the card's «Listo» button → card in `lane-ready-counter` without `in-kitchen-chip` and with `call-pickup`.
  - Order status in DB went `en_preparacion` → `listo_despacho` only after «Listo».
- [ ] **Step 2:** `CI=1 pnpm exec playwright test e2e/pickup-pager.spec.ts` → new test FAILS.
- [ ] **Step 3:** in `DispatchBoard`: `move = appPickupMovesToReady(sector)`, `{kitchen, appPickup} = splitPreparing(board.preparing, move)`, `counts = laneCounts(board, { moveAppPickup: move })`; preparing lane maps `kitchen`; counter lane maps `board.ready.takeaway` (CounterReadyCard) then `appPickup` (PreparingCard with the same props it gets in the preparing lane + `inPickupLane`). In `sector-workspace.tsx` `tabCount`: preparing = `splitPreparing(...).kitchen.length`, mostrador ready += `appPickup.length` (sector-aware via `appPickupMovesToReady`).
- [ ] **Step 4:** rerun the spec → PASS; also `e2e/despacho-*.spec.ts e2e/mostrador-*.spec.ts e2e/sector-*.spec.ts` stay green; `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm lint`.
- [ ] **Step 5:** docs — guía cajera paragraph «Retiros de la app en Listos», UAT row M16; commit.
