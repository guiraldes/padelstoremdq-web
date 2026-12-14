import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, ClipboardCheck, Download, Minus, Plus, ScanBarcode, Search, Trash2, X } from "lucide-react";
import { api, categories, money, usd, type AdminProduct } from "../admin/api";
import { beep, CameraScanner, findByCode, internalCode, looksLikeCode, useScannerKeys } from "../admin/scanner";

type Notify = (text: string, error?: boolean) => void;

const shelfPrice = (product: AdminProduct) => Math.round(product.price * (1 - Math.min(90, product.promoPct ?? 0) / 100));

/* ------------------------------------------------------------------ */
/* Campo de escaneo reutilizable                                       */
/* ------------------------------------------------------------------ */

export function ScanInput({
  onCode,
  placeholder = "Escaneá o escribí el código…",
  continuousCamera = false,
  autoFocus = true,
}: {
  onCode: (code: string) => void;
  placeholder?: string;
  continuousCamera?: boolean;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState("");
  const [camera, setCamera] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useScannerKeys(onCode);
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <ScanBarcode size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gold" />
        <input
          ref={ref}
          autoFocus={autoFocus}
          value={value}
          inputMode="search"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && value.trim()) {
              e.preventDefault();
              onCode(value.trim());
              setValue("");
            }
          }}
          placeholder={placeholder}
          className="w-full py-3 pl-10 font-mono text-base"
        />
      </div>
      <button type="button" className="btn btn-ghost px-3.5" onClick={() => setCamera(true)} aria-label="Usar cámara">
        <Camera size={18} />
      </button>
      {camera ? (
        <CameraScanner
          continuous={continuousCamera}
          onClose={() => {
            setCamera(false);
            ref.current?.focus();
          }}
          onCode={onCode}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Asignar un código desconocido a un producto                         */
/* ------------------------------------------------------------------ */

export function AssignCodeDialog({
  code,
  products,
  onClose,
  onAssigned,
  notify,
}: {
  code: string;
  products: AdminProduct[];
  onClose: () => void;
  onAssigned: (product: AdminProduct) => void;
  notify: Notify;
}) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const isUrl = /^https?:\/\//i.test(code);
  const results = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return products
      .filter((p) => terms.every((t) => `${p.name} ${p.brand}`.toLowerCase().includes(t)))
      .slice(0, 30);
  }, [products, query]);

  const assign = async (product: AdminProduct) => {
    setBusy(true);
    try {
      const barcodes = [...(product.barcodes ?? []), code];
      await api(`/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify({ barcodes }) });
      notify(`Código asignado a ${product.shortName || product.name}`);
      onAssigned({ ...product, barcodes });
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="card flex max-h-[85vh] w-full max-w-lg flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-paper">Código sin asignar</p>
            <p className="mt-0.5 break-all font-mono text-xs text-gold">{code}</p>
          </div>
          <button type="button" onClick={onClose} className="text-paper/50 hover:text-paper" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        {isUrl ? (
          <p className="px-5 py-4 text-sm text-paper/60">Es un QR con un link que no corresponde a un producto de la tienda.</p>
        ) : (
          <>
            <div className="px-5 pt-4">
              <p className="mb-2 text-xs text-paper/55">Buscá el producto para guardarle este código. La próxima vez se reconoce solo.</p>
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-paper/35" />
                <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre o marca…" className="w-full pl-9" />
              </div>
            </div>
            <div className="mt-3 flex-1 overflow-y-auto px-5 pb-5">
              {results.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void assign(p)}
                  className="mb-1.5 flex w-full items-center gap-3 rounded-lg border border-line p-2 text-left hover:border-gold/60"
                >
                  <div className="thumb h-10 w-10 shrink-0">
                    {p.images[0] ? <img src={p.images[0].url} alt="" className="h-full w-full object-contain" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-paper">{p.shortName || p.name}</p>
                    <p className="text-xs text-paper/45">
                      {p.brand}
                      {p.barcodes?.length ? ` · ya tiene ${p.barcodes.length} código(s)` : ""}
                    </p>
                  </div>
                </button>
              ))}
              {query && !results.length ? <p className="py-6 text-center text-sm text-paper/45">Sin resultados.</p> : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Consulta de precios                                                 */
/* ------------------------------------------------------------------ */

export function PriceCheckView({
  products,
  rate,
  notify,
  onAssigned,
  onSell,
}: {
  products: AdminProduct[];
  rate: number;
  notify: Notify;
  onAssigned: (p: AdminProduct) => void;
  onSell: (p: AdminProduct) => void;
}) {
  const [current, setCurrent] = useState<AdminProduct | null>(null);
  const [unknown, setUnknown] = useState<string | null>(null);
  const [history, setHistory] = useState<AdminProduct[]>([]);

  const handle = useCallback(
    (code: string) => {
      const hit = findByCode(products, code);
      if (hit) {
        beep();
        setCurrent(hit);
        setHistory((prev) => [hit, ...prev.filter((p) => p.id !== hit.id)].slice(0, 8));
      } else if (looksLikeCode(code)) {
        beep(false);
        setUnknown(code);
      } else {
        const terms = code.toLowerCase().split(/\s+/);
        const byName = products.find((p) => terms.every((t) => `${p.name} ${p.brand}`.toLowerCase().includes(t)));
        if (byName) setCurrent(byName);
        else notify("No se encontró el producto", true);
      }
    },
    [products, notify],
  );

  const p = current;
  const price = p ? shelfPrice(p) : 0;
  const noPrice = !p || p.priceOnRequest || !p.price;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5">
      <ScanInput onCode={handle} placeholder="Escaneá un producto para ver el precio…" />
      {p ? (
        <div className="card mt-5 grid gap-5 p-5 sm:grid-cols-[220px_1fr]">
          <div className="thumb aspect-square w-full">
            {p.images[0] ? <img src={p.images[0].url} alt="" className="h-full w-full object-contain" /> : null}
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-paper/45">
              {p.brand} · {categories.find((c) => c.slug === p.category)?.label ?? p.category}
            </p>
            <h2 className="mt-1 text-xl font-semibold leading-tight text-paper">{p.name}</h2>
            {noPrice ? (
              <p className="mt-4 text-2xl font-semibold text-paper/60">Precio a consultar</p>
            ) : (
              <>
                {p.promoPct ? (
                  <p className="mt-4 text-sm text-paper/45 line-through">{money(p.price)}</p>
                ) : null}
                <p className={`${p.promoPct ? "" : "mt-4"} text-4xl font-bold text-gold`}>
                  {money(price)}
                  {p.promoPct ? <span className="ml-2 align-middle text-sm text-red-300">−{p.promoPct}%</span> : null}
                </p>
                <p className="mt-1 text-lg font-semibold text-emerald-300">
                  {money(Math.round(price * 0.8))} <span className="text-sm font-normal text-paper/55">efectivo o transferencia (−20%)</span>
                </p>
                <p className="mt-1 text-xs text-paper/45">
                  Lista US$ {p.priceUsd?.toFixed(2) ?? "—"}{rate ? ` · dólar oficial $ ${Math.round(rate)}` : ""}
                </p>
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <span className={`rounded-full px-3 py-1 font-semibold ${p.stock > 0 ? "bg-emerald-400/10 text-emerald-300" : "bg-red-400/10 text-red-300"}`}>
                {p.stock > 0 ? `Stock: ${p.stock}` : "Sin stock"}
              </span>
              {p.active ? null : <span className="rounded-full bg-panel-2 px-3 py-1 text-paper/60">Oculto en la web</span>}
            </div>
            {p.sizes?.length ? (
              <p className="mt-3 text-sm text-paper/60">Talles: {p.sizes.join(" · ")}</p>
            ) : null}
            <p className="mt-3 font-mono text-[0.7rem] text-paper/35">
              {(p.barcodes ?? []).join(" · ") || `Interno ${internalCode(p.id)}`}
            </p>
            {!noPrice ? (
              <button type="button" className="btn btn-gold mt-4" onClick={() => onSell(p)}>
                Agregar a la venta
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {p ? <ProductInfo product={p} /> : null}
      {p ? null : (
        <div className="mt-10 text-center text-paper/45">
          <ScanBarcode size={44} className="mx-auto text-gold/60" />
          <p className="mt-3 text-sm">Pasá el lector por el código de barras o QR, o usá la cámara.</p>
        </div>
      )}
      {history.length > 1 ? (
        <div className="mt-6">
          <p className="mb-2 text-[0.65rem] uppercase tracking-[0.2em] text-paper/40">Consultados</p>
          <div className="flex flex-wrap gap-2">
            {history.slice(1).map((h) => (
              <button key={h.id} type="button" onClick={() => setCurrent(h)} className="rounded-full border border-line px-3 py-1 text-xs text-paper/70 hover:border-gold/60">
                {h.shortName || h.name} · {h.priceOnRequest ? "consultar" : money(shelfPrice(h))}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {unknown ? (
        <AssignCodeDialog
          code={unknown}
          products={products}
          notify={notify}
          onClose={() => setUnknown(null)}
          onAssigned={(prod) => {
            setUnknown(null);
            onAssigned(prod);
            setCurrent(prod);
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Conteo de inventario                                                */
/* ------------------------------------------------------------------ */

type CountSummary = {
  id: number;
  name: string;
  category: string | null;
  status: string;
  applied: boolean;
  createdAt: string;
  closedAt: string | null;
  products: number;
  units: number;
};
type CountItem = {
  productId: number;
  name: string;
  brand: string;
  counted: number;
  expected: number;
  diff: number;
  costUsd: number | null;
};
type CountDetail = {
  count: CountSummary;
  items: CountItem[];
  missing: { productId: number; name: string; brand: string; expected: number }[];
};

export function CountView({
  products,
  notify,
  onAssigned,
  onStockChanged,
}: {
  products: AdminProduct[];
  notify: Notify;
  onAssigned: (p: AdminProduct) => void;
  onStockChanged: () => void;
}) {
  const [counts, setCounts] = useState<CountSummary[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [detail, setDetail] = useState<CountDetail | null>(null);
  const [unknown, setUnknown] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [tab, setTab] = useState<"contados" | "diferencias" | "faltan">("contados");
  const [last, setLast] = useState<{ name: string; counted: number } | null>(null);

  const loadList = useCallback(async () => {
    try {
      const data = await api<{ counts: CountSummary[] }>("/pos/counts");
      setCounts(data.counts);
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [notify]);

  const loadDetail = useCallback(
    async (id: number) => {
      try {
        setDetail(await api<CountDetail>(`/pos/counts/${id}`));
      } catch (error) {
        notify((error as Error).message, true);
      }
    },
    [notify],
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);
  useEffect(() => {
    if (activeId) void loadDetail(activeId);
    else setDetail(null);
  }, [activeId, loadDetail]);

  const create = async () => {
    try {
      const data = await api<{ id: number }>("/pos/counts", {
        method: "POST",
        body: JSON.stringify({ name: newName, category: newCategory || null }),
      });
      setNewName("");
      await loadList();
      setActiveId(data.id);
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const setQty = async (productId: number, body: { delta?: number; set?: number; remove?: boolean }) => {
    if (!activeId) return;
    try {
      const res = await api<{ counted: number }>(`/pos/counts/${activeId}/items`, {
        method: "POST",
        body: JSON.stringify({ productId, ...body }),
      });
      const p = products.find((x) => x.id === productId);
      setLast({ name: p?.shortName || p?.name || "Producto", counted: res.counted });
      void loadDetail(activeId);
    } catch (error) {
      beep(false);
      notify((error as Error).message, true);
    }
  };

  const open = detail?.count.status === "abierto";

  const handle = (code: string) => {
    if (!open) return;
    const hit = findByCode(products, code);
    if (hit) {
      if (detail?.count.category && hit.category !== detail.count.category) {
        notify(`Ojo: ${hit.shortName || hit.name} no es de ${categories.find((c) => c.slug === detail.count.category)?.label}. Se cuenta igual.`, true);
      }
      beep();
      void setQty(hit.id, { delta: 1 });
    } else {
      beep(false);
      setUnknown(code);
    }
  };

  const close = async () => {
    if (!detail) return;
    const apply = window.confirm(
      `Cerrar "${detail.count.name}".\n\n¿Actualizar el stock del sistema con lo contado?\n\nAceptar = sí, el stock pasa a ser lo contado.\nCancelar = solo cerrar y guardar el informe.`,
    );
    let zeroMissing = false;
    if (apply && detail.missing.length) {
      zeroMissing = window.confirm(
        `Hay ${detail.missing.length} productos con stock en el sistema que NO se escanearon${detail.count.category ? " en esta categoría" : ""}.\n\n¿Ponerlos en 0? (Cancelar = dejarlos como están)`,
      );
    }
    try {
      await api(`/pos/counts/${detail.count.id}/close`, { method: "POST", body: JSON.stringify({ apply, zeroMissing }) });
      notify(apply ? "Conteo cerrado y stock actualizado" : "Conteo cerrado");
      if (apply) onStockChanged();
      await loadList();
      await loadDetail(detail.count.id);
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const removeCount = async (id: number) => {
    if (!window.confirm("¿Borrar este conteo? No cambia el stock.")) return;
    await api(`/pos/counts/${id}`, { method: "DELETE" }).catch((e) => notify((e as Error).message, true));
    if (activeId === id) setActiveId(null);
    void loadList();
  };

  /* ---------- Listado de conteos ---------- */
  if (!activeId || !detail) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-5">
        <div className="card p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-paper">
            <ClipboardCheck size={18} className="text-gold" /> Nuevo conteo de inventario
          </h2>
          <p className="mt-1 text-sm text-paper/55">
            Escaneá cada unidad (una lectura = 1 unidad). Al cerrar ves las diferencias con el sistema y podés actualizar el stock.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_200px_auto]">
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre (ej. Balance diciembre)" />
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
              <option value="">Todo el local</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  Solo {c.label}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-gold" onClick={() => void create()}>
              <Plus size={15} /> Empezar
            </button>
          </div>
        </div>
        <div className="mt-5 grid gap-2">
          {counts.map((c) => (
            <div key={c.id} className="card flex items-center gap-3 p-3">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setActiveId(c.id)}>
                <p className="truncate font-medium text-paper">{c.name}</p>
                <p className="text-xs text-paper/45">
                  {c.category ? categories.find((x) => x.slug === c.category)?.label : "Todo el local"} · {c.products} productos · {c.units} u. ·{" "}
                  {new Date(c.createdAt).toLocaleDateString("es-AR")}
                </p>
              </button>
              <span className={`pill ${c.status === "abierto" ? "pill-on" : "pill-muted"}`}>
                {c.status === "abierto" ? "Abierto" : c.applied ? "Aplicado" : "Cerrado"}
              </span>
              <a className="btn btn-ghost px-2.5 py-1.5" href={`/api/pos/counts/${c.id}/export.xlsx`} aria-label="Descargar Excel">
                <Download size={14} />
              </a>
              <button type="button" className="btn btn-danger px-2.5 py-1.5" onClick={() => void removeCount(c.id)} aria-label="Borrar">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {!counts.length ? <p className="py-6 text-center text-sm text-paper/45">Todavía no hay conteos.</p> : null}
        </div>
      </div>
    );
  }

  /* ---------- Conteo activo ---------- */
  const items = detail.items;
  const diffs = items.filter((i) => i.diff !== 0);
  const units = items.reduce((t, i) => t + i.counted, 0);
  const costCounted = items.reduce((t, i) => t + (i.costUsd ?? 0) * i.counted, 0);
  const list =
    tab === "contados"
      ? items
      : tab === "diferencias"
        ? [...diffs].sort((a, b) => a.diff - b.diff)
        : detail.missing.map((m) => ({ ...m, counted: 0, diff: -m.expected, costUsd: null }));

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button type="button" className="text-xs text-paper/50 hover:text-gold" onClick={() => setActiveId(null)}>
            ← Conteos
          </button>
          <h2 className="text-lg font-semibold text-paper">{detail.count.name}</h2>
          <p className="text-xs text-paper/45">
            {detail.count.category ? `Solo ${categories.find((c) => c.slug === detail.count.category)?.label}` : "Todo el local"} ·{" "}
            {open ? "abierto" : detail.count.applied ? "cerrado, stock actualizado" : "cerrado"}
          </p>
        </div>
        <div className="flex gap-2">
          <a className="btn btn-ghost" href={`/api/pos/counts/${detail.count.id}/export.xlsx`}>
            <Download size={14} /> Excel
          </a>
          {open ? (
            <button type="button" className="btn btn-gold" onClick={() => void close()}>
              Cerrar conteo
            </button>
          ) : null}
        </div>
      </div>

      {open ? (
        <div className="mt-4">
          <ScanInput onCode={handle} continuousCamera placeholder="Escaneá cada unidad…" />
          {last ? (
            <p className="mt-2 text-sm text-paper/70">
              ✓ {last.name}: <span className="font-semibold text-gold">{last.counted}</span> contadas
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Productos", String(items.length)],
          ["Unidades", String(units)],
          ["Con diferencia", String(diffs.length)],
          ["Contado a costo", costCounted ? usd(costCounted) : "—"],
        ].map(([label, value]) => (
          <div key={label} className="card p-3">
            <p className="text-lg font-semibold text-paper">{value}</p>
            <p className="text-[0.65rem] uppercase tracking-[0.14em] text-paper/45">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex gap-1 border-b border-line">
        {(
          [
            ["contados", `Contados (${items.length})`],
            ["diferencias", `Diferencias (${diffs.length})`],
            ["faltan", `Sin escanear (${detail.missing.length})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`border-b-2 px-3 py-2 text-sm ${tab === value ? "border-gold text-gold" : "border-transparent text-paper/55"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card mt-3 overflow-x-auto">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="text-center">Sistema</th>
              <th className="text-center">Contado</th>
              <th className="text-center">Dif.</th>
            </tr>
          </thead>
          <tbody>
            {list.map((item) => (
              <tr key={item.productId}>
                <td>
                  <p className="text-sm text-paper">{item.name}</p>
                  <p className="text-xs text-paper/40">{item.brand}</p>
                </td>
                <td className="text-center text-paper/60">{item.expected}</td>
                <td className="text-center">
                  {open ? (
                    <div className="flex items-center justify-center gap-1">
                      <button type="button" className="rounded-md border border-line p-1 text-paper/60" onClick={() => void setQty(item.productId, { delta: -1 })} aria-label="Restar">
                        <Minus size={12} />
                      </button>
                      <button
                        type="button"
                        className="w-10 text-center font-semibold text-paper"
                        onClick={() => {
                          const v = window.prompt("Cantidad contada", String(item.counted));
                          if (v !== null && Number.isFinite(Number(v))) void setQty(item.productId, { set: Number(v) });
                        }}
                      >
                        {item.counted}
                      </button>
                      <button type="button" className="rounded-md border border-line p-1 text-paper/60" onClick={() => void setQty(item.productId, { delta: 1 })} aria-label="Sumar">
                        <Plus size={12} />
                      </button>
                    </div>
                  ) : (
                    <span className="font-semibold text-paper">{item.counted}</span>
                  )}
                </td>
                <td className={`text-center font-semibold ${item.diff < 0 ? "text-red-300" : item.diff > 0 ? "text-gold" : "text-emerald-300"}`}>
                  {item.diff > 0 ? `+${item.diff}` : item.diff}
                </td>
              </tr>
            ))}
            {!list.length ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-sm text-paper/45">
                  {tab === "contados" ? "Escaneá el primer producto." : "Nada por acá."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {unknown ? (
        <AssignCodeDialog
          code={unknown}
          products={products}
          notify={notify}
          onClose={() => setUnknown(null)}
          onAssigned={(prod) => {
            setUnknown(null);
            onAssigned(prod);
            void setQty(prod.id, { delta: 1 });
          }}
        />
      ) : null}
    </div>
  );
}


/** Descripción y ficha técnica del producto consultado (lo mismo que ve el cliente en la web). */
function ProductInfo({ product }: { product: AdminProduct }) {
  const summary = (product.summary ?? "").trim();
  const description = (product.description ?? "").trim();
  const specs = (product.specs ?? []).filter((spec) => spec.label && spec.value);
  const text = [summary, description && description !== summary ? description : ""].filter(Boolean);
  if (!text.length && !specs.length) return null;
  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      {text.length ? (
        <div className="card p-5">
          <p className="mb-2 text-[0.65rem] uppercase tracking-[0.2em] text-gold">Descripción</p>
          {text.map((block, i) => (
            <p key={i} className="mb-3 whitespace-pre-line text-sm leading-relaxed text-paper/80 last:mb-0">
              {block}
            </p>
          ))}
        </div>
      ) : null}
      {specs.length ? (
        <div className="card p-5">
          <p className="mb-2 text-[0.65rem] uppercase tracking-[0.2em] text-gold">Ficha técnica</p>
          <dl className="divide-y divide-line">
            {specs.map((spec, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2 text-sm">
                <dt className="text-paper/50">{spec.label}</dt>
                <dd className="text-paper">{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
