import { Router } from "express";
import { getDb } from "./db";

/**
 * Imágenes de portada de las categorías: fotos de producto de la tienda de origen
 * a las que se les quita el fondo blanco (PNG transparente), para que se vean
 * bien en modo oscuro y claro. Se guardan en la tabla site_images.
 */

type Sharp = (input: Buffer) => {
  ensureAlpha: () => ReturnType<Sharp>;
  raw: () => ReturnType<Sharp>;
  resize: (opts: object) => ReturnType<Sharp>;
  trim: (opts?: object) => ReturnType<Sharp>;
  png: (opts?: object) => ReturnType<Sharp>;
  toBuffer: (opts?: { resolveWithObject: boolean }) => Promise<any>;
};

async function loadSharp(): Promise<any | null> {
  for (const path of ["/opt/imgtools/node_modules/sharp/lib/index.js", "sharp"]) {
    try {
      const mod = await import(path);
      return mod.default ?? mod;
    } catch {
      /* probar el siguiente */
    }
  }
  return null;
}

async function pool() {
  const db = await getDb();
  // drizzle expone el cliente de mysql2 en $client
  return (db as unknown as { $client?: { query: (sql: string, params?: unknown[]) => Promise<any> } } | null)?.$client ?? null;
}

export async function ensureSiteImagesTable() {
  const client = await pool();
  if (!client) return;
  await client.query(
    "CREATE TABLE IF NOT EXISTS `site_images` (`key` varchar(80) NOT NULL, `mime` varchar(40) NOT NULL, `data` longtext NOT NULL, `source` varchar(500) DEFAULT NULL, `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (`key`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
  );
}

export function createSiteImagesRouter() {
  const router = Router();
  router.get("/site-images/:key", async (req, res) => {
    try {
      const client = await pool();
      if (!client) {
        res.status(404).end();
        return;
      }
      const [rows] = await client.query("SELECT `mime`, `data`, `updatedAt` FROM `site_images` WHERE `key` = ? LIMIT 1", [
        String(req.params.key).slice(0, 80),
      ]);
      const row = (rows as { mime: string; data: string; updatedAt: Date }[])[0];
      if (!row) {
        res.status(404).end();
        return;
      }
      res.set({
        "Content-Type": row.mime,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "Last-Modified": new Date(row.updatedAt).toUTCString(),
      });
      res.end(Buffer.from(row.data, "base64"));
    } catch {
      res.status(404).end();
    }
  });
  return router;
}

/** Busca productos 2027 de Adidas, Nox y Bullpadel y los lista en el log: HOME_CANDIDATES=1. */
async function candidatesFromEnv() {
  if (process.env.HOME_CANDIDATES?.trim() !== "1") return;
  const brands = /^(adidas|nox|bullpadel)$/i;
  const seen = new Set<string>();
  for (let page = 1; page <= 20; page++) {
    const response = await fetch(`https://padelproshop.com/es-ar/collections/all/products.json?limit=250&page=${page}`, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) break;
    const data = (await response.json()) as {
      products: { title: string; handle: string; vendor: string; product_type: string; images: { src: string; width: number; height: number }[] }[];
    };
    if (!data.products.length) break;
    let fresh = 0;
    for (const item of data.products) {
      if (seen.has(item.handle)) continue;
      seen.add(item.handle);
      fresh++;
      if (!/2027/.test(item.title) || !brands.test(item.vendor.trim())) continue;
      console.log(
        `[portada] ${item.vendor} | ${item.product_type} | ${item.title} | ${item.handle} | ${item.images.length} fotos`,
      );
    }
    if (!fresh) break;
  }
  console.log(`[portada] revisados ${seen.size}`);
}

/**
 * Quita el fondo claro de una foto de producto: relleno desde los bordes sobre
 * píxeles casi blancos y poco saturados, con borde suavizado.
 */
