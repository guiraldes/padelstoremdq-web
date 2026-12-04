# Fuente y alcance del catálogo de paletas

- Colección consultada: <https://padelproshop.com/es-ar/collections/palas-padel>.
- Los registros provienen del endpoint público de productos de Shopify (`/es-ar/collections/palas-padel/products.json`, páginas con `limit=250`).
- Recuento inicial del archivo fuente: 504 publicaciones únicas. Al excluir packs, combos, dúos, tríos y sets quedan 426 publicaciones individuales de paletas.
- Los títulos de publicaciones no equivalen necesariamente a 426 modelos base distintos: puede haber versiones, temporadas o colores como fichas separadas. Se cotejaron los nombres de la tienda y 2 fichas coinciden exactamente; no se reemplazarán sus precios ni stock.
- La extracción contiene 2.652 URLs de fotos en total para las 426 fichas, limitado a un máximo de 10 URLs por ficha. Las imágenes se sirven desde el CDN Shopify `cdn.shopify.com` mediante referencias externas; no se almacenan binarios pesados en MySQL.
- Alejandro autorizó reutilizar comercialmente las fotos del catálogo fuente y pidió mostrar los productos nuevos como consulta de precio y disponibilidad. Por eso no se copian los precios de origen ni se afirma que exista stock.
- No se copian las descripciones comerciales del otro sitio; las fichas incorporan un texto neutral para invitar a consultar detalles por WhatsApp.
- Riesgo operativo: si el origen retira o cambia una imagen de su CDN, esa foto puede dejar de estar disponible. El editor propio conserva la posibilidad de reemplazarla por una imagen cargada localmente.
