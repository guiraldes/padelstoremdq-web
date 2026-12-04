import { useMoney } from "@/context/CurrencyContext";

export default function CurrencyToggle({
  withLabel = false,
  className = "",
}: {
  withLabel?: boolean;
  className?: string;
}) {
  const { currency, toggleCurrency } = useMoney();
  const next = currency === "ARS" ? "dólares" : "pesos";
  const label = `Cambiar moneda a ${next}`;

  if (withLabel) {
    return (
      <button
        type="button"
        onClick={toggleCurrency}
        aria-label={label}
        className="flex items-center justify-between border-b border-ivory/8 py-3.5 text-sm font-semibold uppercase tracking-[0.12em] text-ivory/85"
      >
        <span className="flex items-center gap-3">
          <span className="font-mono text-[11px] tracking-[0.18em] text-gold">Moneda</span>
          {currency === "ARS" ? "Pesos (ARS)" : "Dólares (USD)"}
        </span>
        <span className="flex border border-ivory/20">
          <span
            className={`px-2 py-0.5 font-mono text-[10px] ${
              currency === "ARS" ? "bg-gold text-on-gold" : "text-ivory/50"
            }`}
          >
            ARS
          </span>
          <span
            className={`px-2 py-0.5 font-mono text-[10px] ${
              currency === "USD" ? "bg-gold text-on-gold" : "text-ivory/50"
            }`}
          >
            USD
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleCurrency}
      aria-label={label}
      title={`${label} · precios en ${currency === "ARS" ? "pesos" : "dólares"}`}
      className={`flex h-10 items-center gap-1 border border-ivory/15 px-2 font-mono text-[10px] font-bold tracking-[0.12em] text-ivory/80 transition-colors hover:border-gold hover:text-gold ${className}`}
    >
      {currency}
    </button>
  );
}
