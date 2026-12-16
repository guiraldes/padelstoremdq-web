import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import crypto from "node:crypto";
import { getDb } from "./db";
import {
  getStaffById,
  getStaffByUsername,
  passwordStamp,
  PERMISSIONS,
  isVisitor,
  toSessionUser,
  verifyPassword,
  type Permission,
  type SessionUser,
} from "./staffUsers";
import {
  bucketEnabled,
  deleteStoredFiles,
  imageIdsOfProducts,
  insertProductImage,
  recordFile,
  signedUrl,
  storedKey,
  uploadProductImage,
} from "./imageStore";
import {
  productImages,
  products,
  siteSettings,
  staffUsers,
  saleItems,
  sales,
  type ProductColorVariant,
  type ProductRow,
  type ProductSizeGuide,
} from "../drizzle/schema";
import {
  calculateArsFromUsd,
  calculateUsdFromArs,
  formatUsdDecimal,
  getOfficialUsdRate,
  type OfficialExchangeRate,
} from "./bcra";
import { buildReport, reportToPdf, reportToXlsx, type ReportFilter } from "./reports";
import { cleanTags, getImportStatus, startShopifyImport } from "./shopifyImport";

const COOKIE = "psm_admin";
const SESSION_MS = 1000 * 60 * 60 * 24 * 14;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

type PublicProduct = {
  slug: string;
  name: string;
  shortName: string;
  category: string;
  brand: string;
  price: number;
  priceUsd?: number;
  priceOnRequest: boolean;
  /** Descuento extra por promoción (%). price y priceUsd ya lo traen aplicado. */
  promoPct?: number;
  /** Precio de lista en pesos antes de la promoción. */
  listPrice?: number;
  /** Fecha de alta (ms), para "Novedades". */
  addedAt?: number;
  /** Subcategorías (género, suela, etc.). */
  tags?: string[];
  /** Unidades vendidas en el local (últimos 90 días), para "Más vendidos". */
  soldUnits?: number;
  image: string;
  images: string[];
  stock: number;
  badge?: string;
  summary: string;
  description?: string;
  shape?: string;
  balance?: string;
  core?: string;
  material?: string;
  levels: string[];
  sizes?: Array<number | string>;
  colors?: ProductColorVariant[];
  sizeGuide?: ProductSizeGuide;
  specs: { label: string; value: string }[];
  featured?: boolean;
};

function adminUser() {
  return process.env.ADMIN_USER?.trim() || "admin";
}

function safeEqual(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Cinta animada de la parte superior del sitio. Arranca pausada. */
export const DEFAULT_TICKER = {
  enabled: false,
  items: [
    "20% OFF pagando por transferencia",
    "6 cuotas sin interés",
    "Envíos a todo el país",
    "Retiro en Neuquén 491, Mar del Plata",
  ],
};

type TickerSettings = typeof DEFAULT_TICKER;

function parseTicker(value: unknown): TickerSettings {
  if (!value || typeof value !== "object") return DEFAULT_TICKER;
  const obj = value as Record<string, unknown>;
  const items = Array.isArray(obj.items)
    ? obj.items.map((item) => String(item ?? "").trim()).filter(Boolean).slice(0, 12)
    : DEFAULT_TICKER.items;
  return { enabled: Boolean(obj.enabled) && items.length > 0, items };
}

/** Decoración de temporada (Navidad). Se muestra solo entre "from" y "until" (hora Argentina). */
export const DEFAULT_SEASON = { enabled: true, theme: "navidad", from: "2026-12-11", until: "2027-01-07", snow: true, lights: true, santa: true, tree: true, mistletoe: true, bows: true };
type SeasonSettings = typeof DEFAULT_SEASON;
const isoDay = (v: unknown, fallback: string) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : fallback);

function parseSeason(value: unknown): SeasonSettings {
  if (!value || typeof value !== "object") return DEFAULT_SEASON;
  const o = value as Record<string, unknown>;
  return {
    enabled: Boolean(o.enabled),
    theme: "navidad",
    from: isoDay(o.from, DEFAULT_SEASON.from),
    until: isoDay(o.until, DEFAULT_SEASON.until),
    snow: o.snow === undefined ? true : Boolean(o.snow),
    lights: o.lights === undefined ? true : Boolean(o.lights),
    santa: o.santa === undefined ? true : Boolean(o.santa),
    tree: o.tree === undefined ? true : Boolean(o.tree),
    mistletoe: o.mistletoe === undefined ? true : Boolean(o.mistletoe),
    bows: o.bows === undefined ? true : Boolean(o.bows),
  };
}

async function readSeason(): Promise<SeasonSettings> {
  const db = await getDb();
  if (!db) return DEFAULT_SEASON;
  try {
    const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, "season")).limit(1);
    return row ? parseSeason(row.value) : DEFAULT_SEASON;
  } catch {
    return DEFAULT_SEASON;
  }
}

/** ¿Está activa hoy? "until" incluye ese día completo. */
function seasonActive(season: SeasonSettings) {
  if (!season.enabled) return false;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  return today >= season.from && today <= season.until;
}

async function readTicker(): Promise<TickerSettings> {
  const db = await getDb();
  if (!db) return DEFAULT_TICKER;
  try {
    const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, "ticker")).limit(1);
    return row ? parseTicker(row.value) : DEFAULT_TICKER;
  } catch {
    return DEFAULT_TICKER;
  }
}

