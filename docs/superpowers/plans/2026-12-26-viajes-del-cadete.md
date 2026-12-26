# Viajes del cadete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Rendición shows, per cadet and business day, every order he took (cash and transfer) with customer, address, items, payment and times; the settlement receipt lists customer + address per order.

**Architecture:** One read query module (`src/lib/settlements/trips.ts`) over `orders` + `order_events`, reusing `hydrate` from caja-queries; a server-rendered section in the cadet detail driven by `?dia=`.

**Tech Stack:** Next 16, Drizzle, vitest (int), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-viajes-del-cadete-design.md`

## Global Constraints
- No migrations. Money in centavos, formatted with `formatMoney`.
- Day = business date (`businessDateFor(now, cutoff)`, cutoff from `getBusinessDayCutoff`).
- Constant number of queries in `listCadetTrips`.

## Review Focus
- A trip of another cadet or another day never shows.
- Takeaway / cancelled / listo_despacho orders never show.
- `?dia=` garbage or future → today; never throws.
- Split order shows both parts; transfer order shows no cash.
- Receipt for an auto-settlement shows customer and address.

---

### Task 1: `listCadetTrips` + receipt lines (data)
**Files:** Create `src/lib/settlements/trips.ts`, `src/lib/settlements/trips.int.test.ts`; modify `src/lib/settlements/queries.ts` (SettlementLine + customerName/address), `src/lib/rendicion/receipt.ts` (+ test).
**Produces:** `listCadetTrips(db, cadetId, businessDate, now?) => Promise<CadetTrip[]>`, `CadetTrip`, `tripsSummary(trips)`, `parseTripDay(raw, today)`; `Receipt.orderLines: {number, customer, address}[]`.
- [ ] int tests: only own cadet + day + en_camino/entregado; departedAt = en_camino event time; items, payment fields; constant queries. Run, see fail.
- [ ] implement; green. Unit tests for `parseTripDay`, `tripsSummary`, receipt lines.

### Task 2: UI + page
**Files:** Create `src/components/rendicion/cadet-trips.tsx`; modify `cadet-detail.tsx`, `receipt.tsx`, `src/app/(staff)/delivery/rendicion/page.tsx`; e2e `e2e/rendicion-trips.spec.ts`.
- [ ] e2e: cash + transfer delivered orders appear with customer + address; previous day link; receipt line shows customer. Run, see fail; implement; green.
- [ ] guía encargada/cajera paragraph; tsc, lint, unit, int (settlements), rendicion e2e.
