# Categoría en la comanda y en las tarjetas — diseño

**Por qué:** en la cocina se confundían productos con nombres parecidos entre secciones ("Cheddar doble" de dos
categorías distintas) y eso atrasó pedidos. El sistema anterior mostraba la sección arriba de cada producto.

**Qué:** en el **ticket de cocina** (comanda y comanda de ADICIONAL) y en las **tarjetas** del personal (pendientes de
aprobación y carriles de despacho) los productos se agrupan bajo el nombre de su categoría:

```
HAMBURGUESAS TRIPLES +1 PAPA CHICA
1) BACON TRIPLE
   + CAMBIAR PAPAS GRANDE
BEBIDAS
2) COCA-COLA 500
```

- Grupos en el orden de las categorías en el menú (`categories.sort`, luego id); dentro de cada grupo, el orden de carga.
- Numeración por unidad corrida en el nuevo orden; agregados, nota, "(ADICIONAL n)" y chips como hoy.
- Una línea cuyo producto ya no existe (product_id NULL) va al final, sin título.

**No cambian:** ticket del cliente, ticket de delivery, WhatsApp, seguimiento público.

## Approaches

- **A (elegida): leer la categoría del menú** vía `order_items.product_id → products.category_id → categories`. Sin
  migración, sirve para los pedidos en curso; un renombre se ve en los pedidos abiertos; con el borrado a papelera la
  fila sigue existiendo.
- B: guardar el nombre de la categoría en cada línea al vender. Migración nueva, no cubre pedidos ya cargados.

Aprobado por el usuario el 2026-12-24.