function adminPassword() {
  const value = process.env.ADMIN_PASSWORD?.trim();
  if (value) return value;
  return process.env.NODE_ENV === "production" ? "" : "padelmdq-dev";
}

function sign(uid: number, exp: number, stamp: string) {
  return crypto
    .createHmac("sha256", adminPassword() || "unset")
    .update(`admin:${uid}:${exp}:${stamp}`)
    .digest("base64url");
}

function makeToken(uid = 0, stamp = "owner") {
  const exp = Date.now() + SESSION_MS;
  return `${uid}.${exp}.${sign(uid, exp, stamp)}`;
}

const OWNER = (): SessionUser => ({
  id: 0,
  username: adminUser(),
  name: "Dueño",
  owner: true,
  permissions: PERMISSIONS.filter((p) => p !== "visitante"),
});

/** Usuario de la sesión (dueño o empleado activo), o null. */
export async function sessionUser(req: Request): Promise<SessionUser | null> {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const [rawUid, rawExp, signature] = token.split(".");
  const uid = Number(rawUid);
  const exp = Number(rawExp);
  if (!Number.isInteger(uid) || uid < 0 || !Number.isFinite(exp) || exp < Date.now() || !signature) return null;
  let user: SessionUser;
  let stamp = "owner";
  if (uid === 0) user = OWNER();
  else {
    const row = await getStaffById(uid);
    if (!row || !row.active) return null;
    stamp = passwordStamp(row);
    user = toSessionUser(row);
  }
  const expected = sign(uid, exp, stamp);
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  return user;
}

export const userOf = (req: Request) => (req as unknown as { psmUser?: SessionUser }).psmUser ?? null;
export const can = (req: Request, perm: Permission) => Boolean(userOf(req)?.permissions.includes(perm));

