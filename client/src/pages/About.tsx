import { Link } from "wouter";
import { ArrowUpRight, MapPin, MessageCircle, Target, Users } from "lucide-react";
import { ADDRESS, whatsappLink } from "@/data/products";
import Reveal from "@/components/Reveal";

const values = [
  {
    icon: Target,
    title: "Criterio antes que catálogo",
    text: "No sumamos todo lo que existe: elegimos lo que funciona para cada nivel de juego.",
  },
  {
    icon: Users,
    title: "Atención de club",
    text: "Te escuchamos, te explicamos las diferencias y te acompañamos después de la compra.",
  },
  {
    icon: MapPin,
    title: "Raíz marplatense",
    text: "Nacimos en Mar del Plata y despachamos a todo el país sin perder el trato cercano.",
  },
];

export default function About() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-ivory/10">
        <img
          src="/img/court-night.webp"
          alt=""
          aria-hidden="true"
          className="photo-dim absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="photo-veil absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/50" />
        <div className="container relative py-16 md:py-24">
          <div className="flex items-center gap-3">
            <span className="h-px w-12 bg-gold" />
            <span className="eyebrow text-gold">Nosotros</span>
          </div>
          <h1 className="display mt-5 max-w-4xl text-[clamp(2.8rem,7vw,6rem)] text-ivory">
            Vivimos el pádel con la misma intensidad que <span className="gold-text">vos.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-ivory/60 md:text-base">
            Somos Padel Store MDQ, una tienda de Mar del Plata especializada en paletas,
            indumentaria y accesorios de las mejores marcas del mercado.
          </p>
        </div>
      </section>

      <section className="container grid gap-12 py-16 md:py-24 lg:grid-cols-[1fr_0.9fr] lg:gap-20">
        <Reveal>
          <div className="space-y-5 text-sm leading-relaxed text-ivory/60 md:text-base">
            <p>
              Nacimos con un objetivo claro: ofrecer productos de calidad, asesoramiento real y
              una experiencia de compra a la altura de un jugador exigente.
            </p>
            <p>
              Seleccionamos cada paleta, cada zapatilla y cada bolso pensando en los distintos
              niveles de juego: desde quienes están dando sus primeros pasos hasta jugadores
              avanzados que buscan máximo rendimiento.
            </p>
            <p>
              Creemos que elegir el equipamiento correcto hace la diferencia. Por eso no solo
              vendemos productos: te acompañamos para que tomes la mejor decisión según tu
              estilo de juego.
            </p>
            <p className="border-l border-gold/60 pl-5 font-display text-2xl uppercase leading-tight text-ivory">
              Calidad, confianza y una atención personalizada que marca la diferencia.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-4 border-t border-ivory/10 pt-8">
            {[
              ["+15", "marcas"],
              ["21", "productos en stock"],
              ["24/48 h", "despacho"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="display text-3xl text-gold">{value}</p>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/40">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={100}>
          <div className="relative">
            <div className="absolute -right-3 -top-3 h-full w-full border border-gold/30" />
            <img
              src="/img/racket-wall.webp"
              alt="Paletas exhibidas en una pared oscura iluminada con luz cálida"
              className="relative h-[440px] w-full object-cover md:h-[560px]"
              loading="lazy"
            />
            <div className="absolute bottom-6 left-6 right-6 border border-ivory/20 bg-ink/85 p-5 backdrop-blur-md">
              <p className="eyebrow text-gold">Nuestro compromiso</p>
              <p className="mt-2 text-sm leading-relaxed text-ivory/75">
                Que te vayas con la paleta correcta, no con la más cara.
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="border-y border-ivory/10 bg-ink-2/40 py-16 md:py-20">
        <div className="container">
          <p className="eyebrow text-gold">Cómo trabajamos</p>
          <h2 className="display mt-3 text-[clamp(2.2rem,4.5vw,3.8rem)] text-ivory">
            Tres cosas que no negociamos
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {values.map((value, index) => (
              <Reveal key={value.title} delay={index * 80}>
                <div className="h-full border border-ivory/12 p-6">
                  <value.icon className="h-6 w-6 text-gold" strokeWidth={1.4} />
                  <p className="display mt-5 text-xl text-ivory">{value.title}</p>
                  <p className="mt-2 text-xs leading-relaxed text-ivory/50">{value.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-16 md:py-20">
        <div className="flex flex-col items-start justify-between gap-8 border border-gold/25 bg-gold/[0.06] p-8 md:flex-row md:items-center md:p-12">
          <div>
            <p className="eyebrow text-gold">El local</p>
            <h2 className="display mt-3 text-[clamp(2rem,4vw,3.2rem)] text-ivory">
              Neuquén 491, Mar del Plata
            </h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-ivory/55">
              <MapPin className="h-4 w-4 text-gold" /> {ADDRESS}
            </p>
            <p className="mt-1 text-xs text-ivory/40">
              Horarios de atención: consultanos por WhatsApp y coordinamos tu visita.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              href={whatsappLink("¡Hola! Quiero coordinar una visita al local de Neuquén 491.")}
              target="_blank"
              rel="noopener noreferrer"
              className="gold-button inline-flex items-center justify-center gap-2 px-6 py-3.5 text-[10px]"
            >
              <MessageCircle className="h-4 w-4" /> Coordinar visita
            </a>
            <Link
              href="/tienda"
              className="ghost-button inline-flex items-center justify-center gap-2 px-6 py-3.5 text-[10px]"
            >
              Ver catálogo <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
