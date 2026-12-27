import { useCallback, useMemo, useState } from "react";
import { Link } from "wouter";
import { Search } from "lucide-react";
import {
  MAPS_URL,
  categories,
  displayPrice,
  formatARS,
  installment,
  isUsdDisplay,
  isVisitorMode,
  whatsappLink,
  type CategorySlug,
  type Product,
} from "@/data/products";
import { useProducts } from "@/data/catalog";
import { useCart } from "@/context/CartContext";
import TrimmedImage from "@/components/TrimmedImage";
import SearchOverlay from "@/components/SearchOverlay";

/**
 * Paletas que abren la página simple mientras no haya ventas suficientes cargadas.
 * Cuando el negocio confirme sus cinco más vendidas: cambiar la lista y poner
 * PICKS_ARE_BEST_SELLERS en true, para que el título diga "más vendidas".
 */
const PICKS = [
  "paleta-adidas-metalbone-3-5-hrd-2026",
  "paleta-bullpadel-ionic-power-25",
  "paleta-trexx-dragon-ctrl-05-18k",
  "paleta-kombat-geo-18k",
  "paleta-bullpadel-bp10-evo-22",
];
const PICKS_ARE_BEST_SELLERS = false;
const SHOWN = 5;

function pickRackets(products: Product[]) {
  const rackets = products.filter((p) => p.category === "paletas");
  const sold = rackets
    .filter((p) => (p.soldUnits ?? 0) > 0 && (p.stock > 0 || p.priceOnRequest))
    .sort((a, b) => (b.soldUnits ?? 0) - (a.soldUnits ?? 0));
  if (sold.length >= SHOWN) return { list: sold.slice(0, SHOWN), bestSellers: true };

  const picks = PICKS.map((slug) => rackets.find((p) => p.slug === slug)).filter((p): p is Product => Boolean(p));
  const rest = rackets
    .filter((p) => !picks.includes(p) && p.stock > 0)
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  return {
    list: [...picks, ...rest].slice(0, SHOWN),
    bestSellers: PICKS_ARE_BEST_SELLERS && picks.length >= SHOWN,
  };
}

const cleanName = (product: Product) => product.shortName.replace(/^Paleta\s+/i, "");

function levelText(product: Product) {
  const text = product.levels.join(" y ").toLowerCase();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

function RacketCard({ product, big = false }: { product: Product; big?: boolean }) {
  const { add } = useCart();
  const href = `/producto/${product.slug}`;
  const onRequest = Boolean(product.priceOnRequest);
  const soldOut = !onRequest && product.stock === 0;
  const hasOptions = Boolean(product.sizes?.length || product.colors?.length);
  const canAdd = !onRequest && !soldOut && !hasOptions;
  const action = `mt-3 flex min-h-[46px] items-center justify-center rounded-[12px] px-3 text-center text-[15px] font-extrabold transition-colors ${
    big ? "bg-[#0b0b0d] text-white hover:bg-[#2c2a26]" : "border-2 border-[#0b0b0d] hover:bg-[#0b0b0d] hover:text-white"
  }`;

  return (
    <article
      className={`flex min-w-0 rounded-[18px] bg-[#ece6da] p-4 text-[#0b0b0d] ${
        big ? "items-center gap-4 lg:flex-col lg:items-stretch lg:p-5" : "flex-col gap-3 sm:flex-row"
      }`}
    >
      <Link
        href={href}
        aria-label={`Ver ${product.name}`}
        className={`flex shrink-0 items-center justify-center ${
          big ? "h-[250px] w-[40%] lg:h-[340px] lg:w-full" : "h-[170px] w-full sm:h-[236px] sm:w-[42%]"
        }`}
      >
        <TrimmedImage
          src={product.image}
          alt={product.name}
          fetchPriority={big ? "high" : undefined}
          className="h-full w-full object-contain"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col self-stretch lg:self-auto">
        <h2 className={`font-extrabold leading-tight ${big ? "text-xl" : "text-[17px]"}`}>
          <Link href={href} className="hover:underline">
            {cleanName(product)}
          </Link>
        </h2>
        <p className="mt-1 text-sm">{levelText(product)}</p>
        <div className="mt-auto pt-2">
          {onRequest ? (
            <p className={`font-display leading-tight ${big ? "text-3xl" : "text-2xl"}`}>
              {isVisitorMode() ? "Precio al lanzamiento" : "Consultar precio"}
            </p>
          ) : (
            <>
              <p className={`font-display leading-tight ${big ? "text-[32px] lg:text-[40px]" : "text-[27px]"}`}>
                {formatARS(displayPrice(product.price))}
              </p>
              <p className="text-sm leading-snug">{isUsdDisplay() ? "solo de contado" : "con transferencia"}</p>
              {!isUsdDisplay() && !soldOut ? (
                <p className="text-sm leading-snug">
                  6 cuotas de <span className="whitespace-nowrap">{formatARS(installment(product.price))}</span>
                </p>
              ) : null}
            </>
          )}
        </div>
        {canAdd ? (
          <button
            type="button"
            onClick={() => add(product.slug)}
            aria-label={`Agregar ${product.name} al carrito`}
            className={action}
          >
            {big ? "Agregar al carrito" : "Agregar"}
          </button>
        ) : onRequest ? (
          <a
            href={whatsappLink(`Hola, me interesa la ${product.name}. ¿Me pasás precio y disponibilidad?`)}
            target="_blank"
            rel="noopener noreferrer"
            className={action}
          >
            Consultar
          </a>
        ) : (
          <Link href={href} className={action}>
            {soldOut ? "Avisame" : "Ver opciones"}
          </Link>
        )}
      </div>
    </article>
  );
}

function CategoryTile({ slug, label, image }: { slug: CategorySlug; label: string; image: string }) {
  const [src, setSrc] = useState(`/api/site-images/home-${slug}`);
  return (
    <Link
      href={`/tienda/${slug}`}
      className="flex flex-col items-center gap-2.5 rounded-2xl bg-[#ece6da] px-2.5 pb-3 pt-3.5 font-extrabold text-[#0b0b0d] transition-colors hover:bg-white"
    >
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setSrc((value) => (value === image ? value : image))}
        className="h-[110px] w-full object-contain md:h-[120px]"
      />
      <span className="text-[15px] md:text-base">{label}</span>
    </Link>
  );
}

