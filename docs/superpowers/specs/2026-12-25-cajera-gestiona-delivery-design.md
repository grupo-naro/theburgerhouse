# La cajera también gestiona el delivery — diseño corto

**Fecha:** 2026-12-25 · **Estado:** aprobado por el usuario

## Por qué
En los turnos con poco personal (mañana, mediodía) quedan dos chicas con rol cajera haciendo todo. Hoy la cajera
solo tiene Venta, Mostrador y Llamadores; la logística del delivery (asignar cadete, despachar, entregar) y la
Rendición son de la encargada de delivery en una PC de Delivery. La clienta quiere que las cajeras puedan hacer
todo desde el mostrador. Decisión del usuario: **siempre** (sin interruptor) y **con Rendición**.

## Enfoques
1. **Cajera en PC de Mostrador = sin restricción de sector (elegido).** Hace toda tarea sobre cualquier pedido,
   como el encargado en los tableros, pero sigue necesitando estación (los tickets salen por la impresora de esa
   PC). Cambio chico y en un solo lugar de la regla.
2. Permitir a la cajera sentarse en una PC de Delivery: tendría que cambiar de estación todo el tiempo y ahí no
   imprime ni vende. Descartado.
3. Darle a la cajera los permisos del encargado: vería Vista general, Tablero general y Administración, más de lo
   pedido. Descartado.

## Diseño
- `actorSectorFor("cajera", "mostrador")` → sector `null` (sin restricción). Sin estación → STATION_REQUIRED;
  en PC de Delivery → sigue sin estar permitido (WRONG_SECTOR), `stationAllowedForRole` no cambia.
- Guardia de pantallas (`requireWorkspace`): la cajera en PC de Mostrador entra a Gestión Delivery y Rendición.
- Acciones: asignar cadete, cambiar cadete, deshacer asignación, tandas y rendir aceptan `cajera`.
- Tablero: la cajera tiene todas las capacidades (como admin/encargado).
- Menú de la cajera: Venta, Mostrador, Llamadores, Gestión Delivery, Rendición, Pantalla.
- En Gestión Delivery la cajera sigue escuchando el aviso de pedidos nuevos de la app (es la que aprueba).
- No cambia: encargada de delivery, encargado, admin, cocina. Sin migración.
- Superficie de seguridad, pruebas (unit, int, e2e) y guías actualizadas.
