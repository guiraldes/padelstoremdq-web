import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  ChevronDown,
  ChevronRight,
  Printer,
  CircleDollarSign,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  Minus,
  Package,
  Pencil,
  Percent,
  Plus,
  Search,
  Tag,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { hasTag, subcategories, type CategorySlug } from "@/data/products";
import { can } from "./perm";
import { findByCode, internalCode, printLabels, useScannerKeys } from "./scanner";
import { api, categories, marginOf, money, percent, usd, type AdminProduct } from "./api";

type Props = {
  products: AdminProduct[];
  setProducts: React.Dispatch<React.SetStateAction<AdminProduct[]>>;
  exchangeRate: number;
  notify: (text: string, error?: boolean) => void;
  reload: () => Promise<void> | void;
  onEdit: (product: AdminProduct | null) => void;
};

type StockFilter = "todos" | "con" | "sin";
type Flag = "sin-codigo" | "sin-costo" | "sin-precio" | "ocultos" | "sin-foto" | "margen-bajo" | "promo";
type Sort = "orden" | "nombre" | "precio-asc" | "precio-desc" | "stock" | "margen" | "nuevos";
type View = "tabla" | "grilla";

type Node = { key: string; label: string; tag?: string };
type Section = { title: string; nodes: Node[] };

const FLAGS: [Flag, string][] = [
  ["sin-costo", "Sin costo cargado"],
  ["sin-precio", "Por consulta / sin precio"],
  ["margen-bajo", "Margen < 15%"],
  ["promo", "En promoción"],
  ["ocultos", "Ocultos"],
  ["sin-foto", "Sin foto"],
  ["sin-codigo", "Sin código de barras"],
];

const PAGE = 60;

/** Secciones del árbol lateral para una categoría, a partir de los submenús de la tienda. */
function sectionsFor(category: string): Section[] {
  const groups = subcategories[category as CategorySlug] ?? [];
  const sections: Section[] = [];
  for (const group of groups) {
    if (group.href || group.brands) continue;
    const nodes: Node[] = [];
    if (group.tag) nodes.push({ key: group.tag, label: group.title, tag: group.tag });
    for (const item of group.items ?? []) nodes.push({ key: item.tag, label: item.label, tag: item.tag });
    if (nodes.length) sections.push({ title: group.title, nodes });
  }
  return sections;
}

function allTagsOf(category: string) {
  return sectionsFor(category).flatMap((section) => section.nodes.map((node) => node.tag!).filter(Boolean));
}

