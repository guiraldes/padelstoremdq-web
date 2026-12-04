import { Link } from "wouter";
import { ArrowUpRight, Instagram, Lock, MapPin, MessageCircle, Mail } from "lucide-react";
import { useMoney } from "@/context/CurrencyContext";
import {
  ADDRESS,
  categories,
  EMAIL,
  FACEBOOK,
  INSTAGRAM,
  MAPS_URL,
  WHATSAPP_DISPLAY,
  whatsappLink,
} from "@/data/products";

const shopLinks = categories.map((category) => ({
  label: category.label,
  href: `/tienda/${category.slug}`,
}));

const helpLinks = [
  { label: "Envíos y retiro", href: "/contacto#envios" },
  { label: "Cambios y garantía", href: "/contacto#cambios" },
  { label: "Cómo comprar", href: "/contacto#comprar" },
  { label: "Encontrá tu paleta", href: "/asesor" },
];

export default function Footer() {
  const { usdRate, exchangeRate } = useMoney();
  const formatRate = (rate: number) =>
    new Intl.NumberFormat("es-AR", {
      minimumFractionDigits: rate % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(rate);
  const formattedDate = (() => {
    const parts = (exchangeRate.date || "").split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : exchangeRate.date;
  })();

  return (
    <footer className="theme-dark relative overflow-hidden border-t border-ivory/10 bg-ink">
      <div className="court-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className="pointer-events-none absolute -right-24 top-0 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />

      <div className="container relative py-16">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_0.6fr_0.7fr_0.9fr]">
          <div>
            <img
              src="/img/padelstoremdq-logo.webp"
              alt="Padel Store MDQ"
              className="h-20 w-auto object-contain"
              loading="lazy"
            />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-ivory/55">
              Equipamiento de pádel de las mejores marcas, elegido con criterio y asesorado
              por jugadores. Desde Mar del Plata a todo el país.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <a
                href={INSTAGRAM}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram de Padel Store MDQ"
                className="flex h-10 w-10 items-center justify-center border border-ivory/15 text-ivory/70 transition-colors hover:border-gold hover:text-gold"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href={FACEBOOK}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook de Padel Store MDQ"
                className="flex h-10 w-10 items-center justify-center border border-ivory/15 text-ivory/70 transition-colors hover:border-gold hover:text-gold"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d="M14 8h2V5h-2c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.4l.6-3H13V9c0-.6.4-1 1-1Z" />
                </svg>
              </a>
              <a
                href={whatsappLink("¡Hola! Quiero consultar por equipamiento de pádel.")}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp de Padel Store MDQ"
                className="flex h-10 w-10 items-center justify-center border border-ivory/15 text-ivory/70 transition-colors hover:border-gold hover:text-gold"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <p className="eyebrow text-gold">Tienda</p>
            <ul className="mt-5 space-y-3">
              {shopLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-ivory/60 transition-colors hover:text-gold"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow text-gold">Ayuda</p>
            <ul className="mt-5 space-y-3">
              {helpLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-ivory/60 transition-colors hover:text-gold"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow text-gold">El local</p>
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex items-start gap-3 text-sm text-ivory/60 transition-colors hover:text-gold"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold/80" />
              {ADDRESS}
            </a>
            <a
              href={`mailto:${EMAIL}`}
              className="mt-3 flex items-center gap-3 text-sm text-ivory/60 transition-colors hover:text-gold"
            >
              <Mail className="h-4 w-4 shrink-0 text-gold/80" />
              {EMAIL}
            </a>
            <a
              href={whatsappLink("¡Hola! Quiero consultar disponibilidad y horarios.")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex items-center gap-3 text-sm text-ivory/60 transition-colors hover:text-gold"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-gold/80" />
              {WHATSAPP_DISPLAY}
            </a>
            <p className="mt-4 font-mono text-[10px] uppercase leading-relaxed tracking-[0.12em] text-ivory/35">
              Horarios de atención
              <br />
              consultanos por WhatsApp
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-6 border-t border-ivory/10 pt-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="eyebrow">Medios de pago</p>
            <p className="mt-2 text-xs text-ivory/50">
              Transferencia bancaria (20% OFF) · Visa · Mastercard · American Express · 6 cuotas
              sin interés
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ivory/35">
              Precios en ARS actualizados automáticamente según cotización oficial BCRA (USD): 1 USD = ${formatRate(usdRate)}
              {formattedDate ? ` · ${formattedDate}` : ""}
            </p>
          </div>
          <a
            href={whatsappLink("¡Hola! Quiero asesoramiento para elegir mi equipamiento.")}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex w-fit items-center gap-2 border-b border-gold/60 pb-1 text-xs font-bold uppercase tracking-[0.16em] text-gold"
          >
            Hablar con un asesor
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </div>

        <div className="mt-8 flex flex-col gap-2 text-[10px] uppercase tracking-[0.14em] text-ivory/30 md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} Padel Store MDQ · Mar del Plata, Argentina</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>Tienda de pádel · Paletas, calzado y equipamiento</span>
            <a
              href="/admin"
              rel="nofollow"
              className="inline-flex items-center gap-1.5 text-ivory/40 transition-colors hover:text-gold"
            >
              <Lock className="h-3 w-3" /> Administración
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
