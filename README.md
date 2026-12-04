# Padel Store MDQ — sitio web

Tienda online de Padel Store MDQ: React 19 + Vite + Tailwind en el frente, Node/Express y MySQL atrás.
Sin dependencias de Manus.

## Qué hay
- `client/` — sitio público (portada, tienda, producto, ofertas, asesor, nosotros, contacto) y panel `/admin`.
- `server/admin.ts` — API del catálogo, fotos (guardadas en la base) y login del panel.
- `server/bcra.ts` — cotización oficial del dólar desde la API del BCRA.
- `drizzle/schema.ts` — tablas `products` y `product_images`.

## Variables
Copiar `.env.example` a `.env` y completar `DATABASE_URL` y `ADMIN_PASSWORD`.

## Comandos
- `pnpm install`
- `pnpm dev` — desarrollo en http://localhost:3000
- `pnpm build` y `pnpm start` — producción
- `pnpm db:push` — crea las tablas en una base vacía
- `pnpm exec tsx server/scripts/seed.ts` — carga los 21 productos iniciales

## Publicar en Railway
1. Subir este código a un repositorio de GitHub.
2. En Railway: New Project → Deploy from GitHub repo. Usa el `Dockerfile` solo.
3. Agregar un servicio MySQL al proyecto.
4. En el servicio web, Variables: `DATABASE_URL` = `${{MySQL.MYSQL_URL}}` y `ADMIN_PASSWORD`.
5. Importar los datos exportados de Manus (o correr `db:push` + seed si se arranca de cero).
6. Settings → Networking → dominio propio.

## Datos (catálogo exportado de Manus)
`data/backup.sql` tiene los 446 productos y 2682 fotos exportados de Manus el 04/12/2026.
Al arrancar, si la base está vacía, el servidor lo importa solo una vez (`server/importBackup.ts`).
Si ya hay productos, no toca nada.

Ojo: 2651 fotos se muestran desde el CDN de Shopify de padelproshop.com. Con `DOWNLOAD_EXTERNAL_IMAGES=1` el servidor las baja a la base en segundo plano (`server/downloadImages.ts`); se sigue el avance en los logs (`[fotos] …`). Las que fallen siguen mostrándose desde Shopify.
