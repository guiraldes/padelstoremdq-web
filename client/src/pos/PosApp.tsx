import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Ban,
  Check,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { api, categories, money, usd, type AdminProduct, type ExchangeRate } from "../admin/api";
import ThemeSwitch from "../admin/ThemeSwitch";
import { beep, CameraScanner, findByCode, looksLikeCode, useScannerKeys } from "../admin/scanner";
import { AssignCodeDialog, CountView, PriceCheckView } from "./ScanViews";
import { setCurrentUser, type Permission, type SessionUser } from "../admin/perm";

type Session = "loading" | "out" | "in";
type View = "vender" | "precio" | "conteo" | "ventas";
type Method = "efectivo" | "transferencia" | "debito" | "credito" | "mercadopago" | "dolares";

const METHODS: { value: Method; label: string; discount: number }[] = [
  { value: "efectivo", label: "Efectivo", discount: 20 },
  { value: "transferencia", label: "Transferencia", discount: 20 },
  { value: "debito", label: "Débito", discount: 0 },
  { value: "credito", label: "Crédito", discount: 0 },
  { value: "mercadopago", label: "Mercado Pago", discount: 0 },
  { value: "dolares", label: "Dólares", discount: 0 },
];
const methodLabel = (value: string) => METHODS.find((m) => m.value === value)?.label ?? value;

type Line = {
  key: string;
  product: AdminProduct;
  qty: number;
  unitPrice: number;
  size: string;
};

type SaleItem = { id: number; productId: number; name: string; brand: string | null; size: string | null; qty: number; unitPrice: number };
type Sale = {
  id: number;
  paymentMethod: string;
  subtotal: number;
  discountPct: number;
  total: number;
  totalUsd: string | null;
  itemsCount: number;
  customerName: string | null;
  customerPhone: string | null;
  note: string | null;
  status: string;
  createdAt: string;
  items: SaleItem[];
};
type SalesResponse = {
  summary: { count: number; total: number; units: number; byMethod: Record<string, { count: number; total: number }> };
  sales: Sale[];
};

/** Precio de venta en pesos con la promo del producto aplicada. */
const shelfPrice = (product: AdminProduct) =>
  Math.round(product.price * (1 - Math.min(90, product.promoPct ?? 0) / 100));

const todayAr = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

