# Llamador retiro app + Reimprimir en preparación — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** staff give a pager to an app takeaway customer who arrives (recording who attended), and reprint tickets from the preparing card.

**Architecture:** additive migration (column + partial unique index); shared pager lock/holder in `pagers.ts`; a core `assign-pickup-pager.ts`; a dispatch Server Action; a dialog on the takeaway cards; `ReprintMenu` reused on `PreparingCard`.

**Spec:** `docs/superpowers/specs/2026-12-26-llamador-retiro-app-design.md`

## Global Constraints
- Migration: ADD only (no DROP/RENAME/SET NOT NULL).
- Pager 1..999; messages es-AR, «El llamador N ya está en uso por el pedido #M».

## Review Focus
- Same pager on a counter sale and an app order at once → refused both ways.
- Re-assigning the same number to the same order → ok.
- Counter order / delivery order / delivered order → refused.
- Delivery-station actor → WRONG_SECTOR.
- Pager frees on entregado/cancelado.

---

### Task 1: schema + shared pager helpers
Files: `src/db/schema.ts`, migration `0026_pickup_pager.sql`, `src/lib/orders/pagers.ts`, `create-counter-order.ts`.
- [ ] int test: a web order holding pager 7 makes a counter sale with 7 fail PAGER_IN_USE; listActivePagers includes it. See fail; implement; green.

### Task 2: core `assignPickupPager`
Files: `src/lib/orders/assign-pickup-pager.ts` + `.int.test.ts`.
- [ ] tests (stored pager + attendedBy + event; in use; same order ok; wrong channel/fulfillment/status; sector delivery refused). See fail; implement; green.

### Task 3: action + board DTO + UI
Files: `src/app/(staff)/despacho/actions.ts`, `src/lib/security/surface.ts`, `dispatch-queries.ts` (`attendedByName`), `pickup-pager-dialog.tsx`, cards.
- [ ] e2e `e2e/pickup-pager.spec.ts`: cajera gives pager to app takeaway order, card shows LLAMADOR + Atendió; taken number refused.

### Task 4: Reimprimir on preparing card
- [ ] e2e: preparing card shows Reimprimir; ticket cliente queues a job.
- [ ] guides + UAT; tsc, lint, unit, int (orders), security, e2e touched specs.
