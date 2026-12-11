import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { and, eq, gte, inArray } from "drizzle-orm";
import { productImages, products } from "../drizzle/schema";
import { getDb } from "./db";
import { insertProductImage } from "./imageStore";
import { calculateArsFromUsd, formatUsdDecimal, getOfficialUsdRate } from "./bcra";
import { sizeGuideFor } from "./sizeGuides";
import { describeShoe } from "./shoeCopy";
import { ballSpecsFor } from "./ballSpecs";
import { describeApparel, localizeApparelName } from "./apparelCopy";
import { describeAccessory } from "./accessoryCopy";
import { bullpadelSheet } from "./bullpadel2027";
import { bullpadelOfficialFromEnv } from "./bullpadelOfficial";
import { bullpadel2026Sheet } from "./bullpadel2026";

/**
 * Importa una colección pública de una tienda Shopify (padelproshop.com) como productos
 * "precio a consultar" y sin stock. No copia precios ni descripciones comerciales.
 * Las fotos se guardan en la base (si una no se puede bajar, queda enlazada al CDN).
 */

const ALLOWED_HOSTS = new Set(["padelproshop.com", "www.padelproshop.com"]);
const CATEGORIES = new Set(["paletas", "calzado", "bolsos", "indumentaria", "pelotas", "accesorios"]);
const BUNDLE_WORDS = /\b(pack|combo|duo|dúo|tr[ií]o|set)\b/i;
/** Productos propios de la tienda de origen: no se importan. */
const SOURCE_BRAND = /padel\s*-?\s*pro\s*-?\s*shop/i;
const IMAGE_LIMIT = 4;
/** Qué productos aceptar en cada categoría (por tipo o título), por si la tienda mezcla. */
const CATEGORY_MATCH: Record<string, RegExp> = {
  bolsos: /paleter|mochil|bols|funda|\bbag\b|neceser|portapal/i,
  paletas: /\b(pala|paleta)\b/i,
  calzado: /zapatill|calzado|shoe/i,
  pelotas: /pelota|\bball/i,
  indumentaria:
    /remera|camiseta|short|falda|pollera|buzo|campera|pantal|vestido|\btop\b|musculosa|medias|calcet|gorra|gorro|chomba|polo|sudadera|sweat|chaqueta|calza|leggin|malla|sujetador|\bbra\b|chaleco|chandal|jogger|bermuda|t-?shirt|jersey|hoodie|tight/i,
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

type ShopifyProduct = {
  title: string;
  handle: string;
  vendor?: string;
  product_type?: string;
  images?: { src: string }[];
  options?: { name: string; values: string[] }[];
  variants?: { price?: string; compare_at_price?: string | null }[];
};

/** Talles, guía de talles y detalles (color, colección, género, suela) de una zapatilla. */
function shoeFields(item: ShopifyProduct, brand: string, tags: string[]) {
  const option = (item.options ?? []).find((opt) => /tall|talla|size|n[uú]mero|calzado/i.test(opt.name));
  const sizes = (option?.values ?? []).map((value) => String(value).trim()).filter(Boolean).slice(0, 40);
  const copy = describeShoe({ slug: item.handle, name: item.title, brand, tags, sizes });
  return {
    sizes: sizes.length ? sizes : null,
    sizeGuide: sizes.length ? sizeGuideFor(brand, tags, item.title) : null,
    specs: copy.specs,
    summary: copy.summary,
    description: copy.description,
  };
}

export type ImportStatus = {
  running: boolean;
  collection: string;
  category: string;
  startedAt: string | null;
  finishedAt: string | null;
  found: number;
  created: number;
  skipped: number;
  images: number;
  imagesLinked: number;
  message: string;
  error: string | null;
};

let status: ImportStatus = {
  running: false,
  collection: "",
  category: "",
  startedAt: null,
  finishedAt: null,
  found: 0,
  created: 0,
  skipped: 0,
  images: 0,
  imagesLinked: 0,
  message: "",
  error: null,
};

export const getImportStatus = () => status;

const normalizeName = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const slugify = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 145);

/** Valida la URL de la colección y devuelve la base para leer su products.json. */
export function parseCollectionUrl(raw: string) {
  const url = new URL(raw.trim());
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname)) {
    throw new Error("Solo se puede importar desde https://padelproshop.com");
  }
  const match = url.pathname.match(/^(\/[a-z]{2}(?:-[a-z]{2})?)?\/collections\/([a-z0-9-]+)/i);
  if (!match) throw new Error("La dirección tiene que ser de una colección (…/collections/nombre)");
  return `https://${url.hostname}${match[1] ?? ""}/collections/${match[2]}/products.json`;
}

async function fetchJson<T>(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`La tienda respondió ${response.status}`);
  return (await response.json()) as T;
}

async function fetchCollection(feedUrl: string) {
  // Cantidad real de la colección: algunas tiendas devuelven otros productos al pasar de página.
  let expected = Infinity;
  try {
    const info = await fetchJson<{ collection?: { products_count?: number } }>(feedUrl.replace(/\/products\.json$/, ".json"));
    if (info.collection?.products_count) expected = info.collection.products_count;
  } catch {
    /* sin el dato, se usa el corte por repetidos */
  }
  const all: ShopifyProduct[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= 12 && all.length < expected; page++) {
    const data = await fetchJson<{ products?: ShopifyProduct[] }>(`${feedUrl}?limit=250&page=${page}`);
    const list = data.products ?? [];
    let added = 0;
    for (const item of list) {
      if (seen.has(item.handle)) continue;
      seen.add(item.handle);
      all.push(item);
      added++;
    }
    if (list.length < 250 || !added) break;
  }
  return Number.isFinite(expected) ? all.slice(0, expected) : all;
}

async function downloadImage(src: string) {
  const url = new URL(src.startsWith("//") ? `https:${src}` : src);
  if (url.protocol !== "https:" || url.hostname !== "cdn.shopify.com") return null;
  // El CDN de Shopify entrega la foto achicada: suficiente para la tienda y mucho más liviana.
  url.searchParams.set("width", "900");
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) return null;
  const mime = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!IMAGE_TYPES.has(mime)) return null;
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_IMAGE_BYTES) return null;
  return { mime, data: buffer.toString("base64"), url: url.toString() };
}

/** Lanza la importación en segundo plano. Devuelve enseguida; el avance se lee con getImportStatus. */
export function startShopifyImport(
  collectionUrl: string,
  category: string,
  tags: string[] = [],
  onEnd?: () => void,
  useFilter = true,
  onlyExisting = false,
) {
  if (status.running) throw new Error("Ya hay una importación en curso");
  if (!CATEGORIES.has(category)) throw new Error("Categoría inválida");
  const feedUrl = parseCollectionUrl(collectionUrl);
  status = {
    running: true,
    collection: collectionUrl,
    category,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    found: 0,
    created: 0,
    skipped: 0,
    images: 0,
    imagesLinked: 0,
    message: "Leyendo la colección…",
    error: null,
  };
  void runImport(feedUrl, category, tags, useFilter, onlyExisting)
    .catch((error) => {
      console.error("[importar] Error:", error);
      status.error = (error as Error).message;
      status.message = "La importación se cortó";
    })
    .finally(() => {
      status.running = false;
      status.finishedAt = new Date().toISOString();
      console.log(
        `[importar] Fin ${collectionUrl}: ${status.created} productos nuevos, ${status.skipped} ya existían, ${status.images} fotos guardadas, ${status.imagesLinked} enlazadas.`,
      );
      onEnd?.();
    });
}

