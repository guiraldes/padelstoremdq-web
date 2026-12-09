import { useSyncExternalStore } from "react";
import {
  DEFAULT_OFFICIAL_USD_RATE,
  getLiveProducts,
  setLiveProducts,
  type CategorySlug,
  type ExchangeRateInfo,
  type Level,
  type Product,
  type ProductColorVariant,
  type ProductSizeGuide,
} from "./products";

type ApiProduct = {
  slug: string;
  name: string;
  shortName: string;
  category: string;
  brand: string;
  price: number;
  priceUsd?: number;
  priceOnRequest?: boolean;
  promoPct?: number;
  listPrice?: number;
  addedAt?: number;
  soldUnits?: number;
  tags?: string[];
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

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function mapProduct(item: ApiProduct): Product {
  return {
    slug: item.slug,
    name: item.name,
    shortName: item.shortName,
    category: item.category as CategorySlug,
    brand: item.brand,
    price: item.price,
    priceUsd: item.priceUsd,
    priceOnRequest: item.priceOnRequest,
    promoPct: item.promoPct,
    listPrice: item.listPrice,
    addedAt: item.addedAt,
    soldUnits: item.soldUnits,
    tags: item.tags,
    image: item.image,
    images: item.images,
    stock: item.stock,
    badge: item.badge as Product["badge"],
    summary: item.summary,
    description: item.description,
    shape: item.shape,
    balance: item.balance,
    core: item.core,
    material: item.material,
    levels: (item.levels ?? []) as Level[],
    sizes: item.sizes,
    colors: item.colors,
    sizeGuide: item.sizeGuide,
    specs: item.specs ?? [],
    featured: item.featured,
  };
}

let loaded = false;
let loading: Promise<void> | null = null;
let refreshTimerStarted = false;

let liveExchangeRate: ExchangeRateInfo = {
  rate: DEFAULT_OFFICIAL_USD_RATE,
  date: "2026-12-03",
  source: "BCRA · Cotización oficial USD",
  currencyCode: "USD",
  stale: true,
};

export const getLiveExchangeRate = () => liveExchangeRate;

function fetchCatalogData() {
  return fetch("/api/public/catalog", {
    headers: { Accept: "application/json" },
    cache: "no-store",
  })
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { products?: ApiProduct[]; exchangeRate?: ExchangeRateInfo } | null) => {
      let changed = false;
      if (data?.exchangeRate && Number.isFinite(data.exchangeRate.rate) && data.exchangeRate.rate > 0) {
        liveExchangeRate = data.exchangeRate;
        changed = true;
      }
      if (data?.products?.length) {
        setLiveProducts(data.products.map(mapProduct));
        changed = true;
      }
      if (changed) emit();
      loaded = true;
      emit();
    })
    .catch(() => {
      loaded = true;
      emit();
    });
}

function ensureAutoRefresh() {
  if (refreshTimerStarted || typeof window === "undefined") return;
  refreshTimerStarted = true;
  // Reconsulta periódicamente para reflejar cambios en la cotización oficial del BCRA sin recargar.
  window.setInterval(() => {
    void refreshCatalog();
  }, 15 * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void refreshCatalog();
    }
  });
}

export function refreshCatalog() {
  if (loading) return loading;
  loading = fetchCatalogData().finally(() => {
    loading = null;
  });
  return loading;
}

/** Trae el catálogo administrado; ante cualquier fallo queda la semilla local. */
export function loadCatalog() {
  ensureAutoRefresh();
  if (loaded) return Promise.resolve();
  if (loading) return loading;
  return refreshCatalog();
}

export function useProducts(): Product[] {
  return useSyncExternalStore(subscribe, getLiveProducts, getLiveProducts);
}

export function useExchangeRate(): ExchangeRateInfo {
  return useSyncExternalStore(subscribe, getLiveExchangeRate, getLiveExchangeRate);
}

export function useProduct(slug?: string) {
  const list = useProducts();
  return list.find((product) => product.slug === slug);
}

export function useCatalogLoaded(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => loaded,
    () => true,
  );
}
