import { useCallback, useEffect, useRef, useState, type MouseEvent, type TouchEvent } from "react";
import { isVisitorMode } from "@/data/products";
import { GiftBow } from "./Christmas";
import { Plus, ArrowRight, ArrowUpRight, BellRing, ChevronLeft, ChevronRight } from "lucide-react";
import StockAlertDialog from "@/components/StockAlertDialog";
import { Link } from "wouter";
import {
  formatARS,
  installment,
  whatsappLink,
  type Product,
  isUsdDisplay,
  displayPrice,
} from "@/data/products";
import { useCart } from "@/context/CartContext";

const badgeStyles: Record<string, string> = {
  Preventa: "bg-ivory text-ink",
  Nuevo: "bg-gold text-on-gold",
  "Último stock": "bg-ink text-gold border border-gold/50",
  "Sin stock": "bg-ink/80 text-ivory/70 border border-ivory/25",
  Consultar: "bg-ink text-gold border border-gold/50",
};

export default function ProductCard({ product }: { product: Product }) {
  const { add } = useCart();
  const gallery = (product.images?.length ? product.images : [product.image]).slice(0, 10);
  const [slide, setSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const closeAlert = useCallback(() => setAlertOpen(false), []);
  const [manualOverride, setManualOverride] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const activeImage = gallery[slide] ?? product.image;
  const hasMultiple = gallery.length > 1;
  const priceOnRequest = Boolean(product.priceOnRequest);
  const soldOut = !priceOnRequest && product.stock === 0;
  const visitor = isVisitorMode();
  const badge = visitor ? product.badge : priceOnRequest ? "Consultar" : soldOut ? "Sin stock" : product.badge;
  const inquiry = whatsappLink(
    `Hola, me interesa la ${product.name}. ¿Me pasás precio y disponibilidad?`,
  );

  const stepSlide = (delta: number) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setManualOverride(true);
    setSlide((current) => (current + delta + gallery.length) % gallery.length);
  };

  const jumpSlide = (idx: number) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setManualOverride(true);
    setSlide(idx);
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple || touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) > 36) {
      setManualOverride(true);
      setSlide((current) => (current + (diff < 0 ? 1 : -1) + gallery.length) % gallery.length);
    }
  };

  useEffect(() => {
    if (!hasMultiple || !isHovered || manualOverride) return;
    const timer = window.setInterval(() => {
      setSlide((current) => (current + 1) % gallery.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [gallery.length, hasMultiple, isHovered, manualOverride]);

  return (
    <article
      className="group relative flex h-full min-w-0 flex-col border border-ivory/10 bg-ink-2/70 transition-colors duration-500 hover:border-gold/45"
      onMouseEnter={() => {
        setIsHovered(true);
        setManualOverride(false);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        setManualOverride(false);
      }}
    >
      <div
        className="relative overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <Link
          href={`/producto/${product.slug}`}
          className="relative block overflow-hidden"
          aria-label={`Ver ${product.name}`}
        >
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[radial-gradient(70%_60%_at_50%_35%,rgba(217,178,94,0.16),transparent_70%)]">
            <img
              src={activeImage}
              alt={`${product.name}${hasMultiple ? `, foto ${slide + 1} de ${gallery.length}` : ""}`}
              loading="lazy"
              className="h-full w-full object-contain px-5 pb-8 pt-5 drop-shadow-[0_22px_28px_rgba(0,0,0,0.55)] transition-transform duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.06]"
            />
            <GiftBow />
          </div>

          {badge ? (
            <span
              className={`absolute left-3 top-3 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] ${badgeStyles[badge]}`}
            >
              {badge}
            </span>
          ) : null}
          {product.promoPct && !priceOnRequest ? (
            <span className="absolute right-3 top-3 bg-[#c8372d] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white">
              Promo −{product.promoPct}%
            </span>
          ) : null}
        </Link>

        {hasMultiple ? (
          <>
            <button
              type="button"
              onClick={stepSlide(-1)}
              aria-label={`Imagen anterior de ${product.shortName}`}
              className="absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-ivory/20 bg-ink/80 text-ivory backdrop-blur-sm transition-all hover:border-gold hover:bg-gold hover:text-on-gold sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={stepSlide(1)}
              aria-label={`Siguiente imagen de ${product.shortName}`}
              className="absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-ivory/20 bg-ink/80 text-ivory backdrop-blur-sm transition-all hover:border-gold hover:bg-gold hover:text-on-gold sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="absolute inset-x-0 bottom-2 z-10 flex items-center justify-center gap-1">
              {gallery.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={jumpSlide(idx)}
                  aria-label={`Ver imagen ${idx + 1} de ${product.shortName}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === slide ? "w-4 bg-gold" : "w-1.5 bg-ivory/40 hover:bg-ivory/75"
                  }`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-4 pb-5 pt-1">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold/80">
          {product.brand}
        </span>
        <Link
          href={`/producto/${product.slug}`}
          className="mt-1.5 line-clamp-2 min-h-[2.6rem] text-sm font-semibold leading-snug text-ivory transition-colors group-hover:text-gold-light"
        >
          {product.shortName}
        </Link>
        {product.colors?.length ? (
          <div className="mt-2 space-y-1.5" aria-label={`${product.colors.length} colores disponibles`}>
            <div className="flex flex-wrap items-center gap-1.5">
              {product.colors.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={jumpSlide(c.imageIndex)}
                  title={c.name}
                  aria-label={`Ver color ${c.name}`}
                  className={`h-3.5 w-3.5 rounded-full border transition-transform hover:scale-125 ${
                    slide === c.imageIndex
                      ? "scale-110 border-gold ring-1 ring-gold/70"
                      : "border-ivory/35"
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
            {product.colors.find((c) => c.imageIndex === slide) ? (
              <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ivory/65">
                Color:{" "}
                <span className="text-gold">
                  {product.colors.find((c) => c.imageIndex === slide)?.name}
                </span>
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto pt-4">
          {priceOnRequest ? (
            <>
              <p className="font-display text-xl leading-none text-ivory sm:text-2xl">
                {visitor ? "Precio al lanzamiento" : "Consultar precio"}
              </p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ivory/45 sm:text-[10px]">
                {visitor ? "vista previa" : "precio y disponibilidad"}
              </p>
              <a
                href={inquiry}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Consultar precio y disponibilidad de ${product.name} por WhatsApp`}
                className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-gold/85 hover:text-gold"
              >
                Consultar por WhatsApp <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </>
          ) : (
            <>
              <p className="font-display text-xl leading-none text-ivory sm:text-2xl">
                {formatARS(displayPrice(product.price))}
              </p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ivory/45 sm:text-[10px]">
                {isUsdDisplay() ? "solo de contado" : "con transferencia"}
              </p>
              <div className="mt-3 flex items-end justify-between gap-2">
                {isUsdDisplay() ? (
                  <p className="text-[10px] leading-snug text-ivory/40 sm:text-[11px]">
                    {product.promoPct && product.listPrice ? (
                      <span className="line-through">{formatARS(product.listPrice)}</span>
                    ) : null}
                    {product.promoPct && soldOut ? " · " : null}
                    {soldOut ? "reponiendo stock" : null}
                  </p>
                ) : (
                  <p className="text-[10px] leading-snug text-ivory/40 sm:text-[11px]">
                    <span className="line-through">{formatARS(product.listPrice ?? product.price)}</span>
                    {!soldOut ? (
                      <>
                        {" · "}6 cuotas de {formatARS(installment(product.price))}
                      </>
                    ) : (
                      <> · reponiendo stock</>
                    )}
                  </p>
                )}
                {!soldOut ? (
                  product.sizes?.length || product.colors?.length ? (
                    <Link
                      href={`/producto/${product.slug}`}
                      aria-label={`Elegir opciones de ${product.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center border border-ivory/20 text-ivory transition-colors hover:border-gold hover:bg-gold hover:text-on-gold sm:h-9 sm:w-9"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => add(product.slug)}
                      aria-label={`Sumar ${product.name} al carrito`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center border border-ivory/20 text-ivory transition-colors hover:border-gold hover:bg-gold hover:text-on-gold sm:h-9 sm:w-9"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => setAlertOpen(true)}
                    aria-label={`Avisarme cuando ingrese ${product.name}`}
                    title="Avisame cuando ingrese"
                    className="flex h-8 shrink-0 items-center gap-1.5 border border-gold/40 px-2 font-mono text-[9px] uppercase tracking-[0.1em] text-gold transition-colors hover:bg-gold hover:text-on-gold sm:h-9 sm:px-2.5"
                  >
                    <BellRing className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Avisame</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {soldOut ? (
        <StockAlertDialog open={alertOpen} onClose={closeAlert} slug={product.slug} productName={product.name} />
      ) : null}
    </article>
  );
}
