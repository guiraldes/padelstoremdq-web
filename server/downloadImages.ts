import { and, eq, isNotNull } from "drizzle-orm";
import { productImages } from "../drizzle/schema";
import { getDb } from "./db";

/**
 * Descarga a la base las fotos que hoy se muestran desde cdn.shopify.com.
 * Se activa con DOWNLOAD_EXTERNAL_IMAGES=1. Corre en segundo plano, de a pocas
 * por vez, y se puede cortar y retomar: cada foto descargada deja de tener
 * sourceUrl, así que la próxima vez solo sigue con las que faltan.
 */
const CONCURRENCY = 4;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

export async function downloadExternalImages() {
  if (process.env.DOWNLOAD_EXTERNAL_IMAGES !== "1") return;
  const db = await getDb();
  if (!db) return;

  const pending = await db
    .select({ id: productImages.id, sourceUrl: productImages.sourceUrl })
    .from(productImages)
    .where(isNotNull(productImages.sourceUrl));

  if (!pending.length) {
    console.log("[fotos] No quedan fotos externas. Ya podés sacar DOWNLOAD_EXTERNAL_IMAGES.");
    return;
  }
  console.log(`[fotos] Descargando ${pending.length} fotos externas…`);

  let ok = 0;
  let failed = 0;
  let next = 0;

  async function worker() {
    while (next < pending.length) {
      const image = pending[next++];
      try {
        const url = new URL(image.sourceUrl!);
        if (url.protocol !== "https:" || url.hostname !== "cdn.shopify.com") throw new Error("host no permitido");
        const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const mime = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
        if (!ALLOWED.has(mime)) throw new Error(`tipo ${mime || "desconocido"}`);
        const buffer = Buffer.from(await response.arrayBuffer());
        if (buffer.length > MAX_BYTES) throw new Error("archivo demasiado grande");

        await db!
          .update(productImages)
          .set({ data: buffer.toString("base64"), mime, sourceUrl: null })
          .where(and(eq(productImages.id, image.id), isNotNull(productImages.sourceUrl)));
        ok++;
      } catch (error) {
        failed++;
        console.warn(`[fotos] #${image.id} no se pudo bajar (${(error as Error).message}): ${image.sourceUrl}`);
      }
      const done = ok + failed;
      if (done % 100 === 0) console.log(`[fotos] ${done}/${pending.length}`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`[fotos] Terminado: ${ok} descargadas, ${failed} con error (siguen mostrándose desde Shopify).`);
}
