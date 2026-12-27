# Retiros de la app en «Listos · Mostrador / Retiro» — diseño corto

**Fecha:** 2026-12-27 · **Tamaño:** cambio chico (solo pantalla del Mostrador)

## Intención y por qué
La dueña: en un día de demanda, los pedidos de la app para retirar quedan mezclados con los de envío en
«En preparación». Cuando llega el cliente, la cajera tiene que buscar en toda la columna. Pidió que, una vez
aceptado (e impreso), el pedido para retirar quede directo en «Listos · Mostrador / Retiro», separado del
delivery, y que ahí se le cargue el llamador con el botón violeta «Llegó el cliente».

## Objetivos
- Un pedido **web + retiro** en `en_preparacion` se muestra en el carril «Listos · Mostrador / Retiro», no en
  «En preparación», en todo tablero que tenga ese carril (Mostrador y la vista general de admin).
- Su tarjeta lleva una etiqueta «En cocina» y conserva lo que tenía en preparación: «Listo», «Llegó el
  cliente» (violeta) / «Cambiar llamador», «Reimprimir», agregar productos, confirmar agregados, cancelar.
- Al tocar «Listo» queda en el mismo carril como tarjeta lista de siempre («Llamar / Para retirar»).

## No objetivos / anti-objetivos
- **No cambia el estado del pedido.** Sigue `en_preparacion`: el cliente ve "En preparación" con su tiempo
  estimado (un "Tu pedido está listo" prematuro haría que salga antes de tiempo — anti-objetivo).
- No cambia la Pantalla (TV), ni la alerta/sonido de "listo" (solo suena al pasar de verdad a listo), ni el
  tablero del sector Delivery (allí no hay carril de mostrador: sigue en «En preparación»).
- Las ventas para retirar cargadas en la Venta no se mueven (la clienta habló de los de la app).

## Enfoques considerados
1. Separar «En preparación» en bloques Retiro / Delivery — descartado por el usuario: comprime la página.
2. **Elegido:** mostrar los retiros de la app en «Listos · Mostrador / Retiro» sin cambiar el estado (B).
3. Cambiar el estado a `listo_despacho` al aceptar (A) — descartado: el cliente vería "listo" enseguida.
4. Buscador por número/nombre — no pedido ahora.

## Decisiones del builder (mías)
- Orden dentro del carril: primero los listos (hay que llamarlos), después los «En cocina»; cada grupo del
  más viejo al más nuevo.
- Contadores: el número de «En preparación» y el de «Listos · Mostrador / Retiro» (título del carril,
  contadores de cabecera y la pestaña del celular) cuentan las tarjetas donde se ven.
- Una sola regla pura compartida (`lanes.ts`) decide qué pedidos se mueven, usada por el tablero y las pestañas.
