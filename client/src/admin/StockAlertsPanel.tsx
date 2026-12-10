import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Check, ChevronDown, ChevronUp, FileSpreadsheet, Mail, RotateCcw, Trash2, Users } from "lucide-react";
import { api } from "./api";

type Alert = {
  id: number;
  productId: number;
  productName: string;
  brand: string | null;
  variant: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  status: string;
  createdAt: string;
  notifiedAt: string | null;
  stock: number | null;
  slug: string | null;
  deleted: boolean;
};
type ProductGroup = {
  productId: number;
  productName: string;
  brand: string | null;
  slug: string | null;
  stock: number | null;
  pending: number;
  notified: number;
  total: number;
  lastAt: string;
};
type Data = {
  alerts: Alert[];
  products: ProductGroup[];
  summary: { total: number; pending: number; notified: number; people: number; readyToNotify: number };
};

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/** Número para wa.me: Argentina con 549 adelante si no tiene código de país. */
function waNumber(phone: string) {
  let digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits.startsWith("54")) digits = `549${digits}`;
  else if (!digits.startsWith("549")) digits = `549${digits.slice(2)}`;
  return digits;
}

const WhatsAppGlyph = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.6-.3Z" />
  </svg>
);

export default function StockAlertsPanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [onlyPending, setOnlyPending] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<Data>("/admin/stock-alerts"));
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const byProduct = useMemo(() => {
    const map = new Map<number, Alert[]>();
    for (const alert of data?.alerts ?? []) {
      if (onlyPending && alert.status !== "pendiente") continue;
      map.set(alert.productId, [...(map.get(alert.productId) ?? []), alert]);
    }
    return map;
  }, [data, onlyPending]);

  const groups = (data?.products ?? []).filter((group) => (onlyPending ? group.pending > 0 : true));

  const setStatus = async (ids: number[], status: "avisado" | "pendiente") => {
    if (!ids.length) return;
    setBusy(true);
    try {
      await api("/admin/stock-alerts/status", { method: "POST", body: JSON.stringify({ ids, status }) });
      notify(status === "avisado" ? `${ids.length} marcado(s) como avisado(s)` : "Vuelto a pendiente");
      await load();
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (alert: Alert) => {
    if (!window.confirm(`¿Borrar el pedido de ${alert.firstName} ${alert.lastName}?`)) return;
    try {
      await api(`/admin/stock-alerts/${alert.id}`, { method: "DELETE" });
      await load();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const productUrl = (slug: string | null) => (slug ? `${window.location.origin}/producto/${slug}` : window.location.origin);
  const message = (alert: Alert) =>
    `¡Hola ${alert.firstName}! Te escribimos de Padel Store MDQ: ya ingresó stock de ${alert.productName}${
      alert.variant ? ` (${alert.variant})` : ""
    }, que nos habías pedido que te avisáramos. Lo podés ver acá: ${productUrl(alert.slug)}`;

  return (
    <div>
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-paper">Interesados en productos sin stock</h2>
            <p className="mt-1 text-sm text-paper/55">
              Clientes que pidieron aviso desde la tienda. Cuando entra stock, aparecen primero para avisarles.
            </p>
          </div>
          <a className="btn btn-gold" href="/api/admin/stock-alerts/export.xlsx">
            <FileSpreadsheet size={15} /> Descargar planilla (Excel)
          </a>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setOnlyPending(true)} className={`pill ${onlyPending ? "pill-on" : "pill-muted"}`}>
            Pendientes de avisar
          </button>
          <button type="button" onClick={() => setOnlyPending(false)} className={`pill ${!onlyPending ? "pill-on" : "pill-muted"}`}>
            Todos (historial)
          </button>
        </div>
      </div>

      {data ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [Bell, "Para avisar ya (hay stock)", data.summary.readyToNotify],
            [Users, "Personas interesadas", data.summary.people],
            [Mail, "Pedidos pendientes", data.summary.pending],
            [Check, "Ya avisados", data.summary.notified],
          ].map(([Icon, label, value]) => {
            const I = Icon as typeof Bell;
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
        {data && !groups.length ? (
          <div className="card p-8 text-center text-sm text-paper/55">
            {onlyPending ? "No hay pedidos de aviso pendientes." : "Todavía nadie pidió aviso de stock."}
          </div>
        ) : null}
        {groups.map((group) => {
          const list = byProduct.get(group.productId) ?? [];
          const ready = (group.stock ?? 0) > 0 && group.pending > 0;
          const isOpen = open === group.productId;
          const pendingIds = list.filter((a) => a.status === "pendiente").map((a) => a.id);
          return (
            <div key={group.productId} className={`card overflow-hidden ${ready ? "ring-1 ring-gold/60" : ""}`}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : group.productId)}
                className="flex w-full flex-wrap items-center gap-3 p-4 text-left"
              >
                <span className="flex h-10 min-w-10 items-center justify-center rounded-xl bg-gold/10 px-2 text-base font-semibold text-gold">
                  {onlyPending ? group.pending : group.total}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-paper">{group.productName}</span>
                  <span className="block text-xs text-paper/50">
                    {group.brand ?? ""} · {group.pending} pendiente(s) · {group.notified} avisado(s) · último pedido {dateLabel(group.lastAt)}
                  </span>
                </span>
                {group.stock === null ? (
                  <span className="pill pill-muted">Producto borrado</span>
                ) : ready ? (
                  <span className="pill pill-on">¡Entró stock! ({group.stock}) · avisar</span>
                ) : (
                  <span className="pill pill-muted">Stock {group.stock}</span>
                )}
                {isOpen ? <ChevronUp size={16} className="text-paper/50" /> : <ChevronDown size={16} className="text-paper/50" />}
              </button>
              {isOpen ? (
                <div className="border-t border-paper/10 p-4">
                  {pendingIds.length > 1 ? (
                    <button type="button" disabled={busy} onClick={() => setStatus(pendingIds, "avisado")} className="btn mb-3 text-xs">
                      <Check size={14} /> Marcar los {pendingIds.length} como avisados
                    </button>
                  ) : null}
                  <ul className="divide-y divide-paper/10">
                    {list.map((alert) => (
                      <li key={alert.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-paper">
                            {alert.firstName} {alert.lastName}
                            {alert.variant ? <span className="text-paper/50"> · {alert.variant}</span> : null}
                          </p>
                          <p className="truncate text-xs text-paper/55">
                            {alert.email} · {alert.phone} · pidió el {dateLabel(alert.createdAt)}
                            {alert.notifiedAt ? ` · avisado el ${dateLabel(alert.notifiedAt)}` : ""}
                          </p>
                        </div>
                        <a
                          className="btn text-xs"
                          href={`https://wa.me/${waNumber(alert.phone)}?text=${encodeURIComponent(message(alert))}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <WhatsAppGlyph /> WhatsApp
                        </a>
                        <a
                          className="btn text-xs"
                          href={`mailto:${alert.email}?subject=${encodeURIComponent(`Ya ingresó ${alert.productName} · Padel Store MDQ`)}&body=${encodeURIComponent(message(alert))}`}
                        >
                          <Mail size={14} /> Email
                        </a>
                        {alert.status === "pendiente" ? (
                          <button type="button" disabled={busy} onClick={() => setStatus([alert.id], "avisado")} className="btn btn-gold text-xs">
                            <Check size={14} /> Avisado
                          </button>
                        ) : (
                          <button type="button" disabled={busy} onClick={() => setStatus([alert.id], "pendiente")} className="btn text-xs">
                            <RotateCcw size={14} /> Pendiente
                          </button>
                        )}
                        <button type="button" onClick={() => remove(alert)} aria-label="Borrar pedido" className="btn text-xs">
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
