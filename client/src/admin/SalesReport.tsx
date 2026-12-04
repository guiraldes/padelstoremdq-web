import { useCallback, useEffect, useMemo, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { api, money } from "./api";

type Period = "hoy" | "ayer" | "7d" | "mes" | "mes-anterior" | "rango";

const METHOD_LABELS: Record<string, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  debito: "Débito",
  credito: "Crédito",
  mercadopago: "Mercado Pago",
  dolares: "Dólares",
};

type SaleItem = { id: number; name: string; size: string | null; qty: number; unitPrice: number };
type Sale = {
  id: number;
  paymentMethod: string;
  total: number;
  itemsCount: number;
  discountPct: number;
  customerName: string | null;
  status: string;
  createdAt: string;
  items: SaleItem[];
};
type SalesData = {
  summary: {
    count: number;
    cancelled: number;
    total: number;
    units: number;
    byMethod: Record<string, { count: number; total: number }>;
  };
  topProducts: { name: string; brand: string | null; qty: number; total: number }[];
  sales: Sale[];
};

const fmtDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(d);
const DAY = 24 * 60 * 60 * 1000;

/** Fecha de inicio (YYYY-MM-DD, hora Argentina) y cantidad de días del período. */
function rangeFor(period: Period, from: string, to: string) {
  const today = fmtDate(new Date());
  const base = new Date(`${today}T12:00:00-03:00`);
  if (period === "hoy") return { fecha: today, dias: 1 };
  if (period === "ayer") return { fecha: fmtDate(new Date(base.getTime() - DAY)), dias: 1 };
  if (period === "7d") return { fecha: fmtDate(new Date(base.getTime() - 6 * DAY)), dias: 7 };
  const [y, m] = today.split("-").map(Number);
  if (period === "mes") {
    const first = `${y}-${String(m).padStart(2, "0")}-01`;
    const days = Math.round((base.getTime() - new Date(`${first}T12:00:00-03:00`).getTime()) / DAY) + 1;
    return { fecha: first, dias: days };
  }
  if (period === "mes-anterior") {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    const first = `${py}-${String(pm).padStart(2, "0")}-01`;
    const days = new Date(py, pm, 0).getDate();
    return { fecha: first, dias: days };
  }
  const start = from || today;
  const end = to && to >= start ? to : start;
  const days =
    Math.round((new Date(`${end}T12:00:00-03:00`).getTime() - new Date(`${start}T12:00:00-03:00`).getTime()) / DAY) + 1;
  return { fecha: start, dias: Math.min(366, Math.max(1, days)) };
}

const timeLabel = (iso: string, withDate: boolean) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    ...(withDate ? { day: "2-digit", month: "2-digit" } : {}),
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export default function SalesReport() {
  const [period, setPeriod] = useState<Period>("hoy");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<SalesData | null>(null);
  const [error, setError] = useState("");

  const range = useMemo(() => rangeFor(period, from, to), [period, from, to]);
  const query = `fecha=${range.fecha}&dias=${range.dias}`;

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await api<SalesData>(`/pos/sales?${query}`));
    } catch (err) {
      setError((err as Error).message);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  const periods: [Period, string][] = [
    ["hoy", "Hoy"],
    ["ayer", "Ayer"],
    ["7d", "Últimos 7 días"],
    ["mes", "Este mes"],
    ["mes-anterior", "Mes anterior"],
    ["rango", "Elegir fechas"],
  ];

  const avg = data && data.summary.count ? data.summary.total / data.summary.count : 0;

  return (
    <div>
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-paper">Ventas del local</h2>
            <p className="mt-1 text-sm text-paper/55">Lo que se cobró en la caja, con el detalle de cada venta.</p>
          </div>
          <a className="btn btn-gold" href={`/api/pos/sales/export.xlsx?${query}`}>
            <FileSpreadsheet size={15} /> Descargar planilla (Excel)
          </a>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {periods.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setPeriod(value)}
              className={`pill ${period === value ? "pill-on" : "pill-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {period === "rango" ? (
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="sales-from">Desde</label>
              <input id="sales-from" type="date" className="w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <label htmlFor="sales-to">Hasta</label>
              <input id="sales-to" type="date" className="w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        ) : null}
      </div>

      {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}

      {data ? (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Total vendido", money(data.summary.total)],
              ["Ventas", String(data.summary.count)],
              ["Unidades", String(data.summary.units)],
              ["Ticket promedio", money(Math.round(avg))],
            ].map(([label, value]) => (
              <div key={label} className="card p-5">
                <p className="text-2xl font-semibold text-paper">{value}</p>
                <p className="text-xs uppercase tracking-[0.14em] text-paper/45">{label}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-gold">Por medio de pago</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {Object.entries(data.summary.byMethod).map(([key, value]) => (
                  <li key={key} className="flex justify-between text-paper/80">
                    <span>
                      {METHOD_LABELS[key] ?? key} <span className="text-paper/40">· {value.count}</span>
                    </span>
                    <span className="font-medium text-paper">{money(value.total)}</span>
                  </li>
                ))}
                {!Object.keys(data.summary.byMethod).length ? <li className="text-paper/45">Sin ventas.</li> : null}
              </ul>
              {data.summary.cancelled ? (
                <p className="mt-3 text-xs text-paper/40">{data.summary.cancelled} venta(s) anulada(s), no suman.</p>
              ) : null}
            </div>
            <div className="card p-5">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-gold">Más vendidos</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {data.topProducts.map((item) => (
                  <li key={`${item.name}-${item.brand}`} className="flex justify-between gap-3 text-paper/80">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-paper">{item.qty} ×</span> {item.name}
                    </span>
                    <span className="shrink-0">{money(item.total)}</span>
                  </li>
                ))}
                {!data.topProducts.length ? <li className="text-paper/45">Sin ventas.</li> : null}
              </ul>
            </div>
          </div>

          <div className="card mt-5 overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>{range.dias > 1 ? "Fecha" : "Hora"}</th>
                  <th>Productos</th>
                  <th>Pago</th>
                  <th>Cliente</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.sales.map((sale) => (
                  <tr key={sale.id} className={sale.status !== "ok" ? "opacity-50" : ""}>
                    <td className="text-paper/60">#{sale.id}</td>
                    <td className="whitespace-nowrap text-paper/70">{timeLabel(sale.createdAt, range.dias > 1)}</td>
                    <td className="text-paper">
                      {sale.items
                        .map((item) => `${item.qty > 1 ? `${item.qty} × ` : ""}${item.name}${item.size ? ` (${item.size})` : ""}`)
                        .join(" · ")}
                      {sale.status !== "ok" ? <span className="ml-2 text-xs text-red-300">ANULADA</span> : null}
                    </td>
                    <td className="whitespace-nowrap text-paper/70">
                      {METHOD_LABELS[sale.paymentMethod] ?? sale.paymentMethod}
                      {sale.discountPct ? <span className="text-paper/40"> · −{sale.discountPct}%</span> : null}
                    </td>
                    <td className="text-paper/60">{sale.customerName ?? "—"}</td>
                    <td className="whitespace-nowrap text-right font-medium text-gold">{money(sale.total)}</td>
                  </tr>
                ))}
                {!data.sales.length ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-paper/45">
                      No hay ventas en este período.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}
