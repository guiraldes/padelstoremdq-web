# Plan — Padel Store MDQ · nuevo sitio

## Contexto
Sitio actual: TiendaNube (tema Toluca) con catálogo de 21 productos, 5 categorías (Paletas, Calzado, Bolsos, Indumentaria, Accesorios), 15+ marcas, 20% OFF por transferencia, 6 cuotas sin interés, envíos a todo el país y local en Neuquén 491, Mar del Plata. WhatsApp 5492236637538 · padelstoremdq@gmail.com · IG @PadelStoreMDQ.

Problemas del sitio actual: portada genérica de plantilla, banners vacíos, grillas repetitivas de productos sin jerarquía, navegación extensa por marca, sin relato de marca ni asesoramiento, sin filtros útiles, tipografía y paleta sin identidad.

## Enfoque de implementación
- **Front-end estático React 19 + Vite + Tailwind v4 + wouter** (sin servidor ni base de datos: no hacen falta para el alcance). El catálogo vive en `client/src/data/products.ts` con datos reales extraídos del sitio actual (nombre, marca, precio, stock, imagen local, ficha técnica de la meta description).
- **Carrito en contexto React con persistencia en localStorage**; checkout armado como mensaje de WhatsApp con productos, cantidades, subtotal, total con transferencia y datos del cliente.
- **Rutas**: `/` (portada), `/tienda` y `/tienda/:categoria` (catálogo filtrable), `/producto/:slug`, `/ofertas`, `/asesor` (quiz "Encontrá tu paleta"), `/nosotros`, `/contacto`.
- **Buscador** en overlay con sugerencias en vivo; **drawer de carrito** global; **header sticky**.
- Imágenes reales de producto descargadas a `client/public/products`; imágenes de ambiente generadas para hero y secciones editoriales.
- Sin backend: el formulario de contacto compone un `mailto:` y ofrece WhatsApp; no se simula un envío exitoso.

## Estructura
```
client/
  index.html              fuentes, metadatos, JSON-LD
  public/products/*.webp  fotos reales
  public/img/*            logo y ambiente generado
  public/manus-routes.json
  src/
    data/products.ts      catálogo, categorías, marcas, helpers de precio
    context/CartContext.tsx
    components/           Header, Footer, CartDrawer, SearchOverlay, ProductCard,
                          SectionHeading, Reveal, BrandMarquee, WhatsAppButton
    pages/                Home, Shop, ProductDetail, Offers, Advisor, About, Contact
    index.css             tokens de diseño, tipografía, utilidades
    App.tsx               rutas + providers
```

## Diseño — "Oro Nocturno"

**Design Movement**: Sport Luxe Noir — la solemnidad de una cancha de cristal de noche combinada con el brillo de trofeo del foil dorado; editorial deportivo de alto rendimiento, no e-commerce genérico.

**Core Principles**
1. Contraste extremo y luz dirigida: casi todo negro carbón, el producto iluminado como en una vitrina.
2. Tipografía de estadio: titulares condensados enormes en mayúsculas, textos cortos; el diseño se lee de lejos.
3. Asimetría editorial: nada de grillas centradas y uniformes; bloques que se salen del margen y mosaicos con jerarquía.
4. El oro es escaso y significativo: solo para acentos, precios y el sello de la marca.

**Color Philosophy**: Negro cancha `#0A0A0B` como el caucho del piso a la noche; marfil `#F2EDE3` como la pelota y el cuero, que evita el blanco frío de las plantillas; oro `#D9B25E → #8A6420` heredado del logo, que comunica trofeo, calidad y pertenencia; azul vidrio `#101A20` para dar profundidad a las superficies de cristal. El verde lima aparece solo en el indicador de stock como guiño a la pelota de pádel.

**Layout Paradigm**: Portada con hero partido en 62/38 donde el titular sangra hacia la izquierda y la paleta flota sobre un halo dorado; cinta infinita de marcas; mosaico de categorías (una tarjeta grande y cuatro menores); secciones separadas por líneas de cancha horizontales y numeradas como un marcador.

