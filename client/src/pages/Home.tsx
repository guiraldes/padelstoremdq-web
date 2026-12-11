import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowDown,
  ArrowUpRight,
  BadgeCheck,
  CreditCard,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
} from "lucide-react";
import {
  ADDRESS,
  categoryCount,
  categories,
  whatsappLink,
} from "@/data/products";
import { useProducts } from "@/data/catalog";
import ProductCard from "@/components/ProductCard";
import SectionHeading from "@/components/SectionHeading";
import Reveal from "@/components/Reveal";
import BrandMarquee from "@/components/BrandMarquee";

const benefits = [
  {
    icon: CreditCard,
    title: "20% OFF por transferencia",
    text: "El mejor precio, directo. Sin cupones ni vueltas.",
  },
  {
    icon: BadgeCheck,
    title: "6 cuotas sin interés",
    text: "Con las principales tarjetas del país.",
  },
  {
    icon: Truck,
    title: "Envíos a todo el país",
    text: "Despachamos desde Mar del Plata en 24/48 h.",
  },
  {
    icon: Store,
    title: "Retiro en el local",
    text: "Neuquén 491. Probá antes de llevarte.",
  },
];

function CircularBadge() {
  return (
    <div className="pointer-events-none absolute -left-4 top-4 z-20 hidden h-28 w-28 md:block lg:-left-10 lg:h-32 lg:w-32">
      <div className="absolute inset-0 rounded-full border border-gold/25" />
      <div className="absolute inset-2 rounded-full bg-ink/60 backdrop-blur-sm" />
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full animate-spin-slow">
        <defs>
          <path id="badge-path" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text fill="#d9b25e" fontSize="7.6" letterSpacing="2.6" fontFamily="JetBrains Mono, monospace">
          <textPath href="#badge-path" startOffset="0%">
            PADEL STORE MDQ · MAR DEL PLATA · PADEL STORE MDQ ·
          </textPath>
        </text>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <Sparkles className="h-6 w-6 text-gold" />
      </div>
    </div>
  );
}

/**
 * Foto de portada de una categoría: producto recortado sin fondo (se carga desde el panel
 * de imágenes del sitio); si todavía no hay, usa la foto anterior.
 */
function CategoryPhoto({ slug, fallback, className }: { slug: string; fallback: string; className: string }) {
  const [src, setSrc] = useState(`/api/site-images/home-${slug}`);
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      onError={() => setSrc((current) => (current === fallback ? current : fallback))}
      className={className}
    />
  );
}