export const cleanTags = (tags: unknown) =>
  (Array.isArray(tags) ? tags : [])
    .map((tag) => String(tag ?? "").trim().toLowerCase().slice(0, 40))
    .filter((tag) => /^[a-z0-9:_-]+$/.test(tag))
    .slice(0, 20);

/** Marcas permitidas (IMPORT_BRANDS="adidas,bullpadel,..."); vacío = todas. */
const normBrand = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
function allowedBrand(vendor: string | undefined) {
  const list = (process.env.IMPORT_BRANDS ?? "").split(",").map(normBrand).filter(Boolean);
  return !list.length || list.includes(normBrand(vendor ?? ""));
}

/** Talles y textos propios de una prenda. */
function apparelFields(item: ShopifyProduct, brand: string, tags: string[]) {
  const option = (item.options ?? []).find((opt) => /tall|talla|size/i.test(opt.name));
  const sizes = (option?.values ?? []).map((value) => String(value).trim()).filter(Boolean).slice(0, 30);
  const copy = describeApparel({ slug: item.handle, name: item.title, brand, tags, sizes });
  return { sizes: sizes.length ? sizes : null, ...copy };
}

async function runImport(feedUrl: string, category: string, tags: string[], useFilter = true, onlyExisting = false) {
  const db = await getDb();
  if (!db) throw new Error("Base de datos no disponible");

  const matcher = useFilter ? CATEGORY_MATCH[category] : undefined;
  const source = (await fetchCollection(feedUrl)).filter(
    (item) =>
      item.title &&
      !BUNDLE_WORDS.test(item.title) &&
      !SOURCE_BRAND.test(item.title) &&
      !SOURCE_BRAND.test(item.vendor ?? "") &&
      allowedBrand(item.vendor) &&
      (!matcher || matcher.test(`${item.product_type ?? ""} ${item.title}`)),
  );
  if (category === "indumentaria") for (const item of source) item.title = localizeApparelName(item.title);
  status.found = source.length;
  console.log(`[importar] ${source.length} productos en ${feedUrl}`);

  const existing = await db
    .select({ id: products.id, name: products.name, slug: products.slug, brand: products.brand, tags: products.tags })
    .from(products);
  const names = new Set(existing.map((row) => normalizeName(row.name)));
  const byName = new Map(existing.map((row) => [normalizeName(row.name), row]));
  const slugs = new Set(existing.map((row) => row.slug));
  // Respeta cómo ya están escritas las marcas en la tienda (NOX, Bullpadel, etc.).
  const brandCase = new Map(existing.map((row) => [row.brand.toLowerCase(), row.brand]));

  let index = 0;
  for (const item of source) {
    index++;
    status.message = `Cargando ${index} de ${source.length}: ${item.title}`;
    const key = normalizeName(item.title);
    if (names.has(key)) {
      status.skipped++;
      // Ya existe: solo le suma las subcategorías de esta colección.
      const row = byName.get(key);
      if (row && tags.length) {
        const merged = [...new Set([...(cleanTags(row.tags)), ...tags])];
        if (merged.length !== cleanTags(row.tags).length) {
          await db.update(products).set({ tags: merged }).where(eq(products.id, row.id));
          row.tags = merged;
        }
      }
      continue;
    }
    if (onlyExisting) {
      status.skipped++;
      continue;
    }
    names.add(key);

    const base = slugify(item.handle || item.title) || `${category}-${Date.now()}`;
    let slug = base;
    for (let n = 2; slugs.has(slug); n++) slug = `${base.slice(0, 150)}-${n}`;
    slugs.add(slug);

    const vendor = String(item.vendor ?? "").trim();
    const brand = brandCase.get(vendor.toLowerCase()) ?? (vendor.slice(0, 80) || "Sin marca");
    const type = String(item.product_type ?? "").trim();
    const shortName = item.title
      .replace(/^(?:paletero|mochila|funda|bolso|bolsa)\s+(?:de\s+p[aá]del\s+)?/i, "")
      .trim();

    const shoe =
      category === "calzado"
        ? shoeFields(item, brand, tags)
        : category === "indumentaria"
          ? { ...apparelFields(item, brand, tags), sizeGuide: null }
          : category === "accesorios"
            ? {
                ...describeAccessory(item.title, brand, tags),
                sizes: (() => {
                  const option = (item.options ?? []).find((opt) => /tall|talla|size/i.test(opt.name));
                  const values = (option?.values ?? []).map((v) => String(v).trim()).filter(Boolean);
                  return values.length > 1 ? values.slice(0, 20) : null;
                })(),
                sizeGuide: null,
              }
            : null;
    const [inserted] = await db.insert(products).values({
      slug,
      name: item.title.slice(0, 200),
      shortName: (shortName || item.title).slice(0, 120),
      category,
      brand,
      price: 0,
      priceOnRequest: true,
      stock: 0,
      badge: null,
      summary:
        shoe?.summary ??
        `${type ? `${type} ` : ""}${brand}. Consultanos por WhatsApp por precio, disponibilidad y detalles del modelo.`,
      description: shoe?.description ?? null,
      shape: null,
      balance: null,
      core: null,
      material: null,
      levels: [],
      sizes: shoe?.sizes ?? null,
      sizeGuide: shoe?.sizeGuide ?? null,
      specs: shoe?.specs ?? [],
      featured: false,
      active: true,
      sortOrder: 1000,
      tags: tags.length ? tags : null,
    });
    const productId = Number(inserted.insertId);
    byName.set(key, { id: productId, name: item.title, slug, brand, tags });
    status.created++;

    const sources = [...new Set((item.images ?? []).map((image) => image.src).filter(Boolean))].slice(0, IMAGE_LIMIT);
    for (const [sortOrder, src] of sources.entries()) {
      let row: { mime: string; data: string; sourceUrl: string | null } | null = null;
      try {
        const image = await downloadImage(src);
        if (image) {
          row = { mime: image.mime, data: image.data, sourceUrl: null };
          status.images++;
        }
      } catch {
        // si falla la descarga, queda enlazada al CDN
      }
      if (!row) {
        try {
          const url = new URL(src.startsWith("//") ? `https:${src}` : src);
          if (url.protocol !== "https:" || url.hostname !== "cdn.shopify.com") continue;
          row = { mime: "image/external", data: "", sourceUrl: url.toString() };
          status.imagesLinked++;
        } catch {
          continue;
        }
      }
      if (row.data) await insertProductImage(db, { productId, sortOrder, mime: row.mime, data: row.data });
      else await db.insert(productImages).values({ productId, sortOrder, ...row });
    }
  }
  status.message = `Listo: ${status.created} productos nuevos${status.skipped ? `, ${status.skipped} ya estaban cargados` : ""}.`;
}

