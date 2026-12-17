import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Boxes, CircleDollarSign, ExternalLink, LogOut } from "lucide-react";
import { api, type AdminProduct, type ExchangeRate } from "./api";
import ProductEditor from "./ProductEditor";
import ProductsPanel from "./ProductsPanel";
import UsersPanel from "./UsersPanel";
import { can, setCurrentUser, type Permission, type SessionUser } from "./perm";
import ReportsPanel from "./ReportsPanel";
import SitePanel from "./SitePanel";
import SeasonPanel from "./SeasonPanel";
import SeasonVideosPanel from "./SeasonVideosPanel";
import LaunchPanel from "./LaunchPanel";
import StockAlertsPanel from "./StockAlertsPanel";
import CustomersPanel from "./CustomersPanel";
import WebOrdersPanel from "./WebOrdersPanel";
import ImportPanel from "./ImportPanel";
import ThemeSwitch from "./ThemeSwitch";

type Tab = "productos" | "pedidos" | "clientes" | "informes" | "interesados" | "sitio" | "usuarios";

type Session = "loading" | "out" | "in";

export default function AdminApp() {
  const [session, setSession] = useState<Session>("loading");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<Tab>("productos");
  const [exchangeRate, setExchangeRate] = useState<ExchangeRate | null>(null);
  const [loginError, setLoginError] = useState("");
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [editor, setEditor] = useState<{ open: boolean; product: AdminProduct | null }>({
    open: false,
    product: null,
  });
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);

  const notify = useCallback((text: string, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const [user, setUser] = useState<SessionUser | null>(null);

  const loadSession = useCallback(() => {
    api<{ authenticated: boolean; user: SessionUser | null }>("/admin/session")
      .then((data) => {
        if (data.user?.permissions.includes("visitante")) {
          setLoginError("Tu usuario es de visitante: solo puede ver la tienda, no el panel.");
          setSession("out");
          return;
        }
        setCurrentUser(data.user);
        setUser(data.user);
        setSession(data.authenticated ? "in" : "out");
      })
      .catch(() => setSession("out"));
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
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (session === "in") void loadProducts();
  }, [session, loadProducts]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginError("");
    try {
      await api("/admin/login", { method: "POST", body: JSON.stringify({ username, password }) });
      setPassword("");
      loadSession();
    } catch (error) {
      setLoginError((error as Error).message);
    }
  };

  const logout = async () => {
    await api("/admin/logout", { method: "POST" }).catch(() => undefined);
    setSession("out");
    setCurrentUser(null);
    setUser(null);
    setProducts([]);
  };

  const allTabs: [Tab, string, Permission | null][] = [
    ["productos", "Productos", null],
    ["pedidos", "Pedidos web", "clientes"],
    ["clientes", "Clientes", "clientes"],
    ["informes", "Informes", "ventas"],
    ["interesados", "Interesados", "interesados"],
    ["sitio", "Sitio", "sitio"],
    ["usuarios", "Usuarios", "usuarios"],
  ];
  const visibleTabs = allTabs
    .filter(([, , perm]) => !perm || user?.permissions.includes(perm))
    .map(([value, label]) => [value, label] as [Tab, string]);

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
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-4">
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
            {user ? (
              <span className="hidden text-xs text-paper/50 sm:inline">
                {user.name}
                {user.owner ? " · dueño" : ""}
              </span>
            ) : null}
            <button type="button" className="btn btn-ghost" onClick={() => void logout()}>
              <LogOut size={14} /> Salir
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1500px] gap-1 overflow-x-auto px-5">
          {visibleTabs.map(([value, label]) => (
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

      <main className="mx-auto max-w-[1500px] px-5 pt-8">
        {tab === "usuarios" && can("usuarios") ? <UsersPanel notify={notify} /> : null}
        {tab === "informes" && can("ventas") ? <ReportsPanel products={products} /> : null}
        {tab === "interesados" && can("interesados") ? <StockAlertsPanel notify={notify} /> : null}
        {tab === "pedidos" && can("clientes") ? <WebOrdersPanel notify={notify} /> : null}
        {tab === "clientes" && can("clientes") ? <CustomersPanel notify={notify} /> : null}
        {tab === "sitio" && can("sitio") ? (
          <>
            <LaunchPanel notify={notify} />
            <SeasonPanel notify={notify} />
            <SeasonVideosPanel notify={notify} />
            <SitePanel notify={notify} />
            {can("productos_editar") ? <ImportPanel notify={notify} onDone={loadProducts} /> : null}
          </>
        ) : null}
        {tab === "productos" ? (
          <ProductsPanel
            products={products}
            setProducts={setProducts}
            exchangeRate={exchangeRate?.rate ?? 0}
            notify={notify}
            reload={loadProducts}
            onEdit={(product) => setEditor({ open: true, product })}
          />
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
