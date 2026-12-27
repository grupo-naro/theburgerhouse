# Llamador en pedidos de la app para retirar + Reimprimir en preparación — diseño corto

**Pedido (dueña, 26/12/2026):**
1. Cuando un cliente que pidió por la app «para retirar» llega al local, buscan el pedido y le dan un llamador. El
   sistema tiene que dejar cargar ese número y registrar quién lo atendió (Romina, por ejemplo).
2. En las tarjetas «En preparación», un botón **Reimprimir** para volver a sacar el ticket si falló la impresora,
   para pedidos de delivery y del local.

## Approaches (llamador)

- **Elegido:** botón «Llegó el cliente» en la tarjeta del pedido de la app para retirar. Pide el número de llamador; quién
  atendió = el usuario con la sesión abierta (el usuario confirmó: «ya está el usuario, no tiene que preguntar»).
- Descartado: lista de personal / texto libre para «atendió» (cada una entra con su usuario).
- Descartado: mover el pedido a la pantalla Llamadores (se mezclaría con las ventas de la Venta).

## Diseño

- `orders.attended_by` (FK users, set null): quién atendió al cliente que llegó a retirar. Migración solo con ADD.
- Nuevo índice único parcial `orders_active_pager_unique` sobre `pager_number` (pedidos activos: en_preparacion,
  listo_despacho, para_retirar; cualquier canal). Se mantiene el viejo (solo mostrador) para no tener un DROP en la
  migración. La Venta y «Llegó el cliente» comparten el mismo bloqueo por número y la misma consulta de ocupado, así
  un número no se repite entre una venta y un pedido de la app.
- Núcleo `assignPickupPager`: solo pedidos web, para retirar, en en_preparacion / listo_despacho / para_retirar; sector
  de la tarea «logistics» (el mostrador; cajera, encargado, admin). Guarda llamador + atendió, evento «Llamador N ·
  llegó el cliente», aviso «updated». Se puede corregir el número (mismo pedido no choca consigo mismo).
  Errores: «El llamador N ya está en uso por el pedido #M».
- UI: en las tarjetas del pedido web para retirar (preparación, listos, para retirar), «Llegó el cliente» (o «Cambiar
  llamador» si ya tiene). Diálogo con el número sugerido (el primero libre). La tarjeta muestra el llamador grande (ya
  existe para las ventas) y «Atendió: Nombre».
- **Reimprimir en preparación:** el mismo menú «Reimprimir» de Recientes (ticket cliente / delivery / ambos / cocina) en
  la tarjeta «En preparación», para quien ya puede reimprimir (`canEditContent`: cajera, encargado, admin). Imprime en
  la PC donde se toca, como en Recientes.

## Límites (decisiones del builder)

- La encargada de delivery no reimprime desde la PC de Delivery (esa PC no imprime y el contenido es tarea del
  mostrador), igual que hoy en Recientes.
- «Atendió» no se agrega a las ventas de la Venta (ya se guarda quién hizo la venta).
