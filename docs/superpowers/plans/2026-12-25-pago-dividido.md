# Pago dividido — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Spec:** `docs/superpowers/specs/2026-12-25-pago-dividido-design.md`

## Global Constraints
- Money in integer centavos; the transfer part is whole pesos typed by staff.
- Split = paymentMethod "cash" + transferAmount (0 < T). Migration additive only.

## Review Focus
- Transfer ≥ total → refused (Venta and Cambiar pago): split needs some cash.
- Total grows after the split (add-on) → cash part grows, transfer stays.
- Cambiar pago on an en camino / delivered / cancelled order → refused.
- Delivery ticket already printed → reprinted as TICKET ACTUALIZADO.
- Rendición counts only the cash part.

### Task 1: domain + schema
- `transfer_amount` column + migration 0025; `cashPortion`; `cashDue` / `cashToStore` / settle amount use it; payment label helper.
### Task 2: Venta
- counter schema `paymentMethod: "split"` + `transferAmount`; core stores cash + T; POS «Dividido» UI + chargeState.
### Task 3: Cambiar pago
- core `changePayment(db, {orderId, method, transferAmount?, verified, userId, sector, stationId})`; action; dialog on cards.
### Task 4: display + tickets + e2e + docs
