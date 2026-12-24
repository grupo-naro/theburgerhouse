# Tiempo estimado manual — diseño corto

**Por qué:** el dueño no quiere que el tiempo que ve el cliente se calcule ni se mueva solo (mediana de la cocina, cola, margen de viaje). Lo pone él.

**Qué:** en Ajustes, dos rangos a mano: **Retiro desde–hasta** y **Delivery desde–hasta** (minutos enteros 5–240, "desde" menor que "hasta"; por defecto 40–50 y 55–65). Eso es exactamente lo que ve el cliente (cartel de la tienda, seguimiento, aviso del pedido). Se van "Tiempo base de preparación" y "Margen de viaje" y todo el cálculo automático (muestras, cola, redondeo).

**Demora (decisión mía, el usuario puede pedir sacarla):** el botón "Demora" del personal sigue sumando sus minutos a los dos rangos y marcando "demorado", porque solo actúa cuando alguien lo aprieta; no es automático. El panel de Demora deja de mostrar "Estimación automática" y muestra el tiempo configurado en Ajustes.

**Datos:** claves nuevas en `settings`: `estimate_takeaway_low/high`, `estimate_delivery_low/high`; un par inválido guardado cae a su valor por defecto. Las claves viejas quedan sin uso. Sin migración.
