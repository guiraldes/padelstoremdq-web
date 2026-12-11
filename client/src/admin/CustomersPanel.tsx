import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, FileSpreadsheet, KeyRound, Mail, Megaphone, ShoppingCart, Trash2, Users } from "lucide-react";
import { api, money } from "./api";

type Customer = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
  marketingOptIn: boolean;
  marketingOptInAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  products: { name: string; qty: number }[];
  brands: string[];
};
type Data = { customers: Customer[]; summary: { total: number; optIn: number; withOrders: number } };

const dateLabel = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date(iso))
    : "—";

function waNumber(phone: string) {
  let digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits.startsWith("54")) digits = `549${digits}`;
  else if (!digits.startsWith("549")) digits = `549${digits.slice(2)}`;
  return digits;
}

export default function CustomersPanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [filter, setFilter] = useState<"todos" | "promos" | "compraron">("todos");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [tempPass, setTempPass] = useState<{ id: number; password: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Data>("/admin/customers"));
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.customers ?? []).filter((c) => {
      if (filter === "promos" && !c.marketingOptIn) return false;
      if (filter === "compraron" && !c.ordersCount) return false;
      if (!q) return true;
      return [c.firstName, c.lastName, c.email, c.phone, c.city ?? "", ...c.products.map((p) => p.name), ...c.brands]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [data, filter, query]);

  const resetPassword = async (c: Customer) => {
    if (!window.confirm(`¿Generar una contraseña temporal para ${c.firstName} ${c.lastName}? La actual deja de funcionar.`)) return;
    try {
      const res = await api<{ password: string }>(`/admin/customers/${c.id}/reset-password`, { method: "POST", body: "{}" });
      setTempPass({ id: c.id, password: res.password });
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const remove = async (c: Customer) => {
    if (!window.confirm(`¿Borrar la cuenta de ${c.firstName} ${c.lastName}? Sus pedidos quedan guardados, pero sin la cuenta.`)) return;
    try {
      await api(`/admin/customers/${c.id}`, { method: "DELETE" });
      notify("Cuenta borrada");
      await load();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  return (
    <div>
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-paper">Clientes registrados</h2>
            <p className="mt-1 text-sm text-paper/55">
              Cuentas creadas en la tienda web, lo que compró cada uno y quién aceptó recibir promociones.
            </p>
          </div>
          <a className="btn btn-gold" href="/api/admin/customers/export.xlsx">
            <FileSpreadsheet size={15} /> Descargar planilla (Excel)
          </a>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {(
            [
              ["todos", "Todos"],
              ["promos", "Aceptan promociones"],
              ["compraron", "Con compras"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" onClick={() => setFilter(value)} className={`pill ${filter === value ? "pill-on" : "pill-muted"}`}>
              {label}
            </button>
          ))}
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre, email, producto o marca" className="ml-auto min-w-[16rem]" />
        </div>
      </div>

      {data ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {[
            [Users, "Clientes registrados", data.summary.total],
            [Megaphone, "Aceptan promociones", data.summary.optIn],
            [ShoppingCart, "Ya compraron", data.summary.withOrders],
          ].map(([Icon, label, value]) => {
            const I = Icon as typeof Users;
            return (
              <div key={label as string} className="card flex items-center gap-4 p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
                  <I size={18} />
                </span>
                <div>
                  <p className="text-2xl font-semibold text-paper">{value as number}</p>
                  <p className="text-xs uppercase tracking-[0.14em] text-paper/45">{label as string}</p>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="mt-5 space-y-3">
        {data && !list.length ? (
          <div className="card p-8 text-center text-sm text-paper/55">
            {data.customers.length ? "Ningún cliente coincide con el filtro." : "Todavía no se registró ningún cliente."}
          </div>
        ) : null}
        {list.map((c) => {
          const isOpen = open === c.id;
          return (
            <div key={c.id} className="card overflow-hidden">
              <button type="button" onClick={() => setOpen(isOpen ? null : c.id)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-paper">
                    {c.firstName} {c.lastName}
                  </span>
                  <span className="block truncate text-xs text-paper/50">
                    {c.email} · {c.phone}
                    {c.city ? ` · ${c.city}` : ""} · alta {dateLabel(c.createdAt)}
                  </span>
                </span>
                {c.marketingOptIn ? <span className="pill pill-on">Acepta promociones</span> : <span className="pill pill-muted">Sin promociones</span>}
                <span className="pill pill-muted">
                  {c.ordersCount} pedido(s){c.totalSpent ? ` · ${money(c.totalSpent)}` : ""}
                </span>
                {isOpen ? <ChevronUp size={16} className="text-paper/50" /> : <ChevronDown size={16} className="text-paper/50" />}
              </button>
              {isOpen ? (
                <div className="border-t border-paper/10 p-4 text-sm">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-paper/45">Productos que compró</p>
                      {c.products.length ? (
                        <ul className="mt-2 space-y-1 text-paper/80">
                          {c.products.map((p) => (
                            <li key={p.name}>
                              {p.qty} × {p.name}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-paper/50">Todavía no hizo pedidos con su cuenta.</p>
                      )}
                      {c.brands.length ? <p className="mt-2 text-xs text-paper/55">Marcas: {c.brands.join(", ")}</p> : null}
                    </div>
                    <div className="space-y-1 text-paper/70">
                      <p className="text-xs uppercase tracking-[0.14em] text-paper/45">Datos</p>
                      <p>{[c.address, c.city, c.province, c.postalCode ? `CP ${c.postalCode}` : null].filter(Boolean).join(", ") || "Sin dirección cargada"}</p>
                      <p>Último pedido: {dateLabel(c.lastOrderAt)}</p>
                      <p>Último ingreso: {dateLabel(c.lastLoginAt)}</p>
                      <p>{c.marketingOptIn ? `Aceptó promociones el ${dateLabel(c.marketingOptInAt)}` : "No aceptó recibir promociones"}</p>
                    </div>
                  </div>
                  {tempPass?.id === c.id ? (
                    <p className="mt-4 rounded-lg border border-gold/40 bg-gold/10 p-3 text-paper">
                      Contraseña temporal: <strong className="font-mono text-gold">{tempPass.password}</strong> · pasásela al cliente; la puede cambiar desde Mi cuenta. No se vuelve a mostrar.
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a className="btn text-xs" href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noopener noreferrer">
                      WhatsApp
                    </a>
                    <a className="btn text-xs" href={`mailto:${c.email}`}>
                      <Mail size={14} /> Email
                    </a>
                    <button type="button" className="btn text-xs" onClick={() => void resetPassword(c)}>
                      <KeyRound size={14} /> Contraseña temporal
                    </button>
                    <button type="button" className="btn text-xs" onClick={() => void remove(c)} aria-label="Borrar cuenta">
                      <Trash2 size={14} /> Borrar cuenta
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
