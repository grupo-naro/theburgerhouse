# Mensaje «pedido en camino» editable — diseño corto

**Fecha:** 2026-12-25 · **Estado:** aprobado por el usuario

## Por qué
El botón «Avisar que salió» abre WhatsApp con un texto fijo. El local quiere un texto propio y poder cambiarlo cuando
quiera, desde Ajustes. Lo editan el **admin y el encargado**.

## Enfoques
1. **Ajuste propio con su tarjeta en Ajustes, visible para admin y encargado (elegido).** Igual que el «Mensaje cuando
   está cerrado» (vacío = mensaje de fábrica), pero en una tarjeta y acción aparte para que el encargado no toque el
   resto de los ajustes.
2. Meterlo en el formulario general de Ajustes: el encargado no lo vería (ese formulario es solo del admin). Descartado.
3. Texto fijo en el código: no lo pueden cambiar ellos. Descartado.

## Diseño
- Clave `on_the_way_message`; campo `onTheWayMessage`; hasta 500 caracteres; vacío (o solo espacios) = mensaje de fábrica.
- Mensaje de fábrica (exacto, con dos saltos de línea):
  `TU PEDIDO ESTÁ EN CAMINO🛵` / `Por favor esperar atentx al delivery, te lo agradecemos, que lo disfrutes y no olvides etiquetarnos en instagram*🍔🍟` / `Theburgerhouse_828📲`
- Tarjeta «Mensaje de pedido en camino» en Ajustes (admin y encargado), botón «Guardar mensaje». Acción `managerAction`.
- «Avisar que salió» (Listos · Delivery y En camino, en todos los tableros) usa el mensaje guardado, leído del DB en
  cada carga de la pantalla; los saltos de línea viajan en el link de WhatsApp.
- Sin migración (tabla `settings` clave/valor).
