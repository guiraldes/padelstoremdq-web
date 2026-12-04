/**
 * Carga el catálogo real de Padel Store MDQ (21 productos) en la base administrada.
 * Es idempotente: los slugs ya existentes se actualizan, no se duplican.
 *
 * Uso: pnpm exec tsx server/scripts/seed.ts
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { productImages, products } from "../../drizzle/schema";
import { products as seedProducts } from "../../client/src/data/products";

async function main() {
  const db = await getDb();
  if (!db) throw new Error("DATABASE_URL no está configurada");

  let created = 0;
  let images = 0;

  for (const [index, product] of seedProducts.entries()) {
    const values = {
      slug: product.slug,
      name: product.name,
      shortName: product.shortName,
      category: product.category,
      brand: product.brand,
      price: product.price,
      stock: product.stock,
      badge: product.badge ?? null,
      summary: product.summary,
      description: null,
      shape: product.shape ?? null,
      balance: product.balance ?? null,
      core: product.core ?? null,
      material: product.material ?? null,
      levels: product.levels,
      sizes: product.sizes ?? null,
      specs: product.specs,
      featured: Boolean(product.featured),
      active: true,
      sortOrder: index,
    };

    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, product.slug))
      .limit(1);

    let productId = existing?.id;
    if (productId) {
      await db.update(products).set(values).where(eq(products.id, productId));
    } else {
      const [result] = await db.insert(products).values(values);
      productId = Number(result.insertId);
      created += 1;
    }

    const [hasImage] = await db
      .select({ id: productImages.id })
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .limit(1);
    if (hasImage) continue;

    const file = path.resolve(process.cwd(), "client", "public", product.image.replace(/^\//, ""));
    if (!fs.existsSync(file)) {
      console.warn(`[seed] falta la imagen ${product.image}`);
      continue;
    }
    const ext = path.extname(file).toLowerCase();
    const mime = ext === ".webp" ? "image/webp" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";
    await db.insert(productImages).values({
      productId,
      mime,
      data: fs.readFileSync(file).toString("base64"),
      sortOrder: 0,
    });
    images += 1;
  }

  console.log(`[seed] listo: ${created} productos nuevos, ${images} imágenes cargadas`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
