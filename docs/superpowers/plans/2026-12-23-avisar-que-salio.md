# Avisar que salió — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** botón "Avisar que salió" (wa.me con texto) en los pedidos de delivery de Listos · Delivery y En camino.
**Architecture:** helper puro de link + campo `whatsapp` en `DispatchOrder` + un componente reutilizado por las dos tarjetas.
**Tech Stack:** Next 16 / React 19, Drizzle, vitest, Playwright.
**Spec:** docs/superpowers/specs/2026-12-23-avisar-que-salio-design.md

## Global Constraints
- Texto exacto: `Tu pedido de The Burger House ya salió y va en camino 🛵`
- Botón: texto `Avisar que salió`, `data-testid="notify-customer"`, aria-label `Avisar al cliente que salió el pedido #<n>`, `target="_blank" rel="noopener noreferrer"`.
- Sin número válido (whatsappHref null) → no se renderiza.

## Review Focus
- La tarjeta de Listos es un `<label>` seleccionable: tocar el link no debe marcar/desmarcar la tarjeta (stopPropagation + el link es interactivo).
- Número con espacios/guiones/+ → solo dígitos en el link.
- Pedido sin WhatsApp → sin botón, sin error.

### Task 1: link y datos
**Files:** Create `src/lib/despacho/notify.ts`, `src/lib/despacho/notify.test.ts`; Modify `src/lib/orders/dispatch-queries.ts` (+`whatsapp: string | null` en `DispatchOrder` y `toDto`), `src/lib/orders/dispatch-queries.int.test.ts`.
**Produces:** `ON_THE_WAY_MESSAGE: string`, `onTheWayHref(whatsapp: string | null): string | null`.
- [ ] Test unit: `onTheWayHref("+54 9 11 5555-1234")` = `https://wa.me/5491155551234?text=` + encodeURIComponent(mensaje); `onTheWayHref(null)` y `onTheWayHref("123")` = null. Ver que falla.
- [ ] Implementar con `whatsappHref`. Ver que pasa.
- [ ] Int test: un pedido listo de delivery en el tablero trae `whatsapp` con los dígitos del cliente. Ver que falla, agregar el campo, ver que pasa.

### Task 2: botón en las dos tarjetas
**Files:** Create `src/components/despacho/notify-customer-link.tsx`; Modify `delivery-ready-card.tsx` (Body, debajo de la dirección), `en-route-card.tsx` (RouteOrder, debajo de la dirección); Test `e2e/despacho-flow.spec.ts`.
- [ ] E2E: pedido listo de delivery → en su tarjeta, `notify-customer` con href `https://wa.me/<dígitos>?text=...ya%20sali...`; tocarlo no selecciona la tarjeta (no aparece `assign-bar`); asignado a un cadete → el `route-order` también tiene el link. Ver que falla.
- [ ] Componente + uso en las dos tarjetas. Ver que pasa; lint, tsc, unit, int, spec de despacho.
- [ ] Commit.