/**
 * Deshace una importación: borra los productos "a consultar" sin stock de esa categoría
 * creados desde la fecha indicada, con sus fotos. UNDO_IMPORT="categoria|2026-12-09T16:43:00Z".
 */
async function undoFromEnv() {
  const raw = process.env.UNDO_IMPORT?.trim();
  if (!raw) return;
  const [category, since] = raw.split("|").map((part) => part.trim());
  const from = new Date(since);
  if (!CATEGORIES.has(category) || Number.isNaN(from.getTime())) {
    console.error("[importar] UNDO_IMPORT inválido");
    return;
  }
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        eq(products.category, category),
        gte(products.createdAt, from),
        eq(products.priceOnRequest, true),
        eq(products.stock, 0),
      ),
    );
  const ids = rows.map((row) => row.id);
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    await db.delete(productImages).where(inArray(productImages.productId, batch));
    await db.delete(products).where(inArray(products.id, batch));
  }
  console.log(`[importar] Deshecho: ${ids.length} productos borrados de ${category} creados desde ${from.toISOString()}`);
}

/** Lista en el log las colecciones de la tienda cuyo nombre coincide: SHOPIFY_DISCOVER="zapatilla". */
async function discoverFromEnv() {
  const pattern = process.env.SHOPIFY_DISCOVER?.trim();
  if (!pattern) return;
  const re = new RegExp(pattern, "i");
  const seen = new Set<string>();
  for (let page = 1; page <= 20; page++) {
    const data = await fetchJson<{ collections?: { handle: string; title: string; products_count?: number }[] }>(
      `https://padelproshop.com/es-ar/collections.json?limit=250&page=${page}`,
    );
    const list = data.collections ?? [];
    let added = 0;
    for (const c of list) {
      if (seen.has(c.handle)) continue;
      seen.add(c.handle);
      added++;
      if (re.test(c.handle) || re.test(c.title)) console.log(`[colecciones] ${c.handle} | ${c.title} | ${c.products_count ?? "?"}`);
    }
    if (list.length < 250 || !added) break;
  }
  console.log(`[colecciones] revisadas ${seen.size}`);
}

/**
 * Completa talles, guía de talles y detalles de los productos ya cargados de una colección.
 * ENRICH_SHOPIFY="url|categoria" (separar varias con ";").
 */
async function enrichFromEnv() {
  const raw = process.env.ENRICH_SHOPIFY?.trim();
  if (!raw) return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand, tags: products.tags, category: products.category })
    .from(products);
  const byName = new Map(rows.map((row) => [normalizeName(row.name), row]));
  for (const job of raw.split(";")) {
    const [url, category] = job.split("|").map((part) => part.trim());
    if (!url) continue;
    let updated = 0;
    let withGuide = 0;
    try {
      const items = await fetchCollection(parseCollectionUrl(url));
      for (const item of items) {
        if (category === "indumentaria") item.title = localizeApparelName(item.title);
        const row = byName.get(normalizeName(item.title));
        if (!row || (category && row.category !== category)) continue;
        const fields = shoeFields(item, row.brand, cleanTags(row.tags));
        if (!fields.sizes) continue;
        await db
          .update(products)
          .set({
            sizes: fields.sizes,
            sizeGuide: fields.sizeGuide,
            specs: fields.specs,
            summary: fields.summary,
            description: fields.description,
          })
          .where(eq(products.id, row.id));
        updated++;
        if (fields.sizeGuide) withGuide++;
      }
      console.log(`[completar] ${url}: ${updated} productos con talles, ${withGuide} con guía de talles`);
    } catch (error) {
      console.error(`[completar] Error en ${url}:`, (error as Error).message);
    }
  }
}

/**
 * Reescribe la descripción corta, la larga y los detalles (color, colección, género)
 * de todas las zapatillas con textos propios. DESCRIBE_SHOES=1.
 */
async function describeFromEnv() {
  if (process.env.DESCRIBE_SHOES?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, slug: products.slug, name: products.name, brand: products.brand, tags: products.tags, sizes: products.sizes })
    .from(products)
    // Solo las importadas (se cargan con orden 1000); no toca las zapatillas cargadas a mano.
    .where(and(eq(products.category, "calzado"), eq(products.sortOrder, 1000)));
  let done = 0;
  for (const row of rows) {
    const sizes = Array.isArray(row.sizes) ? (row.sizes as unknown[]).map(String) : null;
    const copy = describeShoe({ slug: row.slug, name: row.name, brand: row.brand, tags: cleanTags(row.tags), sizes });
    await db
      .update(products)
      .set({ summary: copy.summary, description: copy.description, specs: copy.specs })
      .where(eq(products.id, row.id));
    done++;
  }
  console.log(`[textos] ${done} zapatillas con descripción corta, larga y detalles`);
}

/**
 * Recupera del respaldo (data/backup.sql) los textos, talles y guía de los productos indicados.
 * RESTORE_FROM_BACKUP="slug1,slug2".
 */
async function restoreFromEnv() {
  const slugs = (process.env.RESTORE_FROM_BACKUP ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const url = process.env.DATABASE_URL;
  const file = path.resolve(process.cwd(), "data", "backup.sql");
  if (!slugs.length || !url || !fs.existsSync(file)) return;
  const lines = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.startsWith("INSERT INTO `products`") && slugs.some((slug) => line.includes(`, '${slug}', `)));
  const conn = await mysql.createConnection({ uri: url, charset: "utf8mb4" });
  try {
    await conn.query("CREATE TEMPORARY TABLE `products_restore` LIKE `products`");
    for (const line of lines) await conn.query(line.replace("INSERT INTO `products`", "INSERT INTO `products_restore`"));
    const [result] = await conn.query(
      "UPDATE `products` p JOIN `products_restore` r ON p.slug = r.slug SET p.summary = r.summary, p.description = r.description, p.specs = r.specs, p.sizes = r.sizes, p.sizeGuide = r.sizeGuide, p.colors = r.colors",
    );
    console.log(`[respaldo] Recuperados ${(result as { affectedRows?: number }).affectedRows ?? 0} productos: ${slugs.join(", ")}`);
  } finally {
    await conn.end();
  }
}

/**
 * Asigna precio de lista en USD (el "compare_at_price" de la tienda argentina de origen, o el precio
 * si no tiene) a los productos importados que estaban "a consultar". El precio en pesos sale del
 * dólar oficial BCRA. PRICE_SHOPIFY="url|categoria; url2|categoria2".
 */
