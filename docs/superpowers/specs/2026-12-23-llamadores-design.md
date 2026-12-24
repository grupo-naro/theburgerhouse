# Llamadores — diseño corto

**Por qué:** en Mostrador se mezclan los pedidos de la app para retirar con las ventas de mostrador (Venta, con llamador); se amontona todo y un llamador se confunde con otro pedido.

**Qué (aprobado por el usuario):**
- **Llamadores** (`/mostrador/llamadores`, menú: Venta · Mostrador · Llamadores): solo ventas de mostrador (`channel = counter`). Columnas de siempre: En preparación, Listos (llamador grande, "Llamar"), Para retirar ("Entregado"); abajo Recientes de mostrador. Sin pedidos por aprobar; el aviso de pedidos nuevos de la app lo da la barra del personal (sonido + cartel que lleva a Mostrador).
- **Mostrador** (`/mostrador/pedidos`): solo pedidos de la app (`channel = web`): por aprobar, columnas, Recientes (retiro y delivery de la app). Los tickets fallidos siguen acá (son de la estación).
- Roles: cajera, encargado, admin (como Mostrador). Pantalla TV y Venta no cambian. Sin cambios de base.

**Enfoques:** (1) sección propia reutilizando el tablero con filtro por canal — elegido; (2) pestañas dentro de Mostrador — descartado: el usuario pidió una sección como Gestión Delivery; (3) solo resaltar los llamadores en Mostrador — no resuelve la mezcla.