async function cutout(sharp: any, input: Buffer) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info as { width: number; height: number };
  const px = data as Buffer;
  const n = width * height;
  // fondo estimado: promedio de las esquinas
  const corners = [0, width - 1, (height - 1) * width, n - 1].map((i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]);
  const bg = [0, 1, 2].map((c) => corners.reduce((sum, rgb) => sum + rgb[c], 0) / corners.length);
  const dist = (i: number) => {
    const r = px[i * 4] - bg[0];
    const g = px[i * 4 + 1] - bg[1];
    const b = px[i * 4 + 2] - bg[2];
    return Math.sqrt(r * r + g * g + b * b);
  };
  const HARD = 28; // dentro de esta distancia es fondo
  const SOFT = 60; // entre HARD y SOFT, transparencia parcial (borde)
  const isBg = new Uint8Array(n);
  const stack: number[] = [];
  const push = (i: number) => {
    if (!isBg[i] && dist(i) < SOFT) {
      isBg[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (stack.length) {
    const i = stack.pop()!;
    if (dist(i) >= HARD) continue; // los píxeles de borde no siguen expandiendo
    const x = i % width;
    if (x > 0) push(i - 1);
    if (x < width - 1) push(i + 1);
    if (i >= width) push(i - width);
    if (i < n - width) push(i + width);
  }
  let cleared = 0;
  for (let i = 0; i < n; i++) {
    if (!isBg[i]) continue;
    const d = dist(i);
    const alpha = d <= HARD ? 0 : Math.round(((d - HARD) / (SOFT - HARD)) * 255);
    px[i * 4 + 3] = Math.min(px[i * 4 + 3], alpha);
    if (alpha === 0) cleared++;
  }
  const png = await sharp(px, { raw: { width, height, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ width: 1100, height: 1100, fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
  return { png, transparent: cleared / n };
}

/**
 * Genera las imágenes de portada: HOME_IMAGES='{"paletas":"handle#1", "calzado":"handle", ...}'
 * (#n = número de foto, 1 por defecto).
 */
async function homeImagesFromEnv() {
  const raw = process.env.HOME_IMAGES?.trim();
  if (!raw) return;
  const sharp = await loadSharp();
  if (!sharp) {
    console.error("[portada] sharp no está instalado");
    return;
  }
  const client = await pool();
  if (!client) return;
  const jobs = JSON.parse(raw) as Record<string, string>;
  for (const [slug, ref] of Object.entries(jobs)) {
    try {
      const [handle, nth] = ref.split("#");
      const response = await fetch(`https://padelproshop.com/es-ar/products/${handle}.json`, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`producto ${response.status}`);
      const { product } = (await response.json()) as { product: { title: string; images: { src: string }[] } };
      const src = product.images[Math.max(0, Number(nth || 1) - 1)]?.src;
      if (!src) throw new Error("sin foto");
      const url = new URL(src.startsWith("//") ? `https:${src}` : src);
      url.searchParams.set("width", "1400");
      const image = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!image.ok) throw new Error(`foto ${image.status}`);
      const { png, transparent } = await cutout(sharp, Buffer.from(await image.arrayBuffer()));
      await client.query(
        "REPLACE INTO `site_images` (`key`, `mime`, `data`, `source`) VALUES (?, 'image/png', ?, ?)",
        [`home-${slug}`, png.toString("base64"), url.toString()],
      );
      console.log(`[portada] ${slug}: ${product.title} · ${(transparent * 100).toFixed(0)}% fondo quitado · ${Math.round(png.length / 1024)} KB`);
    } catch (error) {
      console.error(`[portada] ${slug}: error`, (error as Error).message);
    }
  }
}

const BRAND_SLUGS = ["adidas", "babolat", "bullpadel", "drop-shot", "head", "lok", "nox", "oxdog", "joma", "lacoste", "siux", "starvie", "vibor-a", "wilson", "asics", "mizuno", "kswiss", "k-swiss", "endless", "kanso", "tecnifibre", "dunlop", "royal-padel", "black-crown", "puma", "varlion", "pressurebox", "tubo-plus", "slinger", "trexx"];

const brandSlug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Íconos de marca para el menú: toma los logos que la tienda de origen muestra en su menú de marcas.
 * BRAND_LOGOS=1 (con BRAND_LOGOS_DEBUG=1 lista las imágenes candidatas).
 */
async function brandLogosFromEnv() {
  if (process.env.BRAND_LOGOS?.trim() !== "1") return;
  const client = await pool();
  if (!client) return;
  const html = await (await fetch("https://padelproshop.com/es-ar", { signal: AbortSignal.timeout(30_000) })).text();
  const imgs = [...html.matchAll(/<img[^>]*>/gi)].map((m) => m[0]);
  const found = new Map<string, string>();
  for (const tag of imgs) {
    const src = tag.match(/\ssrc="([^"]+)"/i)?.[1] ?? tag.match(/data-src="([^"]+)"/i)?.[1] ?? "";
    const alt = tag.match(/\salt="([^"]*)"/i)?.[1] ?? "";
    if (!src) continue;
    const file = decodeURIComponent(src.split("/").pop()!.split("?")[0]);
    const hay = brandSlug(`${alt} ${file}`);
    if (process.env.BRAND_LOGOS_DEBUG === "1" && /logo|marca|brand|icon/i.test(hay)) console.log(`[logos] candidato: alt="${alt}" ${src}`);
    for (const slug of BRAND_SLUGS) {
      if (found.has(slug)) continue;
      if (new RegExp(`(^|-)${slug.replace(/-/g, "-?")}(-|$)`).test(hay) && /logo|icon|marca|brand|svg/i.test(`${hay} ${src}`)) found.set(slug, src.startsWith("//") ? `https:${src}` : src);
    }
  }
  // Logos que no están en la portada: se prueban los nombres de archivo que usa la tienda ("Logo_Marca.webp").
  const guesses: Record<string, string[]> = {
    head: ["Logo_Head", "Logo_HEAD"],
    "drop-shot": ["Logo_DropShot"],
    nox: ["Logo_Nox", "Logo_NOX"],
    wilson: ["Logo_Wilson"],
    siux: ["Logo_Siux", "Logo_SIUX"],
    lacoste: ["Logo_Lacoste"],
    lok: ["Logo_Lok", "Logo_LOK"],
    oxdog: ["Logo_Oxdog"],
    starvie: ["Logo_StarVie", "Logo_Starvie"],
    "star-vie": ["Logo_StarVie", "Logo_Starvie"],
    "vibor-a": ["Logo_Vibora", "Logo_Vibor-a", "Logo_Vibor_a"],
    mizuno: ["Logo_Mizuno"],
    tecnifibre: ["Logo_Tecnifibre"],
    dunlop: ["Logo_Dunlop"],
    puma: ["Logo_Puma"],
    "k-swiss": ["Logo_KSwiss", "Logo_K-Swiss"],
    "royal-padel": ["Logo_RoyalPadel", "Logo_Royal_Padel"],
    "black-crown": ["Logo_BlackCrown", "Logo_Black_Crown"],
    varlion: ["Logo_Varlion"],
  };
  for (const [slug, names] of Object.entries(guesses)) {
    if (found.has(slug) && slug !== "head") continue;
    for (const name of names) {
      for (const ext of ["webp", "png", "svg"]) {
        const url = `https://padelproshop.com/cdn/shop/files/${name}.${ext}?height=32`;
        const head = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
        if (head?.ok && /^image\//.test(head.headers.get("content-type") ?? "")) {
          found.set(slug, url);
          break;
        }
      }
      if (found.get(slug)?.includes("Logo_")) break;
    }
  }
  for (const [slug, src] of found) {
    try {
      const response = await fetch(src, { signal: AbortSignal.timeout(20_000) });
      const mime = (response.headers.get("content-type") ?? "").split(";")[0];
      if (!response.ok || !/^image\//.test(mime)) continue;
      const data = Buffer.from(await response.arrayBuffer()).toString("base64");
      await client.query("REPLACE INTO `site_images` (`key`, `mime`, `data`, `source`) VALUES (?, ?, ?, ?)", [`brand-${slug}`, mime, data, src]);
      console.log(`[logos] ${slug} ← ${src}`);
    } catch (error) {
      console.error(`[logos] ${slug}:`, (error as Error).message);
    }
  }
  console.log(`[logos] ${found.size} logos guardados de ${imgs.length} imágenes revisadas`);
}

/** Lista los enlaces del menú de la tienda de origen: MENU_DUMP=texto del menú (ej. "Accesorios"). */
async function menuDumpFromEnv() {
  const label = process.env.MENU_DUMP?.trim();
  if (!label) return;
  const html = await (await fetch("https://padelproshop.com/es-ar", { signal: AbortSignal.timeout(30_000) })).text();
  const start = html.search(new RegExp(`>\\s*${label}\\s*<`, "i"));
  const chunk = start >= 0 ? html.slice(start, start + 60000) : html;
  const seen = new Set<string>();
  for (const m of chunk.matchAll(/<(a|summary|span|p|h\d)[^>]*?(?:href="([^"]+)")?[^>]*>([\s\S]{0,120}?)<\/\1>/gi)) {
    const text = m[3].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!text || text.length > 60) continue;
    const key = `${text}|${m[2] ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`[menu] ${m[1]} | ${text} | ${m[2] ?? ""}`);
    if (seen.size > 160) break;
  }
}

export async function siteImagesFromEnv() {
  await ensureSiteImagesTable().catch((error) => console.error("[portada] tabla:", error));
  await candidatesFromEnv().catch((error) => console.error("[portada] candidatos:", error));
  await homeImagesFromEnv().catch((error) => console.error("[portada] imágenes:", error));
  await brandLogosFromEnv().catch((error) => console.error("[logos]", error));
  await menuDumpFromEnv().catch((error) => console.error("[menu]", error));
}