async function priceFromEnv() {
  const raw = process.env.PRICE_SHOPIFY?.trim();
  if (!raw) return;
  const db = await getDb();
  if (!db) return;
  const rate = (await getOfficialUsdRate()).rate;
  const rows = await db
    .select({ id: products.id, name: products.name, category: products.category })
    .from(products)
    .where(eq(products.priceOnRequest, true));
  const byName = new Map(rows.map((row) => [normalizeName(row.name), row]));
  for (const job of raw.split(";")) {
    const [url, category] = job.split("|").map((part) => part.trim());
    if (!url) continue;
    let priced = 0;
    let missing = 0;
    try {
      const items = await fetchCollection(parseCollectionUrl(url));
      for (const item of items) {
        if (category === "indumentaria") item.title = localizeApparelName(item.title);
        const row = byName.get(normalizeName(item.title));
        if (!row || (category && row.category !== category)) continue;
        const listUsd = Math.max(
          0,
          ...(item.variants ?? []).map((v) => Math.max(Number(v.compare_at_price) || 0, Number(v.price) || 0)),
        );
        if (!listUsd) {
          missing++;
          continue;
        }
        await db
          .update(products)
          .set({
            priceUsd: formatUsdDecimal(listUsd),
            price: calculateArsFromUsd(listUsd, rate),
            priceUpdatedRate: rate > 0 ? rate.toFixed(4) : null,
            priceOnRequest: false,
          })
          .where(eq(products.id, row.id));
        byName.delete(normalizeName(item.title));
        priced++;
      }
      console.log(`[precios] ${url}: ${priced} productos con precio de lista, ${missing} sin precio`);
    } catch (error) {
      console.error(`[precios] Error en ${url}:`, (error as Error).message);
    }
  }
  console.log(`[precios] Quedan ${byName.size} productos "a consultar" sin precio encontrado`);
}

/**
 * Borra los productos importados (orden 1000) que llevan "PadelPROShop" en el nombre o como marca.
 * PURGE_SOURCE_BRAND=1.
 */
async function purgeSourceBrandFromEnv() {
  if (process.env.PURGE_SOURCE_BRAND?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand })
    .from(products)
    .where(eq(products.sortOrder, 1000));
  const ids = rows.filter((row) => SOURCE_BRAND.test(row.name) || SOURCE_BRAND.test(row.brand)).map((row) => row.id);
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    await db.delete(productImages).where(inArray(productImages.productId, batch));
    await db.delete(products).where(inArray(products.id, batch));
  }
  console.log(`[limpieza] ${ids.length} productos con "PadelPROShop" borrados`);
}

/**
 * Borra productos importados de ciertas marcas: DELETE_BRANDS="dunlop,oxdog,drop shot".
 * Los productos cargados por la tienda (no importados) no se tocan; solo se listan.
 */
async function deleteBrandsFromEnv() {
  const raw = process.env.DELETE_BRANDS?.trim();
  if (!raw) return;
  const db = await getDb();
  if (!db) return;
  const norm = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const brands = raw.split(",").map(norm).filter(Boolean);
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand, sortOrder: products.sortOrder, category: products.category })
    .from(products);
  const hits = rows.filter((row) => brands.includes(norm(row.brand)) || brands.some((b) => norm(row.name).includes(b)));
  const ids = hits.filter((row) => row.sortOrder === 1000).map((row) => row.id);
  for (const row of hits.filter((row) => row.sortOrder !== 1000)) console.log(`[marcas] conservado (cargado por la tienda): ${row.id} ${row.name}`);
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    await db.delete(productImages).where(inArray(productImages.productId, batch));
    await db.delete(products).where(inArray(products.id, batch));
  }
  const byCat: Record<string, number> = {};
  for (const row of hits.filter((row) => row.sortOrder === 1000)) byCat[row.category] = (byCat[row.category] ?? 0) + 1;
  console.log(`[marcas] ${ids.length} productos borrados ${JSON.stringify(byCat)}`);
}

/** Renombra Adidas RX y carga la ficha técnica de cada tubo de pelotas: BALL_SPECS=1. */
async function ballSpecsFromEnv() {
  if (process.env.BALL_SPECS?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand })
    .from(products)
    .where(eq(products.category, "pelotas"));
  let renamed = 0;
  let done = 0;
  for (const row of rows) {
    let name = row.name;
    if (/^tubo de pelotas/i.test(name) && /adidas\W+rx/i.test(name) && !/speed/i.test(name)) {
      name = "Tubo de Pelotas Adidas Speed RX";
      renamed++;
    }
    const specs = ballSpecsFor(name, row.brand);
    if (name === row.name && !specs) continue;
    await db
      .update(products)
      .set(specs ? { name, specs } : { name })
      .where(eq(products.id, row.id));
    if (specs) done++;
  }
  for (const row of rows) if (!ballSpecsFor(row.name.replace(/adidas rx$/i, "Adidas Speed RX"), row.brand) && /^(tubo|caja) (de )?pelotas/i.test(row.name)) console.log(`[fichas] sin ficha: ${row.id} ${row.name}`);
  console.log(`[fichas] ${done} fichas técnicas cargadas, ${renamed} renombrado(s)`);
}

/** Quita una etiqueta a los productos cuyo nombre coincide: UNTAG="etiqueta|regex; ..." */
async function untagFromEnv() {
  const raw = process.env.UNTAG?.trim();
  if (!raw) return;
  const db = await getDb();
  if (!db) return;
  const rows = await db.select({ id: products.id, name: products.name, tags: products.tags }).from(products);
  for (const job of raw.split(";")) {
    const [tag, pattern] = job.split("|").map((part) => part.trim());
    if (!tag || !pattern) continue;
    const re = new RegExp(pattern, "i");
    let done = 0;
    for (const row of rows) {
      const tags = cleanTags(row.tags);
      if (!tags.includes(tag) || !re.test(row.name)) continue;
      row.tags = tags.filter((t) => t !== tag);
      await db.update(products).set({ tags: row.tags }).where(eq(products.id, row.id));
      done++;
    }
    console.log(`[etiquetas] "${tag}" quitada de ${done} productos (${pattern})`);
  }
}

const decodeHtml = (text: string) =>
  text
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

