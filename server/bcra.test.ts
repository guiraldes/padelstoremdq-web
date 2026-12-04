import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  SEED_OFFICIAL_RATE,
  calculateArsFromUsd,
  calculateUsdFromArs,
  getOfficialUsdRate,
  parseBcraUsdResponse,
  resetBcraCacheForTest,
} from "./bcra";

describe("bcra official exchange rate service", () => {
  beforeEach(() => {
    resetBcraCacheForTest();
  });

  it("parses the official USD row from the BCRA Cotizaciones response", () => {
    const parsed = parseBcraUsdResponse({
      status: 200,
      results: {
        fecha: "2026-12-03",
        detalle: [
          { codigoMoneda: "EUR", descripcion: "EURO", tipoCotizacion: 1705.5 },
          { codigoMoneda: "USD", descripcion: "DOLAR E.E.U.U.", tipoCotizacion: 1618 },
          { codigoMoneda: "REF", descripcion: "DOLAR REFERENCIA COM 3500", tipoCotizacion: 1618.8328 },
        ],
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.rate).toBe(1618);
    expect(parsed?.date).toBe("2026-12-03");
    expect(parsed?.currencyCode).toBe("USD");
    expect(parsed?.stale).toBe(false);
  });

  it("converts ARS -> USD -> ARS cleanly and updates ARS automatically when the BCRA rate changes", () => {
    const usdBase = calculateUsdFromArs(500000, 1618);
    expect(usdBase).toBeCloseTo(309.0235, 4);
    expect(calculateArsFromUsd(usdBase, 1618)).toBe(500000);
    // When official BCRA USD rises to 1700, ARS updates proportionally
    expect(calculateArsFromUsd(usdBase, 1700)).toBe(Math.round(usdBase * 1700));
    expect(calculateArsFromUsd(usdBase, 1700)).toBeGreaterThan(500000);
  });

  it("caches valid BCRA rates and falls back to the last known rate on upstream failure", async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 200,
        results: {
          fecha: "2026-12-03",
          detalle: [{ codigoMoneda: "USD", descripcion: "DOLAR E.E.U.U.", tipoCotizacion: 1625 }],
        },
      }),
    }) as unknown as typeof fetch;

    const first = await getOfficialUsdRate({ forceRefresh: true, fetchImpl: okFetch });
    expect(first.rate).toBe(1625);
    expect(first.stale).toBe(false);

    const failFetch = vi.fn().mockRejectedValue(new Error("timeout")) as unknown as typeof fetch;
    const fallback = await getOfficialUsdRate({ forceRefresh: true, fetchImpl: failFetch });
    expect(fallback.rate).toBe(1625);
    expect(fallback.stale).toBe(true);
  });

  it("falls back to the verified seed official rate when BCRA fails on cold start", async () => {
    const failFetch = vi.fn().mockRejectedValue(new Error("network down")) as unknown as typeof fetch;
    const fallback = await getOfficialUsdRate({ forceRefresh: true, fetchImpl: failFetch });
    expect(fallback.rate).toBe(SEED_OFFICIAL_RATE.rate);
    expect(fallback.stale).toBe(true);
  });
});
