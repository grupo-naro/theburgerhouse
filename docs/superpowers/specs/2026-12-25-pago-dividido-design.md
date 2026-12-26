# Pago dividido (transferencia + efectivo) — diseño

**Fecha:** 2026-12-25 · **Estado:** enfoque A aprobado por el usuario

## Por qué
Hay clientes que pagan parte por transferencia y el resto en efectivo (ej. total $40.000: $20.000 + $20.000), en la
Venta del mostrador o en un delivery (lo avisan por WhatsApp). El cliente **no** lo elige en la tienda: lo carga el
personal cuando el cliente lo pide.

## Enfoques
- **A (elegido): el pedido guarda «cuánto se transfirió».** Un pedido dividido es un pedido en **efectivo** con una
  parte ya transferida (`transfer_amount`, centavos, verificada por el personal). El efectivo es lo que falta:
  `total − transfer_amount`. Todo lo que hoy trata al pedido como efectivo (cobro al entregar, cadete, rendición,
  adicionales que se cobran en el acto) sigue funcionando; solo cambian los montos.
- B: una tabla de pagos (N filas). Más flexible, pero obliga a rehacer caja, cadete, rendición, analíticas y tickets. Descartado.
- C: marcar efectivo y anotar. El cadete cobraría de más y la rendición daría mal. Descartado.

## Diseño
**Datos.** Columna `orders.transfer_amount integer NULL` (check `> 0`). Dividido = `payment_method = 'cash'` y
`transfer_amount` no nulo. Migración aditiva (no destructiva).

**Montos (dominio, una sola regla).** `cashPortion(o) = max(0, total − (transfer_amount ?? 0))` para pedidos en
efectivo. `cashDue` (efectivo a cobrar) y `cashToStore` (lo que el cadete rinde: efectivo − envío, nunca negativo)
usan esa porción. Si el total cambia (adicional, envío), la transferencia queda fija y la diferencia es efectivo.
Si la transferencia cubre todo el total, no queda efectivo a cobrar.

**Venta (mostrador).** Tercer botón de pago **Dividido** (en su propia fila, para que los botones no queden angostos a
1024px): «Transferencia $» (entero en pesos, > 0 y menor que el total), «En efectivo: $…», y el vuelto se calcula sobre la
parte en efectivo. Igual que Transferencia en la Venta, lleva el aviso «Verificá la transferencia antes de cobrar» y no una
tilde (decisión de implementación: la Venta ya no usa tilde para transferencia). Con monto faltante o inválido, el botón
Cobrar dice qué falta. La venta nace pagada (como hoy).

**Cambiar pago (pedidos de la app, delivery o retiro).** Botón **Cambiar pago** en la tarjeta mientras el pedido está
Por aprobar, En preparación, Listo o Para retirar (no En camino, no entregado/cancelado). Opciones: Efectivo /
Transferencia / Dividido. Transferencia pide tilde de verificación (queda pagado); Dividido pide monto + tilde
(queda pendiente el efectivo); Efectivo queda pendiente de cobro. Si el pedido ya tenía su ticket de delivery
impreso (aprobado), se reimprime marcado «TICKET ACTUALIZADO» con los montos nuevos. Quedan registrados quién y
cuándo (evento del pedido). Lo pueden hacer quienes cancelan ese pedido (delivery: ambos sectores; retiro: mostrador)
y los managers.

**Mostrar.** Ticket del cliente: «Pago: Transferencia $X (pagado)» / «+ Efectivo $Y (pendiente de cobro | pagado)».
Ticket de delivery: «Pagó por transferencia: $X» y «Efectivo: cobrar $Y» (más «Rendir al local» si hay envío). Si se
divide antes de aprobar, los tickets salen así al aprobar; si es después, el de delivery se reimprime «TICKET ACTUALIZADO». Tarjetas y
diálogo de cobro: el monto en efectivo. Seguimiento del cliente: el método «Transferencia + efectivo».