const sectionTitle = "font-display text-[clamp(32px,4.4vw,52px)] font-normal leading-[1.12]";

/** Inicio simple: paletas primero, test, categorías y local. */
export default function HomeSimple() {
  const products = useProducts();
  const { list, bestSellers } = useMemo(() => pickRackets(products), [products]);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const [first, ...others] = list;

  return (
    <div>
      <section className="container pb-12 pt-4 md:pb-14">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex h-[50px] w-full items-center overflow-hidden rounded-[12px] border border-ivory/20 bg-white text-left text-[#4a463d]"
        >
          <span className="flex-1 px-4">Buscá una paleta o marca</span>
          <span className="flex h-full w-14 items-center justify-center bg-gold text-on-gold">
            <Search className="h-5 w-5" strokeWidth={2.6} />
          </span>
        </button>

        <div className="mb-4 mt-5 flex flex-wrap items-baseline justify-between gap-x-6">
          <h1 className="font-display text-[clamp(32px,4.6vw,56px)] font-normal leading-[1.1] text-ivory">
            {bestSellers ? "Las paletas más vendidas" : "Paletas destacadas"}
          </h1>
          <Link href="/tienda/paletas" className="py-2 font-bold text-gold hover:underline">
            Ver todas las paletas
          </Link>
        </div>

        <div className="grid gap-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {first ? <RacketCard product={first} big /> : null}
          <div className="grid grid-cols-2 gap-3.5">
            {others.map((product) => (
              <RacketCard key={product.slug} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-gold text-on-gold">
        <div className="container flex flex-col items-start gap-3.5 py-11">
          <h2 className={sectionTitle}>¿No sabés cuál te va?</h2>
          <p className="max-w-md text-lg font-medium leading-snug">
            Contestá 3 preguntas y te mostramos las paletas que van con tu juego.
          </p>
          <Link
            href="/asesor"
            className="flex h-[54px] items-center rounded-[12px] bg-[#0b0b0d] px-7 text-[17px] font-extrabold text-white transition-colors hover:bg-[#2c2a26]"
          >
            Encontrar mi paleta
          </Link>
        </div>
      </section>

      <section className="container py-12 md:py-14">
        <h2 className={`${sectionTitle} mb-4 text-ivory`}>¿Qué estás buscando?</h2>
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
          {categories.map((category) => (
            <CategoryTile key={category.slug} slug={category.slug} label={category.label} image={category.image} />
          ))}
        </div>
      </section>

      <section className="border-t border-ivory/10">
        <div className="container flex flex-col items-start gap-3.5 py-12">
          <h2 className={`${sectionTitle} text-ivory`}>Somos de La Feliz</h2>
          <p className="max-w-xl text-[17px] leading-normal text-ivory/85">
            Somos de Mar del Plata, apasionados de nuestra ciudad y del pádel. Pasá por Neuquén 491 y probá la paleta
            antes de llevarla.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <a
              href={whatsappLink("¡Hola! Quiero hacer una consulta sobre equipamiento de pádel.")}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[50px] items-center rounded-[12px] bg-[#25d366] px-6 font-extrabold text-[#0b0b0d]"
            >
              Escribinos por WhatsApp
            </a>
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[50px] items-center rounded-[12px] border-2 border-gold px-6 font-extrabold text-ivory"
            >
              Cómo llegar
            </a>
          </div>
        </div>
      </section>

      <SearchOverlay open={searchOpen} onClose={closeSearch} />
    </div>
  );
}
