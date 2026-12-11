import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { productImages } from "../drizzle/schema";
import { getDb } from "./db";

/**
 * Fotos de productos en el almacenamiento de archivos de Railway (bucket S3).
 *
 * La tabla chica `product_image_files` dice qué foto (product_images.id) está en
 * el bucket y con qué nombre. No se agrega una columna a product_images a propósito:
 * esa tabla pesa varios GB y cambiarla o actualizar sus filas puede llenar el disco.
 *
 * Si el bucket no está configurado, todo sigue como antes (fotos en la base).
 */

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

const env = (...names: string[]) => {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
};

function bucketConfig() {
  const endpoint = env("BUCKET_ENDPOINT", "AWS_ENDPOINT_URL");
  const bucket = env("BUCKET_NAME", "AWS_S3_BUCKET_NAME");
  const accessKeyId = env("BUCKET_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID");
  const secretAccessKey = env("BUCKET_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY");
  const region = env("BUCKET_REGION", "AWS_DEFAULT_REGION") || "auto";
  const pathStyle = env("BUCKET_URL_STYLE", "AWS_S3_URL_STYLE") === "path";
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return { endpoint, bucket, accessKeyId, secretAccessKey, region, pathStyle };
}

let client: { s3: S3Client; bucket: string } | null | undefined;

function s3() {
  if (client !== undefined) return client;
  const config = bucketConfig();
  client = config
    ? {
        bucket: config.bucket,
        s3: new S3Client({
          endpoint: config.endpoint,
          region: config.region,
          forcePathStyle: config.pathStyle,
          credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
        }),
      }
    : null;
  return client;
}

export function bucketEnabled() {
  return Boolean(s3());
}

function pool(db: Db) {
  return (db as unknown as { $client: { query: (sql: string, params?: unknown[]) => Promise<any> } }).$client;
}

let tableReady = false;

export async function ensureImageFilesTable(db?: Db | null) {
  if (tableReady) return;
  const conn = db ?? (await getDb());
  if (!conn) return;
  await pool(conn).query(
    "CREATE TABLE IF NOT EXISTS `product_image_files` (`imageId` int NOT NULL, `storageKey` varchar(255) NOT NULL, `mime` varchar(40) NOT NULL, `bytes` int NOT NULL DEFAULT 0, `originalBytes` int NOT NULL DEFAULT 0, `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (`imageId`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
  );
  tableReady = true;
}

/* ---------- sharp (ya viene instalado en la imagen de Docker) ---------- */

let sharpModule: any | null | undefined;

export async function loadSharp(): Promise<any | null> {
  if (sharpModule !== undefined) return sharpModule;
  sharpModule = null;
  for (const path of [process.env.SHARP_PATH || "/opt/imgtools/node_modules/sharp/lib/index.js", "sharp"]) {
    try {
      const mod = await import(path);
      sharpModule = mod.default ?? mod;
      break;
    } catch {
      /* probar el siguiente */
    }
  }
  return sharpModule;
}

export const MAX_SIDE = 1200;
export const WEBP_QUALITY = 80;

/** Pasa la foto a WebP comprimido (lado mayor hasta 1200 px). Si no conviene, deja la original. */
export async function compressImage(buffer: Buffer, mime: string): Promise<{ buffer: Buffer; mime: string }> {
  const sharp = await loadSharp();
  if (!sharp) return { buffer, mime };
  try {
    const out: Buffer = await sharp(buffer, { failOn: "none" })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer();
    if (mime === "image/webp" && out.length >= buffer.length) return { buffer, mime };
    return { buffer: out, mime: "image/webp" };
  } catch {
    return { buffer, mime };
  }
}

const EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/avif": "avif",
};

function randomPart() {
  return Math.random().toString(36).slice(2, 10);
}

