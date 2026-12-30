# Turnos en Analíticas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** shift-aware analytics (Todo / Mañana / Tarde filter, «Por turno» per-day block with «No trabajó») and cash / transfer per seller.

**Spec:** `docs/superpowers/specs/2026-12-29-turnos-analiticas-design.md`

## Global Constraints
- Setting key `shift_change`, field `shiftChange`, default `"17:00"`, HH:MM, ≠ businessDayCutoff (error «Tiene que ser distinto del cierre del día»).
- URL param `t`: `manana` | `tarde`; anything else = Todo.
- Copy: «Cambio de turno», «Turno mañana», «Turno tarde», «Todo», «Por turno», «No trabajó», «Efectivo», «Transferencia».
- Money split: cash = cash order → `greatest(total − coalesce(transfer_amount,0) − delivery_fee, 0)`, else 0; transfer = `(total − delivery_fee) − cash`.
- Shift of an order: local time of `created_at` (America/Argentina/Buenos_Aires); mañana when `(minutes(local) − minutes(cutoff)) mod 1440 < (minutes(change) − minutes(cutoff)) mod 1440`.
- No DB migration (settings are key/value).

## Review Focus
1. A sale at 00:30 (after midnight, before the 06:00 cutoff) is tarde of the previous business day.
2. Change time earlier than... any change ≠ cutoff works (mod 1440).
3. Days with no orders at all in a shift show «No trabajó» — including days with zero orders in both shifts.
4. KPI comparison (prev period) uses the same shift filter.
5. Split payment: cash + transfer == revenue per seller and per shift.

---

### Task 1: setting
Files: `src/lib/settings/index.ts`, `schemas.ts`, `form-data.ts`, `admin.ts` (+ tests), Ajustes form/page.
- [ ] schema tests: `shiftChange` valid HH:MM accepted; equal to cutoff rejected with the copy; parseSettings default 17:00.
- [ ] implement; `getShiftChange(db)`; field «Cambio de turno» in Ajustes → Pedidos with hint.

### Task 2: shift rule + queries
Files: `src/lib/analytics/shift.ts` (+test), `src/lib/analytics/queries.ts` (+int tests).
- Produces `type Shift = "manana" | "tarde"`, `parseShift(raw): Shift | null`, `shiftOf(localMinutes, cutoff, change): Shift`, `shiftSql(shift, cutoff, change): SQL`.
- `getKpis / getProfit / getPatties / getTopProducts / getHeatmap / getSellers` accept an optional shift filter (`ShiftScope = { shift: Shift | null; cutoff; change }`).
- `SellerRow` gains `cash`, `transfer`. New `getShiftDays(db, period, scope): ShiftDay[]` → `{ date, manana: ShiftTotals | null, tarde: ShiftTotals | null }` (null = no orders), newest first, every date in the period up to today, capped at 62.
- [ ] int tests: 10:00 order is mañana, 18:00 tarde, 00:30 tarde of the previous business day; split payment cash/transfer per seller; a day with only tarde has `manana: null`.

### Task 3: UI
Files: analytics `page.tsx`, `_components/period-bar.tsx`, `_components/blocks.tsx`.
- [ ] e2e `e2e/analytics-turnos.spec.ts`: admin unlocked, seeded orders → «Por turno» shows «No trabajó» for the empty morning, totals per shift, sellers table shows Efectivo/Transferencia; selecting «Turno tarde» filters the KPIs.
- [ ] implement; docs (guía administrador), commit.
