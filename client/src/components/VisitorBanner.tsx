import { Eye, LogOut } from "lucide-react";
import { isVisitorMode } from "@/data/products";

/** Aviso para usuarios "visitante": ven la tienda antes del lanzamiento, sin precios. */
export default function VisitorBanner() {
  if (!isVisitorMode()) return null;
  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
    window.location.href = "/";
  };
  return (
    <div className="relative z-[60] border-b border-gold/30 bg-[linear-gradient(100deg,#1a1408,#2a1f0b_50%,#1a1408)] px-4 py-2 text-center">
      <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-gold">
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" /> Vista previa para visitantes
        </span>
        <span className="text-ivory/60">La tienda está en construcción · los precios se publican el día del lanzamiento</span>
        <button type="button" onClick={() => void logout()} className="inline-flex items-center gap-1 text-ivory/70 underline-offset-4 hover:text-gold hover:underline">
          <LogOut className="h-3 w-3" /> Salir
        </button>
      </p>
    </div>
  );
}