/** Lee la primera tabla de talles ("Encontrá tu talle") de la página del producto en la tienda de origen. */
export function parseSizeTable(html: string) {
  const anchor = html.search(/encontr[aá] tu talle|gu[ií]a de talles|gu[ií]a de tallas|tabla de talles/i);
  const from = anchor >= 0 ? anchor : 0;
  const tableMatch = html.slice(from).match(/<table[\s\S]*?<\/table>/i);
  if (!tableMatch) return null;
  const rows = [...tableMatch[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)]
    .map((tr) => [...tr[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((cell) => decodeHtml(cell[1])))
    .filter((cells) => cells.length >= 2 && cells.some(Boolean));
  if (rows.length < 2) return null;
  const [head, ...body] = rows;
  // Si los talles vienen como columnas (S, M, L…), se da vuelta la tabla: un renglón por talle.
  const sizeLike = (cell: string) => /^(x{0,3}s|m|x{0,4}l|\d{1,2}(\/\d{1,2})?|\d{1,2}\s?a[ñn]os|[2-6]xl|u|[tT]\d)$/i.test(cell.trim());
  const headSizes = head.slice(1).filter(sizeLike).length;
  const bodySizes = body.filter((row) => sizeLike(row[0] ?? "")).length;
  if (headSizes > bodySizes && headSizes >= 2) {
    const sizes = head.slice(1);
    return {
      columns: ["Talle", ...body.map((row) => row[0])],
      rows: sizes.map((size, i) => ({ label: size, values: body.map((row) => row[i + 1] ?? "") })),
      headLabel: head[0],
    };
  }
  return {
    columns: head,
    rows: body.map(([label, ...values]) => ({ label, values })),
    headLabel: head[0],
  };
}

/**
 * Copia la tabla de talles de la página de cada producto importado (ropa y zapatillas).
 * SIZE_TABLES="indumentaria,calzado" ; en zapatillas solo completa las que no tienen guía.
 */
async function sizeTablesFromEnv() {
  const raw = process.env.SIZE_TABLES?.trim();
  if (!raw) return;
  const db = await getDb();
  if (!db) return;
  const categories = raw.split(",").map((c) => c.trim()).filter(Boolean);
  const rows = await db
    .select({ id: products.id, slug: products.slug, name: products.name, brand: products.brand, category: products.category, sizeGuide: products.sizeGuide, tags: products.tags })
    .from(products)
    .where(and(inArray(products.category, categories), eq(products.sortOrder, 1000)));
  let done = 0;
  let none = 0;
  let failed = 0;
  let logged = 0;
  for (const row of rows) {
    if (row.category === "calzado" && row.sizeGuide) continue;
    const handle = row.slug.replace(/-\d+$/, "");
    try {
      const response = await fetch(`https://padelproshop.com/es-ar/products/${row.slug}`, { signal: AbortSignal.timeout(20_000) });
      let html = response.ok ? await response.text() : "";
      if (!html && handle !== row.slug) {
        const retry = await fetch(`https://padelproshop.com/es-ar/products/${handle}`, { signal: AbortSignal.timeout(20_000) });
        html = retry.ok ? await retry.text() : "";
      }
      const table = html ? parseSizeTable(html) : null;
      if (!table) {
        none++;
        if (logged < 2 && html) {
          const at = html.search(/talle|talla/i);
          console.log(`[talles] sin tabla en ${row.slug}: …${html.slice(Math.max(0, at - 300), at + 900).replace(/\s+/g, " ")}…`);
          logged++;
        }
        continue;
      }
      const tags = cleanTags(row.tags);
      const gender = tags.includes("genero:mujer") ? "Mujer" : tags.includes("genero:junior") ? "Junior" : tags.includes("genero:hombre") ? "Hombre" : "";
      const guide = {
        title: row.category === "calzado" ? "Guía de talles de zapatillas" : "Guía de talles",
        subtitle: [row.brand, gender].filter(Boolean).join(" · "),
        note:
          row.category === "calzado"
            ? "Medí tu pie descalzo, del talón a la punta del dedo más largo. Si estás entre dos talles, elegí el más grande."
            : "Medidas del cuerpo en centímetros. Medí pecho, cintura y cadera sobre la ropa interior; si estás entre dos talles, elegí el más grande.",
        columns: table.columns,
        rows: table.rows,
      };
      await db.update(products).set({ sizeGuide: guide }).where(eq(products.id, row.id));
      done++;
      if (done <= 2) console.log(`[talles] ejemplo ${row.slug}: ${JSON.stringify({ head: table.headLabel, columns: table.columns, rows: table.rows.slice(0, 3) })}`);
    } catch {
      failed++;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  console.log(`[talles] ${done} tablas cargadas, ${none} productos sin tabla en origen, ${failed} con error (de ${rows.length})`);
}

/**
 * Para los productos sin tabla en origen, usa la tabla de otro producto de la misma
 * marca, género y tipo de prenda (las marcas usan la misma tabla por tipo): SIZE_TABLES_FILL=1.
 */
async function sizeTablesFillFromEnv() {
  if (process.env.SIZE_TABLES_FILL?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand, category: products.category, sizeGuide: products.sizeGuide, tags: products.tags, specs: products.specs, sizes: products.sizes })
    .from(products)
    .where(inArray(products.category, ["indumentaria", "calzado"]));
  const kind = (row: (typeof rows)[number]) => {
    if (row.category === "calzado") return "calzado";
    const type = (row.specs ?? []).find((spec) => spec.label === "Tipo de prenda")?.value ?? row.name;
    if (/medias/i.test(type)) return "medias";
    if (/pantal|short|pollera|calza/i.test(type)) return "abajo";
    return "arriba";
  };
  const gender = (row: (typeof rows)[number]) => {
    const tags = cleanTags(row.tags);
    return tags.includes("genero:junior") ? "junior" : tags.includes("genero:mujer") && !tags.includes("genero:hombre") ? "mujer" : "hombre";
  };
  const key = (row: (typeof rows)[number]) => `${row.brand.toLowerCase()}|${gender(row)}|${kind(row)}`;
  const pool = new Map<string, NonNullable<(typeof rows)[number]["sizeGuide"]>>();
  for (const row of rows) if (row.sizeGuide?.rows?.length && !pool.has(key(row))) pool.set(key(row), row.sizeGuide);
  let filled = 0;
  const missing = new Map<string, number>();
  for (const row of rows) {
    if (row.sizeGuide || !(row.sizes ?? []).length) continue;
    const guide = pool.get(key(row));
    if (!guide) {
      missing.set(key(row), (missing.get(key(row)) ?? 0) + 1);
      continue;
    }
    await db.update(products).set({ sizeGuide: guide }).where(eq(products.id, row.id));
    filled++;
  }
  console.log(`[talles] ${filled} tablas completadas con la de su marca; sin referencia: ${JSON.stringify(Object.fromEntries(missing))}`);
}

/**
 * Carga una tabla de talles a mano para una marca y género, en los productos que no tienen guía.
 * SIZE_GUIDE_SET='{"brand":"siux","gender":"hombre","category":"indumentaria","guide":{...}}'
 */
async function sizeGuideSetFromEnv() {
  const raw = process.env.SIZE_GUIDE_SET?.trim();
  if (!raw) return;
  const job = JSON.parse(raw) as { brand: string; gender: string; category: string; guide: NonNullable<typeof products.$inferSelect.sizeGuide>; overwrite?: boolean };
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, brand: products.brand, tags: products.tags, sizeGuide: products.sizeGuide, sizes: products.sizes })
    .from(products)
    .where(eq(products.category, job.category));
  let done = 0;
  for (const row of rows) {
    if (row.brand.toLowerCase() !== job.brand.toLowerCase()) continue;
    if (row.sizeGuide && !job.overwrite) continue;
    const tags = cleanTags(row.tags);
    const gender = tags.includes("genero:junior") ? "junior" : tags.includes("genero:mujer") && !tags.includes("genero:hombre") ? "mujer" : "hombre";
    if (gender !== job.gender) continue;
    await db.update(products).set({ sizeGuide: job.guide }).where(eq(products.id, row.id));
    done++;
  }
  console.log(`[talles] tabla ${job.brand} ${job.gender} cargada en ${done} productos`);
}

/** Fotos del producto en una página de Tiendanube (galería principal, sin productos relacionados). */
function tnImages(html: string) {
  const imageRe = /(?:https?:)?\/\/[a-z]+-us\.mitiendanube\.com\/stores\/[^"'\s,]+?(\d{14})-1024-1024\.(?:webp|jpe?g|png)/g;
  const all = [...html.matchAll(imageRe)];
  if (!all.length) return [];
  // Las fotos de un mismo producto se subieron juntas: comparten el comienzo del sello numérico.
  const stamp = all[0][1].slice(0, 9);
  return [
    ...new Set(all.filter((m) => m[1].slice(0, 9) === stamp).map((m) => (m[0].startsWith("//") ? `https:${m[0]}` : m[0]))),
  ].slice(0, 6);
}

async function saveTnImages(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, productId: number, html: string) {
  let saved = 0;
  for (const [sortOrder, src] of tnImages(html).entries()) {
    try {
      const response = await fetch(src, { signal: AbortSignal.timeout(30_000) });
      const mime = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!response.ok || !IMAGE_TYPES.has(mime)) continue;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > MAX_IMAGE_BYTES) continue;
      await insertProductImage(db, { productId, sortOrder, mime, data: buffer.toString("base64") });
      saved++;
    } catch {
      /* foto salteada */
    }
  }
  return saved;
}

