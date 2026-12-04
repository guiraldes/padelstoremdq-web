import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_OFFICIAL_USD_RATE,
  setDisplayCurrency,
  type ExchangeRateInfo,
} from "@/data/products";
import { useExchangeRate } from "@/data/catalog";

export type Currency = "ARS" | "USD";

type CurrencyContextValue = {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  toggleCurrency: () => void;
  usdRate: number;
  setUsdRate: (rate: number) => void;
  exchangeRate: ExchangeRateInfo;
  format: (amountInArs: number) => string;
};

const CURRENCY_KEY = "padelmdq-currency";
const DEFAULT_RATE = DEFAULT_OFFICIAL_USD_RATE;

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

function readCurrency(): Currency {
  if (typeof window === "undefined") return "ARS";
  return window.localStorage.getItem(CURRENCY_KEY) === "USD" ? "USD" : "ARS";
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const exchangeRate = useExchangeRate();
  const [currency, setCurrencyState] = useState<Currency>(readCurrency);
  const [customRate, setCustomRate] = useState<number | null>(null);
  const usdRate = customRate ?? (exchangeRate.rate > 0 ? exchangeRate.rate : DEFAULT_RATE);

  useEffect(() => {
    window.localStorage.setItem(CURRENCY_KEY, currency);
    document.documentElement.dataset.currency = currency;
  }, [currency]);

  const format = useCallback(
    (amountInArs: number) => {
      if (currency === "USD") {
        const value = amountInArs / usdRate;
        return `US$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(
          Math.round(value),
        )}`;
      }
      return new Intl.NumberFormat("es-AR", {
        style: "currency",
        currency: "ARS",
        maximumFractionDigits: 0,
      }).format(amountInArs);
    },
    [currency, usdRate],
  );

  const setCurrency = useCallback((next: Currency) => setCurrencyState(next), []);
  const toggleCurrency = useCallback(
    () => setCurrencyState((current) => (current === "ARS" ? "USD" : "ARS")),
    [],
  );
  const setUsdRate = useCallback((rate: number) => {
    if (Number.isFinite(rate) && rate > 0) setCustomRate(rate);
  }, []);

  // Los formateadores del catálogo leen la moneda activa de forma síncrona.
  setDisplayCurrency(currency, usdRate);

  const value = useMemo(
    () => ({ currency, setCurrency, toggleCurrency, usdRate, setUsdRate, exchangeRate, format }),
    [currency, setCurrency, toggleCurrency, usdRate, setUsdRate, exchangeRate, format],
  );

  return (
    <CurrencyContext.Provider value={value}>
      <Fragment key={`${currency}-${usdRate}`}>{children}</Fragment>
    </CurrencyContext.Provider>
  );
}

export function useMoney() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useMoney debe usarse dentro de CurrencyProvider");
  return ctx;
}

export { DEFAULT_RATE };
