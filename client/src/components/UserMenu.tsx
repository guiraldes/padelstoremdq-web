import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ChevronDown, LayoutDashboard, LogOut, Store, UserRound } from "lucide-react";
import { useAccount } from "@/context/AccountContext";
import { logoutEverywhere, useStaffUser } from "@/lib/staffSession";

/**
 * Ícono de usuario del encabezado. Sin sesión lleva a "Mi cuenta"; con sesión (cliente,
 * equipo o visitante) abre un menú con los accesos y "Cerrar sesión".
 */
export default function UserMenu() {
  const { customer } = useAccount();
  const staff = useStaffUser();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!staff && !customer) {
    return (
      <Link
        href="/cuenta"
        aria-label="Ingresar o crear cuenta"
        title="Ingresar o crear cuenta"
        className="relative flex h-10 w-10 items-center justify-center text-ivory/80 transition-colors hover:text-gold"
      >
        <UserRound className="h-[18px] w-[18px]" />
      </Link>
    );
  }

  const visitor = Boolean(staff?.permissions.includes("visitante"));
  const canPos = Boolean(staff?.permissions.some((p) => p === "caja" || p === "ventas" || p === "conteo"));
  const name = staff?.name ?? customer?.firstName ?? "";
  const role = staff ? (staff.owner ? "Dueño" : visitor ? "Visitante" : "Equipo de la tienda") : "Cliente";
  const item = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-ivory/85 transition-colors hover:bg-ivory/5 hover:text-gold";

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menú de ${name}`}
        className="relative flex h-10 items-center gap-1 px-2 text-ivory/80 transition-colors hover:text-gold"
      >
        <UserRound className="h-[18px] w-[18px]" />
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-gold" />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-full z-[70] mt-2 w-64 border border-ivory/15 bg-ink/95 shadow-[0_20px_50px_rgba(0,0,0,0.55)] backdrop-blur-md">
          <div className="border-b border-ivory/10 px-4 py-3">
            <p className="truncate text-sm font-bold text-ivory">{name}</p>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-gold">{role}</p>
          </div>
          {staff && !visitor ? (
            <a role="menuitem" href="/admin" className={item}>
              <LayoutDashboard className="h-4 w-4" /> Panel de administración
            </a>
          ) : null}
          {canPos && !visitor ? (
            <a role="menuitem" href="/pos" className={item}>
              <Store className="h-4 w-4" /> Caja
            </a>
          ) : null}
          {customer ? (
            <Link role="menuitem" href="/cuenta" onClick={() => setOpen(false)} className={item}>
              <UserRound className="h-4 w-4" /> Mi cuenta
            </Link>
          ) : null}
          <button
            role="menuitem"
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void logoutEverywhere();
            }}
            className={`${item} border-t border-ivory/10 font-semibold text-gold`}
          >
            <LogOut className="h-4 w-4" /> {busy ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