/**
 * Importa paletas de una categoría de una tienda Tiendanube (nombre, fotos y precio de lista en pesos).
 * TN_IMPORT='{"list":"https://.../2027-117fv/","category":"paletas","brand":"Bullpadel"}'
 */
async function tiendanubeFromEnv() {
  const raw = process.env.TN_IMPORT?.trim();
  if (!raw) return;
  const job = JSON.parse(raw) as { list?: string; urls?: string[]; category: string; brand: string; fixImages?: boolean; resetIds?: number[] };
  const db = await getDb();
  if (!db) return;
  if (job.resetIds?.length) {
    await db.delete(productImages).where(inArray(productImages.productId, job.resetIds));
    await db.delete(products).where(inArray(products.id, job.resetIds));
    console.log(`[tiendanube] borrados para reimportar: ${job.resetIds.join(", ")}`);
  }
  const get = async (url: string) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "Mozilla/5.0" } });
    return response.ok ? response.text() : "";
  };
  // 1) enlaces de productos de todas las páginas de la categoría
  const links = new Set<string>((job.urls ?? []).map((url) => url.split("?")[0].replace(/\/$/, "")));
  const base = (job.list ?? "").split("?")[0];
  for (let page = 1; base && page <= 8; page++) {
    const html = await get(`${base}?mpage=${page}`);
    const before = links.size;
    for (const m of html.matchAll(/href="(https?:\/\/[^"]+\/productos\/[^"/?]+)\/?/g)) links.add(m[1]);
    if (links.size === before && page > 1) break;
  }
  console.log(`[tiendanube] ${links.size} productos en la categoría`);
  const rate = (await getOfficialUsdRate()).rate;
  const existing = await db.select({ name: products.name, slug: products.slug }).from(products);
  const names = new Set(existing.map((row) => normalizeName(row.name)));
  const slugs = new Set(existing.map((row) => row.slug));
  let created = 0;
  const pendingImages = new Map<number, string>();
  for (const link of links) {
    try {
      const html = await get(`${link}/`);
      const lds = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
        .map((m) => {
          try {
            return JSON.parse(m[1]);
          } catch {
            return null;
          }
        })
        .flat()
        .filter((entry) => entry && entry["@type"] === "Product");
      const ogTitle = decodeHtml(html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/)?.[1] ?? "");
      let name = decodeHtml(String(ogTitle || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] || ""))
        .replace(/\s*[|–-]\s*padel\s*mdq.*$/i, "")
        .trim();
      const ownLd = lds.find((entry) => normalizeName(String(entry?.name ?? "")) === normalizeName(name));
      if (process.env.TN_DEBUG === "1") {
        const all = [...html.matchAll(/(?:https?:)?\/\/[a-z]+-us\.mitiendanube\.com\/stores\/[^"'\s,]+?-1024-1024\.(?:webp|jpe?g|png)/g)];
        const uniq = [...new Set(all.map((m) => m[0].split("/").pop()))];
        console.log(`[tiendanube-debug] ${link} · ${html.length} bytes · nombre "${name}" · fotos 1024: ${uniq.length} · marcador en ${html.search(/productos similares|related-products|js-related|Tambi[eé]n te puede interesar/i)} · primera en ${all[0]?.index} · ${uniq.slice(0, 8).join(" ")}`);
      }
      if (!name) {
        console.log(`[tiendanube] sin nombre: ${link}`);
        continue;
      }
      name = name.replace(/\s(\d{2})$/, (_m, yy) => ` 20${yy}`); // "Hack 05 27" → "Hack 05 2027"
      if (!new RegExp(job.brand, "i").test(name)) {
        console.log(`[tiendanube] otra marca: ${name}`);
        continue;
      }
      const key = normalizeName(name);
      if (names.has(key)) {
        const [row] = await db.select({ id: products.id }).from(products).where(eq(products.name, name)).limit(1);
        const has = row ? await db.select({ id: productImages.id }).from(productImages).where(eq(productImages.productId, row.id)).limit(1) : [1];
        if (!job.fixImages || !row || has.length) {
          console.log(`[tiendanube] ya estaba: ${name}`);
          continue;
        }
        pendingImages.set(row.id, html);
        continue;
      }
      names.add(key);
      const offer = Array.isArray(ownLd?.offers) ? ownLd.offers[0] : ownLd?.offers;
      const metaPrice = html.match(/<meta[^>]+property="(?:product:price:amount|tiendanube:price)"[^>]+content="([\d.]+)"/)?.[1];
      const priceArs = Math.round(Number(offer?.price ?? metaPrice ?? 0));

      const baseSlug = slugify(name);
      let slug = baseSlug;
      for (let n = 2; slugs.has(slug); n++) slug = `${baseSlug}-${n}`;
      slugs.add(slug);
      const shortName = name.replace(/^paleta\s+/i, "").replace(new RegExp(`^${job.brand}\\s+`, "i"), "");
      const [inserted] = await db.insert(products).values({
        slug,
        name: name.slice(0, 200),
        shortName: shortName.slice(0, 120),
        category: job.category,
        brand: job.brand,
        price: priceArs || 0,
        priceUsd: priceArs && rate ? formatUsdDecimal(priceArs / rate) : null,
        priceUpdatedRate: priceArs && rate ? rate.toFixed(4) : null,
        priceOnRequest: !priceArs,
        stock: 0,
        badge: "Nueva 2027",
        summary: `Paleta ${job.brand} de la nueva colección 2027.`,
        description: null,
        shape: null,
        balance: null,
        core: null,
        material: null,
        levels: [],
        sizes: null,
        sizeGuide: null,
        specs: [],
        featured: false,
        active: true,
        sortOrder: 1000,
        tags: ["coleccion:2027"],
      });
      const productId = Number(inserted.insertId);
      const saved = await saveTnImages(db, productId, html);
      created++;
      console.log(`[tiendanube] ${productId} | ${name} | $ ${priceArs} | ${saved} fotos | ${slug}`);
    } catch (error) {
      console.error(`[tiendanube] error en ${link}:`, (error as Error).message);
    }
  }
  for (const [productId, html] of pendingImages) {
    const saved = await saveTnImages(db, productId, html);
    console.log(`[tiendanube] fotos agregadas a ${productId}: ${saved}`);
  }
  console.log(`[tiendanube] ${created} paletas nuevas (dólar oficial $ ${rate})`);
}

/** Carga fichas técnicas y textos de la Pro Line Bullpadel 2027: BULLPADEL_2027=1. */
async function bullpadel2027FromEnv() {
  if (process.env.BULLPADEL_2027?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const rows = await db.select({ id: products.id, name: products.name }).from(products).where(eq(products.category, "paletas"));
  let done = 0;
  for (const row of rows) {
    if (!/bullpadel/i.test(row.name) || !/2027/.test(row.name)) continue;
    const sheet = bullpadelSheet(row.name);
    if (!sheet) {
      console.log(`[bullpadel] sin ficha: ${row.name}`);
      continue;
    }
    const specs = [
      sheet.shape ? { label: "Forma", value: sheet.shape } : null,
      sheet.balance ? { label: "Balance", value: sheet.balance } : null,
      sheet.weight ? { label: "Peso", value: sheet.weight } : null,
      sheet.material ? { label: "Cara", value: sheet.material } : null,
      sheet.core ? { label: "Núcleo", value: sheet.core } : null,
      ...(sheet.extra ?? []),
      sheet.player ? { label: "Jugador/a", value: sheet.player } : null,
      { label: "Colección", value: "Pro Line 2027" },
    ].filter(Boolean) as { label: string; value: string }[];
    await db
      .update(products)
      .set({
        shape: sheet.shape,
        balance: sheet.balance,
        core: sheet.core,
        material: sheet.material,
        levels: sheet.levels,
        specs,
        summary: sheet.summary,
        description: sheet.description,
      })
      .where(eq(products.id, row.id));
    done++;
  }
  console.log(`[bullpadel] ${done} fichas 2027 cargadas`);
}

/** Fichas oficiales Bullpadel colección 26: BULLPADEL_2026=1. */
async function bullpadel2026FromEnv() {
  if (process.env.BULLPADEL_2026?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const rows = await db.select({ id: products.id, name: products.name }).from(products).where(eq(products.category, "paletas"));
  let done = 0;
  for (const row of rows) {
    const name = row.name.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\s+/g, " ").trim();
    if (!/bullpadel/i.test(name) || !/2026/.test(name)) continue;
    const sheet = bullpadel2026Sheet(name);
    if (!sheet) {
      console.log(`[bullpadel-26] sin ficha: ${name}`);
      continue;
    }
    const specs = [
      { label: "Forma", value: sheet.shape },
      { label: "Balance", value: sheet.balance },
      { label: "Cara", value: sheet.material },
      { label: "Núcleo", value: sheet.core },
      ...sheet.specs,
      { label: "Colección", value: "Bullpadel 2026" },
    ];
    await db
      .update(products)
      .set({
        name,
        shortName: name.replace(/^paleta\s+bullpadel\s+/i, ""),
        shape: sheet.shape,
        balance: sheet.balance,
        core: sheet.core,
        material: sheet.material,
        levels: sheet.levels,
        specs,
        summary: sheet.summary,
        description: sheet.description,
      })
      .where(eq(products.id, row.id));
    done++;
  }
  console.log(`[bullpadel-26] ${done} fichas oficiales cargadas`);
}

/**
 * Etiquetas de paletas para los submenús: género, económicas y packs; completa el nivel si falta.
 * PALETA_TAGS=1 (ECONOMICA_ARS = precio máximo para "económicas", por defecto 250000).
 */
async function paletaTagsFromEnv() {
  if (process.env.PALETA_TAGS?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const limit = Number(process.env.ECONOMICA_ARS ?? 250000);
  const rows = await db
    .select({ id: products.id, name: products.name, tags: products.tags, specs: products.specs, levels: products.levels, price: products.price, priceUsd: products.priceUsd, priceOnRequest: products.priceOnRequest })
    .from(products)
    .where(eq(products.category, "paletas"));
  const rate = (await getOfficialUsdRate()).rate;
  const count = { hombre: 0, mujer: 0, junior: 0, economicas: 0, pack: 0, niveles: 0 };
  for (const row of rows) {
    const specGender = (row.specs ?? []).find((spec) => /g[eé]nero/i.test(spec.label))?.value ?? "";
    const name = row.name;
    const gender = /junior|\bjr\b|kids|niñ|infantil/i.test(name)
      ? "junior"
      : /mujer/i.test(specGender) || /bullpadel (pearl|wonder|flow|elite)/i.test(name) || /\bwoman\b|\bwomen\b|\bmujer\b|\bw\b(?! ?\d)|femenin/i.test(name)
        ? "mujer"
        : "hombre";
    const ars = row.priceUsd && rate ? Number(row.priceUsd) * rate : row.price;
    const tags = cleanTags(row.tags).filter((t) => !t.startsWith("genero:") && t !== "economicas" && t !== "pack");
    tags.push(`genero:${gender}`);
    count[gender]++;
    if (!row.priceOnRequest && ars > 0 && ars <= limit) {
      tags.push("economicas");
      count.economicas++;
    }
    if (/\bpack\b|\bx2\b|2 paletas/i.test(name)) {
      tags.push("pack");
      count.pack++;
    }
    let levels = row.levels ?? [];
    if (!levels.length) {
      const specLevel = (row.specs ?? []).find((spec) => /nivel/i.test(spec.label))?.value ?? "";
      const usd = ars / (rate || 1);
      levels = /profesional|avanzad|experto/i.test(specLevel)
        ? ["Avanzado"]
        : /iniciaci|principiante/i.test(specLevel)
          ? ["Principiante"]
          : /intermedio|medio/i.test(specLevel)
            ? ["Intermedio"]
            : usd >= 280
              ? ["Avanzado"]
              : usd >= 140
                ? ["Intermedio", "Avanzado"]
                : ["Principiante", "Intermedio"];
      count.niveles++;
    }
    await db.update(products).set({ tags, levels }).where(eq(products.id, row.id));
  }
  console.log(`[paletas] ${rows.length} paletas etiquetadas: ${JSON.stringify(count)} (económicas hasta $ ${limit})`);
}

/**
 * Etiquetas por nombre dentro de una categoría: TAG_RULES='{"category":"bolsos","prefix":"bolsos:","rules":[["paleteros","paletero"],...]}'
 * Quita antes las etiquetas con ese prefijo y aplica la primera regla que coincide.
 */
async function tagRulesFromEnv() {
  const raw = process.env.TAG_RULES?.trim();
  if (!raw) return;
  const job = JSON.parse(raw) as { category: string; prefix: string; rules: [string, string][] };
  const db = await getDb();
  if (!db) return;
  const rows = await db.select({ id: products.id, name: products.name, tags: products.tags }).from(products).where(eq(products.category, job.category));
  const count: Record<string, number> = { sin: 0 };
  for (const row of rows) {
    const tags = cleanTags(row.tags).filter((t) => !t.startsWith(job.prefix));
    const rule = job.rules.find(([, pattern]) => new RegExp(pattern, "i").test(row.name));
    if (rule) {
      tags.push(`${job.prefix}${rule[0]}`);
      count[rule[0]] = (count[rule[0]] ?? 0) + 1;
    } else count.sin++;
    await db.update(products).set({ tags }).where(eq(products.id, row.id));
  }
  console.log(`[etiquetas] ${job.category}: ${JSON.stringify(count)}`);
}

/** Vuelve a "Camiseta" en los nombres de ropa importada y rehace sus textos: APPAREL_CAMISETA=1. */
async function camisetaFromEnv() {
  if (process.env.APPAREL_CAMISETA?.trim() !== "1") return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, slug: products.slug, name: products.name, shortName: products.shortName, brand: products.brand, tags: products.tags, sizes: products.sizes })
    .from(products)
    .where(and(eq(products.category, "indumentaria"), eq(products.sortOrder, 1000)));
  let renamed = 0;
  for (const row of rows) {
    const fix = (text: string) => text.replace(/\bRemeras\b/g, "Camisetas").replace(/\bRemera\b/g, "Camiseta");
    const name = fix(row.name);
    const copy = describeApparel({ slug: row.slug, name, brand: row.brand, tags: cleanTags(row.tags), sizes: (row.sizes ?? []).map(String) });
    await db
      .update(products)
      .set({ name, shortName: fix(row.shortName), summary: copy.summary, description: copy.description, specs: copy.specs })
      .where(eq(products.id, row.id));
    if (name !== row.name) renamed++;
  }
  console.log(`[ropa] ${renamed} renombradas a Camiseta, ${rows.length} textos actualizados`);
}

/** Lista en el log los productos de una categoría con su precio: LIST_CATEGORY="pelotas". */
async function listFromEnv() {
  const category = process.env.LIST_CATEGORY?.trim();
  if (!category) return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand, priceUsd: products.priceUsd, price: products.price })
    .from(products)
    .where(eq(products.category, category));
  for (const row of rows) console.log(`[lista] ${row.id} | ${row.brand} | ${row.name} | US$ ${row.priceUsd ?? "-"} | $ ${row.price}`);
  console.log(`[lista] total ${rows.length}`);
}