const timeAr = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export default function PosApp() {
  const [session, setSession] = useState<Session>("loading");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [view, setView] = useState<View>("vender");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [rate, setRate] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("todas");
  const [lines, setLines] = useState<Line[]>([]);
  const [method, setMethod] = useState<Method>("efectivo");
  const [discount, setDiscount] = useState("20");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [done, setDone] = useState<{ saleId: number; total: number; lines: Line[]; method: Method; phone: string } | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);

  const notify = useCallback((text: string, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const data = await api<{ products: AdminProduct[]; exchangeRate: ExchangeRate }>("/admin/products");
      setProducts(data.products);
      setRate(data.exchangeRate?.rate ?? 0);
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [notify]);

  const loadSession = useCallback(() => {
    api<{ authenticated: boolean; user: SessionUser | null }>("/admin/session")
      .then((data) => {
        if (data.user?.permissions.includes("visitante")) {
          setLoginError("Tu usuario es de visitante: solo puede ver la tienda, no el caja.");
          setSession("out");
          return;
        }
        setCurrentUser(data.user);
        setUser(data.user);
        if (data.user && !data.user.permissions.includes("caja")) {
          setView(data.user.permissions.includes("conteo") ? "conteo" : "precio");
        }
        setSession(data.authenticated ? "in" : "out");
      })
      .catch(() => setSession("out"));
  }, []);

  useEffect(() => {
    loadSession();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/pos-sw.js", { scope: "/pos" }).catch(() => undefined);
    }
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
      loadSession();
    } catch (error) {
      setLoginError((error as Error).message);
    }
  };

  const results = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return products
      .filter((p) => !p.priceOnRequest || p.stock > 0)
      .filter((p) => category === "todas" || p.category === category)
      .filter((p) => {
        const hay = `${p.name} ${p.brand} ${p.shortName} ${(p.barcodes ?? []).join(" ")}`.toLowerCase();
        return terms.every((term) => hay.includes(term));
      })
      .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.name.localeCompare(b.name, "es"))
      .slice(0, 80);
  }, [products, query, category]);

  const addProduct = (product: AdminProduct) => {
    setLines((prev) => {
      const existing = prev.find((line) => line.product.id === product.id && !line.size);
      if (existing && !product.sizes?.length) {
        return prev.map((line) => (line === existing ? { ...line, qty: line.qty + 1 } : line));
      }
      return [
        ...prev,
        {
          key: `${product.id}-${Date.now()}`,
          product,
          qty: 1,
          unitPrice: shelfPrice(product),
          size: "",
        },
      ];
    });
    notify(`Agregado: ${product.shortName || product.name}`);
  };

  /** Lectura de código en Vender: suma el producto o pide asignarlo. */
  const scanToSale = (code: string) => {
    const hit = findByCode(products, code);
    if (hit) {
      if (hit.priceOnRequest && !hit.price) {
        beep(false);
        notify(`${hit.shortName || hit.name} no tiene precio cargado`, true);
        return true;
      }
      beep();
      addProduct(hit);
      return true;
    }
    if (looksLikeCode(code)) {
      beep(false);
      setUnknownCode(code);
      return true;
    }
    return false;
  };

  const replaceProduct = (product: AdminProduct) =>
    setProducts((prev) => prev.map((p) => (p.id === product.id ? product : p)));

  useScannerKeys((code) => void scanToSale(code), session === "in" && view === "vender" && !unknownCode);

  const updateLine = (key: string, patch: Partial<Line>) =>
    setLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  const removeLine = (key: string) => setLines((prev) => prev.filter((line) => line.key !== key));

  const chooseMethod = (value: Method) => {
    setMethod(value);
    setDiscount(String(METHODS.find((m) => m.value === value)?.discount ?? 0));
  };

  const subtotal = lines.reduce((total, line) => total + line.unitPrice * line.qty, 0);
  const discountPct = Math.min(90, Math.max(0, Math.round(Number(discount) || 0)));
  const total = Math.round(subtotal * (1 - discountPct / 100));
  const units = lines.reduce((t, line) => t + line.qty, 0);

  const resetSale = () => {
    setLines([]);
    setCustomerName("");
    setCustomerPhone("");
    setNote("");
    chooseMethod("efectivo");
    setTicketOpen(false);
  };

  const charge = async (allowNoStock = false) => {
    if (!lines.length) return;
    const missingSize = lines.find((line) => line.product.sizes?.length && !line.size);
    if (missingSize) {
      notify(`Elegí el talle de ${missingSize.product.shortName || missingSize.product.name}`, true);
      return;
    }
    setBusy(true);
    try {
      const data = await fetch("/api/pos/sales", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: method,
          discountPct,
          customerName,
          customerPhone,
          note,
          allowNoStock,
          items: lines.map((line) => ({
            productId: line.product.id,
            qty: line.qty,
            unitPrice: line.unitPrice,
            size: line.size || null,
          })),
        }),
      });
      const json = await data.json().catch(() => ({}));
      if (data.status === 409 && json.noStock) {
        if (window.confirm(`${json.error}.\n\n¿Registrar la venta igual? El stock queda en 0.`)) {
          setBusy(false);
          await charge(true);
        }
        return;
      }
      if (!data.ok) throw new Error(json.error ?? "No se pudo registrar la venta");
      setDone({ saleId: json.saleId, total: json.total, lines, method, phone: customerPhone });
      resetSale();
      void loadProducts();
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  if (session === "loading") {
    return <div className="flex min-h-screen items-center justify-center text-sm text-paper/50">Cargando caja…</div>;
  }

  if (session === "out") {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <ThemeSwitch className="fixed right-4 top-4" />
        <form onSubmit={login} className="card w-full max-w-sm p-8">
          <p className="text-[0.68rem] uppercase tracking-[0.25em] text-gold">Padel Store MDQ</p>
          <h1 className="mt-2 text-3xl font-semibold text-paper">Caja</h1>
          <p className="mt-2 text-sm text-paper/55">Ingresá con el mismo usuario del panel.</p>
          <div className="mt-6">
            <label htmlFor="pos-user">Usuario</label>
            <input
              id="pos-user"
              autoFocus
              autoCapitalize="none"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="mt-4">
            <label htmlFor="pos-pass">Contraseña</label>
            <input
              id="pos-pass"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {loginError && <p className="mt-3 text-sm text-red-300">{loginError}</p>}
          <button type="submit" className="btn btn-gold mt-5 w-full">
            Ingresar
          </button>
        </form>
      </div>
    );
  }

  const ticket = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-paper">
          <Receipt size={18} className="text-gold" /> Venta actual
        </h2>
        <div className="flex items-center gap-2">
          {lines.length ? (
            <button type="button" className="btn btn-ghost px-2.5 py-1.5 text-xs" onClick={resetSale}>
              Vaciar
            </button>
          ) : null}
          <span className="lg:hidden">
            <button
              type="button"
              className="btn btn-ghost px-2 py-1.5"
              onClick={() => setTicketOpen(false)}
              aria-label="Cerrar"
            >
              <X size={16} />
            </button>
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-3">
        {!lines.length ? (
          <p className="py-10 text-center text-sm text-paper/45">Tocá un producto para sumarlo a la venta.</p>
        ) : (
          <ul className="space-y-3">
            {lines.map((line) => (
              <li key={line.key} className="rounded-xl border border-line p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-paper">{line.product.shortName || line.product.name}</p>
                    <p className="text-xs text-paper/45">
                      {line.product.brand} · stock {line.product.stock}
                      {line.product.promoPct ? ` · promo −${line.product.promoPct}%` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.key)}
                    className="text-paper/40 hover:text-red-300"
                    aria-label="Quitar"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="rounded-md border border-line p-1.5 text-paper/70"
                      onClick={() => updateLine(line.key, { qty: Math.max(1, line.qty - 1) })}
                      aria-label="Restar"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="w-7 text-center text-sm font-semibold text-paper">{line.qty}</span>
                    <button
                      type="button"
                      className="rounded-md border border-line p-1.5 text-paper/70"
                      onClick={() => updateLine(line.key, { qty: line.qty + 1 })}
                      aria-label="Sumar"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  {line.product.sizes?.length ? (
                    <select
                      value={line.size}
                      onChange={(e) => updateLine(line.key, { size: e.target.value })}
                      className={`py-1.5 text-xs ${line.size ? "" : "border-gold"}`}
                    >
                      <option value="">Talle…</option>
                      {line.product.sizes.map((size) => (
                        <option key={String(size)} value={String(size)}>
                          {size}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <div className="ml-auto flex items-center gap-1">
                    <span className="text-xs text-paper/45">$</span>
                    <input
                      inputMode="numeric"
                      value={String(line.unitPrice)}
                      onChange={(e) =>
                        updateLine(line.key, { unitPrice: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })
                      }
                      className="w-28 py-1.5 text-right text-sm"
                      aria-label="Precio unitario"
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-line px-5 py-4">
        <label>Medio de pago</label>
        <div className="grid grid-cols-3 gap-1.5">
          {METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => chooseMethod(m.value)}
              className={`rounded-lg border px-2 py-2 text-xs font-medium ${
                method === m.value ? "border-gold bg-gold/15 text-gold" : "border-line text-paper/65"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="pos-discount">Descuento %</label>
            <input
              id="pos-discount"
              inputMode="numeric"
              value={discount}
              onChange={(e) => setDiscount(e.target.value.replace(/[^\d]/g, "").slice(0, 2))}
            />
          </div>
          <div>
            <label htmlFor="pos-phone">Tel. cliente</label>
            <input
              id="pos-phone"
              inputMode="tel"
              placeholder="opcional"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </div>
          <div className="col-span-2">
            <label htmlFor="pos-name">Cliente / nota</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                id="pos-name"
                placeholder="Nombre (opcional)"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <input placeholder="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between text-paper/55">
            <span>
              Subtotal · {units} {units === 1 ? "unidad" : "unidades"}
            </span>
            <span>{money(subtotal)}</span>
          </div>
          {discountPct ? (
            <div className="flex justify-between text-gold">
              <span>Descuento {discountPct}%</span>
              <span>−{money(subtotal - total)}</span>
            </div>
          ) : null}
          <div className="flex items-end justify-between pt-1">
            <span className="text-lg font-semibold text-paper">Total</span>
            <span className="text-right">
              <span className="block text-2xl font-semibold text-gold">{money(total)}</span>
              {rate > 0 ? (
                <span className={`block text-xs ${method === "dolares" ? "font-semibold text-paper" : "text-paper/45"}`}>
                  {usd(total / rate)} · dólar oficial $ {Math.round(rate)}
                </span>
              ) : null}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={!lines.length || busy}
          onClick={() => void charge()}
          className="btn btn-gold mt-4 w-full py-3 text-base disabled:opacity-50"
        >
          <Check size={18} /> {busy ? "Registrando…" : `Cobrar ${money(total)}`}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="/pos-icon-192.png" alt="" className="h-9 w-9 rounded-lg" />
            <div>
              <p className="text-[0.6rem] uppercase tracking-[0.26em] text-gold">Padel Store MDQ</p>
              <h1 className="text-base font-semibold text-paper">Caja</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-line p-0.5">
              {(
                [
                  ["vender", "Vender", "caja"],
                  ["precio", "Precio", null],
                  ["conteo", "Conteo", "conteo"],
                  ["ventas", "Ventas", "ventas"],
                ] as [View, string, Permission | null][]
              )
                .filter(([, , perm]) => !perm || user?.permissions.includes(perm))
                .map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setView(value)}
                  className={`rounded-md px-3 py-1.5 text-sm ${view === value ? "bg-gold text-[#0b0b0d]" : "text-paper/60"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <ThemeSwitch />
            <a href="/admin" className="btn btn-ghost">
              <ArrowLeft size={14} /> Panel
            </a>
          </div>
        </div>
      </header>

      {view === "precio" ? (
        <PriceCheckView
          products={products}
          rate={rate}
          notify={notify}
          onAssigned={replaceProduct}
          onSell={(product) => {
            if (!user?.permissions.includes("caja")) {
              notify("Tu usuario no tiene permiso para vender", true);
              return;
            }
            addProduct(product);
            setView("vender");
          }}
        />
      ) : view === "conteo" ? (
        <CountView products={products} notify={notify} onAssigned={replaceProduct} onStockChanged={() => void loadProducts()} />
      ) : view === "ventas" ? (
        <SalesView notify={notify} onChanged={() => void loadProducts()} />
      ) : (
        <div className="flex flex-1">
          <main className="min-w-0 flex-1 px-4 pb-28 pt-4 lg:pb-6">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-paper/35" />
                <input
                  ref={searchRef}
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || !query.trim()) return;
                    e.preventDefault();
                    if (scanToSale(query.trim())) setQuery("");
                    else if (results.length === 1) {
                      addProduct(results[0]);
                      setQuery("");
                    }
                  }}
                  placeholder="Buscar producto o escanear código…"
                  className="w-full py-3 pl-9 text-base"
                />
              </div>
              <button type="button" className="btn btn-ghost px-3.5" onClick={() => setCamera(true)} aria-label="Escanear con cámara">
                <Camera size={18} />
              </button>
            </div>
            {camera ? (
              <CameraScanner
                continuous
                title="Escanear productos para la venta"
                onClose={() => setCamera(false)}
                onCode={(code) => void scanToSale(code)}
              />
            ) : null}
            {unknownCode ? (
              <AssignCodeDialog
                code={unknownCode}
                products={products}
                notify={notify}
                onClose={() => setUnknownCode(null)}
                onAssigned={(product) => {
                  setUnknownCode(null);
                  replaceProduct(product);
                  addProduct(product);
                }}
              />
            ) : null}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[{ slug: "todas", label: "Todas" }, ...categories].map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => setCategory(item.slug)}
                  className={`rounded-full border px-3 py-1 text-xs ${
                    category === item.slug ? "border-gold bg-gold/15 text-gold" : "border-line text-paper/60"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => addProduct(product)}
                  className="card flex items-center gap-3 p-2.5 text-left transition-colors hover:border-gold/60"
                >
                  <div className="thumb h-14 w-14 shrink-0">
                    {product.images[0] ? (
                      <img src={product.images[0].url} alt="" loading="lazy" className="h-full w-full object-contain" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-paper">{product.shortName || product.name}</p>
                    <p className="truncate text-xs text-paper/45">{product.brand}</p>
                    <p className="mt-0.5 text-sm font-semibold text-gold">
                      {product.priceOnRequest ? "Precio a definir" : money(shelfPrice(product))}
                      {product.promoPct ? <span className="ml-1 text-[0.65rem] text-red-300">−{product.promoPct}%</span> : null}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold ${
                      product.stock > 0 ? "bg-emerald-400/10 text-emerald-300" : "bg-red-400/10 text-red-300"
                    }`}
                  >
                    {product.stock > 0 ? `${product.stock} u.` : "sin stock"}
                  </span>
                </button>
              ))}
              {!results.length ? (
                <p className="col-span-full py-10 text-center text-sm text-paper/45">No hay productos con esa búsqueda.</p>
              ) : null}
            </div>
          </main>

          <aside className="sticky top-[61px] hidden h-[calc(100vh-61px)] w-[400px] shrink-0 border-l border-line bg-panel lg:block">
            {ticket}
          </aside>
        </div>
      )}

      {view === "vender" ? (
        <>
          <div className="fixed inset-x-4 bottom-4 z-30 lg:hidden">
            <button
              type="button"
              onClick={() => setTicketOpen(true)}
              className="btn btn-gold w-full py-3.5 text-base shadow-xl"
            >
              <ShoppingCart size={18} /> Ver venta y cobrar ({units}) · {money(total)}
            </button>
          </div>
          {ticketOpen ? (
            <div className="fixed inset-0 z-40 bg-panel lg:hidden">{ticket}</div>
          ) : null}
        </>
      ) : null}

      {done ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="card w-full max-w-sm p-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
              <Check size={28} />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-paper">Venta #{done.saleId} registrada</h2>
            <p className="mt-1 text-2xl font-semibold text-gold">{money(done.total)}</p>
            <p className="mt-1 text-sm text-paper/55">{methodLabel(done.method)} · el stock ya se actualizó</p>
            <div className="mt-5 grid gap-2">
              {done.phone.replace(/\D/g, "").length >= 8 ? (
                <a
                  className="btn btn-ghost"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://wa.me/${(() => {
                    const digits = done.phone.replace(/\D/g, "").replace(/^0/, "");
                    return digits.startsWith("54") ? digits : `549${digits}`;
                  })()}?text=${encodeURIComponent(
                    [
                      `¡Gracias por tu compra en Padel Store MDQ!`,
                      ``,
                      ...done.lines.map(
                        (line) =>
                          `• ${line.qty} x ${line.product.name}${line.size ? ` (talle ${line.size})` : ""} — ${money(line.unitPrice * line.qty)}`,
                      ),
                      ``,
                      `Total: ${money(done.total)} (${methodLabel(done.method)})`,
                      `Comprobante #${done.saleId}`,
                    ].join("\n"),
                  )}`}
                >
                  Enviar comprobante por WhatsApp
                </a>
              ) : null}
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => {
                  setDone(null);
                  searchRef.current?.focus();
                }}
              >
                Nueva venta
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast && (
        <div className={`toast ${toast.error ? "toast-error" : ""}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}

function SalesView({ notify, onChanged }: { notify: (t: string, e?: boolean) => void; onChanged: () => void }) {
  const [date, setDate] = useState(todayAr());
  const [data, setData] = useState<SalesResponse | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<SalesResponse>(`/pos/sales?fecha=${date}`));
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [date, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const cancel = async (sale: Sale) => {
    if (
      !window.confirm(
        `¿Anular la venta #${sale.id} por ${money(sale.total)}?\n\nLos productos vuelven al stock. La venta queda registrada como anulada.`,
      )
    )
      return;
    try {
      await api(`/pos/sales/${sale.id}/anular`, { method: "POST" });
      notify("Venta anulada, stock devuelto");
      void load();
      onChanged();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-10 pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <label htmlFor="sales-date">Día</label>
          <input id="sales-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" />
        </div>
        {data ? (
          <div className="text-right">
            <p className="text-2xl font-semibold text-gold">{money(data.summary.total)}</p>
            <p className="text-xs text-paper/50">
              {data.summary.count} ventas · {data.summary.units} unidades
            </p>
          </div>
        ) : null}
      </div>

      {data && Object.keys(data.summary.byMethod).length ? (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(data.summary.byMethod).map(([key, value]) => (
            <div key={key} className="card p-3">
              <p className="text-xs uppercase tracking-[0.12em] text-paper/45">{methodLabel(key)}</p>
              <p className="text-lg font-semibold text-paper">{money(value.total)}</p>
              <p className="text-xs text-paper/40">{value.count} ventas</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-5 space-y-2">
        {data?.sales.map((sale) => (
          <div key={sale.id} className={`card p-3 ${sale.status !== "ok" ? "opacity-55" : ""}`}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 text-left"
              onClick={() => setOpen(open === sale.id ? null : sale.id)}
            >
              <div>
                <p className="text-sm font-medium text-paper">
                  #{sale.id} · {timeAr(sale.createdAt)} · {methodLabel(sale.paymentMethod)}
                  {sale.status !== "ok" ? <span className="ml-2 text-red-300">ANULADA</span> : null}
                </p>
                <p className="mt-0.5 text-sm text-paper/80">
                  {sale.items
                    .map((item) => `${item.qty > 1 ? `${item.qty} x ` : ""}${item.name}${item.size ? ` (talle ${item.size})` : ""}`)
                    .join(" · ") || "—"}
                </p>
                <p className="text-xs text-paper/45">
                  {sale.itemsCount} u.{sale.customerName ? ` · ${sale.customerName}` : ""}
                  {sale.discountPct ? ` · desc. ${sale.discountPct}%` : ""} · tocá para ver el detalle
                </p>
              </div>
              <span className="text-base font-semibold text-gold">{money(sale.total)}</span>
            </button>
            {open === sale.id ? (
              <div className="mt-3 border-t border-line pt-3 text-sm">
                <ul className="space-y-1">
                  {sale.items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3 text-paper/75">
                      <span>
                        {item.qty} x {item.name}
                        {item.size ? ` (talle ${item.size})` : ""}
                      </span>
                      <span>{money(item.unitPrice * item.qty)}</span>
                    </li>
                  ))}
                </ul>
                {sale.note ? <p className="mt-2 text-xs text-paper/50">Nota: {sale.note}</p> : null}
                {sale.customerPhone ? <p className="mt-1 text-xs text-paper/50">Tel: {sale.customerPhone}</p> : null}
                {sale.status === "ok" ? (
                  <button type="button" className="btn btn-danger mt-3 px-3 py-1.5 text-xs" onClick={() => void cancel(sale)}>
                    <Ban size={13} /> Anular venta
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ))}
        {data && !data.sales.length ? (
          <p className="py-10 text-center text-sm text-paper/45">No hay ventas este día.</p>
        ) : null}
      </div>
    </main>
  );
}
