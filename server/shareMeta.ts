import { asc, eq } from "drizzle-orm";
import { productImages, products } from "../drizzle/schema";
import { getDb } from "./db";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Pone título, descripción y foto del producto en las etiquetas que leen
 * WhatsApp, Facebook, Instagram y X al compartir el enlace de un artículo.
 */
export async function productShareHtml(template: string, slug: string, origin: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[compartir] sin base de datos");
    return template;
  }
  const [product] = await db
    .select({ id: products.id, name: products.name, summary: products.summary })
    .from(products)
    .where(eq(products.slug, slug))
    .limit(1);
  if (!product) {
    console.warn(`[compartir] producto no encontrado: ${slug}`);
    return template;
  }
  const [image] = await db
    .select({ id: productImages.id })
    .from(productImages)
    .where(eq(productImages.productId, product.id))
    .orderBy(asc(productImages.sortOrder), asc(productImages.id))
    .limit(1);
  const title = escape(`${product.name} | Padel Store MDQ`);
  const description = escape((product.summary || "Equipamiento de pádel en Mar del Plata.").slice(0, 200));
  const url = escape(`${origin}/producto/${slug}`);
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(property="og:title"\s+content=")[^"]*"/, `$1${title}"`)
    .replace(/(property="og:description"\s+content=")[^"]*"/, `$1${description}"`)
    .replace(/(<meta property="og:type" content=")website"/, `$1product"`);
  if (image) html = html.replace(/(property="og:image"\s+content=")[^"]*"/, `$1${escape(`${origin}/api/images/${image.id}`)}"`);
  if (html === template) console.warn("[compartir] no se encontraron las etiquetas en index.html");
  return html.replace("</head>", `    <meta property="og:url" content="${url}" />\n  </head>`);
}