**Signature Elements**
- Línea de cancha dorada que atraviesa secciones y se corta en las esquinas.
- Sello circular giratorio "PADEL STORE MDQ · MAR DEL PLATA ·".
- Etiquetas monoespaciadas `01 — PALETAS` con guion largo y contador.

**Interaction Philosophy**: Todo responde con peso y precisión: hover que acerca el producto, bordes que se encienden en oro, botones con barrido de luz. El carrito se siente como guardar la paleta en el bolso, no como un formulario.

**Animation**: Revelado al scroll de 600 ms con `cubic-bezier(.16,1,.3,1)` y 24 px de desplazamiento; marquee de 45 s lineal; flotación del hero de 6 s; zoom de imagen 1.06 en 900 ms; drawer de 420 ms; respeto por `prefers-reduced-motion`.

**Typography System**: Anton para display (mayúsculas, tracking -0.01em, escalas 64–160 px), Manrope para texto (300–800), JetBrains Mono para etiquetas, precios secundarios y numeración. Jerarquía por tamaño y color, nunca por negrita excesiva.

**Brand Essence**: La tienda de pádel que juega en primera: equipamiento de elite y asesoramiento de club en Mar del Plata. *Experta · directa · premium.*

**Brand Voice**: Frases cortas, imperativas, sin relleno. “Subí tu nivel. Nosotros ponemos la paleta.” / “No vendemos paletas: armamos tu juego.” CTAs: “Sumar al bolso”, “Asesorame”, “Ver catálogo”.

**Wordmark & Logo**: wordmark tipográfico "PADEL STORE" en Anton con "MDQ" en oro y un punto pelota; el logo dorado original se usa en footer, favicon y ficha institucional como sello de autenticidad.

**Signature Brand Color**: Oro MDQ `#D9B25E`.


## Extensión — precios ARS con conversión oficial BCRA

- El catálogo activo se lee desde MySQL administrado mediante `server/admin.ts`; el front-end lo consume en `client/src/data/catalog.ts` y el catálogo local queda como respaldo. El proyecto también incluye la administración en `/admin`.
- Para las 436 paletas activas identificadas por IDs reales, investigar precios publicados en comercios argentinos y conservar por producto modelo, coincidencia, importe ARS, disponibilidad, URL directa y fecha de consulta. No usar precios de la fuente de imágenes ni inferir precios/stock cuando no haya coincidencia verificable.
- Para los precios con evidencia suficiente, guardar un precio base en USD derivado del precio argentino y de una cotización oficial BCRA claramente identificada. Usar el endpoint oficial `estadisticascambiarias/v1.0/Cotizaciones` y describirlo como cotización USD de la API BCRA; no presentarlo como equivalente a la serie minorista Comunicación B 9791 mientras no se verifique esa equivalencia.
- En `server/`, una capa de cotización obtiene y cachea la última cotización oficial USD del BCRA, conserva la fecha publicada y permite recalcular el precio de publicación ARS al solicitar el catálogo. Ante error de fuente, servir el último ARS guardado y no reemplazarlo con valores inventados. El front-end mantiene ARS como modo inicial y refresca catálogo/tasa durante sesiones activas; el pie informa la cotización y su fecha.
- En `drizzle/schema.ts` y una migración versionada se añade el precio base USD por producto. El panel preserva esa base al editar otros campos; si el administrador cambia el precio ARS, el servidor lo convierte a base USD usando la cotización oficial vigente. El carrito consume el precio actual del catálogo.
- Ningún precio existente se escribe en la base hasta presentar la lista investigada con fuentes, conversiones y excepciones y recibir confirmación explícita. Los productos sin match o sin precio verificable permanecen sin un nuevo importe publicado.
- Estructura involucrada: `server/` servicio BCRA y rutas pública/admin; `drizzle/` esquema y migración; `client/src/data/catalog.ts` carga y refresco; `client/src/context/CurrencyContext.tsx` vista ARS/USD y datos de cotización; `client/src/components/Footer.tsx` fuente/fecha; `client/src/admin/ProductEditor.tsx` coherencia al editar; `client/src/context/CartContext.tsx` precios de compra actuales.
