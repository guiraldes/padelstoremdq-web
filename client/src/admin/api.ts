export type AdminImage = { id: number; url: string };

export type AdminProduct = {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  category: string;
  brand: string;
  price: number;
  priceUsd?: number | null;
  costUsd?: number | null;
  promoPct?: number;
  tags?: string[] | null;
  barcodes?: string[] | null;
  priceOnRequest: boolean;
  stock: number;
  badge: string | null;
  summary: string;
  description: string | null;
  shape: string | null;
  balance: string | null;
  core: string | null;
  material: string | null;
  levels: string[] | null;
  sizes: Array<number | string> | null;
  colors?: { name: string; hex: string; imageIndex: number }[] | null;
  specs: { label: string; value: string }[] | null;
  featured: boolean;
  active: boolean;
  sortOrder: number;
  images: AdminImage[];
};

export type UploadImage = { mime: string; data: string; preview: string };

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...init,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(data?.error ?? "Error de conexión con el servidor");
  return data as T;
}

/** Redimensiona a 1024x1024 (fondo transparente) y convierte a WebP. */
export async function processImage(file: File): Promise<UploadImage> {
  const bitmap = await createImageBitmap(file);
  const size = 1024;
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No se pudo procesar la imagen");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height);
  const preview = canvas.toDataURL("image/webp", 0.9);
  return { mime: "image/webp", data: preview.split(",")[1] ?? "", preview };
}

export const categories = [
  { slug: "paletas", label: "Paletas" },
  { slug: "calzado", label: "Zapatillas" },
  { slug: "bolsos", label: "Bolsos" },
  { slug: "indumentaria", label: "Ropa" },
  { slug: "pelotas", label: "Pelotas" },
  { slug: "accesorios", label: "Accesorios" },
];

export const badges = ["", "Preventa", "Nuevo", "Último stock", "Sin stock"];
export const levels = ["Principiante", "Intermedio", "Avanzado"];

export const money = (value: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);

export type ExchangeRate = { rate: number; date?: string; source?: string };

export const usd = (value: number) =>
  `US$ ${new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`;

/**
 * Lee un número escrito a mano en formato argentino o internacional:
 * "1.234,56" → 1234.56 · "1234,5" → 1234.5 · "1.500" → 1500 · "12.5" → 12.5.
 */
export function parseNum(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let text = value.trim().replace(/[^\d.,-]/g, "");
  if (!text || text === "-") return null;
  if (text.includes(",") && text.includes(".")) text = text.replace(/\./g, "").replace(",", ".");
  else if (text.includes(",")) text = text.replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) text = text.replace(/\./g, "");
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Precio de venta a partir del costo y el % sobre el costo (costo 100 + 10% = 110). */
export const priceFromMarkup = (costUsd: number, markupPct: number) => Math.round(costUsd * (1 + markupPct / 100) * 100) / 100;

/** Margen sobre el precio de venta (ganancia / precio), como fracción. */
export const marginOnPrice = (priceUsd?: number | null, costUsd?: number | null) =>
  priceUsd && costUsd ? (priceUsd - costUsd) / priceUsd : null;

/** Margen sobre el costo (0.35 = 35%). */
export const marginOf = (priceUsd?: number | null, costUsd?: number | null) =>
  priceUsd && costUsd ? (priceUsd - costUsd) / costUsd : null;

export const percent = (value: number) =>
  `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(value * 100)}%`;

export type TickerSettings = { enabled: boolean; items: string[] };
export type SeasonSettings = { enabled: boolean; theme: string; from: string; until: string; snow: boolean; lights: boolean; santa: boolean; tree: boolean; mistletoe: boolean; bows: boolean; activeNow?: boolean };
