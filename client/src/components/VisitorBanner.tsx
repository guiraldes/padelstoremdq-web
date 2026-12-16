import { useEffect, useState } from "react";
import { Eye, LayoutDashboard, LogOut, ShieldCheck, Store } from "lucide-react";
import { isVisitorMode } from "@/data/products";

type StaffUser = { name: string; username: string; owner: boolean; permissions: string[] };

/**
 * Franja superior para quien entró con usuario (equipo o visitante): muestra con qué
 * usuario está conectado y permite cerrar la sesión desde la tienda.
 */
export default function VisitorBanner() {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [busy, setBusy] = useState(false);
  const visitor = isVisitorMode();

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/session", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user?: StaffUser | null } | null) => {
        if (alive && data?.user) setUser(data.user);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!user && !visitor) return null;

  const logout = async () => {
    setBusy(true);
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
    try {
      sessionStorage.clear();
    } catch {
      /* sin almacenamiento */
    }
    window.location.replace("/");
  };

  const perms = user?.permissions ?? [];
  const canPos = perms.some((p) => p === "caja" || p === "ventas" || p === "conteo");

  return (
    <div className="relative z-[60] border-b border-gold/30 bg-[linear-gradient(100deg,#1a1408,#2a1f0b_50%,#1a1408)] px-4 py-2">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="inline-flex items-center gap-1.5 text-gold">
          {visitor ? <Eye className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          {visitor ? "Vista previa para visitantes" : "Sesión del equipo"}
          {user ? <span className="normal-case tracking-normal text-ivory/80">· {user.name}{user.owner ? " (dueño)" : ""}</span> : null}
        </span>
        {visitor ? (
          <span className="hidden text-ivory/55 md:inline">Tienda en construcción · los precios se publican el día del lanzamiento</span>
        ) : null}
        <span className="flex items-center gap-4">
          {!visitor ? (
            <a href="/admin" className="inline-flex items-center gap-1 text-ivory/70 hover:text-gold">
              <LayoutDashboard className="h-3.5 w-3.5" /> Panel
            </a>
          ) : null}
          {!visitor && canPos ? (
            <a href="/pos" className="inline-flex items-center gap-1 text-ivory/70 hover:text-gold">
              <Store className="h-3.5 w-3.5" /> Caja
            </a>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void logout()}
            className="inline-flex min-h-[32px] items-center gap-1.5 border border-gold/50 px-3 text-gold transition-colors hover:bg-gold hover:text-[#0a0a0b]"
          >
            <LogOut className="h-3.5 w-3.5" /> Cerrar sesión
          </button>
        </span>
      </div>
    </div>
  );
}
