import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { LogOut, Package, Store, Truck, UserRound } from "lucide-react";
import AuthForm from "@/components/AuthForm";
import { accountApi, useAccount, type Customer, type CustomerOrder } from "@/context/AccountContext";

const input =
  "w-full border border-ivory/15 bg-transparent px-3 py-2.5 text-sm text-ivory outline-none placeholder:text-ivory/30 focus:border-gold";

const pesos = (value: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

const STEPS = ["nuevo", "confirmado", "preparando", "enviado", "entregado"];

function StatusBar({ order }: { order: CustomerOrder }) {
  if (order.status === "cancelado") {
    return <p className="mt-3 text-xs uppercase tracking-[0.14em] text-ivory/45">Pedido cancelado</p>;
  }
  const steps = order.delivery === "retiro" ? ["nuevo", "confirmado", "preparando", "listo_retiro", "entregado"] : STEPS;
  const labels: Record<string, string> = {
    nuevo: "Recibido",
    confirmado: "Confirmado",
    preparando: "Preparando",
    enviado: "Enviado",
    listo_retiro: "Para retirar",
    entregado: "Entregado",
  };
  const current = Math.max(0, steps.indexOf(order.status));
  return (
    <ol className="mt-4 grid grid-cols-5 gap-1">
      {steps.map((step, index) => (
        <li key={step} className="text-center">
          <span className={`block h-1 ${index <= current ? "bg-gold" : "bg-ivory/10"}`} />
          <span className={`mt-1.5 block text-[9px] uppercase tracking-[0.1em] ${index <= current ? "text-gold" : "text-ivory/35"}`}>
            {labels[step]}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Orders() {
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    accountApi<{ orders: CustomerOrder[] }>("/public/account/orders")
      .then((data) => setOrders(data.orders))
      .catch((err) => setError((err as Error).message));
  }, []);

  if (error) return <p className="text-sm text-gold-light">{error}</p>;
  if (!orders) return <p className="text-sm text-ivory/45">Cargando tus pedidos…</p>;
  if (!orders.length)
    return (
      <div className="border border-ivory/10 p-6 text-center">
        <p className="text-sm text-ivory/60">Todavía no hiciste pedidos con tu cuenta.</p>
        <Link href="/tienda" className="gold-button mt-5 inline-flex px-6 py-3 text-xs">
          Ver catálogo
        </Link>
      </div>
    );

  return (
    <ul className="space-y-4">
      {orders.map((order) => (
        <li key={order.id} className="border border-ivory/10 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-gold/80">Pedido N° {order.number}</p>
              <p className="mt-1 text-xs text-ivory/45">{dateLabel(order.createdAt)}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 border border-gold/35 bg-gold/10 px-2.5 py-1 text-[11px] font-medium text-gold">
              {order.delivery === "retiro" ? <Store className="h-3.5 w-3.5" /> : <Truck className="h-3.5 w-3.5" />}
              {order.statusLabel}
            </span>
          </div>
          <StatusBar order={order} />
          <ul className="mt-4 space-y-1.5 text-sm text-ivory/80">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="min-w-0">
                  {item.qty} × {item.name}
                  {item.color || item.size ? (
                    <span className="text-ivory/45">
                      {" "}
                      · {[item.color, item.size ? `Talle ${item.size}` : null].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-ivory/55">{item.unitPrice ? pesos(item.unitPrice * item.qty) : "A consultar"}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-ivory/10 pt-3 text-sm">
            <div className="text-xs text-ivory/50">
              {order.trackingCode ? (
                <p>
                  Código de seguimiento: <strong className="font-mono text-ivory">{order.trackingCode}</strong>
                </p>
              ) : order.delivery === "envio" ? (
                <p>El código de seguimiento aparece acá cuando despachamos el pedido.</p>
              ) : (
                <p>Retiro en Neuquén 491, Mar del Plata.</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[11px] text-ivory/40">Total con transferencia</p>
              <p className="font-display text-xl text-gold">{pesos(order.total)}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Profile({ customer }: { customer: Customer }) {
  const { setCustomer } = useAccount();
  const [form, setForm] = useState(customer);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [passMessage, setPassMessage] = useState("");

  const set = (key: keyof Customer) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: key === "marketingOptIn" ? event.target.checked : event.target.value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const data = await accountApi<{ customer: Customer }>("/public/account/me", { method: "PUT", body: JSON.stringify(form) });
      setCustomer(data.customer);
      setMessage("Datos guardados.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPassMessage("");
    try {
      await accountApi("/public/account/password", { method: "PUT", body: JSON.stringify({ current, next }) });
      setCurrent("");
      setNext("");
      setPassMessage("Contraseña cambiada.");
    } catch (err) {
      setPassMessage((err as Error).message);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={save} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <input className={input} value={form.firstName} onChange={set("firstName")} placeholder="Nombre" aria-label="Nombre" />
          <input className={input} value={form.lastName} onChange={set("lastName")} placeholder="Apellido" aria-label="Apellido" />
        </div>
        <input className={`${input} opacity-60`} value={form.email} disabled aria-label="Email" />
        <input className={input} value={form.phone} onChange={set("phone")} placeholder="Teléfono / WhatsApp" aria-label="Teléfono" inputMode="tel" />
        <p className="eyebrow pt-2 text-ivory/50">Dirección de envío (opcional)</p>
        <input className={input} value={form.address} onChange={set("address")} placeholder="Calle, número, piso" aria-label="Dirección" autoComplete="street-address" />
        <div className="grid grid-cols-3 gap-2">
          <input className={input} value={form.city} onChange={set("city")} placeholder="Ciudad" aria-label="Ciudad" />
          <input className={input} value={form.province} onChange={set("province")} placeholder="Provincia" aria-label="Provincia" />
          <input className={input} value={form.postalCode} onChange={set("postalCode")} placeholder="CP" aria-label="Código postal" />
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs leading-relaxed text-ivory/65">
          <input type="checkbox" checked={form.marketingOptIn} onChange={set("marketingOptIn")} className="mt-0.5 h-4 w-4 shrink-0 accent-gold" />
          <span>Quiero recibir promociones y novedades de Padel Store MDQ por email o WhatsApp.</span>
        </label>
        {message ? <p className="text-xs text-gold-light">{message}</p> : null}
        <button type="submit" disabled={busy} className="gold-button px-6 py-3 text-xs disabled:opacity-60">
          Guardar mis datos
        </button>
      </form>

      <form onSubmit={changePassword} className="space-y-3 border-t border-ivory/10 pt-6">
        <p className="eyebrow text-ivory/50">Cambiar contraseña</p>
        <input className={input} type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Contraseña actual" aria-label="Contraseña actual" autoComplete="current-password" />
        <input className={input} type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="Contraseña nueva (mínimo 8)" aria-label="Contraseña nueva" autoComplete="new-password" />
        {passMessage ? <p className="text-xs text-gold-light">{passMessage}</p> : null}
        <button type="submit" className="border border-ivory/20 px-5 py-2.5 text-[11px] uppercase tracking-[0.12em] text-ivory/75 hover:border-gold hover:text-gold">
          Cambiar contraseña
        </button>
      </form>
    </div>
  );
}

export default function Account() {
  const { customer, loading, logout } = useAccount();
  const [tab, setTab] = useState<"pedidos" | "datos">("pedidos");
  const doLogout = useCallback(() => void logout(), [logout]);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-ivory/10">
        <div className="court-grid pointer-events-none absolute inset-0 opacity-25" />
        <div className="container relative py-12 md:py-16">
          <div className="flex items-center gap-3">
            <span className="h-px w-12 bg-gold" />
            <span className="eyebrow text-gold">Mi cuenta</span>
          </div>
          <h1 className="display mt-5 max-w-3xl text-[clamp(2.6rem,6vw,5rem)] text-ivory">
            {customer ? (
              <>
                Hola, <span className="gold-text">{customer.firstName}.</span>
              </>
            ) : (
              <>
                Tu cuenta en <span className="gold-text">la tienda.</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ivory/55">
            {customer
              ? "Acá ves tus pedidos, en qué estado están y el código de seguimiento cuando sale el envío."
              : "Con tu cuenta seguís el estado de cada pedido y no tenés que cargar tus datos cada vez que comprás."}
          </p>
        </div>
      </section>

      <section className="container max-w-3xl py-10 md:py-14">
        {loading ? (
          <p className="text-sm text-ivory/45">Cargando…</p>
        ) : !customer ? (
          <div className="mx-auto max-w-md border border-ivory/10 p-6">
            <AuthForm />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1 border border-ivory/15 p-1">
                {(
                  [
                    ["pedidos", "Mis pedidos", Package],
                    ["datos", "Mis datos", UserRound],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTab(value)}
                    className={`flex items-center gap-2 px-4 py-2 text-[11px] uppercase tracking-[0.12em] ${
                      tab === value ? "bg-gold/10 text-gold" : "text-ivory/55 hover:text-ivory"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={doLogout} className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-ivory/50 hover:text-gold">
                <LogOut className="h-3.5 w-3.5" /> Salir
              </button>
            </div>
            <div className="mt-6">{tab === "pedidos" ? <Orders /> : <Profile customer={customer} />}</div>
          </>
        )}
      </section>
    </div>
  );
}
