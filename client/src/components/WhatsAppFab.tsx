import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/data/products";

export default function WhatsAppFab() {
  return (
    <a
      href={whatsappLink("¡Hola! Estoy viendo la tienda y quiero asesoramiento.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      className="group fixed bottom-20 right-4 z-40 flex items-center gap-3 border border-gold/40 bg-ink/90 py-2 pl-2 pr-4 shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors hover:border-gold hover:bg-gold lg:bottom-5 lg:right-5"
    >
      <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gold text-on-gold transition-colors group-hover:bg-ink">
        <span className="absolute inset-0 animate-ping rounded-full bg-gold/30" />
        <MessageCircle className="relative h-5 w-5" />
      </span>
      <span className="hidden text-[11px] font-bold uppercase tracking-[0.12em] text-ivory transition-colors group-hover:text-on-gold sm:block">
        Asesorate
      </span>
    </a>
  );
}
