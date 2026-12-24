# Corregir la asignación — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** Cambiar cadete / Volver a Listos en En camino (por tanda y por pedido) y tanda editable en En camino.
**Spec:** docs/superpowers/specs/2026-12-23-corregir-asignacion-design.md

## Global Constraints
- Notas de evento exactas: `Cambio de cadete: <nuevo> (antes: <viejo>)`, `Volvió a Listos (corrección de asignación)`.
- Todo o nada; hasta 50 pedidos; cadete inactivo → `CADET_INACTIVE`.
- Acciones nuevas registradas en `surface.ts` (DELIVERY) y doc regenerado.

## Review Focus
- Efectivo a rendir de los dos cadetes después de mover un pedido en efectivo.
- Un pedido que ya se entregó mientras se abría el diálogo → rechazo claro, nada cambia.
- Mover al mismo cadete → aviso, sin evento.
- El reloj de En camino no se reinicia al cambiar de cadete.
- Sector equivocado → WRONG_SECTOR.

### Task 1: dominio (`src/lib/orders/reassign.ts` + int test)
- `changeCadet(db, {orderIds, cadetId, userId, sector}) → DispatchResult<{cadet, moved: number[]}>`
- `undoAssignment(db, {orderIds, userId, sector}) → DispatchResult<{returned: number[]}>`
- `setOrderTanda` acepta también en_camino.
- Int tests: mueve y deja evento + efectivo en el tablero; todo o nada; inactivo; mismo cadete; sector; volver a Listos sin cadete y con evento; tanda en camino.

### Task 2: acciones (`despacho/actions.ts`) + surface
- `changeCadetAction`, `undoAssignmentAction` con `authorize(DELIVERY_ROLES)`; int tests de rol.

### Task 3: UI (`en-route-card.tsx` + diálogo) + e2e
- Pedidos de cada cadete agrupados por tanda; cabecera de tanda con "Cambiar cadete" y "Volver a Listos"; cada pedido con los mismos dos botones y su campo de tanda.
- Diálogo `change-cadet-dialog` (elegir cadete) y confirmación `undo-dialog`.
- E2E: tanda entera pasa a otro cadete; pedido suelto vuelve a Listos; el efectivo se mueve.