/**
 * Fija precios de lista en pesos por id: PRICE_OVERRIDES='{"123": 25000, "124": 31000}'.
 * Guarda el equivalente en USD con el dólar oficial del día, así sigue la cotización.
 */
async function overridePricesFromEnv() {
  const raw = process.env.PRICE_OVERRIDES?.trim();
  if (!raw) return;
  const db = await getDb();
  if (!db) return;
  const rate = (await getOfficialUsdRate()).rate;
  if (!(rate > 0)) {
    console.error("[precios] Sin cotización: no se cambió nada");
    return;
  }
  const map = JSON.parse(raw) as Record<string, number>;
  let done = 0;
  for (const [id, ars] of Object.entries(map)) {
    const value = Math.round(Number(ars));
    if (!(value > 0)) continue;
    const usd = value / rate;
    await db
      .update(products)
      .set({ price: value, priceUsd: formatUsdDecimal(usd), priceUpdatedRate: rate.toFixed(4), priceOnRequest: false })
      .where(eq(products.id, Number(id)));
    done++;
  }
  console.log(`[precios] ${done} precios actualizados a mano (dólar oficial $ ${rate})`);
}

/** Importación pedida por variable de entorno al arrancar: IMPORT_SHOPIFY="url|categoria". */
export async function importFromEnv() {
  await undoFromEnv().catch((error) => console.error("[importar] No se pudo deshacer:", error));
  await purgeSourceBrandFromEnv().catch((error) => console.error("[limpieza] Error:", error));
  await discoverFromEnv().catch((error) => console.error("[colecciones] Error:", error));
  await enrichFromEnv().catch((error) => console.error("[completar] Error:", error));
  await describeFromEnv().catch((error) => console.error("[textos] Error:", error));
  await restoreFromEnv().catch((error) => console.error("[respaldo] Error:", error));
  await priceFromEnv().catch((error) => console.error("[precios] Error:", error));
  await overridePricesFromEnv().catch((error) => console.error("[precios] Error:", error));
  await deleteBrandsFromEnv().catch((error) => console.error("[marcas] Error:", error));
  await ballSpecsFromEnv().catch((error) => console.error("[fichas] Error:", error));
  await untagFromEnv().catch((error) => console.error("[etiquetas] Error:", error));
  await camisetaFromEnv().catch((error) => console.error("[ropa] Error:", error));
  await sizeTablesFromEnv().catch((error) => console.error("[talles] Error:", error));
  await sizeTablesFillFromEnv().catch((error) => console.error("[talles] Error:", error));
  await sizeGuideSetFromEnv().catch((error) => console.error("[talles] Error:", error));
  await tiendanubeFromEnv().catch((error) => console.error("[tiendanube] Error:", error));
  await bullpadel2027FromEnv().catch((error) => console.error("[bullpadel] Error:", error));
  await bullpadelOfficialFromEnv().catch((error) => console.error("[bullpadel-oficial] Error:", error));
  await bullpadel2026FromEnv().catch((error) => console.error("[bullpadel-26] Error:", error));
  await paletaTagsFromEnv().catch((error) => console.error("[paletas] Error:", error));
  await tagRulesFromEnv().catch((error) => console.error("[etiquetas] Error:", error));
  await listFromEnv().catch((error) => console.error("[lista] Error:", error));
  // Varias importaciones separadas por ";": "url|categoria|tag1,tag2; url2|categoria|tag3"
  const raw = process.env.IMPORT_SHOPIFY?.trim();
  if (!raw) return;
  const jobs = raw
    .split(";")
    .map((job) => job.split("|").map((part) => part.trim()))
    .filter(([url]) => url);
  const next = () => {
    const job = jobs.shift();
    if (!job) {
      console.log("[importar] Todas las importaciones terminaron");
      return;
    }
    // 4.º campo "todo": no filtra por tipo (para accesorios que no dicen "pelota" en el nombre).
    // 4.º campo: "existentes" = solo suma etiquetas a productos ya cargados (no crea nuevos).
    const [url, category, tagText, mode] = job;
    const flags = (mode ?? "").split(",").map((flag) => flag.trim());
    try {
      startShopifyImport(
        url,
        category || "bolsos",
        cleanTags((tagText ?? "").split(",")),
        next,
        !flags.includes("todo"),
        flags.includes("existentes"),
      );
    } catch (error) {
      console.error("[importar] No se pudo iniciar:", (error as Error).message);
      next();
    }
  };
  next();
}