export default function Home() {
  const products = useProducts();
  const featured = products.filter((p) => p.featured).slice(0, 4);
  const newcomers = products.filter((p) => p.stock > 0).slice(0, 8);
  return (
    <div>
      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <img
            src="/img/court-night.webp"
            alt=""
            aria-hidden="true"
            className="hero-photo h-full w-full object-cover object-center opacity-55"
          />
          <div className="hero-veil hero-veil-a absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/35" />
          <div className="hero-veil hero-veil-b absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/60" />
          <div className="court-grid absolute inset-0 opacity-25" />
        </div>

        <div className="container relative grid min-h-[calc(100vh-112px)] items-center xl:min-h-[calc(100vh-160px)] gap-10 py-14 lg:grid-cols-[1.08fr_0.92fr] lg:py-20">
          <div className="relative z-10 min-w-0">
            <Reveal>
              <div className="flex items-center gap-3">
                <span className="h-px w-12 bg-gold" />
                <span className="eyebrow text-gold/90">
                  Mar del Plata · Temporada 2026
                </span>
              </div>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="display mt-6 text-[clamp(3.8rem,9vw,8.6rem)] text-ivory">
                Tu juego
                <br />
                merece <span className="gold-text">oro.</span>
              </h1>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-7 max-w-md text-base leading-relaxed text-ivory/65">
                Paletas, calzado y equipamiento de pádel de las mejores marcas, elegido con
                criterio y asesorado por jugadores. En Mar del Plata, para todo el país.
              </p>
            </Reveal>

            <Reveal delay={240}>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/tienda"
                  className="gold-button inline-flex items-center justify-center gap-2 px-7 py-4 text-xs"
                >
                  Ver catálogo
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/asesor"
                  className="ghost-button inline-flex items-center justify-center gap-2 px-7 py-4 text-xs"
                >
                  Encontrá tu paleta
                </Link>
              </div>
            </Reveal>

            <Reveal delay={320}>
              <dl className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-ivory/12 pt-6">
                {[
                  ["+15", "marcas en cancha"],
                  ["6", "cuotas sin interés"],
                  ["24/48 h", "despacho nacional"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="display text-2xl text-gold md:text-3xl">{value}</dt>
                    <dd className="mt-1 font-mono text-[9px] uppercase leading-relaxed tracking-[0.14em] text-ivory/45">
                      {label}
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          {/* Emblema principal + tarjeta editorial integrada debajo sin superposición */}
          <div className="relative z-10 mx-auto flex w-full max-w-md min-w-0 flex-col items-center lg:max-w-[520px]">
            <div className="relative aspect-square w-full">
              <div className="absolute inset-6 animate-glow rounded-full bg-[radial-gradient(circle,rgba(217,178,94,0.35),rgba(217,178,94,0.06)_55%,transparent_72%)]" />
              <div className="absolute inset-10 rounded-full border border-gold/15" />
              <div className="absolute inset-16 rounded-full border border-ivory/8" />

              <CircularBadge />

              <Link
                href="/tienda"
                aria-label="Explorar el catálogo de Padel Store MDQ"
                className="group absolute inset-0"
              >
                <img
                  src="/img/padelstoremdq-logo.webp"
                  alt="Logo oficial de Padel Store MDQ"
                  className="animate-float h-full w-full object-contain p-3 drop-shadow-[0_24px_42px_rgba(0,0,0,0.42)] transition-transform duration-700 group-hover:scale-[1.03] sm:p-5"
                />
              </Link>

              <p className="pointer-events-none absolute -right-2 top-1/2 hidden origin-right -rotate-90 font-mono text-[9px] uppercase tracking-[0.4em] text-ivory/30 lg:block">
                Padel Store MDQ · Mar del Plata
              </p>
            </div>

            <Link
              href="/tienda"
              aria-label="Ver catálogo de productos"
              className="group mt-3 flex w-full items-center justify-between gap-4 border border-ivory/12 bg-ink/80 px-5 py-4 shadow-[0_14px_36px_rgba(0,0,0,0.32)] backdrop-blur-md transition-colors hover:border-gold/50"
            >
              <div className="min-w-0">
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-gold">
                  PadelStoreMDQ · Mar del Plata
                </p>
                <p className="mt-1 text-sm font-bold leading-snug text-ivory">
                  Tu próximo punto empieza acá.
                </p>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ivory/50">
                  Equipamiento y asesoramiento para disfrutar cada punto
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-ivory/20 text-ivory transition-colors group-hover:border-gold group-hover:bg-gold group-hover:text-on-gold">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </div>

        <div className="container relative pb-8">
          <div className="flex items-center justify-between border-t border-ivory/10 pt-4">
            <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-ivory/35">
              <ArrowDown className="h-3 w-3" /> Deslizá
            </span>
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-gold/70 sm:inline">
              20% OFF transferencia · 6 cuotas sin interés
            </span>
          </div>
        </div>
      </section>

      <BrandMarquee />

      {/* BENEFICIOS */}
      <section className="border-b border-ivory/10 bg-ink">
        <div className="container grid gap-px py-2 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((benefit, index) => (
            <Reveal key={benefit.title} delay={index * 70}>
              <div className="flex items-start gap-4 px-2 py-7 lg:px-6">
                <benefit.icon className="mt-0.5 h-6 w-6 shrink-0 text-gold" strokeWidth={1.4} />
                <div>
                  <p className="text-sm font-bold text-ivory">{benefit.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ivory/45">{benefit.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CATEGORÍAS */}
      <section className="relative py-20 md:py-28">
        <div className="container">
          <SectionHeading
            index="01"
            label="Qué buscás"
            title="Elegí tu"
            accent="arsenal."
            description="Cinco categorías, un mismo criterio: que cada peso que invertís se traduzca en cancha."
            link={{ href: "/tienda", label: "Ver todo el catálogo" }}
          />

          <div className="mt-12 grid gap-3 lg:grid-cols-12 lg:grid-rows-2">
            <Reveal className="lg:col-span-7 lg:row-span-2">
              <Link
                href="/tienda/paletas"
                className="group relative flex h-full min-h-[340px] flex-col justify-end overflow-hidden border border-ivory/12 bg-ink-2 p-7 md:min-h-[520px] md:p-9"
              >
                <CategoryPhoto
                  slug="paletas"
                  fallback={categories[0].image}
                  className="absolute inset-x-0 top-0 h-[78%] w-full object-contain p-8 drop-shadow-[0_24px_40px_rgba(0,0,0,0.35)] transition-transform duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-1 group-hover:scale-[1.04] md:p-12"
                />
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink-2 via-ink-2/70 to-transparent" />
                <div className="absolute right-6 top-6 font-mono text-[10px] uppercase tracking-[0.2em] text-gold/80">
                  {categoryCount("paletas")} modelos
                </div>
                <div className="relative">
                  <p className="eyebrow text-gold">{categories[0].eyebrow}</p>
                  <h3 className="display mt-2 text-5xl text-ivory md:text-7xl">
                    {categories[0].label}
                  </h3>
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-ivory/60">
                    {categories[0].blurb}
                  </p>
                  <span className="mt-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-ivory">
                    Explorar
                    <ArrowUpRight className="h-4 w-4 text-gold transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            </Reveal>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5 lg:row-span-2">
              {categories.slice(1).map((category, index) => (
                <Reveal key={category.slug} delay={index * 60} className="h-full">
                  <Link
                    href={`/tienda/${category.slug}`}
                    className="group relative flex h-full min-h-[170px] items-end overflow-hidden border border-ivory/12 bg-ink-2 p-5 lg:min-h-[250px]"
                  >
                    <CategoryPhoto
                      slug={category.slug}
                      fallback={category.image}
                      className="absolute bottom-3 right-3 top-3 w-[58%] object-contain object-right drop-shadow-[0_16px_26px_rgba(0,0,0,0.35)] transition-transform duration-700 group-hover:-translate-y-1 group-hover:scale-[1.05]"
                    />
                    <div className="relative w-full">
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-gold/80">
                          {category.eyebrow}
                        </p>
                        <span className="font-mono text-[9px] uppercase text-ivory/40">
                          {categoryCount(category.slug) === 0
                            ? "a pedido"
                            : categoryCount(category.slug)}
                        </span>
                      </div>
                      <h3 className="display mt-1 text-2xl text-ivory md:text-3xl">
                        {category.label}
                      </h3>
                    </div>
                    <ArrowUpRight className="absolute right-5 top-5 h-4 w-4 text-ivory/50 transition-colors group-hover:text-gold" />
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* DESTACADOS */}
      <section className="relative border-y border-ivory/10 bg-ink-2/40 py-20 md:py-28">
        <div className="container">
          <SectionHeading
            index="02"
            label="Selección del local"
            title="Las que"
            accent="todos quieren."
            description="Stock real, pocas unidades y las marcas que hoy están definiendo el pádel. Si te gusta, no la dudes."
            link={{ href: "/tienda", label: "Ver catálogo completo" }}
          />
          <div className="mt-12 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {featured.map((product, index) => (
              <Reveal key={product.slug} delay={index * 70}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ASESORAMIENTO */}
      <section className="relative overflow-hidden py-20 md:py-28">
        <div className="container grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <Reveal>
            <div className="relative">
              <div className="absolute -left-3 -top-3 h-full w-full border border-gold/30" />
              <img
                src="/img/racket-wall.webp"
                alt="Paletas de pádel exhibidas en una pared oscura con luz dorada"
                className="relative h-[420px] w-full object-cover md:h-[540px]"
                loading="lazy"
              />
              <div className="absolute bottom-5 left-5 border border-ivory/20 bg-ink/85 px-4 py-3 backdrop-blur-md">
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-gold">
                  Atención personalizada
                </p>
                <p className="mt-1 text-sm text-ivory">Te escuchamos antes de venderte.</p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div>
              <div className="flex items-center gap-3">
                <span className="eyebrow text-gold">03</span>
                <span className="h-px w-10 bg-gold/50" />
                <span className="eyebrow">Asesoramiento</span>
              </div>
              <h2 className="display mt-5 text-[clamp(2.6rem,5vw,4.4rem)] text-ivory">
                No vendemos paletas.
                <br />
                <span className="gold-text">Armamos tu juego.</span>
              </h2>
              <p className="mt-6 max-w-lg text-sm leading-relaxed text-ivory/60 md:text-base">
                Una paleta equivocada te cuesta meses de cancha. Por eso arrancamos por lo
                importante: cómo jugás, cuánto entrenás y qué buscás mejorar. Después elegimos.
              </p>

              <ol className="mt-8 space-y-0 border-t border-ivory/10">
                {[
                  ["01", "Contanos cómo jugás", "Nivel, frecuencia y lesiones que querés evitar."],
                  ["02", "Elegimos juntos", "Forma, balance y núcleo según tu estilo."],
                  ["03", "Probá y ajustá", "Si no te cierra, lo revisamos con vos."],
                ].map(([num, title, text]) => (
                  <li
                    key={num}
                    className="flex gap-5 border-b border-ivory/10 py-5 transition-colors hover:border-gold/40"
                  >
                    <span className="font-mono text-[10px] tracking-[0.16em] text-gold/70">
                      {num}
                    </span>
                    <div>
                      <p className="text-sm font-bold uppercase tracking-[0.08em] text-ivory">
                        {title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ivory/45">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <Link
                href="/asesor"
                className="gold-button mt-8 inline-flex items-center gap-2 px-7 py-4 text-xs"
              >
                Empezar el asesoramiento
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* BANNER TRANSFERENCIA */}
      <section className="relative isolate overflow-hidden border-y border-ivory/10">
        <img
          src="/img/player-smash.webp"
          alt=""
          aria-hidden="true"
          className="photo-dim absolute inset-0 -z-10 h-full w-full object-cover object-center opacity-45"
        />
        <div className="photo-veil absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/85 to-ink/40" />

        <div className="container grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="eyebrow text-gold">Beneficio exclusivo</p>
            <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2">
              <span className="display text-[clamp(4rem,10vw,8rem)] leading-[0.8] text-gold">
                20%
              </span>
              <span className="display pb-2 text-[clamp(2rem,5vw,3.6rem)] text-ivory">OFF</span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ivory/65 md:text-base">
              Pagando por transferencia bancaria. El precio que ves en el catálogo ya incluye
              el descuento: sin códigos ni letra chica.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:w-[420px]">
            {[
              { icon: CreditCard, title: "6 cuotas sin interés", text: "Con tarjetas bancarias." },
              { icon: Truck, title: "Envíos a todo el país", text: "Cotizamos con tu código postal." },
              { icon: ShieldCheck, title: "Producto original", text: "Garantía y respaldo de marca." },
              { icon: PackageCheck, title: "Stock real", text: "Lo que ves, está en el local." },
            ].map((item) => (
              <div
                key={item.title}
                className="border border-ivory/15 bg-ink/60 p-4 backdrop-blur-sm"
              >
                <item.icon className="h-5 w-5 text-gold" strokeWidth={1.5} />
                <p className="mt-3 text-xs font-bold uppercase tracking-[0.08em] text-ivory">
                  {item.title}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ivory/45">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATÁLOGO */}
      <section className="py-20 md:py-28">
        <div className="container">
          <SectionHeading
            index="04"
            label="Nuevos ingresos"
            title="Recién"
            accent="llegadas."
            description="Lo último que entró al local. Reponemos seguido: si algo no está, preguntanos."
            link={{ href: "/tienda", label: "Ver los 21 productos" }}
          />
          <div className="mt-12 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {newcomers.map((product, index) => (
              <Reveal key={product.slug} delay={(index % 4) * 60}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ASESOR TEASER */}
      <section className="relative overflow-hidden border-y border-ivory/10 bg-ink-2/50">
        <div className="container grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <div className="relative">
              <img
                src="/img/ball-detail.webp"
                alt="Pelota de pádel sobre la cancha con luz dorada"
                className="h-[300px] w-full object-cover md:h-[380px]"
                loading="lazy"
              />
              <div className="absolute inset-0 border border-ivory/15" />
              <div className="absolute -bottom-4 -right-3 bg-gold px-5 py-3 text-ink md:-right-6">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em]">3 preguntas</p>
                <p className="display text-2xl leading-none">1 paleta justa</p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div>
              <p className="eyebrow text-gold">Asesor inteligente</p>
              <h2 className="display mt-4 text-[clamp(2.4rem,5vw,4.2rem)] text-ivory">
                Encontrá tu paleta
                <br />
                en <span className="gold-text">90 segundos.</span>
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-ivory/60">
                Respondé tres preguntas y te mostramos las paletas del catálogo que mejor se
                adaptan a tu nivel, tu estilo y tu presupuesto.
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                {["Tu nivel", "Tu estilo", "Tu presupuesto"].map((chip) => (
                  <span
                    key={chip}
                    className="border border-ivory/15 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/60"
                  >
                    {chip}
                  </span>
                ))}
              </div>
              <Link
                href="/asesor"
                className="mt-8 inline-flex items-center gap-2 border-b border-gold pb-1 text-xs font-bold uppercase tracking-[0.16em] text-gold"
              >
                Hacer el test
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* LOCAL */}
      <section className="py-20 md:py-28">
        <div className="container grid gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <div>
              <div className="flex items-center gap-3">
                <span className="eyebrow text-gold">06</span>
                <span className="h-px w-10 bg-gold/50" />
                <span className="eyebrow">El local</span>
              </div>
              <h2 className="display mt-5 text-[clamp(2.6rem,5vw,4.4rem)] text-ivory">
                Estamos en
                <br />
                <span className="gold-text">Mar del Plata.</span>
              </h2>
              <p className="mt-6 max-w-md text-sm leading-relaxed text-ivory/60 md:text-base">
                Venite a Neuquén 491. Podés ver las paletas en mano, comparar balances y
                llevarte la que realmente te sirve. Si estás lejos, te asesoramos por WhatsApp
                igual.
              </p>

              <div className="mt-8 space-y-4 border-t border-ivory/10 pt-6">
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Neuqu%C3%A9n+491,+Mar+del+Plata"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 text-sm text-ivory/70 transition-colors hover:text-gold"
                >
                  <MapPin className="mt-0.5 h-4 w-4 text-gold" />
                  {ADDRESS}
                </a>
                <p className="flex items-start gap-3 text-sm text-ivory/50">
                  <Store className="mt-0.5 h-4 w-4 text-gold" />
                  Retiro sin costo coordinando por WhatsApp.
                </p>
              </div>

              <a
                href={whatsappLink("¡Hola! Quiero coordinar para pasar por el local de Neuquén 491.")}
                target="_blank"
                rel="noopener noreferrer"
                className="gold-button mt-8 inline-flex items-center gap-2 px-7 py-4 text-xs"
              >
                Coordinar una visita
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="relative h-[360px] w-full border border-ivory/15 md:h-full md:min-h-[460px]">
              <iframe
                title="Ubicación de Padel Store MDQ en Neuquén 491, Mar del Plata"
                src="https://www.google.com/maps?q=Neuquen%20491,%20Mar%20del%20Plata,%20Argentina&z=16&output=embed"
                className="h-full w-full grayscale-[35%] contrast-[1.05]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="pointer-events-none absolute inset-0 border border-gold/20" />
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
