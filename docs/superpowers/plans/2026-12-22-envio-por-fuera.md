# El envío por fuera del sistema — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The cashier no longer types the envío; new delivery orders keep it "sin definir" forever, and the delivery ticket carries the reminder "Envío: aparte, según la zona".

**Architecture:** Remove the input end to end (caja approve UI + action + core, the despacho correction field + action + core). The fee columns stay; new orders keep `delivery_fee = 0, delivery_fee_set = false`, so the existing money rules (`cashDue`, `cashToStore`, settlements) already give "only the products". Old orders keep their fee and render as before.

**Tech Stack:** Next.js 16, React 19, Drizzle/Postgres, zod, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-envio-por-fuera-design.md`

## Global Constraints
- No migration, no column drop. Old orders (fee set) keep their tickets and numbers.
- Copy (exact): delivery ticket reminder `Envío: aparte, según la zona`; customer ticket / totals with an undecided fee `Envío: a confirmar según la zona`; despacho read-only label with an undecided fee `Envío: aparte, según la zona`.
- Remove `setDeliveryFeeAction` from `src/lib/security/surface.ts` and regenerate the doc (`UPDATE_SURFACE_DOC=1 pnpm test:security`).
- Never run int tests during an e2e run. Commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; do not push.

## Review Focus
1. A stale caja tab (old JS) still sends `deliveryFee` on approve: the server must ignore it (fee stays undecided), not fail.
2. Old orders with a fee set: tickets still print `Envío: $X`, `Cobrar envío`, `Rendir al local` as before.
3. A cash delivery order with undecided fee: the cadet ticket says `Efectivo: cobrar $productos` and the reminder; the settlement amount is the products.
4. The encargada / despacho cards no longer offer an input anywhere.
5. Customer tracking after approval still says "A confirmar según la zona".

---

### Task 1: Approve without envío (caja)
**Files:** `src/lib/orders/approve-order.ts`, `src/app/(staff)/caja/actions.ts`, `src/lib/caja/approval.ts`, `src/components/caja/order-actions.tsx`, `src/components/caja/order-card.tsx`; tests `approve-order.int.test.ts`, `src/app/(staff)/caja/actions.int.test.ts`, `src/lib/caja/approval.test.ts`, e2e `e2e/helpers/caja.ts`, `e2e/helpers/despacho.ts` and the specs that use their fee.

- `approveOrder` input loses `deliveryFee`; no "fee required" refusal; no fee write. Approve schema in the action drops `deliveryFee` (zod strips unknown keys, so an old client's extra field is ignored).
- `approvalState` loses `needsFee`/`feeValid`; delete `FEE_HINT`, `FEE_PESOS_MAX`, `parseFeePesos`. `OrderActions` loses `fee`; `onApprove(paymentVerified)`.
- [ ] Failing tests: approve-order int — "a delivery order is approved without an envío: it stays undecided (fee 0, set false) and the total is the products"; "an envío sent by an old client is ignored". Delete the old "fee required / fee written" cases. approval.test — no fee states. Run `pnpm vitest run src/lib/caja` and the int file → FAIL.
- [ ] Implement; run → PASS; tsc clean.
- [ ] e2e helpers: `approveCard`-style helpers stop typing a fee; `placeApproved` fixtures use `deliveryFee: 0, deliveryFeeSet: false`. Update specs that expected a fee (`despacho-flow`, `journey-delivery`, `rendicion-flow`, `sector-workspaces`) to the new numbers (cash = products; `cash-collect` line gone).
- [ ] Commit `feat(caja): delivery orders are approved without an envío (it is arranged outside the system)`

### Task 2: No envío correction in despacho
**Files:** delete `src/lib/orders/delivery-fee.ts`, `delivery-fee.int.test.ts`, `delivery-fee-action.int.test.ts`; `src/app/(staff)/despacho/actions.ts` (drop `setDeliveryFeeAction`), its int test; `src/components/despacho/delivery-fee-field.tsx` → read-only `DeliveryFeeLabel({ fee, feeSet })` (`data-testid="delivery-fee-readonly"`), its unit test; `preparing-card.tsx`, `delivery-ready-card.tsx`; `surface.ts` + doc.
- `feeLabel(fee, feeSet)`: undecided → `Envío: aparte, según la zona`; 0 → `Envío: sin cargo`; else `Envío: $X`.
- [ ] Failing unit test for `feeLabel`; run → FAIL. Implement; delete the correction code and tests; regenerate the surface doc.
- [ ] e2e `sector-workspaces` fee-correction test → assert the read-only label `Envío: aparte, según la zona` and no `delivery-fee-input`.
- [ ] Commit `feat(despacho): the envío is no longer corrected in the system`

### Task 3: Tickets
**Files:** `src/domain/print-document.ts` (`PrintableOrder.deliveryFeeSet: boolean`), `src/lib/orders/printable.ts`, fixtures that build `PrintableOrder`; tests `print-document.test.ts`, `printable.test.ts`, e2e `journey-delivery.spec.ts`.
- Totals: delivery + undecided → `Envío: a confirmar según la zona` (both tickets).
- Delivery ticket: undecided → add `Envío: aparte, según la zona` (bold) after the payment line; `Rendir al local` only when `deliveryFee > 0 && due > 0`. Fee-set orders unchanged.
- [ ] Failing tests (cash undecided: `Efectivo: cobrar $total`, reminder, no `Rendir`, no `Cobrar envío`; transfer undecided: payment line + reminder only; fee-set order: unchanged lines; customer ticket undecided: `Envío: a confirmar según la zona`). Run → FAIL. Implement → PASS.
- [ ] e2e `journey-delivery` ticket assertions (`Env¡o: aparte, seg£n la zona` in cp858 — check the encoding of `ú` in an existing assertion before writing it).
- [ ] Commit `feat(print): the delivery ticket reminds that the envío is arranged apart`

### Final
- [ ] `pnpm test`, int, `pnpm test:security`, `pnpm lint`, tsc, then full `CI=1 pnpm e2e` (not overlapping).
