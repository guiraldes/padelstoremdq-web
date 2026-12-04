export type OfficialExchangeRate = {
  rate: number;
  date: string;
  source: string;
  currencyCode: "USD";
  description: string;
  fetchedAt: string;
  stale: boolean;
};

type BcraDetail = {
  codigoMoneda?: string;
  descripcion?: string;
  tipoCotizacion?: number;
};

type BcraResponse = {
  status?: number;
  results?: {
    fecha?: string;
    detalle?: BcraDetail[];
  };
};

const BCRA_ENDPOINT =
  "https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones";
const BCRA_SOURCE_LABEL = "BCRA · Cotización oficial USD";
const CACHE_TTL_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8_000;

/**
 * Última cotización oficial verificada del BCRA (API Estadísticas Cambiarias, código USD).
 * Se usa únicamente como respaldo inicial si el servicio del BCRA no responde al iniciar.
 */
export const SEED_OFFICIAL_RATE: OfficialExchangeRate = {
  rate: 1618,
  date: "2026-12-03",
  source: BCRA_SOURCE_LABEL,
  currencyCode: "USD",
  description: "DOLAR E.E.U.U.",
  fetchedAt: "2026-12-03T00:00:00.000Z",
  stale: true,
};

let cachedRate: OfficialExchangeRate | null = null;
let cachedAtMs = 0;
let inFlight: Promise<OfficialExchangeRate> | null = null;

export function parseBcraUsdResponse(
  payload: unknown,
  now = new Date(),
): OfficialExchangeRate | null {
  if (!payload || typeof payload !== "object") return null;
  const results = (payload as BcraResponse).results;
  if (!results || !Array.isArray(results.detalle)) return null;

  const usd = results.detalle.find(
    (entry) =>
      String(entry?.codigoMoneda ?? "")
        .trim()
        .toUpperCase() === "USD",
  );
  const rate = Number(usd?.tipoCotizacion);
  if (!Number.isFinite(rate) || rate <= 0) return null;

  const date =
    typeof results.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(results.fecha.trim())
      ? results.fecha.trim()
      : now.toISOString().slice(0, 10);

  return {
    rate,
    date,
    source: BCRA_SOURCE_LABEL,
    currencyCode: "USD",
    description: String(usd?.descripcion ?? "DOLAR E.E.U.U.").trim() || "DOLAR E.E.U.U.",
    fetchedAt: now.toISOString(),
    stale: false,
  };
}

export function calculateArsFromUsd(priceUsd: number, rate: number): number {
  if (!Number.isFinite(priceUsd) || priceUsd <= 0 || !Number.isFinite(rate) || rate <= 0) {
    return 0;
  }
  return Math.round(priceUsd * rate);
}

export function calculateUsdFromArs(priceArs: number, rate: number): number {
  if (!Number.isFinite(priceArs) || priceArs <= 0 || !Number.isFinite(rate) || rate <= 0) {
    return 0;
  }
  return Number((priceArs / rate).toFixed(4));
}

export function formatUsdDecimal(value: number | null | undefined): string | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return value.toFixed(4);
}

export function resetBcraCacheForTest() {
  cachedRate = null;
  cachedAtMs = 0;
  inFlight = null;
}

export async function fetchBcraOfficialRate(
  fetchImpl: typeof fetch = fetch,
): Promise<OfficialExchangeRate> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetchImpl(BCRA_ENDPOINT, {
      headers: {
        Accept: "application/json",
        "User-Agent": "PadelStoreMDQ/1.0 (+https://padelstoremdq.com.ar)",
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`BCRA HTTP ${response.status}`);
    }
    const payload = (await response.json()) as unknown;
    const parsed = parseBcraUsdResponse(payload);
    if (!parsed) {
      throw new Error("Respuesta BCRA sin cotización USD válida");
    }
    return parsed;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getOfficialUsdRate(options?: {
  forceRefresh?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<OfficialExchangeRate> {
  const nowMs = Date.now();
  const force = Boolean(options?.forceRefresh);

  if (!force && cachedRate && nowMs - cachedAtMs < CACHE_TTL_MS) {
    return cachedRate;
  }

  if (inFlight && !options?.fetchImpl) {
    return inFlight;
  }

  const request = fetchBcraOfficialRate(options?.fetchImpl)
    .then((fresh) => {
      cachedRate = fresh;
      cachedAtMs = Date.now();
      return fresh;
    })
    .catch((error) => {
      console.warn(
        "[bcra] No se pudo actualizar la cotización oficial, usando último valor válido:",
        error instanceof Error ? error.message : String(error),
      );
      if (cachedRate) {
        return { ...cachedRate, stale: true };
      }
      return { ...SEED_OFFICIAL_RATE, stale: true };
    })
    .finally(() => {
      if (!options?.fetchImpl) {
        inFlight = null;
      }
    });

  if (!options?.fetchImpl) {
    inFlight = request;
  }

  return request;
}
