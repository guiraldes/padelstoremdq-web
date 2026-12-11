import { getDb } from "./db";
import { bucketEnabled, ensureImageFilesTable, loadSharp, recordFile, uploadProductImage } from "./imageStore";

/**
 * Copia al bucket, comprimidas en WebP, las fotos de productos que siguen guardadas
 * en la base. No borra ni cambia nada de product_images: solo agrega filas a
 * product_image_files. Se puede cortar y volver a correr: sigue con las que faltan.
 *
 * Se activa con MIGRATE_IMAGES_TO_BUCKET=1 (en segundo plano al arrancar el sitio)
 * o corriendo `tsx server/scripts/migrate-images.ts`.
 */
const CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.MIGRATE_IMAGES_CONCURRENCY) || 3));

let running = false;

export async function migrateImagesToBucket() {
  if (running) return;
  if (!bucketEnabled()) {
    console.error("[fotos→bucket] Falta configurar el almacenamiento (BUCKET_*). No se copia nada.");
    return { ok: false as const };
  }
  const db = await getDb();
  if (!db) {
    console.error("[fotos→bucket] Sin base de datos.");
    return { ok: false as const };
  }
  if (!(await loadSharp())) console.warn("[fotos→bucket] sharp no está: las fotos se copian sin comprimir.");
  running = true;
  try {
    await ensureImageFilesTable(db);
    const client = (db as unknown as { $client: { query: (sql: string, params?: unknown[]) => Promise<any> } }).$client;
    const [pendingRows] = await client.query(
      "SELECT p.`id`, p.`productId` FROM `product_images` p WHERE p.`sourceUrl` IS NULL AND NOT EXISTS (SELECT 1 FROM `product_image_files` f WHERE f.`imageId` = p.`id`) ORDER BY p.`id`",
    );
    const pending = pendingRows as { id: number; productId: number }[];
    console.log(`[fotos→bucket] Fotos para copiar: ${pending.length}`);

    let next = 0;
    let ok = 0;
    let empty = 0;
    let failed = 0;
    let before = 0;
    let after = 0;
    const started = Date.now();

    async function worker() {
      while (next < pending.length) {
        const item = pending[next++];
        try {
          const [rows] = await client.query("SELECT `mime`, `data` FROM `product_images` WHERE `id` = ? LIMIT 1", [item.id]);
          const row = (rows as { mime: string; data: string }[])[0];
          if (!row || !row.data) {
            empty++;
            continue;
          }
          const original = Buffer.from(row.data, "base64");
          if (!original.length) {
            empty++;
            continue;
          }
          const file = await uploadProductImage(item.productId, original, row.mime);
          await recordFile(db!, item.id, file.key, file.mime, file.bytes, file.originalBytes);
          ok++;
          before += file.originalBytes;
          after += file.bytes;
        } catch (error) {
          failed++;
          console.warn(`[fotos→bucket] #${item.id} no se pudo copiar: ${(error as Error).message}`);
        }
        const done = ok + empty + failed;
        if (done % 200 === 0) {
          console.log(
            `[fotos→bucket] ${done}/${pending.length} · ${(before / 1e6).toFixed(0)} MB → ${(after / 1e6).toFixed(0)} MB · ${Math.round((Date.now() - started) / 1000)} s`,
          );
        }
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    const [totals] = await client.query(
      "SELECT COUNT(*) AS n, COALESCE(SUM(`bytes`),0) AS bytes, COALESCE(SUM(`originalBytes`),0) AS originalBytes FROM `product_image_files`",
    );
    const t = (totals as { n: number; bytes: number; originalBytes: number }[])[0];
    console.log(
      `[fotos→bucket] LISTO: copiadas ${ok}, vacías ${empty}, fallidas ${failed}. En el almacenamiento: ${t.n} fotos, ${(Number(t.bytes) / 1e6).toFixed(1)} MB (antes ${(Number(t.originalBytes) / 1e6).toFixed(1)} MB).`,
    );
    return { ok: true as const, copied: ok, empty, failed, total: Number(t.n), bytes: Number(t.bytes), originalBytes: Number(t.originalBytes) };
  } finally {
    running = false;
  }
}
