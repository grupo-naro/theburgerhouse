# Viajes del cadete — diseño corto

**Pedido (dueña, 26/12/2026):** desde Rendición tiene que poder ver, después, con qué pedidos salió cada
cadete: de quién era el pedido, adónde fue, qué llevaba y cómo pagó. Hoy solo se ve en el momento; el
comprobante muestra "#21" y los pedidos pagados por transferencia no aparecen en ninguna parte de Rendición.

## Approaches

- **A. Solo completar el comprobante** (cliente + dirección por pedido). Rápido, pero los viajes pagados
  por transferencia siguen sin verse.
- **B. A + «Viajes del día» en la pantalla del cadete** — elegido por el usuario. Lista de todos los pedidos
  que llevó ese día (efectivo y transferencia), con día elegible.
- (Descartado) Registro nuevo de viajes en la base: no hace falta, los datos ya están en `orders` y
  `order_events`.

## Diseño

- **Viajes del día** (`/delivery/rendicion?cadet=N&dia=YYYY-MM-DD`), en el detalle del cadete, entre «En ruta»
  y «Rendiciones anteriores». Mismos roles que Rendición (cajera, encargada_delivery, encargado, admin).
- Un viaje = pedido de delivery con `cadet_id = N`, `business_date = día`, estado `en_camino` o `entregado`.
  Se usa el día comercial (corte `business_day_cutoff`, 06:00) como la numeración de pedidos, así un turno
  que pasa la medianoche queda en un solo día y el "#21" coincide.
- Cada fila: número, cliente, dirección (+ entre calles y notas), productos, cómo pagó (efectivo $X /
  transferencia / transferencia $X + efectivo $Y), hora en que salió (último evento a `en_camino`) y hora de
  entrega o «En camino».
- Resumen arriba: cantidad de viajes y efectivo cobrado (parte en efectivo de los entregados).
- Día: por defecto hoy (día comercial). Un `dia` inválido o futuro cae en hoy. Navegación «Día anterior» /
  «Día siguiente» y un selector de fecha (form GET).
- **Comprobante**: «Pedidos rendidos» pasa a una línea por pedido: `#21 · Cliente · Dirección`.

## Límites (decisión del builder)

- Un pedido que volvió («no se pudo entregar») pierde el cadete (`cadet_id` se limpia), así que no figura
  como viaje de ese cadete. Aceptado: la lista es de lo que llevó y entregó / está llevando.
- Sin migraciones.