export default function ProductsPanel({ products, setProducts, exchangeRate, notify, reload, onEdit }: Props) {
  const editable = can("productos_editar");
  const showCost = can("costos");
  const edit = (product: AdminProduct | null) => {
    if (editable) onEdit(product);
  };
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("todas");
  const [sub, setSub] = useState<string | null>(null); // tag, "__none" (sin clasificar) o null
  const [brand, setBrand] = useState("todas");
  const [stockFilter, setStockFilter] = useState<StockFilter>("todos");
  const [flags, setFlags] = useState<Set<Flag>>(new Set());
  const [sort, setSort] = useState<Sort>("orden");
  const [view, setView] = useState<View>(() => {
    try {
      return (localStorage.getItem("admin-view") as View) || "tabla";
    } catch {
      return "tabla";
    }
  });
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("admin-view", view);
    } catch {
      /* sin almacenamiento */
    }
  }, [view]);

  // Al cambiar cualquier filtro, volver a la primera página.
  useEffect(() => setLimit(PAGE), [query, category, sub, brand, stockFilter, flags, sort]);

  const pickCategory = (slug: string, subTag: string | null = null) => {
    setCategory(slug);
    setSub(subTag);
    setBrand("todas");
    setSelected(new Set());
    if (slug !== "todas") setOpen((prev) => new Set(prev).add(slug));
  };

  /** Productos que pasan todo menos el filtro de marca (para contar marcas). */
  const base = useMemo(() => {
    const term = query.trim().toLowerCase();
    const words = term.split(/\s+/).filter(Boolean);
    const known = category !== "todas" ? allTagsOf(category) : [];
    return products.filter((product) => {
      if (category !== "todas" && product.category !== category) return false;
      if (sub === "__none" && known.some((tag) => hasTag(product, tag))) return false;
      if (sub && sub !== "__none" && !hasTag(product, sub)) return false;
      if (stockFilter === "con" && product.stock <= 0) return false;
      if (stockFilter === "sin" && product.stock > 0) return false;
      if (flags.has("sin-costo") && product.costUsd) return false;
      if (flags.has("sin-precio") && !(product.priceOnRequest || !product.priceUsd)) return false;
      if (flags.has("ocultos") && product.active) return false;
      if (flags.has("sin-foto") && product.images.length) return false;
      if (flags.has("sin-codigo") && product.barcodes?.length) return false;
      if (flags.has("promo") && !product.promoPct) return false;
      if (flags.has("margen-bajo")) {
        const m = marginOf(product.priceUsd, product.costUsd);
        if (m === null || m >= 0.15) return false;
      }
      if (words.length) {
        const hay = `${product.name} ${product.brand} ${product.slug} ${(product.tags ?? []).join(" ")} ${(product.barcodes ?? []).join(" ")} ${internalCode(product.id)}`.toLowerCase();
        if (!words.every((word) => hay.includes(word))) return false;
      }
      return true;
    });
  }, [products, query, category, sub, stockFilter, flags]);

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of base) counts.set(product.brand, (counts.get(product.brand) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [base]);

  const filtered = useMemo(() => {
    const list = brand === "todas" ? [...base] : base.filter((product) => product.brand === brand);
    const price = (p: AdminProduct) => (p.priceOnRequest ? Infinity : p.priceUsd ?? Infinity);
    switch (sort) {
      case "nombre":
        list.sort((a, b) => a.name.localeCompare(b.name, "es"));
        break;
      case "precio-asc":
        list.sort((a, b) => price(a) - price(b));
        break;
      case "precio-desc":
        list.sort((a, b) => (price(b) === Infinity ? -1 : price(b)) - (price(a) === Infinity ? -1 : price(a)));
        break;
      case "stock":
        list.sort((a, b) => b.stock - a.stock);
        break;
      case "margen":
        list.sort((a, b) => (marginOf(a.priceUsd, a.costUsd) ?? 99) - (marginOf(b.priceUsd, b.costUsd) ?? 99));
        break;
      case "nuevos":
        list.sort((a, b) => b.id - a.id);
        break;
    }
    return list;
  }, [base, brand, sort]);

  /** Conteos para el árbol lateral. */
  const counts = useMemo(() => {
    const byCategory = new Map<string, number>();
    const byNode = new Map<string, number>();
    const none = new Map<string, number>();
    for (const cat of categories) {
      const sections = sectionsFor(cat.slug);
      const tags = sections.flatMap((s) => s.nodes.map((n) => n.tag!));
      for (const product of products) {
        if (product.category !== cat.slug) continue;
        byCategory.set(cat.slug, (byCategory.get(cat.slug) ?? 0) + 1);
        let any = false;
        for (const tag of tags) {
          if (hasTag(product, tag)) {
            byNode.set(`${cat.slug}|${tag}`, (byNode.get(`${cat.slug}|${tag}`) ?? 0) + 1);
            any = true;
          }
        }
        if (!any && tags.length) none.set(cat.slug, (none.get(cat.slug) ?? 0) + 1);
      }
    }
    return { byCategory, byNode, none };
  }, [products]);

  /** Resumen de lo que se está viendo (o de lo seleccionado). */
  const summary = useMemo(() => {
    const scope = selected.size ? filtered.filter((p) => selected.has(p.id)) : filtered;
    let units = 0;
    let costUsd = 0;
    let saleUsd = 0;
    let saleUsdWithCost = 0;
    let withCost = 0;
    let withStock = 0;
    for (const p of scope) {
      const stock = Math.max(0, p.stock);
      if (stock) withStock++;
      units += stock;
      if (!p.priceOnRequest && p.priceUsd) saleUsd += p.priceUsd * stock;
      if (p.costUsd) {
        withCost++;
        costUsd += p.costUsd * stock;
        if (!p.priceOnRequest && p.priceUsd) saleUsdWithCost += p.priceUsd * stock;
      }
    }
    const profitUsd = saleUsdWithCost - costUsd;
    return {
      count: scope.length,
      units,
      withStock,
      withCost,
      costUsd,
      saleUsd,
      profitUsd,
      markup: costUsd ? profitUsd / costUsd : null,
      isSelection: selected.size > 0,
    };
  }, [filtered, selected]);

  // Pistola lectora en el panel: abre el producto escaneado (o lo busca).
  useScannerKeys((code) => {
    const hit = findByCode(products, code);
    if (hit) {
      if (editable) onEdit(hit);
      else setQuery(hit.name);
    }
    else {
      setQuery(code);
      notify(`Código ${code} sin asignar: buscalo y cargalo en el producto`, true);
    }
  });

  const visible = filtered.slice(0, limit);
  const allVisibleSelected = visible.length > 0 && visible.every((p) => selected.has(p.id));

  const toggleSelect = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const changeStock = async (product: AdminProduct, delta: number) => {
    if (!editable) return;
    const stock = Math.max(0, product.stock + delta);
    setProducts((prev) => prev.map((item) => (item.id === product.id ? { ...item, stock } : item)));
    try {
      await api(`/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify({ stock }) });
    } catch (error) {
      notify((error as Error).message, true);
      void reload();
    }
  };

  const toggleActive = async (product: AdminProduct) => {
    if (!editable) return;
    setProducts((prev) => prev.map((item) => (item.id === product.id ? { ...item, active: !item.active } : item)));
    try {
      await api(`/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify({ active: !product.active }) });
    } catch (error) {
      notify((error as Error).message, true);
      void reload();
    }
  };

  const remove = async (product: AdminProduct) => {
    if (!editable) return;
    if (!window.confirm(`¿Borrar "${product.name}"?\n\nSe elimina con sus fotos y no se puede deshacer. Para sacarla un tiempo usá "Oculto".`)) return;
    try {
      await api(`/admin/products/${product.id}`, { method: "DELETE" });
      notify("Publicación borrada");
      void reload();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const bulk = async (action: string, value?: number) => {
    const ids = [...selected];
    if (!ids.length) return;
    if (action === "delete" && !window.confirm(`¿Borrar ${ids.length} publicaciones? No se puede deshacer.`)) return;
    setBusy(true);
    try {
      const result = await api<{ updated: number; skipped: number }>("/admin/products/bulk", {
        method: "POST",
        body: JSON.stringify({ ids, action, value }),
      });
      notify(
        `Listo: ${result.updated} actualizados${result.skipped ? ` · ${result.skipped} sin costo (no se tocaron)` : ""}`,
      );
      if (action === "delete") setSelected(new Set());
      await reload();
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const askNumber = (text: string, fallback = "") => {
    const answer = window.prompt(text, fallback);
    if (answer === null) return null;
    const value = Number(answer.replace(",", ".").replace(/[^\d.-]/g, ""));
    if (!Number.isFinite(value)) {
      notify("Número inválido", true);
      return null;
    }
    return value;
  };

  const categoryLabel = (slug: string) => categories.find((c) => c.slug === slug)?.label ?? slug;
  const currentNodeLabel =
    sub === "__none"
      ? "Sin clasificar"
      : sub
        ? sectionsFor(category).flatMap((s) => s.nodes).find((n) => n.tag === sub)?.label
        : null;

  const marginBadge = (product: AdminProduct) => {
    const margin = marginOf(product.priceUsd, product.costUsd);
    if (margin === null || product.priceOnRequest) return <span className="text-paper/30">—</span>;
    return (
      <span className={margin < 0.15 ? "text-red-300" : margin < 0.3 ? "text-gold" : "text-emerald-300"}>
        {percent(margin)}
      </span>
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      {/* ---------- Árbol de categorías ---------- */}
      <aside className="lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto">
        <div className="card p-2">
          <button
            type="button"
            onClick={() => pickCategory("todas")}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm ${
              category === "todas" ? "bg-gold text-[#0b0b0d]" : "text-paper/80 hover:bg-panel-2"
            }`}
          >
            <span className="font-medium">Todos los productos</span>
            <span className="text-xs opacity-60">{products.length}</span>
          </button>
          {categories.map((cat) => {
            const total = counts.byCategory.get(cat.slug) ?? 0;
            const sections = sectionsFor(cat.slug);
            const expanded = open.has(cat.slug);
            const active = category === cat.slug && !sub;
            return (
              <div key={cat.slug} className="mt-1">
                <div className="flex items-center">
                  <button
                    type="button"
                    aria-label={expanded ? "Contraer" : "Expandir"}
                    onClick={() =>
                      setOpen((prev) => {
                        const next = new Set(prev);
                        if (next.has(cat.slug)) next.delete(cat.slug);
                        else next.add(cat.slug);
                        return next;
                      })
                    }
                    className={`rounded p-1 text-paper/40 hover:text-paper ${sections.length ? "" : "invisible"}`}
                  >
                    {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => pickCategory(cat.slug)}
                    className={`flex flex-1 items-center justify-between rounded-lg px-2 py-2 text-sm ${
                      active ? "bg-gold text-[#0b0b0d]" : category === cat.slug ? "text-gold" : "text-paper/80 hover:bg-panel-2"
                    }`}
                  >
                    <span className="font-medium">{cat.label}</span>
                    <span className="text-xs opacity-60">{total}</span>
                  </button>
                </div>
                {expanded && sections.length ? (
                  <div className="mb-2 ml-6 border-l border-line pl-2">
                    {sections.map((section) => (
                      <div key={section.title} className="mt-1.5">
                        {section.nodes.length > 1 || section.nodes[0]?.label !== section.title ? (
                          <p className="px-2 pb-0.5 pt-1 text-[0.6rem] uppercase tracking-[0.18em] text-paper/35">
                            {section.title.replace(/^(Paletas|Ropa|Zapatillas) por /, "").replace(/^(Ropa|Zapatillas) /, "")}
                          </p>
                        ) : null}
                        {section.nodes.map((node) => {
                          const n = counts.byNode.get(`${cat.slug}|${node.tag}`) ?? 0;
                          const on = category === cat.slug && sub === node.tag;
                          return (
                            <button
                              key={node.key}
                              type="button"
                              onClick={() => pickCategory(cat.slug, node.tag ?? null)}
                              className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-[0.8rem] ${
                                on ? "bg-gold/15 text-gold" : n ? "text-paper/70 hover:bg-panel-2 hover:text-paper" : "text-paper/30 hover:bg-panel-2"
                              }`}
                            >
                              <span className="truncate">{node.label}</span>
                              <span className="ml-2 text-[0.7rem] opacity-60">{n}</span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                    {counts.none.get(cat.slug) ? (
                      <button
                        type="button"
                        onClick={() => pickCategory(cat.slug, "__none")}
                        className={`mt-2 flex w-full items-center justify-between rounded-md px-2 py-1 text-[0.8rem] italic ${
                          category === cat.slug && sub === "__none" ? "bg-gold/15 text-gold" : "text-amber-300/80 hover:bg-panel-2"
                        }`}
                      >
                        <span>Sin clasificar</span>
                        <span className="ml-2 text-[0.7rem] opacity-70">{counts.none.get(cat.slug)}</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="card mt-3 p-3">
          <p className="mb-2 px-1 text-[0.62rem] uppercase tracking-[0.2em] text-paper/40">Revisar</p>
          {FLAGS.filter(([flag]) => showCost || (flag !== "sin-costo" && flag !== "margen-bajo")).map(([flag, label]) => {
            const on = flags.has(flag);
            return (
              <label key={flag} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-[0.8rem] text-paper/75 hover:text-paper">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    setFlags((prev) => {
                      const next = new Set(prev);
                      if (next.has(flag)) next.delete(flag);
                      else next.add(flag);
                      return next;
                    })
                  }
                  className="h-3.5 w-3.5 accent-[var(--color-gold,#d4af37)]"
                />
                {label}
              </label>
            );
          })}
        </div>
      </aside>

      {/* ---------- Contenido ---------- */}
      <section className="min-w-0">
        {/* Resumen de inventario */}
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            {
              icon: <Package size={16} />,
              value: `${summary.count}`,
              label: `${summary.isSelection ? "Seleccionados" : "Productos"} · ${summary.withStock} con stock`,
              tone: "gold",
            },
            {
              icon: <Boxes size={16} />,
              value: summary.costUsd ? usd(summary.costUsd) : "—",
              label: `Inventario a costo · ${summary.units} u.`,
              sub: summary.costUsd && exchangeRate ? money(summary.costUsd * exchangeRate) : `${summary.withCost} con costo`,
              tone: "emerald",
            },
            {
              icon: <CircleDollarSign size={16} />,
              value: summary.saleUsd ? usd(summary.saleUsd) : "—",
              label: "Inventario a precio de venta",
              sub: summary.saleUsd && exchangeRate ? money(summary.saleUsd * exchangeRate) : undefined,
              tone: "gold",
            },
            {
              icon: <TrendingUp size={16} />,
              value: summary.costUsd ? usd(summary.profitUsd) : "—",
              label: "Ganancia potencial",
              sub: summary.markup !== null ? `${percent(summary.markup)} sobre el costo` : "Cargá costos para verla",
              tone: "emerald",
            },
          ]
            .filter((card) => showCost || (!card.label.includes("costo") && card.label !== "Ganancia potencial"))
            .map((card) => (
            <div key={card.label} className="card flex items-start gap-3 p-4">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  card.tone === "gold" ? "bg-gold/10 text-gold" : "bg-emerald-400/10 text-emerald-300"
                }`}
              >
                {card.icon}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-paper">{card.value}</p>
                <p className="text-[0.68rem] uppercase tracking-[0.12em] text-paper/45">{card.label}</p>
                {card.sub ? <p className="mt-0.5 text-xs text-paper/45">{card.sub}</p> : null}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[0.7rem] text-paper/35" hidden={!showCost}>
          Los totales son de lo que estás viendo{summary.isSelection ? " (selección)" : ""}: costo × stock y precio × stock.
          La ganancia solo cuenta productos con costo cargado.
        </p>

        {/* Barra de búsqueda */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-paper/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar nombre, marca, etiqueta…"
              className="w-full rounded-lg border border-line bg-panel-2 py-2.5 pl-9 pr-8 text-sm text-paper outline-none focus:border-gold"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-paper/40 hover:text-paper">
                <X size={14} />
              </button>
            ) : null}
          </div>
          <select
            value={stockFilter}
            onChange={(event) => setStockFilter(event.target.value as StockFilter)}
            className="w-auto rounded-lg border border-line bg-panel-2 px-3 py-2.5 text-sm text-paper outline-none focus:border-gold"
          >
            <option value="todos">Con y sin stock</option>
            <option value="con">Solo con stock</option>
            <option value="sin">Solo sin stock</option>
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            className="w-auto rounded-lg border border-line bg-panel-2 px-3 py-2.5 text-sm text-paper outline-none focus:border-gold"
          >
            <option value="orden">Orden de la tienda</option>
            <option value="nuevos">Últimos cargados</option>
            <option value="nombre">Nombre A-Z</option>
            <option value="precio-asc">Precio menor</option>
            <option value="precio-desc">Precio mayor</option>
            <option value="stock">Más stock</option>
            {showCost ? <option value="margen">Menor margen</option> : null}
          </select>
          <div className="flex rounded-lg border border-line bg-panel-2 p-0.5">
            {(
              [
                ["tabla", <List key="l" size={15} />],
                ["grilla", <LayoutGrid key="g" size={15} />],
              ] as [View, React.ReactNode][]
            ).map(([value, icon]) => (
              <button
                key={value}
                type="button"
                aria-label={value === "tabla" ? "Vista lista" : "Vista grilla"}
                onClick={() => setView(value)}
                className={`rounded-md px-2.5 py-2 ${view === value ? "bg-gold text-[#0b0b0d]" : "text-paper/55 hover:text-paper"}`}
              >
                {icon}
              </button>
            ))}
          </div>
{editable ? (
          <button type="button" className="btn btn-gold" onClick={() => edit(null)}>
            <Plus size={15} /> Nuevo
          </button>
) : null}
        </div>

        {/* Ruta + marcas */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-paper/45">
            {category === "todas" ? "Todos" : categoryLabel(category)}
            {currentNodeLabel ? <> › <span className="text-gold">{currentNodeLabel}</span></> : null}
          </span>
          <span className="text-paper/30">·</span>
          <span className="text-xs text-paper/45">
            {filtered.length} resultado{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
        {brands.length > 1 ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {[["todas", base.length] as [string, number], ...brands].map(([name, count]) => {
              const active = brand === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setBrand(name)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    active ? "border-gold bg-gold/15 text-gold" : "border-line text-paper/60 hover:border-gold/50 hover:text-paper"
                  }`}
                >
                  {name === "todas" ? "Todas las marcas" : name}
                  <span className="ml-1 text-paper/35">{count}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Barra de acciones masivas */}
        {selected.size ? (
          <div className="sticky top-28 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-gold/50 bg-bg/95 p-3 shadow-lg backdrop-blur">
            <span className="mr-1 text-sm font-semibold text-gold">{selected.size} seleccionados</span>
            <button type="button" disabled={busy} className="btn btn-ghost px-2.5 py-1.5 text-xs" onClick={() => void bulk("show")}>
              <Eye size={13} /> Mostrar
            </button>
            <button type="button" disabled={busy} className="btn btn-ghost px-2.5 py-1.5 text-xs" onClick={() => void bulk("hide")}>
              <EyeOff size={13} /> Ocultar
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn btn-ghost px-2.5 py-1.5 text-xs"
              onClick={() => {
                const v = askNumber("% sobre el costo para recalcular el precio (ej. 40 → costo 100 = venta 140).\nSolo cambia los que tienen costo cargado.", "40");
                if (v !== null) void bulk("markup", v);
              }}
            >
              <Percent size={13} /> % sobre costo
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn btn-ghost px-2.5 py-1.5 text-xs"
              onClick={() => {
                const v = askNumber("Descuento de promoción (%). 0 para quitarla.", "10");
                if (v !== null) void bulk("promo", v);
              }}
            >
              <Tag size={13} /> Promo
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn btn-ghost px-2.5 py-1.5 text-xs"
              onClick={() => {
                const v = askNumber("Stock para todos los seleccionados", "0");
                if (v !== null) void bulk("stock", v);
              }}
            >
              <Boxes size={13} /> Stock
            </button>
            <button
              type="button"
              className="btn btn-ghost px-2.5 py-1.5 text-xs"
              onClick={() => {
                const copies = askNumber("¿Cuántas etiquetas por producto?", "1");
                if (copies !== null && copies > 0) printLabels(products.filter((p) => selected.has(p.id)), Math.min(50, Math.round(copies)));
              }}
            >
              <Printer size={13} /> Etiquetas
            </button>
            <button type="button" disabled={busy} className="btn btn-danger px-2.5 py-1.5 text-xs" onClick={() => void bulk("delete")}>
              <Trash2 size={13} /> Borrar
            </button>
            <button type="button" className="ml-auto text-xs text-paper/50 hover:text-paper" onClick={() => setSelected(new Set())}>
              Quitar selección
            </button>
          </div>
        ) : null}

        {/* Listado */}
        {view === "tabla" ? (
          <div className="card mt-3 overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th className="w-8">
{editable ? (
                    <input
                      type="checkbox"
                      aria-label="Seleccionar visibles"
                      checked={allVisibleSelected}
                      onChange={() =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (allVisibleSelected) visible.forEach((p) => next.delete(p.id));
                          else visible.forEach((p) => next.add(p.id));
                          return next;
                        })
                      }
                    />
) : null}
                  </th>
                  <th>Producto</th>
                  {showCost ? <th>Costo</th> : null}
                  <th>Precio</th>
                  {showCost ? <th>% s/costo</th> : null}
                  <th>Stock</th>
                  {showCost ? <th>Inv. a costo</th> : null}
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((product) => (
                  <tr key={product.id} className={selected.has(product.id) ? "bg-gold/5" : undefined}>
                    <td>
                      {editable ? <input type="checkbox" checked={selected.has(product.id)} onChange={() => toggleSelect(product.id)} aria-label="Seleccionar" /> : null}
                    </td>
                    <td>
                      <button type="button" onClick={() => edit(product)} className="flex items-center gap-3 text-left">
                        <div className="thumb h-12 w-12 shrink-0">
                          {product.images[0] ? (
                            <img src={product.images[0].url} alt="" loading="lazy" className="h-full w-full object-contain" />
                          ) : (
                            <span className="flex h-full items-center justify-center text-[0.6rem] text-paper/30">Sin foto</span>
                          )}
                        </div>
                        <div className="min-w-0 max-w-[280px]">
                          <p className="truncate font-medium text-paper hover:text-gold">{product.shortName}</p>
                          <p className="truncate text-xs text-paper/40">
                            {product.brand} · {categoryLabel(product.category)}
                          </p>
                        </div>
                      </button>
                    </td>
                    {showCost ? <td className="whitespace-nowrap text-paper/60">{product.costUsd ? usd(product.costUsd) : "—"}</td> : null}
                    <td className="whitespace-nowrap text-paper/80">
                      {product.priceOnRequest || !product.priceUsd ? (
                        <span className="text-paper/40">Por consulta</span>
                      ) : (
                        <>
                          {usd(product.priceUsd)}
                          {product.promoPct ? (
                            <span className="ml-2 rounded-full bg-[#c8372d] px-2 py-0.5 text-[0.65rem] font-bold text-white">−{product.promoPct}%</span>
                          ) : null}
                          <span className="block text-xs text-paper/40">{money(product.price)}</span>
                        </>
                      )}
                    </td>
                    {showCost ? <td className="whitespace-nowrap">{marginBadge(product)}</td> : null}
                    <td>
                      <div className="flex items-center gap-1.5">
                        {editable ? (<button type="button" onClick={() => void changeStock(product, -1)} className="rounded-md border border-line p-1 text-paper/60 hover:text-paper" aria-label="Restar stock">
                          <Minus size={12} />
                        </button>) : null}
                        <span className={`w-7 text-center text-sm font-semibold ${product.stock > 0 ? "text-paper" : "text-red-300"}`}>{product.stock}</span>
                        {editable ? (<button type="button" onClick={() => void changeStock(product, 1)} className="rounded-md border border-line p-1 text-paper/60 hover:text-paper" aria-label="Sumar stock">
                          <Plus size={12} />
                        </button>) : null}
                      </div>
                    </td>
{showCost ? (
                    <td className="whitespace-nowrap text-xs text-paper/55">
                      {product.costUsd && product.stock > 0 ? usd(product.costUsd * product.stock) : "—"}
                    </td>
) : null}
                    <td>
                      <button type="button" disabled={!editable} onClick={() => void toggleActive(product)} className={`pill ${product.active ? "pill-on" : "pill-muted"}`}>
                        {product.active ? "Visible" : "Oculto"}
                      </button>
                    </td>
                    <td>
{editable ? (
                      <div className="flex justify-end gap-1.5">
                        <button type="button" className="btn btn-ghost px-2.5 py-1.5" onClick={() => edit(product)} aria-label="Editar">
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="btn btn-danger px-2.5 py-1.5" onClick={() => void remove(product)} aria-label="Borrar">
                          <Trash2 size={14} />
                        </button>
                      </div>
) : null}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={showCost ? 9 : 6} className="py-10 text-center text-sm text-paper/45">
                      No hay productos que coincidan con el filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((product) => (
              <div
                key={product.id}
                className={`card group relative flex flex-col overflow-hidden p-3 ${selected.has(product.id) ? "ring-2 ring-gold" : ""} ${product.active ? "" : "opacity-60"}`}
              >
{editable ? (
                <input
                  type="checkbox"
                  checked={selected.has(product.id)}
                  onChange={() => toggleSelect(product.id)}
                  aria-label="Seleccionar"
                  className="absolute left-3 top-3 z-10 h-4 w-4"
                />
) : null}
                {product.promoPct ? (
                  <span className="absolute right-3 top-3 z-10 rounded-full bg-[#c8372d] px-2 py-0.5 text-[0.65rem] font-bold text-white">−{product.promoPct}%</span>
                ) : null}
                <button type="button" onClick={() => edit(product)} className="thumb aspect-square w-full">
                  {product.images[0] ? (
                    <img src={product.images[0].url} alt="" loading="lazy" className="h-full w-full object-contain transition-transform group-hover:scale-105" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-xs text-paper/30">Sin foto</span>
                  )}
                </button>
                <p className="mt-2 text-[0.65rem] uppercase tracking-[0.14em] text-paper/40">{product.brand}</p>
                <button type="button" onClick={() => edit(product)} className="line-clamp-2 text-left text-sm font-medium leading-snug text-paper hover:text-gold">
                  {product.shortName}
                </button>
                <div className="mt-auto pt-2">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-paper">
                        {product.priceOnRequest || !product.priceUsd ? <span className="text-paper/40">Por consulta</span> : money(product.price)}
                      </p>
                      {showCost ? (
                        <p className="text-[0.7rem] text-paper/45">
                          Costo {product.costUsd ? usd(product.costUsd) : "—"} · {marginBadge(product)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {editable ? (<button type="button" onClick={() => void changeStock(product, -1)} className="rounded-md border border-line p-1 text-paper/60 hover:text-paper" aria-label="Restar stock">
                        <Minus size={11} />
                      </button>) : null}
                      <span className={`w-7 text-center text-sm font-semibold ${product.stock > 0 ? "text-paper" : "text-red-300"}`}>{product.stock}</span>
                      {editable ? (<button type="button" onClick={() => void changeStock(product, 1)} className="rounded-md border border-line p-1 text-paper/60 hover:text-paper" aria-label="Sumar stock">
                        <Plus size={11} />
                      </button>) : null}
                    </div>
{editable ? (
                    <div className="flex gap-1">
                      <button type="button" onClick={() => void toggleActive(product)} className="rounded-md border border-line p-1.5 text-paper/60 hover:text-paper" aria-label={product.active ? "Ocultar" : "Mostrar"}>
                        {product.active ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button type="button" onClick={() => edit(product)} className="rounded-md border border-line p-1.5 text-paper/60 hover:text-gold" aria-label="Editar">
                        <Pencil size={13} />
                      </button>
                    </div>
) : null}
                  </div>
                </div>
              </div>
            ))}
            {filtered.length === 0 ? <p className="col-span-full py-10 text-center text-sm text-paper/45">No hay productos que coincidan con el filtro.</p> : null}
          </div>
        )}

        {filtered.length > limit ? (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => setLimit((n) => n + PAGE * 2)}>
              Ver más ({filtered.length - limit} restantes)
            </button>
            <button type="button" className="text-xs text-paper/45 hover:text-paper" onClick={() => setLimit(filtered.length)}>
              Ver todos
            </button>
          </div>
        ) : null}
        <p className="mt-4 text-xs text-paper/35">
          Los cambios se publican al instante. El costo y el margen son privados: solo se ven en este panel.
        </p>
      </section>
    </div>
  );
}
