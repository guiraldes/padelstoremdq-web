import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  ExternalLink,
  LogOut,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  api,
  categories,
  marginOf,
  money,
  percent,
  usd,
  type AdminProduct,
  type ExchangeRate,
} from "./api";
import ProductEditor from "./ProductEditor";
import ReportsPanel from "./ReportsPanel";
import SitePanel from "./SitePanel";
import StockAlertsPanel from "./StockAlertsPanel";
import ImportPanel from "./ImportPanel";
import ThemeSwitch from "./ThemeSwitch";

type Tab = "productos" | "informes" | "interesados" | "sitio";
type StockFilter = "todos" | "con" | "sin";

type Session = "loading" | "out" | "in";

export default function AdminApp() {
  const [session, setSession] = useState<Session>("loading");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<Tab>("productos");
  const [stockFilter, setStockFilter] = useState<StockFilter>("todos");
  const [exchangeRate, setExchangeRate] = useState<ExchangeRate | null>(null);
  const [loginError, setLoginError] = useState("");
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("todas");
  const [brand, setBrand] = useState("todas");
  const [editor, setEditor] = useState<{ open: boolean; product: AdminProduct | null }>({
    open: false,
    product: null,
  });
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);

  const notify = useCallback((text: string, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const data = await api<{ products: AdminProduct[]; exchangeRate: ExchangeRate }>("/admin/products");
      setProducts(data.products);
      setExchangeRate(data.exchangeRate);
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [notify]);

  useEffect(() => {
    api<{ authenticated: boolean }>("/admin/session")
      .then((data) => setSession(data.authenticated ? "in" : "out"))
      .catch(() => setSession("out"));
  }, []);

  useEffect(() => {
    if (session === "in") void loadProducts();
  }, [session, loadProducts]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginError("");
    try {
      await api("/admin/login", { method: "POST", body: JSON.stringify({ username, password }) });
      setPassword("");
      setSession("in");
    } catch (error) {
      setLoginError((error as Error).message);
    }
  };

  const logout = async () => {
    await api("/admin/logout", { method: "POST" }).catch(() => undefined);
    setSession("out");
    setProducts([]);
  };

  const changeStock = async (product: AdminProduct, delta: number) => {
    const stock = Math.max(0, product.stock + delta);
    setProducts((prev) => prev.map((item) => (item.id === product.id ? { ...item, stock } : item)));
    try {
      await api(`/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify({ stock }) });
    } catch (error) {
      notify((error as Error).message, true);
      void loadProducts();
    }
  };

  const toggleActive = async (product: AdminProduct) => {
    try {
      await api(`/admin/products/${product.id}`, {
        method: "PUT",
        body: JSON.stringify({ active: !product.active }),
      });
      void loadProducts();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const remove = async (product: AdminProduct) => {
    if (!window.confirm(`¿Borrar la publicación "${product.name}"?\n\nSe elimina de la tienda junto con sus fotos y no se puede deshacer. Si solo querés sacarla un tiempo, usá "Oculto".`)) return;
    try {
      await api(`/admin/products/${product.id}`, { method: "DELETE" });
      notify("Publicación borrada");
      void loadProducts();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === "todas" || product.category === category;
      const matchesBrand = brand === "todas" || product.brand === brand;
      const matchesStock =
        stockFilter === "todos" || (stockFilter === "con" ? product.stock > 0 : product.stock <= 0);
      const matchesTerm =
        !term ||
        `${product.name} ${product.brand} ${product.slug}`.toLowerCase().includes(term);
      return matchesCategory && matchesBrand && matchesStock && matchesTerm;
    });
  }, [products, query, category, brand, stockFilter]);

  /** Cantidad de productos por categoría y marcas (con cantidad) de la categoría elegida. */
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
    return counts;
  }, [products]);
  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      if (category !== "todas" && product.category !== category) continue;
      counts.set(product.brand, (counts.get(product.brand) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [products, category]);

  const stats = useMemo(() => {
    const withStock = products.filter((product) => product.stock > 0).length;
    const inventory = products.reduce(
      (total, product) => total + (product.priceOnRequest ? 0 : product.price * product.stock),
      0,
    );
    const costUsd = products.reduce((total, product) => total + (product.costUsd ?? 0) * Math.max(0, product.stock), 0);
    const withCost = products.filter((product) => product.costUsd).length;
    return { total: products.length, withStock, inventory, costUsd, withCost };
  }, [products]);

  if (session === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-paper/50">
        Cargando panel…
      </div>
    );
  }

  if (session === "out") {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <ThemeSwitch className="fixed right-4 top-4" />
        <form onSubmit={login} className="card w-full max-w-sm p-8">
          <p className="text-[0.68rem] uppercase tracking-[0.25em] text-gold">Padel Store MDQ</p>
          <h1 className="mt-2 text-3xl font-semibold text-paper">Panel de administración</h1>
          <p className="mt-2 text-sm text-paper/55">
            Acceso exclusivo del administrador.
          </p>
          <div className="mt-6">
            <label htmlFor="username">Usuario</label>
            <input
              id="username"
              type="text"
              autoFocus
              autoCapitalize="none"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="w-full rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-paper outline-none focus:border-gold"
            />
          </div>
          <div className="mt-4">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-paper outline-none focus:border-gold"
            />
          </div>
          {loginError && <p className="mt-3 text-sm text-red-300">{loginError}</p>}
          <button type="submit" className="btn btn-gold mt-5 w-full">
            Ingresar
          </button>
          <a
            href="/"
            className="mt-5 flex items-center justify-center gap-1 text-xs text-paper/45 hover:text-gold"
          >
            Volver a la tienda <ArrowUpRight size={12} />
          </a>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold/40 bg-gold/10 text-gold">
              <Boxes size={18} />
            </span>
            <div>
              <p className="text-[0.62rem] uppercase tracking-[0.28em] text-gold">Padel Store MDQ</p>
              <h1 className="text-lg font-semibold text-paper">Panel de administración</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ThemeSwitch />
            <a href="/pos" className="btn btn-gold">
              <CircleDollarSign size={14} /> Caja
            </a>
            <a href="/" target="_blank" rel="noreferrer" className="btn btn-ghost">
              <ExternalLink size={14} /> Ver tienda
            </a>
            <button type="button" className="btn btn-ghost" onClick={() => void logout()}>
              <LogOut size={14} /> Salir
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5">
          {(
            [
              ["productos", "Productos"],
              ["informes", "Informes"],
              ["interesados", "Interesados"],
              ["sitio", "Sitio"],
            ] as [Tab, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`border-b-2 px-4 py-2.5 text-sm transition-colors ${
                tab === value ? "border-gold text-gold" : "border-transparent text-paper/55 hover:text-paper"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-5 pt-8">
        {tab === "informes" ? <ReportsPanel products={products} /> : null}
        {tab === "interesados" ? <StockAlertsPanel notify={notify} /> : null}
        {tab === "sitio" ? (
          <>
            <SitePanel notify={notify} />
            <ImportPanel notify={notify} onDone={loadProducts} />
          </>
        ) : null}
        {tab === "productos" ? (
        <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
              <Package size={18} />
            </span>
            <div>
              <p className="text-2xl font-semibold text-paper">{stats.total}</p>
              <p className="text-xs uppercase tracking-[0.14em] text-paper/45">Productos</p>
            </div>
          </div>
          <div className="card flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
              <Boxes size={18} />
            </span>
            <div>
              <p className="text-2xl font-semibold text-paper">{stats.withStock}</p>
              <p className="text-xs uppercase tracking-[0.14em] text-paper/45">Con stock</p>
            </div>
          </div>
          <div className="card flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
              <CircleDollarSign size={18} />
            </span>
            <div>
              <p className="text-xl font-semibold text-paper">{money(stats.inventory)}</p>
              <p className="text-xs uppercase tracking-[0.14em] text-paper/45">Valor de stock (venta)</p>
            </div>
          </div>
          <div className="card flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
              <CircleDollarSign size={18} />
            </span>
            <div>
              <p className="text-xl font-semibold text-paper">{stats.costUsd ? usd(stats.costUsd) : "—"}</p>
              <p className="text-xs uppercase tracking-[0.14em] text-paper/45">
                Stock a costo · {stats.withCost} con costo
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-paper/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por nombre, marca o slug…"
              className="w-full rounded-lg border border-line bg-panel-2 py-2.5 pl-9 pr-3 text-sm text-paper outline-none focus:border-gold"
            />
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
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => setEditor({ open: true, product: null })}
          >
            <Plus size={15} /> Nuevo producto
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {[{ slug: "todas", label: "Todas" }, ...categories].map((item) => {
            const count = item.slug === "todas" ? products.length : categoryCounts.get(item.slug) ?? 0;
            if (item.slug !== "todas" && !count) return null;
            const active = category === item.slug;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => {
                  setCategory(item.slug);
                  setBrand("todas");
                }}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "border-gold bg-gold text-[#0b0b0d]"
                    : "border-line bg-panel-2 text-paper/75 hover:border-gold/60 hover:text-paper"
                }`}
              >
                {item.label} <span className={active ? "opacity-70" : "text-paper/40"}>{count}</span>
              </button>
            );
          })}
        </div>

        {brands.length > 1 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[0.68rem] uppercase tracking-[0.18em] text-paper/40">Marca</span>
            {[["todas", 0] as [string, number], ...brands].map(([name, count]) => {
              const active = brand === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setBrand(name)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    active
                      ? "border-gold bg-gold/15 text-gold"
                      : "border-line text-paper/60 hover:border-gold/50 hover:text-paper"
                  }`}
                >
                  {name === "todas" ? "Todas" : name}
                  {name === "todas" ? null : <span className="ml-1 text-paper/35">{count}</span>}
                </button>
              );
            })}
          </div>
        ) : null}

        <p className="mt-4 text-xs text-paper/45">
          Mostrando {filtered.length} de {products.length} productos
        </p>

        <div className="card mt-2 overflow-x-auto">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Costo</th>
                <th>Precio</th>
                <th>Margen</th>
                <th>Stock</th>
                <th>Estado</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="thumb h-12 w-12 shrink-0">
                        {product.images[0] ? (
                          <img
                            src={product.images[0].url}
                            alt=""
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <span className="flex h-full items-center justify-center text-[0.6rem] text-paper/30">
                            Sin foto
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-paper">{product.shortName}</p>
                        <p className="truncate text-xs text-paper/40">{product.brand}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-paper/65">
                    {categories.find((item) => item.slug === product.category)?.label ??
                      product.category}
                  </td>
                  <td className="whitespace-nowrap text-paper/60">
                    {product.costUsd ? usd(product.costUsd) : "—"}
                  </td>
                  <td className="whitespace-nowrap text-paper/80">
                    {product.priceOnRequest ? (
                      "Por consulta"
                    ) : (
                      <>
                        {product.priceUsd ? usd(product.priceUsd) : "—"}
                        {product.promoPct ? (
                          <span className="ml-2 rounded-full bg-[#c8372d] px-2 py-0.5 text-[0.65rem] font-bold text-white">
                            −{product.promoPct}%
                          </span>
                        ) : null}
                        <span className="block text-xs text-paper/40">{money(product.price)}</span>
                      </>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {(() => {
                      const margin = marginOf(product.priceUsd, product.costUsd);
                      if (margin === null || product.priceOnRequest) return <span className="text-paper/30">—</span>;
                      return (
                        <span className={margin < 0.15 ? "text-red-300" : margin < 0.3 ? "text-gold" : "text-emerald-300"}>
                          {percent(margin)}
                        </span>
                      );
                    })()}
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void changeStock(product, -1)}
                        className="rounded-md border border-line p-1 text-paper/60 hover:text-paper"
                        aria-label="Restar stock"
                      >
                        <Minus size={12} />
                      </button>
                      <span
                        className={`w-7 text-center text-sm font-semibold ${
                          product.stock > 0 ? "text-paper" : "text-red-300"
                        }`}
                      >
                        {product.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => void changeStock(product, 1)}
                        className="rounded-md border border-line p-1 text-paper/60 hover:text-paper"
                        aria-label="Sumar stock"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => void toggleActive(product)}
                      className={`pill ${product.active ? "pill-on" : "pill-muted"}`}
                    >
                      {product.active ? "Visible" : "Oculto"}
                    </button>
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        className="btn btn-ghost px-2.5 py-1.5"
                        onClick={() => setEditor({ open: true, product })}
                      >
                        <Pencil size={14} /> Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger px-2.5 py-1.5"
                        onClick={() => void remove(product)}
                      >
                        <Trash2 size={14} /> Borrar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-paper/45">
                    No hay productos que coincidan con el filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-paper/35">
          Los cambios se publican al instante en la tienda. El costo y el margen son privados: solo se
          ven en este panel.
        </p>
        </>
        ) : null}
      </main>

      {editor.open && (
        <ProductEditor
          product={editor.product}
          exchangeRate={exchangeRate?.rate ?? 0}
          onClose={() => setEditor({ open: false, product: null })}
          onSaved={(message) => {
            setEditor({ open: false, product: null });
            notify(message);
            void loadProducts();
          }}
        />
      )}

      {toast && (
        <div className={`toast ${toast.error ? "toast-error" : ""}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}