function readCookie(req: Request, name: string) {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

function isHttps(req: Request) {
  return req.secure || req.headers["x-forwarded-proto"] === "https";
}

function setSessionCookie(req: Request, res: Response, value: string, maxAgeMs: number) {
  const parts = [
    `${COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    "SameSite=None",
  ];
  if (isHttps(req)) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

/** ¿La petición viene de un administrador con sesión iniciada? */
export async function isAdminRequest(req: Request) {
  return Boolean(await sessionUser(req));
}

/** Modo construcción: el público ve la pantalla de "Nos estamos renovando"; los administradores, el sitio. */
export const DEFAULT_LAUNCH = { enabled: true, openAt: "2027-01-01T00:00" };
export type LaunchSettings = typeof DEFAULT_LAUNCH;

function parseLaunch(value: unknown): LaunchSettings {
  if (!value || typeof value !== "object") return DEFAULT_LAUNCH;
  const o = value as Record<string, unknown>;
  const openAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(o.openAt ?? "")) ? String(o.openAt) : DEFAULT_LAUNCH.openAt;
  return { enabled: Boolean(o.enabled), openAt };
}

let launchCache: { at: number; value: LaunchSettings } | null = null;
export async function readLaunch(fresh = false): Promise<LaunchSettings> {
  if (!fresh && launchCache && Date.now() - launchCache.at < 15000) return launchCache.value;
  const db = await getDb();
  let value = DEFAULT_LAUNCH;
  if (db) {
    try {
      const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, "launch")).limit(1);
      if (row) value = parseLaunch(row.value);
    } catch {
      /* tabla no disponible: queda el valor por defecto */
    }
  }
  launchCache = { at: Date.now(), value };
  return value;
}

/** Cualquier usuario con sesión (dueño o empleado). */
export function requireAdmin(req: Request, res: Response, next: () => void) {
  void sessionUser(req).then((user) => {
    if (!user) {
      res.status(401).json({ error: "No autorizado" });
      return;
    }
    if (isVisitor(user)) {
      res.status(403).json({ error: "Tu usuario es de visitante: solo puede ver la tienda" });
      return;
    }
    (req as unknown as { psmUser: SessionUser }).psmUser = user;
    next();
  }, () => res.status(500).json({ error: "Error de sesión" }));
}

/** Requiere sesión y al menos uno de los permisos. */
export function requirePerm(...perms: Permission[]) {
  return (req: Request, res: Response, next: () => void) =>
    requireAdmin(req, res, () => {
      const user = userOf(req);
      if (!user || !perms.some((p) => user.permissions.includes(p))) {
        res.status(403).json({ error: "Tu usuario no tiene permiso para esto" });
        return;
      }
      next();
    });
}

const attempts = new Map<string, { count: number; until: number }>();

function rateLimited(ip: string) {
  const entry = attempts.get(ip);
  if (!entry) return false;
  if (entry.until < Date.now()) {
    attempts.delete(ip);
    return false;
  }
  return entry.count >= 6;
}

function registerFailure(ip: string) {
  const entry = attempts.get(ip) ?? { count: 0, until: 0 };
  entry.count += 1;
  entry.until = Date.now() + 1000 * 60 * 15;
  attempts.set(ip, entry);
}

function parseBase64Image(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const { mime, data } = value as { mime?: unknown; data?: unknown };
  if (typeof mime !== "string" || typeof data !== "string") return null;
  const allowed = ["image/webp", "image/png", "image/jpeg"];
  if (!allowed.includes(mime)) return null;
  const clean = data.replace(/^data:[^;]+;base64,/, "");
  if (!/^[A-Za-z0-9+/=\s]+$/.test(clean)) return null;
  const buffer = Buffer.from(clean, "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
  return { mime, data: buffer.toString("base64") };
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 150);
}

function toNumber(value: unknown, fallback = 0) {
  const parsed = typeof value === "string" ? Number(value.replace(/[^\d.-]/g, "")) : Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
}

function toPositiveDecimal(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed =
    typeof value === "string" ? Number(value.replace(",", ".").replace(/[^\d.-]/g, "")) : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Number(parsed.toFixed(4)) : null;
}

function resolveDynamicArsPrice(row: Pick<ProductRow, "price" | "priceUsd" | "priceOnRequest">, rate: number) {
  if (row.priceOnRequest) return row.price;
  const usd = toPositiveDecimal(row.priceUsd);
  if (usd && rate > 0) {
    return calculateArsFromUsd(usd, rate);
  }
  return row.price;
}

function toStringList(value: unknown) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function toSizeList(value: unknown): Array<number | string> {
  const parseOne = (raw: unknown): number | string | null => {
    const text = String(raw ?? "").trim();
    if (!text) return null;
    if (/^\d+$/.test(text)) {
      const num = Number(text);
      return num > 0 ? num : null;
    }
    return text.toUpperCase();
  };
  if (Array.isArray(value)) {
    return value.map(parseOne).filter((v): v is number | string => v !== null);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map(parseOne)
      .filter((v): v is number | string => v !== null);
  }
  return [];
}

function parseColors(value: unknown): ProductColorVariant[] | null {
  if (!Array.isArray(value)) return null;
  const list = value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      name: String(item.name ?? "").trim(),
      hex: String(item.hex ?? "#CCCCCC").trim(),
      imageIndex: Math.max(0, toNumber(item.imageIndex, idx)),
    }))
    .filter((item) => item.name.length > 0);
  return list.length ? list : null;
}

function parseSizeGuide(value: unknown): ProductSizeGuide | null {
  if (!value || typeof value !== "object") return null;
  const obj = value as Record<string, unknown>;
  const title = String(obj.title ?? "").trim();
  const columns = Array.isArray(obj.columns) ? obj.columns.map(String).filter(Boolean) : [];
  const rows = Array.isArray(obj.rows)
    ? obj.rows
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
        .map((r) => ({
          label: String(r.label ?? "").trim(),
          values: Array.isArray(r.values) ? r.values.map(String) : [],
        }))
        .filter((r) => r.label.length > 0 && r.values.length > 0)
    : [];
  if (!title || !columns.length || !rows.length) return null;
  return {
    title,
    subtitle: obj.subtitle ? String(obj.subtitle).trim() : undefined,
    note: obj.note ? String(obj.note).trim() : undefined,
    diagramUrl: obj.diagramUrl ? String(obj.diagramUrl).trim() : undefined,
    columns,
    rows,
  };
}

function parseSpecs(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is { label: string; value: string } => Boolean(item))
      .map((item) => ({ label: String(item.label ?? ""), value: String(item.value ?? "") }))
      .filter((item) => item.label && item.value);
  }
  if (typeof value === "string") {
    return value
      .split("\n")
      .map((line) => line.split(/[:|]/))
      .map(([label, ...rest]) => ({ label: (label ?? "").trim(), value: rest.join(":").trim() }))
      .filter((item) => item.label && item.value);
  }
  return [];
}

/** Códigos de barras: sin espacios, únicos, máx. 20. Acepta array o texto separado por comas/líneas. */
export function cleanBarcodes(value: unknown): string[] | null {
  const list = Array.isArray(value) ? value : String(value ?? "").split(/[\s,;]+/);
  const codes = [...new Set(list.map((v) => String(v ?? "").trim().replace(/\s+/g, "").slice(0, 80)).filter(Boolean))].slice(0, 20);
  return codes.length ? codes : null;
}

/** Devuelve el primer código que ya usa otro producto (o null). */
async function barcodeConflict(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  codes: string[] | null,
  selfId?: number,
) {
  if (!codes?.length) return null;
  const rows = await db
    .select({ id: products.id, name: products.name, barcodes: products.barcodes })
    .from(products)
    .where(sql`${products.barcodes} IS NOT NULL`);
  for (const row of rows) {
    if (row.id === selfId) continue;
    const hit = codes.find((code) => (row.barcodes ?? []).includes(code));
    if (hit) return { code: hit, name: row.name };
  }
  return null;
}

function normalizeProduct(
  body: Record<string, unknown>,
  fallback: ProductRow | undefined,
  officialRate: number,
) {
  const name = String(body.name ?? fallback?.name ?? "").trim();
  // En actualizaciones parciales (stock, visibilidad) se conserva el slug actual.
  const slug = slugify(String(body.slug ?? "")) || fallback?.slug || slugify(name);
  const priceOnRequest =
    body.priceOnRequest === undefined
      ? (fallback?.priceOnRequest ?? false)
      : Boolean(body.priceOnRequest);
  const currentUsd = toPositiveDecimal(fallback?.priceUsd);
  const currentEffectiveArs = fallback
    ? resolveDynamicArsPrice(fallback, officialRate)
    : 0;
  const explicitPriceProvided = body.price !== undefined;
  const explicitUsdProvided = body.priceUsd !== undefined;
  let price = Math.max(0, toNumber(body.price, fallback?.price ?? 0));
  let priceUsd: number | null = currentUsd;
  let priceUpdatedRate: number | null = toPositiveDecimal(fallback?.priceUpdatedRate);

  if (priceOnRequest) {
    priceUsd = null;
    priceUpdatedRate = null;
  } else if (explicitUsdProvided) {
    const parsedUsd = toPositiveDecimal(body.priceUsd);
    priceUsd = parsedUsd;
    if (parsedUsd && officialRate > 0) {
      price = calculateArsFromUsd(parsedUsd, officialRate);
      priceUpdatedRate = officialRate;
    }
  } else if (explicitPriceProvided) {
    // Solo recalcula la base USD si se cargó un producto nuevo o cambió el precio ARS vigente.
    if (!fallback || price !== currentEffectiveArs || !currentUsd) {
      if (price > 0 && officialRate > 0) {
        priceUsd = calculateUsdFromArs(price, officialRate);
        priceUpdatedRate = officialRate;
      } else {
        priceUsd = null;
        priceUpdatedRate = null;
      }
    }
  } else if (fallback && !currentUsd && price > 0 && officialRate > 0) {
    priceUsd = calculateUsdFromArs(price, officialRate);
    priceUpdatedRate = officialRate;
  }

  return {
    slug: slug || `producto-${Date.now()}`,
    name,
    shortName: String(body.shortName ?? fallback?.shortName ?? "").trim() || name,
    category: String(body.category ?? fallback?.category ?? "accesorios"),
    brand: String(body.brand ?? fallback?.brand ?? "").trim() || "Padel Store",
    price,
    priceUsd: formatUsdDecimal(priceUsd),
    priceUpdatedRate: formatUsdDecimal(priceUpdatedRate),
    priceOnRequest,
    costUsd:
      body.costUsd === undefined
        ? (fallback?.costUsd ?? null)
        : formatUsdDecimal(toPositiveDecimal(body.costUsd)),
    tags: body.tags === undefined ? (fallback?.tags ?? null) : cleanTags(body.tags),
    barcodes: body.barcodes === undefined ? (fallback?.barcodes ?? null) : cleanBarcodes(body.barcodes),
    promoPct:
      body.promoPct === undefined
        ? (fallback?.promoPct ?? 0)
        : Math.min(90, Math.max(0, toNumber(body.promoPct, 0))),
    stock: Math.max(0, toNumber(body.stock, fallback?.stock ?? 0)),
    badge:
      body.badge === undefined
        ? (fallback?.badge ?? null)
        : String(body.badge ?? "").trim() || null,
    summary: String(body.summary ?? fallback?.summary ?? "").trim() || name,
    description:
      body.description === undefined
        ? (fallback?.description ?? null)
        : String(body.description ?? "").trim() || null,
    shape:
      body.shape === undefined ? (fallback?.shape ?? null) : String(body.shape ?? "").trim() || null,
    balance:
      body.balance === undefined ? (fallback?.balance ?? null) : String(body.balance ?? "").trim() || null,
    core:
      body.core === undefined ? (fallback?.core ?? null) : String(body.core ?? "").trim() || null,
    material:
      body.material === undefined
        ? (fallback?.material ?? null)
        : String(body.material ?? "").trim() || null,
    levels: toStringList(body.levels ?? fallback?.levels ?? []),
    sizes: toSizeList(body.sizes ?? fallback?.sizes ?? []),
    colors:
      body.colors === undefined
        ? ((fallback?.colors as ProductColorVariant[] | null) ?? null)
        : parseColors(body.colors),
    sizeGuide:
      body.sizeGuide === undefined
        ? ((fallback?.sizeGuide as ProductSizeGuide | null) ?? null)
        : parseSizeGuide(body.sizeGuide),
    specs: parseSpecs(body.specs ?? fallback?.specs ?? []),
    featured: body.featured === undefined ? (fallback?.featured ?? false) : Boolean(body.featured),
    active: body.active === undefined ? (fallback?.active ?? true) : Boolean(body.active),
    sortOrder: toNumber(body.sortOrder, fallback?.sortOrder ?? 0),
  };
}

function imageUrl(id: number, updatedAt: Date | string) {
  const stamp = new Date(updatedAt).getTime();
  return `/api/images/${id}?v=${stamp}`;
}

export async function publicCatalog(): Promise<{
  products: PublicProduct[];
  exchangeRate: OfficialExchangeRate;
  updatedAt: string;
}> {
  const [db, exchangeRate] = await Promise.all([getDb(), getOfficialUsdRate()]);
  if (!db) {
    return {
      products: [] as PublicProduct[],
      exchangeRate,
      updatedAt: new Date().toISOString(),
    };
  }
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.sortOrder), asc(products.id));
  const images = await db
    .select({
      id: productImages.id,
      productId: productImages.productId,
      sortOrder: productImages.sortOrder,
      updatedAt: productImages.updatedAt,
    })
    .from(productImages)
    .orderBy(asc(productImages.sortOrder), asc(productImages.id));

  const byProduct = new Map<number, string[]>();
  for (const image of images) {
    const list = byProduct.get(image.productId) ?? [];
    list.push(imageUrl(image.id, image.updatedAt));
    byProduct.set(image.productId, list);
  }

  // Unidades vendidas en la caja en los últimos 90 días (ventas no anuladas).
  const soldById = new Map<number, number>();
  try {
    const sold = await db
      .select({ productId: saleItems.productId, units: sql<number>`SUM(${saleItems.qty})` })
      .from(saleItems)
      .innerJoin(sales, eq(sales.id, saleItems.saleId))
      .where(and(eq(sales.status, "ok"), gte(sales.createdAt, new Date(Date.now() - 90 * 24 * 60 * 60 * 1000))))
      .groupBy(saleItems.productId);
    for (const row of sold) soldById.set(row.productId, Number(row.units) || 0);
  } catch {
    /* si las tablas de ventas no están, "Más vendidos" usa los destacados */
  }

  const catalog: PublicProduct[] = rows.map((row) => {
    const urls = byProduct.get(row.id) ?? [];
    const fallbackImage = `/products/${row.slug}.png`;
    const priceUsd = row.priceOnRequest ? undefined : (toPositiveDecimal(row.priceUsd) ?? undefined);
    const basePrice = resolveDynamicArsPrice(row, exchangeRate.rate);
    const promo = !row.priceOnRequest && row.promoPct > 0 ? Math.min(90, row.promoPct) : 0;
    const factor = 1 - promo / 100;
    const dynamicPrice = promo ? Math.round(basePrice * factor) : basePrice;
    return {
      slug: row.slug,
      name: row.name,
      shortName: row.shortName,
      category: row.category,
      brand: row.brand,
      price: dynamicPrice,
      priceUsd: promo && priceUsd ? Number((priceUsd * factor).toFixed(4)) : priceUsd,
      priceOnRequest: row.priceOnRequest,
      promoPct: promo || undefined,
      listPrice: promo ? basePrice : undefined,
      addedAt: row.createdAt ? new Date(row.createdAt).getTime() : undefined,
      tags: cleanTags(row.tags).length ? cleanTags(row.tags) : undefined,
      soldUnits: soldById.get(row.id) || undefined,
      image: urls[0] ?? fallbackImage,
      images: urls.length ? urls : [fallbackImage],
      stock: row.stock,
      badge: row.badge ?? undefined,
      summary: row.summary,
      description: row.description ?? undefined,
      shape: row.shape ?? undefined,
      balance: row.balance ?? undefined,
      core: row.core ?? undefined,
      material: row.material ?? undefined,
      levels: (row.levels as string[] | null) ?? [],
      sizes:
        Array.isArray(row.sizes) && row.sizes.length
          ? (row.sizes as Array<number | string>)
          : undefined,
      colors:
        Array.isArray(row.colors) && row.colors.length
          ? (row.colors as ProductColorVariant[])
          : undefined,
      sizeGuide: (row.sizeGuide as ProductSizeGuide | null) ?? undefined,
      specs: (row.specs as { label: string; value: string }[] | null) ?? [],
      featured: row.featured,
    };
  });

  return { products: catalog, exchangeRate, updatedAt: new Date().toISOString() };
}

export function createAdminRouter() {
  const router = Router();

  router.get("/public/exchange-rate", async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === "1";
      const exchangeRate = await getOfficialUsdRate({ forceRefresh });
      res.set("Cache-Control", "no-cache").json(exchangeRate);
    } catch (error) {
      console.error("[exchange-rate] failed", error);
      res.status(500).json({ error: "No se pudo consultar la cotización oficial del BCRA" });
    }
  });

  router.get("/public/catalog", async (req, res) => {
    try {
      const user = await sessionUser(req);
      const launch = await readLaunch();
      // Con el sitio en construcción, el catálogo es solo para usuarios con sesión.
      if (launch.enabled && !user) {
        res.status(403).json({ error: "Sitio en construcción" });
        return;
      }
      const catalog = await publicCatalog();
      // Visitantes: ven la tienda sin precios.
      if (isVisitor(user)) {
        catalog.products = catalog.products.map((p) => ({
          ...p,
          price: 0,
          priceUsd: undefined,
          listPrice: undefined,
          promoPct: undefined,
          priceOnRequest: true,
        }));
        res.set("Cache-Control", "no-store").json({ ...catalog, pricesHidden: true });
        return;
      }
      res.set("Cache-Control", "no-cache").json(catalog);
    } catch (error) {
      console.error("[catalog] failed", error);
      res.status(500).json({ error: "No se pudo cargar el catálogo" });
    }
  });

  router.get("/images/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).end();
      return;
    }
    const db = await getDb();
    if (!db) {
      res.status(503).end();
      return;
    }
    // Primero el almacenamiento de archivos: redirige a un enlace firmado del bucket.
    const key = await storedKey(db, id);
    if (key) {
      try {
        const url = await signedUrl(key);
        res.set("Cache-Control", "public, max-age=86400").redirect(302, url);
        return;
      } catch (error) {
        console.error("[fotos] No se pudo firmar el enlace", id, (error as Error).message);
      }
    }
    const [image] = await db
      .select({ id: productImages.id, mime: productImages.mime, sourceUrl: productImages.sourceUrl })
      .from(productImages)
      .where(eq(productImages.id, id))
      .limit(1);
    if (!image) {
      res.status(404).end();
      return;
    }
    if (image.sourceUrl) {
      try {
        const remote = new URL(image.sourceUrl);
        if (remote.protocol !== "https:" || remote.hostname !== "cdn.shopify.com") {
          res.status(404).end();
          return;
        }
        res.set("Cache-Control", "public, max-age=31536000, immutable").redirect(302, remote.toString());
      } catch {
        res.status(404).end();
      }
      return;
    }
    const [withData] = await db
      .select({ data: productImages.data })
      .from(productImages)
      .where(eq(productImages.id, id))
      .limit(1);
    if (!withData?.data) {
      res.status(404).end();
      return;
    }
    const buffer = Buffer.from(withData.data, "base64");
    res
      .set("Content-Type", image.mime)
      .set("Cache-Control", "public, max-age=31536000, immutable")
      .send(buffer);
  });

  router.post("/admin/login", async (req, res) => {
    const ip = req.ip ?? "unknown";
    if (rateLimited(ip)) {
      res.status(429).json({ error: "Demasiados intentos. Probá de nuevo en 15 minutos." });
      return;
    }
    const expected = adminPassword();
    if (!expected) {
      res.status(500).json({ error: "Falta configurar la contraseña de administrador." });
      return;
    }
    const username = String(req.body?.username ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    // dueño (variables de entorno)
    if (safeEqual(username, adminUser().toLowerCase()) && safeEqual(password, expected)) {
      attempts.delete(ip);
      setSessionCookie(req, res, makeToken(0, "owner"), SESSION_MS);
      res.json({ ok: true });
      return;
    }
    // empleados
    try {
      const row = username ? await getStaffByUsername(username) : null;
      if (row && row.active && verifyPassword(password, row.passwordHash)) {
        attempts.delete(ip);
        const db = await getDb();
        await db?.update(staffUsers).set({ lastLoginAt: new Date() }).where(eq(staffUsers.id, row.id));
        setSessionCookie(req, res, makeToken(row.id, passwordStamp(row)), SESSION_MS);
        res.json({ ok: true });
        return;
      }
    } catch (error) {
      console.error("[login]", error);
    }
    registerFailure(ip);
    res.status(401).json({ error: "Usuario o contraseña incorrectos" });
  });

  router.post("/admin/logout", (req, res) => {
    setSessionCookie(req, res, "", 0);
    res.json({ ok: true });
  });

  router.get("/admin/session", async (req, res) => {
    const user = await sessionUser(req);
    res.json({ authenticated: Boolean(user), user });
  });

  router.get("/admin/products", requireAdmin, async (req, res) => {
    const showCost = can(req, "costos");
    const [db, exchangeRate] = await Promise.all([getDb(), getOfficialUsdRate()]);
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const rows = await db
      .select()
      .from(products)
      .orderBy(asc(products.sortOrder), asc(products.id));
    const images = await db
      .select({
        id: productImages.id,
        productId: productImages.productId,
        updatedAt: productImages.updatedAt,
      })
      .from(productImages)
      .orderBy(asc(productImages.sortOrder), asc(productImages.id));
    const byProduct = new Map<number, { id: number; url: string }[]>();
    for (const image of images) {
      const list = byProduct.get(image.productId) ?? [];
      list.push({ id: image.id, url: imageUrl(image.id, image.updatedAt) });
      byProduct.set(image.productId, list);
    }
    res.json({
      exchangeRate,
      products: rows.map((row) => ({
        ...row,
        price: resolveDynamicArsPrice(row, exchangeRate.rate),
        priceUsd: toPositiveDecimal(row.priceUsd),
        costUsd: showCost ? toPositiveDecimal(row.costUsd) : null,
        images: byProduct.get(row.id) ?? [],
      })),
    });
  });

  router.post("/admin/products", requirePerm("productos_editar"), async (req, res) => {
    if (!can(req, "costos") && req.body && typeof req.body === "object") delete req.body.costUsd;
    const [db, exchangeRate] = await Promise.all([getDb(), getOfficialUsdRate()]);
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const data = normalizeProduct(req.body ?? {}, undefined, exchangeRate.rate);
    if (!data.name) {
      res.status(400).json({ error: "El nombre es obligatorio" });
      return;
    }
    const dupNew = await barcodeConflict(db, data.barcodes);
    if (dupNew) {
      res.status(409).json({ error: `El código ${dupNew.code} ya está asignado a "${dupNew.name}"` });
      return;
    }
    try {
      const [result] = await db.insert(products).values(data);
      const productId = Number(result.insertId);
      const image = parseBase64Image(req.body?.image);
      if (image) {
        await insertProductImage(db, { productId, mime: image.mime, data: image.data });
      }
      res.json({ ok: true, id: productId, slug: data.slug });
    } catch (error) {
      const code = (error as { code?: string }).code;
      res
        .status(code === "ER_DUP_ENTRY" ? 409 : 500)
        .json({ error: code === "ER_DUP_ENTRY" ? "Ya existe un producto con ese slug" : "No se pudo guardar" });
    }
  });

  /**
   * Acciones masivas sobre varios productos.
   * Body: { ids: number[], action: "show"|"hide"|"promo"|"markup"|"stock"|"cost"|"delete", value?: number }
   * - markup: precio USD = costo × (1 + value/100), solo en los que tienen costo.
   */
  router.post("/admin/products/bulk", requirePerm("productos_editar"), async (req, res) => {
    const [db, exchangeRate] = await Promise.all([getDb(), getOfficialUsdRate()]);
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : [])
      .map(Number)
      .filter((n: number) => Number.isInteger(n) && n > 0)
      .slice(0, 5000) as number[];
    const action = String(req.body?.action ?? "");
    const value = Number(req.body?.value);
    if (!ids.length) {
      res.status(400).json({ error: "No hay productos seleccionados" });
      return;
    }
    try {
      let updated = 0;
      let skipped = 0;
      if (action === "show" || action === "hide") {
        await db.update(products).set({ active: action === "show" }).where(inArray(products.id, ids));
        updated = ids.length;
      } else if (action === "promo") {
        await db
          .update(products)
          .set({ promoPct: Math.min(90, Math.max(0, Number.isFinite(value) ? value : 0)) })
          .where(inArray(products.id, ids));
        updated = ids.length;
      } else if (action === "stock") {
        if (!Number.isFinite(value) || value < 0) throw new Error("Stock inválido");
        await db.update(products).set({ stock: Math.round(value) }).where(inArray(products.id, ids));
        updated = ids.length;
      } else if (action === "markup") {
        if (!Number.isFinite(value) || value < -90 || value > 1000) throw new Error("Porcentaje inválido");
        const rows = await db.select({ id: products.id, costUsd: products.costUsd }).from(products).where(inArray(products.id, ids));
        for (const row of rows) {
          const cost = toPositiveDecimal(row.costUsd);
          if (!cost) {
            skipped++;
            continue;
          }
          const priceUsd = Math.round(cost * (1 + value / 100) * 100) / 100;
          await db
            .update(products)
            .set({
              priceUsd: formatUsdDecimal(priceUsd),
              price: exchangeRate.rate > 0 ? calculateArsFromUsd(priceUsd, exchangeRate.rate) : 0,
              priceUpdatedRate: formatUsdDecimal(exchangeRate.rate),
              priceOnRequest: false,
            })
            .where(eq(products.id, row.id));
          updated++;
        }
      } else if (action === "delete") {
        await deleteStoredFiles(db, await imageIdsOfProducts(db, ids));
        for (const id of ids) {
          await db.delete(productImages).where(eq(productImages.productId, id));
          await db.delete(products).where(eq(products.id, id));
        }
        updated = ids.length;
      } else {
        res.status(400).json({ error: "Acción desconocida" });
        return;
      }
      res.json({ ok: true, updated, skipped });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message || "No se pudo aplicar el cambio" });
    }
  });

  router.put("/admin/products/:id", requireAdmin, async (req, res) => {
    // Sin "productos_editar" solo se puede asignar un código de barras (caja / conteo).
    if (!can(req, "productos_editar")) {
      const keys = Object.keys(req.body ?? {});
      const onlyBarcodes = keys.length === 1 && keys[0] === "barcodes";
      if (!onlyBarcodes || !(can(req, "caja") || can(req, "conteo"))) {
        res.status(403).json({ error: "Tu usuario no tiene permiso para editar productos" });
        return;
      }
    }
    if (!can(req, "costos") && req.body && typeof req.body === "object") {
      delete req.body.costUsd;
    }
    const [db, exchangeRate] = await Promise.all([getDb(), getOfficialUsdRate()]);
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const id = Number(req.params.id);
    const [current] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!current) {
      res.status(404).json({ error: "Producto inexistente" });
      return;
    }
    const data = normalizeProduct(req.body ?? {}, current, exchangeRate.rate);
    if (req.body?.barcodes !== undefined) {
      const dup = await barcodeConflict(db, data.barcodes, id);
      if (dup) {
        res.status(409).json({ error: `El código ${dup.code} ya está asignado a "${dup.name}"` });
        return;
      }
    }
    try {
      await db.update(products).set(data).where(eq(products.id, id));
      const image = parseBase64Image(req.body?.image);
      if (image) {
        const [existing] = await db
          .select({ id: productImages.id })
          .from(productImages)
          .where(and(eq(productImages.productId, id), eq(productImages.sortOrder, 0)))
          .limit(1);
        if (existing && bucketEnabled()) {
          // La portada nueva va al almacenamiento; la fila vieja se reemplaza por una nueva en el mismo lugar.
          await insertProductImage(db, { productId: id, mime: image.mime, data: image.data, sortOrder: 0 });
          await deleteStoredFiles(db, [existing.id]);
          await db.delete(productImages).where(eq(productImages.id, existing.id));
        } else if (existing) {
          await db
            .update(productImages)
            .set({ mime: image.mime, data: image.data, sourceUrl: null })
            .where(eq(productImages.id, existing.id));
        } else {
          await insertProductImage(db, { productId: id, mime: image.mime, data: image.data });
        }
      }
      res.json({ ok: true, slug: data.slug });
    } catch (error) {
      const code = (error as { code?: string }).code;
      res
        .status(code === "ER_DUP_ENTRY" ? 409 : 500)
        .json({ error: code === "ER_DUP_ENTRY" ? "Ya existe un producto con ese slug" : "No se pudo guardar" });
    }
  });

  router.delete("/admin/products/:id", requirePerm("productos_editar"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const id = Number(req.params.id);
    try {
      await deleteStoredFiles(db, await imageIdsOfProducts(db, [id]));
      await db.delete(productImages).where(eq(productImages.productId, id));
      await db.delete(products).where(eq(products.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error("[admin] No se pudo borrar el producto", id, error);
      res.status(500).json({ error: "No se pudo borrar. Probá de nuevo en un minuto." });
    }
  });

  router.post("/admin/products/:id/images", requirePerm("productos_editar"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const id = Number(req.params.id);
    const image = parseBase64Image(req.body?.image);
    if (!image) {
      res.status(400).json({ error: "Imagen inválida (usá JPG, PNG o WebP de hasta 6 MB)" });
      return;
    }
    // Con almacenamiento de archivos, la foto se sube antes y en la base queda solo la referencia.
    let file: Awaited<ReturnType<typeof uploadProductImage>> | null = null;
    if (bucketEnabled()) {
      try {
        file = await uploadProductImage(id, Buffer.from(image.data, "base64"), image.mime);
      } catch (error) {
        console.error("[fotos] No se pudo subir al almacenamiento, queda en la base:", (error as Error).message);
      }
    }
    let insertedId = 0;
    const result = await db.transaction(async (tx) => {
      const [product] = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, id))
        .for("update");
      if (!product) return "missing";
      const [{ total }] = await tx
        .select({ total: sql<number>`count(*)` })
        .from(productImages)
        .where(eq(productImages.productId, id));
      if (Number(total) >= 10) return "full";
      const [inserted] = await tx.insert(productImages).values({
        productId: id,
        mime: file ? file.mime : image.mime,
        data: file ? "" : image.data,
        sourceUrl: null,
        sortOrder: Number(total),
      });
      insertedId = Number(inserted.insertId);
      return "added";
    });
    if (result === "added" && file) {
      await recordFile(db, insertedId, file.key, file.mime, file.bytes, file.originalBytes);
    }
    if (result === "missing") {
      res.status(404).json({ error: "Producto no encontrado" });
      return;
    }
    if (result === "full") {
      res.status(400).json({ error: "Máximo 10 imágenes por producto" });
      return;
    }
    res.json({ ok: true });
  });

  router.delete("/admin/images/:id", requirePerm("productos_editar"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    await deleteStoredFiles(db, [Number(req.params.id)]);
    await db.delete(productImages).where(eq(productImages.id, Number(req.params.id)));
    res.json({ ok: true });
  });

  router.get("/public/settings", async (_req, res) => {
    res.set("Cache-Control", "public, max-age=60");
    const season = await readSeason();
    res.json({
      ticker: await readTicker(),
      season: { ...season, active: seasonActive(season), enabled: undefined, from: undefined, until: undefined },
    });
  });

  router.get("/admin/settings", requireAdmin, async (_req, res) => {
    const season = await readSeason();
    res.json({ ticker: await readTicker(), season: { ...season, activeNow: seasonActive(season) } });
  });

  router.get("/admin/settings/launch", requirePerm("sitio"), async (_req, res) => {
    res.json({ launch: await readLaunch(true) });
  });

  router.put("/admin/settings/launch", requirePerm("sitio"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const launch = parseLaunch(req.body);
    try {
      await db.insert(siteSettings).values({ key: "launch", value: launch }).onDuplicateKeyUpdate({ set: { value: launch } });
      launchCache = { at: Date.now(), value: launch };
      res.json({ ok: true, launch });
    } catch {
      res.status(500).json({ error: "No se pudo guardar" });
    }
  });

  router.put("/admin/settings/season", requirePerm("sitio"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const season = parseSeason(req.body);
    if (season.until < season.from) {
      res.status(400).json({ error: "La fecha de fin es anterior a la de inicio" });
      return;
    }
    try {
      await db.insert(siteSettings).values({ key: "season", value: season }).onDuplicateKeyUpdate({ set: { value: season } });
      res.json({ ok: true, season: { ...season, activeNow: seasonActive(season) } });
    } catch {
      res.status(500).json({ error: "No se pudo guardar" });
    }
  });

  router.put("/admin/settings/ticker", requirePerm("sitio"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const ticker = parseTicker(req.body);
    try {
      await db
        .insert(siteSettings)
        .values({ key: "ticker", value: ticker })
        .onDuplicateKeyUpdate({ set: { value: ticker } });
      res.json({ ok: true, ticker });
    } catch {
      res.status(500).json({ error: "No se pudo guardar" });
    }
  });

  router.post("/admin/import/shopify", requirePerm("productos_editar"), (req, res) => {
    try {
      startShopifyImport(
        String(req.body?.url ?? ""),
        String(req.body?.category ?? ""),
        cleanTags(String(req.body?.tags ?? "").split(",")),
      );
      res.json({ ok: true, status: getImportStatus() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  router.get("/admin/import/status", requirePerm("productos_editar"), (_req, res) => {
    res.json(getImportStatus());
  });

  router.get("/admin/reports/:format", requirePerm("ventas"), async (req, res) => {
    const format = req.params.format;
    if (format !== "xlsx" && format !== "pdf") {
      res.status(404).json({ error: "Formato inválido" });
      return;
    }
    const [db, exchangeRate] = await Promise.all([getDb(), getOfficialUsdRate()]);
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const raw = String(req.query.filtro ?? "todos");
    const filter: ReportFilter = raw === "con-stock" || raw === "sin-stock" ? raw : "todos";
    const category = String(req.query.categoria ?? "todas");
    const rows = await db.select().from(products).orderBy(asc(products.category), asc(products.sortOrder), asc(products.id));
    const report = buildReport(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        brand: row.brand,
        category: row.category,
        stock: row.stock,
        active: row.active,
        priceOnRequest: row.priceOnRequest,
        priceArs: resolveDynamicArsPrice(row, exchangeRate.rate),
        priceUsd: toPositiveDecimal(row.priceUsd),
        costUsd: toPositiveDecimal(row.costUsd),
      })),
      { filter, category, rate: exchangeRate.rate },
    );
    const stamp = new Date().toISOString().slice(0, 10);
    const name = `informe-stock-${filter}-${stamp}`;
    if (format === "xlsx") {
      res.set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.set("Content-Disposition", `attachment; filename="${name}.xlsx"`);
      res.send(reportToXlsx(report));
    } else {
      res.set("Content-Type", "application/pdf");
      res.set("Content-Disposition", `attachment; filename="${name}.pdf"`);
      res.send(reportToPdf(report));
    }
  });

  return router;
}
