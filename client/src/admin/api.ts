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

/** Margen sobre el costo (0.35 = 35%). */
export const marginOf = (priceUsd?: number | null, costUsd?: number | null) =>
  priceUsd && costUsd ? (priceUsd - costUsd) / costUsd : null;

export const percent = (value: number) =>
  `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(value * 100)}%`;

export type TickerSettings = { enabled: boolean; items: string[] };
