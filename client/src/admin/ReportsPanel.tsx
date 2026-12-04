import { useMemo, useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { categories, marginOf, money, percent, usd, type AdminProduct } from "./api";
import SalesReport from "./SalesReport";

type Filter = "todos" | "con-stock" | "sin-stock";

const filters: { value: Filter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "con-stock", label: "Con stock" },
  { value: "sin-stock", label: "Sin stock" },
];

export default function ReportsPanel({ products }: { products: AdminProduct[] }) {
  const [section, setSection] = useState<"stock" | "ventas">("stock");
  return (
    <div>
      <div className="mb-5 flex gap-2">
        {(
          [
            ["stock", "Stock y productos"],
            ["ventas", "Ventas"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setSection(value)}
            className={`rounded-xl border px-4 py-2 text-sm font-medium ${
              section === value ? "border-gold bg-gold text-[#0b0b0d]" : "border-line text-paper/70 hover:text-paper"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {section === "ventas" ? <SalesReport /> : <StockReport products={products} />}
    </div>
  );
}

function StockReport({ products }: { products: AdminProduct[] }) {
  const [filter, setFilter] = useState<Filter>("todos");
  const [category, setCategory] = useState("todas");

  const rows = useMemo(() => {
    const scoped = products.filter((p) => category === "todas" || p.category === category);
    return categories
      .map((cat) => {
        const list = scoped.filter((p) => p.category === cat.slug);
        const withStock = list.filter((p) => p.stock > 0);
        const margins = withStock
          .map((p) => marginOf(p.priceUsd, p.costUsd))
          .filter((m): m is number => m !== null);
        return {
          label: cat.label,
          total: list.length,
          withStock: withStock.length,
          withoutStock: list.length - withStock.length,
          units: withStock.reduce((t, p) => t + p.stock, 0),
          saleArs: withStock.filter((p) => !p.priceOnRequest).reduce((t, p) => t + p.price * p.stock, 0),
          costUsd: withStock.reduce((t, p) => t + (p.costUsd ?? 0) * p.stock, 0),
          avgMargin: margins.length ? margins.reduce((t, m) => t + m, 0) / margins.length : null,
        };
      })
      .filter((row) => row.total > 0);
  }, [products, category]);

  const query = `filtro=${filter}&categoria=${category}`;

  return (
    <div>
      <div className="card p-6">
        <h2 className="text-xl font-semibold text-paper">Descargar informe</h2>
        <p className="mt-1 text-sm text-paper/55">
          Resumen por categoría y detalle de cada producto con stock, costo, precio y margen. Se arma
          con los datos de este momento.
        </p>

        <div className="mt-5 flex flex-wrap items-end gap-4">
          <div>
            <label>Productos</label>
            <div className="flex gap-2">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={`pill ${filter === item.value ? "pill-on" : "pill-muted"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="report-category">Categoría</label>
            <select
              id="report-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="w-auto rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-paper outline-none focus:border-gold"
            >
              <option value="todas">Todas</option>
              {categories.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <a className="btn btn-gold" href={`/api/admin/reports/xlsx?${query}`}>
            <FileSpreadsheet size={15} /> Descargar planilla (Excel)
          </a>
          <a className="btn btn-ghost" href={`/api/admin/reports/pdf?${query}`}>
            <FileText size={15} /> Descargar PDF
          </a>
        </div>
      </div>

      <div className="card mt-5 overflow-x-auto">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Categoría</th>
              <th>Productos</th>
              <th>Con stock</th>
              <th>Sin stock</th>
              <th>Unidades</th>
              <th>Valor venta</th>
              <th>Valor costo</th>
              <th>Margen prom.</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="font-medium text-paper">{row.label}</td>
                <td>{row.total}</td>
                <td className="text-emerald-300">{row.withStock}</td>
                <td className={row.withoutStock ? "text-red-300" : ""}>{row.withoutStock}</td>
                <td>{row.units}</td>
                <td className="whitespace-nowrap">{money(row.saleArs)}</td>
                <td className="whitespace-nowrap">{row.costUsd ? usd(row.costUsd) : "—"}</td>
                <td>{row.avgMargin !== null ? percent(row.avgMargin) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-paper/35">
        El valor de costo y el margen solo cuentan los productos que tienen el costo cargado.
      </p>
    </div>
  );
}
