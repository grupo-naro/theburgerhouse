# El envío se maneja por fuera del sistema — diseño corto

**Fecha:** 2026-12-22 · **Tamaño:** cambio mediano (diseño corto) · Reemplaza la parte "la cajera carga el envío" de `2026-12-08-envio-por-zona-design.md`.

## Por qué
Cargar el precio del envío en cada delivery le suma trabajo a la cajera. El local prefiere arreglar el envío (monto y
cobro) por fuera, entre la cajera, el cliente y el cadete. El sistema solo maneja la comida.

## Qué cambia
**Cajera**
- Sale el campo obligatorio "Precio del envío" al aprobar un delivery, y el campo para corregirlo mientras el pedido
  se prepara o está listo. Un delivery se aprueba igual que un takeaway (con "verifiqué la transferencia" si
  corresponde).
- El servidor deja de aceptar un envío al aprobar o editar: los pedidos nuevos quedan siempre con el envío
  "sin definir" (`delivery_fee = 0`, `delivery_fee_set = false`).

**Cliente**
- Sigue viendo "Envío: a confirmar según la zona", también después de aprobado; el total es el de los productos.
- El aviso de transferencia ("El envío se le paga al repartidor…") queda como está.

**Tickets**
- Ticket del cadete: una línea recordatoria **"Envío: aparte, según la zona"** en todo delivery con el envío sin
  definir. Desaparecen "Cobrar envío" y "Rendir al local" (con envío 0, lo que cobra es lo que rinde).
  En efectivo sigue "Efectivo: cobrar $productos".
- Ticket del cliente: con el envío sin definir dice "Envío: a confirmar según la zona" (hoy diría "sin cargo").

**Delivery y rendición**
- Con envío 0 las cuentas ya existentes dan lo correcto solas: en efectivo el cadete cobra y rinde el total de
  los productos; en transferencia no cobra nada. Desaparece "Cobra a los clientes… (los envíos son del cadete)".

## Fuera de alcance / sin cambios
- Pedidos ya existentes: conservan su envío, su total y sus tickets.
- Sin migración: las columnas `delivery_fee` y `delivery_fee_set` quedan (el guard de deploy además bloquea DROP).
- La lógica de envío en el dominio (`cashDue`, `cashToStore`, rendiciones) queda como está: sirve para los pedidos
  viejos y da el resultado correcto con envío 0.

## Enfoques considerados
1. **Elegido: sacar el campo y dejar el envío siempre sin definir.** Poco código, reversible, sin migración.
2. Borrar toda la lógica de envío del sistema: mucho más cambio y rompería cómo se ven los pedidos viejos.

## Decisiones del builder
- Textos exactos fuera de los citados.
- Qué tests viejos del envío cargado se reescriben o se borran.
