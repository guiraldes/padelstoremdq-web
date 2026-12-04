import fs from "node:fs";
import path from "node:path";
import { inArray } from "drizzle-orm";
import { getDb } from "../server/db";
import { productImages, products } from "../drizzle/schema";

type SourceProduct = {
  title: string;
  handle: string;
  product_type?: string;
  vendor?: string;
  image_urls?: string[];
};

type CatalogFile = { products: SourceProduct[] };

const IMAGE_LIMIT = 10;
const BATCH_SIZE = 200;
const BUNDLE_WORDS = /\b(pack|combo|duo|tr[ií]o|set)\b/i;
const RACKET_WORD = /\b(pala|paleta)\b/i;

function normalizeName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^(?:paleta|pala)\s+/, "")
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 145);
}

function sourceImages(item: SourceProduct) {
  const unique = new Set<string>();
  for (const candidate of (item.image_urls ?? []).slice(0, IMAGE_LIMIT)) {
    try {
      const image = new URL(candidate);
      if (image.protocol === "https:" && image.hostname === "cdn.shopify.com") {
        unique.add(image.toString());
      }
    } catch {
      // Omite URLs rotas; nunca importa recursos de un host inesperado.
    }
  }
  return [...unique].slice(0, IMAGE_LIMIT);
}

async function insertImageRows(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  rows: Array<{
    productId: number;
    mime: string;
    data: string;
    sourceUrl: string;
    sortOrder: number;
  }>,
) {
  for (let index = 0; index < rows.length; index += BATCH_SIZE) {
    const batch = rows.slice(index, index + BATCH_SIZE);
    if (batch.length) await db.insert(productImages).values(batch);
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const sourceArgument = process.argv.slice(2).find((argument) => !argument.startsWith("--"));
  const sourcePath = sourceArgument
    ? path.resolve(sourceArgument)
    : path.resolve(process.cwd(), "../padelproshop_catalog.json");
  const source = JSON.parse(fs.readFileSync(sourcePath, "utf8")) as CatalogFile;
  const candidates = source.products.filter(
    (item) => RACKET_WORD.test(item.title) && !BUNDLE_WORDS.test(item.title),
  );
  const db = await getDb();
  if (!db) throw new Error("No se pudo conectar a la base MySQL administrada.");

  const existingProducts = await db.select().from(products);
  const productsByName = new Map(existingProducts.map((item) => [normalizeName(item.name), item]));
  const usedSlugs = new Set(existingProducts.map((item) => item.slug));
  const existingProductIds = new Set(existingProducts.map((item) => item.id));
  const insertProducts: Array<typeof products.$inferInsert> = [];
  const photoUrlsBySlug = new Map<string, string[]>();
  const matchedProducts: Array<{ productId: number; item: SourceProduct }> = [];

  for (const item of candidates) {
    const normalized = normalizeName(item.title);
    const match = productsByName.get(normalized);
    if (match) {
      matchedProducts.push({ productId: match.id, item });
      continue;
    }

    let baseSlug = slugify(item.handle || item.title) || `paleta-${Date.now()}`;
    let slug = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      const suffixText = `-${suffix++}`;
      slug = `${baseSlug.slice(0, 160 - suffixText.length)}${suffixText}`;
    }
    usedSlugs.add(slug);
    const shortName = item.title.replace(/^(?:pala|paleta)\s+/i, "").trim();
    const brand = String(item.vendor || "").trim().slice(0, 80) || "Sin marca";

    insertProducts.push({
      slug,
      name: item.title.slice(0, 200),
      shortName: shortName.slice(0, 120) || item.title.slice(0, 120),
      category: "paletas",
      brand,
      price: 0,
      priceOnRequest: true,
      stock: 0,
      badge: null,
      summary: `${brand} ${shortName}. Consultanos por WhatsApp por precio, disponibilidad y detalles del modelo.`,
      description: null,
      shape: null,
      balance: null,
      core: null,
      material: null,
      levels: [],
      sizes: null,
      specs: [],
      featured: false,
      active: true,
      sortOrder: 1000,
    });
    photoUrlsBySlug.set(slug, sourceImages(item));
    productsByName.set(normalized, {
      id: -1,
      slug,
      name: item.title,
    } as (typeof existingProducts)[number]);
  }

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          sourceRows: source.products.length,
          individualPaletas: candidates.length,
          existingProducts: existingProducts.length,
          exactMatches: matchedProducts.map((match) => match.item.title),
          newProducts: insertProducts.length,
          photoUrlsAvailable: candidates.reduce(
            (total, item) => total + sourceImages(item).length,
            0,
          ),
        },
        null,
        2,
      ),
    );
    return;
  }

  for (let index = 0; index < insertProducts.length; index += 100) {
    const batch = insertProducts.slice(index, index + 100);
    if (batch.length) await db.insert(products).values(batch);
  }

  const importedSlugs = insertProducts.map((item) => item.slug).filter(Boolean) as string[];
  const importedRows = importedSlugs.length
    ? await db
        .select({ id: products.id, slug: products.slug })
        .from(products)
        .where(inArray(products.slug, importedSlugs))
    : [];
  const productIdBySlug = new Map(importedRows.map((item) => [item.slug, item.id]));
  const imageRows: Array<{
    productId: number;
    mime: string;
    data: string;
    sourceUrl: string;
    sortOrder: number;
  }> = [];

  for (const [slug, urls] of photoUrlsBySlug) {
    const productId = productIdBySlug.get(slug);
    if (!productId) continue;
    urls.forEach((url, sortOrder) =>
      imageRows.push({ productId, mime: "image/external", data: "", sourceUrl: url, sortOrder }),
    );
  }

  const matchedIds = [...new Set(matchedProducts.map((item) => item.productId))].filter((id) =>
    existingProductIds.has(id),
  );
  const currentImages = matchedIds.length
    ? await db.select().from(productImages).where(inArray(productImages.productId, matchedIds))
    : [];

  for (const match of matchedProducts) {
    const current = currentImages
      .filter((image) => image.productId === match.productId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    const knownUrls = new Set(current.map((image) => image.sourceUrl).filter(Boolean));
    const extras = sourceImages(match.item).filter((url) => !knownUrls.has(url));
    const availableSlots = Math.max(0, IMAGE_LIMIT - current.length);
    const nextSortOrder = current.reduce((max, image) => Math.max(max, image.sortOrder), -1) + 1;
    extras.slice(0, availableSlots).forEach((url, index) =>
      imageRows.push({
        productId: match.productId,
        mime: "image/external",
        data: "",
        sourceUrl: url,
        sortOrder: nextSortOrder + index,
      }),
    );
  }

  await insertImageRows(db, imageRows);
  console.log(
    JSON.stringify(
      {
        dryRun: false,
        sourceRows: source.products.length,
        individualPaletas: candidates.length,
        newProducts: insertProducts.length,
        matchedExistingProducts: matchedProducts.length,
        imageReferencesAdded: imageRows.length,
      },
      null,
      2,
    ),
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Fallo al importar catálogo:", error);
    process.exit(1);
  });
