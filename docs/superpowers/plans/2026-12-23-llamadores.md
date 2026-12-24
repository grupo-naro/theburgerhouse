# Llamadores — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** sección Llamadores (ventas de mostrador) y Mostrador solo con pedidos de la app.
**Spec:** docs/superpowers/specs/2026-12-23-llamadores-design.md

## Global Constraints
- Ruta `/mostrador/llamadores`, etiqueta de menú `Llamadores`, entre Mostrador y lo que sigue.
- Filtro por `channel` con el `scopeFor` existente (counter / web).

## Review Focus
- Una cajera en Llamadores igual se entera de un pedido nuevo de la app (aviso de la barra).
- El link activo del menú en `/mostrador/llamadores` es Llamadores, no Venta.
- Una venta de mostrador lista y para retirar no aparece en Mostrador.

### Task 1: menú
- `src/lib/caja/nav.ts`: `LLAMADORES`; `nav.test.ts` (cajera ve Venta, Mostrador, Llamadores, Pantalla; activo correcto).

### Task 2: página y datos
- `sector-workspace-page.tsx`: config `llamadores` (sector mostrador, channel counter); Mostrador con channel web en tablero y recientes; Llamadores sin pendientes ni fallidos, `ownsOrderAlert` solo en Mostrador.
- `src/app/(staff)/mostrador/llamadores/page.tsx`; `surface.ts` con la página.

### Task 3: e2e
- Nueva spec: venta de mostrador solo en Llamadores; pedido de la app solo en Mostrador; aviso de app en Llamadores. Ajustar specs que buscaban ventas de mostrador en `/mostrador/pedidos`.
