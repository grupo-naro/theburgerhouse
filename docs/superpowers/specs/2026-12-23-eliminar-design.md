# Eliminar: categorías, productos, modificadores, grupos, cadetes y stock

## Por qué

El admin solo puede desactivar, y lo desactivado sigue en el panel. Con una carta grande eso se vuelve ruido. El dueño quiere eliminar lo que ya no usa: categorías, productos, modificadores, grupos, cadetes y artículos de stock.

## Qué se decidió (aprobado por el dueño, 2026-12-23)

- **Botón "Eliminar"** con confirmación ("¿Eliminar X? No se puede deshacer"). Lo eliminado desaparece del panel, de la tienda, de la caja y de despacho.
- **Borrado lógico.** Cada tabla tiene `deleted_at` y eliminar también pone `active = false`. La tienda, la caja y despacho ya ignoran lo inactivo. El historial queda intacto: pedidos, estadísticas, rendiciones y movimientos de stock.
- **Nombres libres.** Se puede crear algo nuevo con el nombre de uno eliminado. Los únicos (slug de categoría, producto por categoría, grupo, modificador por grupo, artículo de stock) pasan a ser índices parciales `WHERE deleted_at IS NULL`, con el mismo nombre de índice.
- **Categoría:** elimina también sus productos. El aviso dice cuántos son.
- **Producto dentro de un combo:** no se puede eliminar. Error: "Está dentro del combo X: sacalo del combo primero". Vale también al eliminar una categoría que tenga un producto así.
- **Producto:** al eliminarlo se desvincula su bebida de stock (`stock_item_id = null`).
- **Grupo:** elimina sus modificadores y lo saca de todos los productos (se borran las filas de `product_modifier_groups`).
- **Artículo de stock:**
  - Si lo usa un producto **activo** y no eliminado, da error: "Hay un producto que actualmente está vinculado a este stock: *nombre*".
  - Si el producto está pausado, se desvincula y el artículo se elimina.
- **Cadete** (decisión mía): no se puede eliminar con pedidos en camino ni con efectivo sin rendir.

## Fuera de alcance

- Restaurar lo eliminado.
- Eliminar usuarios, estaciones y promos.

## Para quien lo construye

- Todo lo que el panel lista, abre o modifica ignora lo eliminado:
  - Abrir algo eliminado da 404.
  - Activar, mover o editar algo eliminado da "no existe".
  - Los selectores (opciones de combo, productos del grupo, bebidas vinculables, cadetes de despacho, artículos de reponer y de historial) no lo ofrecen.
- Las vistas históricas siguen mostrando los nombres: estadísticas, historial de stock y rendiciones.