export async function putObject(key: string, body: Buffer, mime: string) {
  const conn = s3();
  if (!conn) throw new Error("bucket no configurado");
  await conn.s3.send(
    new PutObjectCommand({
      Bucket: conn.bucket,
      Key: key,
      Body: body,
      ContentType: mime,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
}

export async function recordFile(db: Db, imageId: number, key: string, mime: string, bytes: number, originalBytes: number) {
  await ensureImageFilesTable(db);
  await pool(db).query(
    "REPLACE INTO `product_image_files` (`imageId`, `storageKey`, `mime`, `bytes`, `originalBytes`) VALUES (?, ?, ?, ?, ?)",
    [imageId, key, mime, bytes, originalBytes],
  );
  fileCache.set(imageId, { key, at: Date.now() });
}

/** Sube una foto comprimida al bucket y devuelve su nombre. */
export async function uploadProductImage(productId: number, buffer: Buffer, mime: string) {
  const compressed = await compressImage(buffer, mime);
  const key = `productos/${productId}/${Date.now().toString(36)}-${randomPart()}.${EXT[compressed.mime] ?? "img"}`;
  await putObject(key, compressed.buffer, compressed.mime);
  return { key, mime: compressed.mime, bytes: compressed.buffer.length, originalBytes: buffer.length };
}

/**
 * Guarda una foto nueva de producto: en el bucket si está configurado; si no, o si
 * la subida falla, en la base como siempre.
 */
export async function insertProductImage(
  db: Db,
  values: { productId: number; mime: string; data: string; sortOrder?: number },
) {
  if (bucketEnabled()) {
    try {
      const original = Buffer.from(values.data, "base64");
      const file = await uploadProductImage(values.productId, original, values.mime);
      const [result] = await db.insert(productImages).values({
        productId: values.productId,
        mime: file.mime,
        data: "",
        sourceUrl: null,
        sortOrder: values.sortOrder ?? 0,
      });
      await recordFile(db, Number(result.insertId), file.key, file.mime, file.bytes, file.originalBytes);
      return Number(result.insertId);
    } catch (error) {
      console.error("[fotos] No se pudo subir al almacenamiento, queda en la base:", (error as Error).message);
    }
  }
  const [result] = await db.insert(productImages).values({ ...values, sourceUrl: null, sortOrder: values.sortOrder ?? 0 });
  return Number(result.insertId);
}

/* ---------- lectura ---------- */

const fileCache = new Map<number, { key: string | null; at: number }>();
const CACHE_MS = 10 * 60 * 1000;

/** Nombre del archivo en el bucket para una foto, o null si sigue en la base. */
export async function storedKey(db: Db, imageId: number): Promise<string | null> {
  if (!bucketEnabled()) return null;
  const cached = fileCache.get(imageId);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.key;
  let key: string | null = null;
  try {
    await ensureImageFilesTable(db);
    const [rows] = await pool(db).query("SELECT `storageKey` FROM `product_image_files` WHERE `imageId` = ? LIMIT 1", [imageId]);
    key = (rows as { storageKey: string }[])[0]?.storageKey ?? null;
  } catch (error) {
    console.error("[fotos] No se pudo leer product_image_files:", (error as Error).message);
    return null;
  }
  if (fileCache.size > 20000) fileCache.clear();
  fileCache.set(imageId, { key, at: Date.now() });
  return key;
}

/**
 * Enlace firmado para leer la foto directo del bucket (sin pasar por el servidor).
 * La firma se ancla a bloques de 3 días y dura 7: el enlace es el mismo durante
 * esos días (el navegador lo guarda en caché) y siempre le quedan al menos 4 de vida.
 */
const BLOCK_MS = 3 * 24 * 60 * 60 * 1000;
const EXPIRES_S = 7 * 24 * 60 * 60;

export async function signedUrl(key: string) {
  const conn = s3();
  if (!conn) throw new Error("bucket no configurado");
  const signingDate = new Date(Math.floor(Date.now() / BLOCK_MS) * BLOCK_MS);
  return getSignedUrl(conn.s3, new GetObjectCommand({ Bucket: conn.bucket, Key: key }), {
    expiresIn: EXPIRES_S,
    signingDate,
  });
}

/** Borra del bucket los archivos de esas fotos (si estaban ahí). No falla si algo no se puede borrar. */
export async function deleteStoredFiles(db: Db, imageIds: number[]) {
  const conn = s3();
  if (!conn || !imageIds.length) return;
  try {
    await ensureImageFilesTable(db);
    const placeholders = imageIds.map(() => "?").join(",");
    const [rows] = await pool(db).query(
      `SELECT \`imageId\`, \`storageKey\` FROM \`product_image_files\` WHERE \`imageId\` IN (${placeholders})`,
      imageIds,
    );
    const list = rows as { imageId: number; storageKey: string }[];
    if (!list.length) return;
    for (let i = 0; i < list.length; i += 500) {
      const chunk = list.slice(i, i + 500);
      await conn.s3.send(
        new DeleteObjectsCommand({
          Bucket: conn.bucket,
          Delete: { Objects: chunk.map((row) => ({ Key: row.storageKey })), Quiet: true },
        }),
      );
    }
    await pool(db).query(`DELETE FROM \`product_image_files\` WHERE \`imageId\` IN (${placeholders})`, imageIds);
    for (const id of imageIds) fileCache.delete(id);
  } catch (error) {
    console.error("[fotos] No se pudieron borrar archivos del almacenamiento:", (error as Error).message);
  }
}

/** Ids de las fotos de esos productos (para borrar sus archivos antes de borrar las filas). */
export async function imageIdsOfProducts(db: Db, productIds: number[]) {
  if (!productIds.length) return [];
  const placeholders = productIds.map(() => "?").join(",");
  const [rows] = await pool(db).query(
    `SELECT \`id\` FROM \`product_images\` WHERE \`productId\` IN (${placeholders})`,
    productIds,
  );
  return (rows as { id: number }[]).map((row) => row.id);
}
