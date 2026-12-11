import { useCallback, useEffect, useMemo, useState } from "react";
import { Save, Store, Truck } from "lucide-react";
import { api, money } from "./api";

type Item = { id: number; productSlug: string; name: string; brand: string | null; size: string | null; color: string | null; qty: number; unitPrice: number };
type Order = {
  id: number;
  number: number;
  customerId: number | null;
  guest: boolean;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  delivery: string;
  address: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
  note: string | null;
  subtotal: number;
  total: number;
  itemsCount: number;
  status: string;
  statusLabel: string;
  trackingCode: string | null;
  adminNote: string | null;
  createdAt: string;
  items: Item[];
};
type Data = { orders: Order[]; statuses: { value: string; label: string }[] };

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function waNumber(phone: string) {
  let digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits.startsWith("54")) digits = `549${digits}`;
  else if (!digits.startsWith("549")) digits = `549${digits.slice(2)}`;
  return digits;
}

function OrderCard({ order, statuses, onSaved, notify }: { order: Order; statuses: Data["statuses"]; onSaved: () => void; notify: (t: string, e?: boolean) => void }) {
  const [status, setStatus] = useState(order.status);
  const [tracking, setTracking] = useState(order.trackingCode ?? "");
  const [note, setNote] = useState(order.adminNote ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = status !== order.status || tracking !== (order.trackingCode ?? "") || note !== (order.adminNote ?? "");

  const save = async () => {
    setBusy(true);
    try {
      await api(`/admin/orders/${order.id}`, { method: "PUT", body: JSON.stringify({ status, trackingCode: tracking, adminNote: note }) });
      notify(`Pedido N° ${order.number} actualizado`);
      onSaved();
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const place = [order.address, order.city, order.province, order.postalCode ? `CP ${order.postalCode}` : null].filter(Boolean).join(", ");

  return (
    <div className="card p-4 text-sm">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-paper">
            Pedido N° {order.number} · {order.firstName} {order.lastName}
          </p>
          <p className="text-xs text-paper/55">
            {dateLabel(order.createdAt)} · {order.phone}
            {order.email ? ` · ${order.email}` : ""}
          </p>
        </div>
        <span className={`pill ${order.guest ? "pill-muted" : "pill-on"}`}>{order.guest ? "Invitado" : "Con cuenta"}</span>
        <span className="pill pill-muted">
          {order.delivery === "retiro" ? <Store size={12} /> : <Truck size={12} />} {order.delivery === "retiro" ? "Retiro" : "Envío"}
        </span>
      </div>
      <ul className="mt-3 space-y-1 text-paper/80">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-3">
            <span>
              {item.qty} × {item.name}
              {item.color || item.size ? <span className="text-paper/50"> · {[item.color, item.size ? `Talle ${item.size}` : null].filter(Boolean).join(" · ")}</span> : null}
            </span>
            <span className="shrink-0 text-paper/55">{item.unitPrice ? money(item.unitPrice * item.qty) : "A consultar"}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-paper/55">
        Lista {money(order.subtotal)} · con transferencia <strong className="text-paper">{money(order.total)}</strong>
        {order.delivery === "envio" ? ` · ${place || "sin dirección cargada"}` : ""}
      </p>
      {order.note ? <p className="mt-1 text-xs text-paper/55">Nota del cliente: {order.note}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado del pedido">
          {statuses.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Código de seguimiento (lo ve el cliente)" className="min-w-[15rem]" />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota interna (el cliente no la ve)" className="min-w-[15rem] flex-1" />
        <button type="button" disabled={!dirty || busy} onClick={() => void save()} className="btn btn-gold text-xs">
          <Save size={14} /> Guardar
        </button>
        <a className="btn text-xs" href={`https://wa.me/${waNumber(order.phone)}`} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>
      </div>
    </div>
  );
}

export default function WebOrdersPanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [filter, setFilter] = useState<string>("abiertos");

  const load = useCallback(async () => {
    try {
      setData(await api<Data>("/admin/orders"));
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const list = useMemo(
    () =>
      (data?.orders ?? []).filter((o) =>
        filter === "todos" ? true : filter === "abiertos" ? !["entregado", "cancelado"].includes(o.status) : o.status === filter,
      ),
    [data, filter],
  );

  return (
    <div>
      <div className="card p-6">
        <h2 className="text-xl font-semibold text-paper">Pedidos de la tienda web</h2>
        <p className="mt-1 text-sm text-paper/55">
          Cada pedido que se finaliza en el carrito queda acá, con cuenta o como invitado. El estado y el código de seguimiento que cargues los ve el cliente en Mi cuenta.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {[["abiertos", "Abiertos"], ["todos", "Todos"], ...(data?.statuses ?? []).map((s) => [s.value, s.label])].map(([value, label]) => (
            <button key={value} type="button" onClick={() => setFilter(value)} className={`pill ${filter === value ? "pill-on" : "pill-muted"}`}>
              {label}
              {data && value !== "todos" && value !== "abiertos" ? ` (${data.orders.filter((o) => o.status === value).length})` : ""}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5 space-y-3">
        {data && !list.length ? <div className="card p-8 text-center text-sm text-paper/55">No hay pedidos en esta vista.</div> : null}
        {data ? list.map((order) => <OrderCard key={`${order.id}-${order.status}-${order.trackingCode}`} order={order} statuses={data.statuses} onSaved={load} notify={notify} />) : null}
      </div>
    </div>
  );
}
