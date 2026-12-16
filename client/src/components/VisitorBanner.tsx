import { Eye, ShieldCheck } from "lucide-react";
import { isVisitorMode } from "@/data/products";
import { useStaffUser } from "@/lib/staffSession";

/** Franja superior para quien entró con usuario: avisa con qué usuario está conectado. */
export default function VisitorBanner() {
  const user = useStaffUser();
  const visitor = isVisitorMode();
  if (!user && !visitor) return null;
  return (
    <div className="relative z-[60] border-b border-gold/30 bg-[linear-gradient(100deg,#1a1408,#2a1f0b_50%,#1a1408)] px-4 py-1.5 text-center">
      <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-gold">
        <span className="inline-flex items-center gap-1.5">
          {visitor ? <Eye className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          {visitor ? "Vista previa para visitantes" : "Sesión del equipo"}
          {user ? <span className="normal-case tracking-normal text-ivory/80">· {user.name}{user.owner ? " (dueño)" : ""}</span> : null}
        </span>
        {visitor ? <span className="text-ivory/55">Tienda en construcción · los precios se publican el día del lanzamiento</span> : null}
      </p>
    </div>
  );
}
