import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import useEmblaCarousel from "embla-carousel-react";
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  BadgeCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Layers,
  Minus,
  Pause,
  Play,
  Plus,
  Ruler,
  Scale,
  Shapes,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
  BellRing,
} from "lucide-react";
import ShareButton from "@/components/ShareButton";
import StockAlertDialog from "@/components/StockAlertDialog";
import {
  formatARS,
  getCategory,
  getProduct,
  installment,
  relatedProducts,
  transferPrice,
  whatsappLink,
  type Product,
  isUsdDisplay,
  displayPrice,
  isVisitorMode,
} from "@/data/products";
import { useCart } from "@/context/CartContext";
import { splitColor } from "@shared/colors";
import ImageLightbox from "@/components/ImageLightbox";
import { useCatalogLoaded, useProducts } from "@/data/catalog";
import { useMoney } from "@/context/CurrencyContext";
import ProductCard from "@/components/ProductCard";
import Reveal from "@/components/Reveal";

function normalizeSpecKey(label: string) {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function buildCompleteSpecs(product: Product, categoryLabel?: string) {
  const rows: { label: string; value: string }[] = [];
  const seen = new Set<string>();

  const pushSpec = (label: string, value?: string | null) => {
    const cleanValue = String(value ?? "").trim();
    if (!cleanValue) return;
    const key = normalizeSpecKey(label);
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ label, value: cleanValue });
  };

  pushSpec("Marca", product.brand);
  pushSpec("Categoría", categoryLabel);
  if (product.category === "indumentaria") {
    pushSpec("Composición", product.material);
    pushSpec("Corte", product.shape);
    pushSpec("Tecnología", product.balance);
    pushSpec("Cuello", product.core);
  } else {
    pushSpec("Forma", product.shape);
    pushSpec("Balance", product.balance);
    pushSpec("Núcleo", product.core);
    pushSpec("Material de caras", product.material);
  }
  if (product.levels?.length) {
    if (product.category !== "indumentaria") {
      pushSpec("Nivel de juego", product.levels.join(" / "));
    }
  }
  if (product.colors?.length) {
    pushSpec("Colores", product.colors.map((c) => c.name).join(", "));
  }

  for (const spec of product.specs ?? []) {
    const key = normalizeSpecKey(spec.label);
    if ((key === "cara" || key === "caras" || key === "material") && seen.has("material de caras")) {
      continue;
    }
    if ((key === "nivel" || key === "nivel recomendado") && seen.has("nivel de juego")) {
      continue;
    }
    if ((key === "goma" || key === "nucleo / goma") && seen.has("nucleo")) {
      continue;
    }
    pushSpec(spec.label, spec.value);
  }

  return rows;
}

export default function ProductDetail() {
  const params = useParams<{ slug: string }>();
  const catalog = useProducts();
  const catalogLoaded = useCatalogLoaded();
  const product = useMemo(() => getProduct(params.slug), [catalog, params.slug]);
  const { add } = useCart();
  const { usdRate, exchangeRate } = useMoney();

  const [size, setSize] = useState<number | string | undefined>(undefined);
  const [selectedColor, setSelectedColor] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [colorError, setColorError] = useState(false);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const closeAlert = useCallback(() => setAlertOpen(false), []);
  const [imageIndex, setImageIndex] = useState(0);
  /** Foto abierta a pantalla completa (null = cerrado). */
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [autoPlay, setAutoPlay] = useState(true);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [interactionTick, setInteractionTick] = useState(0);
  const variantSectionRef = useRef<HTMLDivElement>(null);

  const gallery = useMemo(() => {
    if (!product) return [];
    const list = product.images?.length ? product.images : [product.image];
    return list.slice(0, 10);
  }, [product]);

  const hasCarousel = gallery.length > 1;
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: hasCarousel,
    align: "center",
    dragFree: false,
  });

  useEffect(() => {
    setSize(undefined);
    setSelectedColor(undefined);
    setQty(1);
    setSizeError(false);
    setColorError(false);
    setShowSizeGuide(false);
    setAlertOpen(false);
    setImageIndex(0);
    setAutoPlay(true);
    setIsHoverPaused(false);
    setInteractionTick(0);
    emblaApi?.scrollTo(0, true);
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [params.slug, emblaApi]);

  useEffect(() => {
    if (!showSizeGuide) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowSizeGuide(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showSizeGuide]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      setImageIndex(emblaApi.selectedScrollSnap());
    };
    const onPointerDown = () => {
      setInteractionTick((n) => n + 1);
    };
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    emblaApi.on("pointerDown", onPointerDown);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
      emblaApi.off("pointerDown", onPointerDown);
    };
  }, [emblaApi]);

  const scrollPrev = useCallback(() => {
    if (!hasCarousel) return;
    setInteractionTick((n) => n + 1);
    if (emblaApi) {
      emblaApi.scrollPrev();
    } else {
      setImageIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
    }
  }, [emblaApi, gallery.length, hasCarousel]);

  const scrollNext = useCallback(() => {
    if (!hasCarousel) return;
    setInteractionTick((n) => n + 1);
    if (emblaApi) {
      emblaApi.scrollNext();
    } else {
      setImageIndex((prev) => (prev + 1) % gallery.length);
    }
  }, [emblaApi, gallery.length, hasCarousel]);

  const scrollTo = useCallback(
    (index: number) => {
      setInteractionTick((n) => n + 1);
      setImageIndex(index);
      emblaApi?.scrollTo(index);
    },
    [emblaApi],
  );

  useEffect(() => {
    if (!hasCarousel || !autoPlay || isHoverPaused) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      if (emblaApi) {
        emblaApi.scrollNext();
      } else {
        setImageIndex((prev) => (prev + 1) % gallery.length);
      }
    }, 3800);

    return () => window.clearInterval(timer);
  }, [autoPlay, emblaApi, gallery.length, hasCarousel, interactionTick, isHoverPaused]);

  useEffect(() => {
    if (!hasCarousel) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        scrollPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        scrollNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasCarousel, scrollNext, scrollPrev]);

  const related = useMemo(() => (product ? relatedProducts(product) : []), [product]);

  if (!product) {
    if (!catalogLoaded) {
      return (
        <div className="container flex min-h-[60vh] flex-col items-center justify-center text-center">
          <p className="eyebrow text-gold">Catálogo</p>
          <p className="display mt-2 text-3xl text-ivory">Cargando producto…</p>
        </div>
      );
    }
    return (
      <div className="container flex min-h-[60vh] flex-col items-center justify-center text-center">
        <p className="display text-5xl text-ivory">No está en cancha</p>
        <p className="mt-3 max-w-sm text-sm text-ivory/50">
          No encontramos este producto. Puede que ya se haya vendido o que el enlace esté mal.
        </p>
        <Link href="/tienda" className="gold-button mt-7 px-6 py-3 text-xs">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  const category = getCategory(product.category);
  const priceOnRequest = Boolean(product.priceOnRequest);
  const soldOut = !priceOnRequest && product.stock === 0;
  const transfer = displayPrice(product.price);
  const savings = product.price - transferPrice(product.price);
  const completeSpecs = buildCompleteSpecs(product, category?.label);

  const findSpec = (candidates: string[]) => {
    const found = completeSpecs.find((item) =>
      candidates.includes(normalizeSpecKey(item.label)),
    );
    return found?.value;
  };

  const isApparel = product.category === "indumentaria";
  const highlightCards = (
    isApparel
      ? [
          { icon: Shapes, label: "Corte", value: product.shape || findSpec(["calce", "corte"]) },
          { icon: Sparkles, label: "Tecnología", value: product.balance || findSpec(["tecnologia"]) },
          { icon: Layers, label: "Composición", value: product.material || findSpec(["composicion"]) },
          { icon: BadgeCheck, label: "Cuello", value: product.core || findSpec(["cuello"]) },
          {
            icon: Award,
            label: "Colores",
            value: product.colors?.length ? `${product.colors.length} variantes` : undefined,
          },
        ]
      : [
          { icon: Shapes, label: "Forma", value: product.shape || findSpec(["forma"]) },
          { icon: Scale, label: "Balance", value: product.balance || findSpec(["balance"]) },
          { icon: Sparkles, label: "Núcleo", value: product.core || findSpec(["nucleo", "goma"]) },
          {
            icon: Layers,
            label: "Caras",
            value: product.material || findSpec(["material de caras", "cara", "caras", "material"]),
          },
          {
            icon: Award,
            label: "Nivel",
            value: product.levels?.length ? product.levels.join(" · ") : findSpec(["nivel de juego", "nivel"]),
          },
          {
            icon: BadgeCheck,
            label: "Peso / Perfil",
            value:
              findSpec(["peso"]) && findSpec(["perfil", "grosor"])
                ? `${findSpec(["peso"])} · ${findSpec(["perfil", "grosor"])}`
                : findSpec(["peso"]) || findSpec(["perfil", "grosor"]) || findSpec(["superficie", "acabado"]),
          },
        ]
  ).filter((item) => Boolean(item.value));

  const detailedDescription =
    product.description &&
    product.description.trim().length > 20 &&
    product.description.trim() !== product.summary.trim()
      ? product.description.trim()
      : null;

  const formattedRateDate = (() => {
    const parts = (exchangeRate.date || "").split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : exchangeRate.date;
  })();

  const handleAdd = () => {
    const needsColor = Boolean(product.colors?.length);
    const needsSize = Boolean(product.sizes?.length);
    const missingColor = needsColor && !selectedColor;
    const missingSize = needsSize && !size;
    if (missingColor || missingSize) {
      setColorError(missingColor);
      setSizeError(missingSize);
      variantSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setColorError(false);
    setSizeError(false);
    add(product.slug, qty, size, selectedColor);
  };

  const activeColorVariant = product.colors?.find((c) => c.imageIndex === imageIndex);
  const selectedColorVariant = selectedColor
    ? product.colors?.find((c) => c.name === selectedColor)
    : undefined;
  const displayedColor = activeColorVariant ?? selectedColorVariant;
  const isViewingSelectedColor = Boolean(
    selectedColor && displayedColor && selectedColor === displayedColor.name,
  );

  const handleSelectColor = (colorName: string, targetImageIndex: number) => {
    setSelectedColor(colorName);
    setColorError(false);
    setAutoPlay(false);
    scrollTo(targetImageIndex);
  };

  const variantSummary = [
    selectedColor ? `Color ${selectedColor}` : null,
    size ? `Talle ${size}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const inquiry = whatsappLink(
    `¡Hola! Me interesa ${product.name}${variantSummary ? ` (${variantSummary})` : ""}. ¿Me pasás precio y disponibilidad?`,
  );

  return (
    <div className="w-full overflow-x-clip">
      <div className="container pt-6">
        <nav className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/35">
          <Link href="/" className="hover:text-gold">
            Inicio
          </Link>
          <span>/</span>
          <Link href="/tienda" className="hover:text-gold">
            Tienda
          </Link>
          <span>/</span>
          <Link href={`/tienda/${product.category}`} className="hover:text-gold">
            {category?.label}
          </Link>
          <span>/</span>
          <span className="min-w-0 break-words text-gold/80">{product.shortName}</span>
        </nav>
      </div>

      <section className="container grid w-full gap-10 py-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14 lg:py-12">
        {/* Galería en modo carrusel automático interactivo con flechas manuales */}
        <div
          className="min-w-0 w-full lg:sticky lg:top-28 lg:self-start"
          onMouseEnter={() => setIsHoverPaused(true)}
          onMouseLeave={() => setIsHoverPaused(false)}
          onFocusCapture={() => setIsHoverPaused(true)}
          onBlurCapture={() => setIsHoverPaused(false)}
        >
          <div
            className="group relative w-full overflow-hidden border border-ivory/12 bg-[radial-gradient(65%_55%_at_50%_40%,rgba(217,178,94,0.2),transparent_72%)]"
            role="region"
            aria-roledescription="carrusel"
            aria-label={`Galería de fotos de ${product.name}`}
          >
            <div className="pointer-events-none absolute left-4 top-4 z-10 font-mono text-[9px] uppercase tracking-[0.2em] text-gold/80 sm:left-5 sm:top-5">
              {product.brand}
            </div>
            <div className="pointer-events-none absolute right-4 top-4 z-10 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-ivory/50 sm:right-5 sm:top-5">
              <BadgeCheck className="h-3.5 w-3.5 text-gold" /> Original
            </div>
            {displayedColor ? (
              <div
                className={`pointer-events-none absolute left-4 top-10 z-10 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border px-3 py-1.5 backdrop-blur-md sm:left-5 sm:top-11 ${
                  isViewingSelectedColor
                    ? "border-gold/70 bg-ink/90 shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
                    : "border-ivory/25 bg-ink/85"
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-ivory/50"
                  style={{ backgroundColor: displayedColor.hex }}
                />
                <span className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-ivory">
                  {isViewingSelectedColor ? "Color seleccionado: " : "Color en vista: "}
                  <strong className="font-bold text-gold">{displayedColor.name}</strong>
                </span>
              </div>
            ) : null}

            <div className="w-full max-w-full overflow-hidden" ref={emblaRef}>
              <div className="flex touch-pan-y">
                {gallery.map((image, index) => (
                  <div
                    key={`${image}-${index}`}
                    className="min-w-0 shrink-0 grow-0 basis-full"
                    aria-hidden={index !== imageIndex}
                  >
                    <img
                      src={image}
                      alt={`${product.name}, foto ${index + 1} de ${gallery.length}`}
                      loading={index === 0 ? "eager" : "lazy"}
                      onClick={() => {
                        // Si fue un arrastre del carrusel, no abre el visor.
                        if (emblaApi && typeof emblaApi.clickAllowed === "function" && !emblaApi.clickAllowed()) return;
                        setLightbox(index);
                      }}
                      className="aspect-square w-full cursor-zoom-in select-none object-contain p-7 transition-transform duration-700 hover:scale-[1.03] sm:p-10 md:p-14"
                    />
                  </div>
                ))}
              </div>
            </div>

            {hasCarousel ? (
              <>
                <button
                  type="button"
                  onClick={scrollPrev}
                  aria-label="Foto anterior"
                  className="absolute left-2.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-ivory/25 bg-ink/85 text-ivory shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all hover:scale-105 hover:border-gold hover:bg-gold hover:text-on-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:left-3 sm:h-11 sm:w-11"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={scrollNext}
                  aria-label="Foto siguiente"
                  className="absolute right-2.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-ivory/25 bg-ink/85 text-ivory shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all hover:scale-105 hover:border-gold hover:bg-gold hover:text-on-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:right-3 sm:h-11 sm:w-11"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>

                <div className="absolute bottom-3.5 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-ivory/15 bg-ink/82 px-3 py-1.5 backdrop-blur-md sm:bottom-4 sm:gap-3 sm:px-3.5">
                  <button
                    type="button"
                    onClick={() => setAutoPlay((v) => !v)}
                    aria-label={autoPlay ? "Pausar carrusel automático" : "Reanudar carrusel automático"}
                    title={autoPlay ? "Pausar rotación automática" : "Activar rotación automática"}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-gold transition-colors hover:bg-gold/15"
                  >
                    {autoPlay ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  </button>
                  <div className="flex items-center gap-1.5">
                    {gallery.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => scrollTo(idx)}
                        aria-label={`Ir a la foto ${idx + 1}`}
                        aria-current={idx === imageIndex ? "true" : undefined}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === imageIndex
                            ? "w-4 bg-gold sm:w-5"
                            : "w-1.5 bg-ivory/35 hover:bg-ivory/70"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="shrink-0 font-mono text-[10px] tracking-[0.12em] text-ivory/75">
                    {imageIndex + 1} / {gallery.length}
                  </span>
                </div>
              </>
            ) : null}

            <div className="pointer-events-none absolute bottom-4 left-4 h-7 w-7 border-b border-l border-gold/50" />
            <div className="pointer-events-none absolute bottom-4 right-4 h-7 w-7 border-b border-r border-gold/50" />

            {soldOut ? (
              <div className="absolute inset-x-0 bottom-0 z-10 bg-ink/90 px-5 py-4 text-center backdrop-blur-sm">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-gold">
                  Sin stock · te avisamos cuando ingrese
                </p>
              </div>
            ) : null}
          </div>

          {hasCarousel ? (
            <div className="mt-3 flex w-full min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={scrollPrev}
                aria-label="Retroceder galería"
                className="flex h-9 w-8 shrink-0 items-center justify-center border border-ivory/15 bg-ink-2 text-ivory/75 transition-colors hover:border-gold hover:text-gold sm:h-10 sm:w-9"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="grid min-w-0 flex-1 grid-cols-4 gap-1.5 sm:grid-cols-5 sm:gap-2">
                {gallery.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => scrollTo(index)}
                    aria-label={`Ver foto ${index + 1} de ${product.name}`}
                    aria-pressed={imageIndex === index}
                    className={`overflow-hidden border bg-ink-2 transition-all ${
                      imageIndex === index
                        ? "border-gold ring-1 ring-gold/40"
                        : "border-ivory/15 opacity-75 hover:border-gold/60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={image}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full object-contain p-1.5"
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={scrollNext}
                aria-label="Avanzar galería"
                className="flex h-9 w-8 shrink-0 items-center justify-center border border-ivory/15 bg-ink-2 text-ivory/75 transition-colors hover:border-gold hover:text-gold sm:h-10 sm:w-9"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              { icon: Truck, label: "Envío nacional" },
              isUsdDisplay()
                ? { icon: CreditCard, label: "Contado" }
                : { icon: CreditCard, label: "6 cuotas" },
              { icon: ShieldCheck, label: "Garantía" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center gap-2 border border-ivory/10 py-3 text-center"
              >
                <item.icon className="h-4 w-4 text-gold" strokeWidth={1.5} />
                <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-ivory/45">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="min-w-0 w-full">
          <div className="flex items-start justify-between gap-3">
            <p className="eyebrow pt-2 text-gold">
              {product.brand} · {category?.label}
            </p>
            <ShareButton title={product.name} text={product.summary} />
          </div>
          <h1 className="display mt-3 break-words pb-1 text-[clamp(1.9rem,7.2vw,3.6rem)] leading-[0.93] text-ivory">
            {product.shortName}
          </h1>
          <p className="mt-3 break-words text-sm text-ivory/40">{product.name}</p>
          <p className="mt-5 text-sm leading-relaxed text-ivory/65 md:text-base">
            {product.summary}
          </p>

          <div className="mt-8 border-y border-ivory/12 pb-7 pt-6">
            {priceOnRequest ? (
              <div>
                <p className="font-display text-[clamp(2rem,4vw,3rem)] leading-none text-gold">
                  {isVisitorMode() ? "Precio al lanzamiento" : "Consultar precio"}
                </p>
                <p className="mt-3 text-sm text-ivory/55">
                  {isVisitorMode()
                    ? "Estás viendo la tienda nueva antes de su apertura. Los precios se publican el día del lanzamiento."
                    : "Consultanos por WhatsApp el precio y la disponibilidad actual de este modelo."}
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="font-display text-[clamp(2.6rem,5vw,3.6rem)] leading-none text-gold">
                      {formatARS(transfer)}
                    </p>
                    {product.promoPct ? (
                      <p className="mt-3 inline-block bg-[#c8372d] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-white">
                        Promo −{product.promoPct}%
                      </p>
                    ) : null}
                    {isUsdDisplay() ? (
                      <p className="mt-2 text-sm text-ivory/45">
                        {product.promoPct && product.listPrice ? (
                          <>
                            <span className="line-through">{formatARS(product.listPrice)}</span>{" "}
                          </>
                        ) : null}
                        <span className="text-gold">Solo de contado</span>
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-ivory/45">
                        <span className="line-through">{formatARS(product.listPrice ?? product.price)}</span>{" "}
                        <span className="text-gold">
                          {product.promoPct ? `Promo ${product.promoPct}% + 20% OFF por transferencia` : "20% OFF por transferencia"}
                        </span>
                      </p>
                    )}
                  </div>
                  {isUsdDisplay() ? null : (
                  <div className="pb-1 text-right">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/40">
                      o 6 cuotas sin interés
                    </p>
                    <p className="text-lg font-bold text-ivory">
                      {formatARS(installment(product.price))}
                    </p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ivory/35">
                      ahorrás {formatARS(savings)}
                    </p>
                  </div>
                  )}
                </div>
                {product.priceUsd ? (
                  <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ivory/40">
                    Actualizado automáticamente por dólar oficial BCRA ($
                    {new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(usdRate)}
                    {formattedRateDate ? ` · ${formattedRateDate}` : ""})
                  </p>
                ) : null}
              </>
            )}
          </div>

          <div className="mt-6 flex items-center gap-2">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                priceOnRequest ? "bg-gold" : soldOut ? "bg-ivory/30" : "bg-lime"
              }`}
            />
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/50">
              {priceOnRequest
                ? "Precio y disponibilidad por consulta"
                : soldOut
                  ? "Sin stock · dejanos tus datos y te avisamos cuando ingrese"
                  : product.stock <= 2
                  ? product.stock === 1
                    ? "Última unidad en el local"
                    : `Últimas ${product.stock} unidades en el local`
                  : `Stock disponible (${product.stock} unidades)`}
            </p>
          </div>

          {(() => {
            // Otros colores del mismo modelo (cada color es una publicación aparte).
            const own = splitColor(product.name);
            if (!own.base) return null;
            const siblings = catalog.filter(
              (item) =>
                item.category === product.category &&
                item.brand === product.brand &&
                splitColor(item.name).base === own.base,
            );
            if (siblings.length < 2) return null;
            return (
              <div className="mt-7">
                <p className="eyebrow text-gold">
                  Color{own.color ? `: ${own.color}` : ""}
                  <span className="ml-2 text-ivory/40">· {siblings.length} opciones</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {siblings.map((item) => {
                    const active = item.slug === product.slug;
                    const label = splitColor(item.name).color || item.shortName;
                    return (
                      <Link
                        key={item.slug}
                        href={`/producto/${item.slug}`}
                        title={label}
                        aria-current={active ? "page" : undefined}
                        className={`flex w-[76px] flex-col items-center gap-1 border p-1.5 transition-colors ${
                          active ? "border-gold" : "border-ivory/15 hover:border-gold/60"
                        }`}
                      >
                        <img src={item.image} alt={label} loading="lazy" className="h-14 w-full object-contain" />
                        <span className="line-clamp-2 text-center text-[10px] leading-tight text-ivory/70">{label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {product.colors?.length || product.sizes?.length ? (
            <div ref={variantSectionRef} className="mt-7 space-y-6">
              {product.colors?.length ? (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="eyebrow text-gold">Color</p>
                      {selectedColorVariant ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-gold/15 px-2.5 py-0.5 text-xs font-semibold text-ivory">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-ivory/40"
                            style={{ backgroundColor: selectedColorVariant.hex }}
                          />
                          {selectedColorVariant.name}
                        </span>
                      ) : (
                        <span className="text-xs text-ivory/45">Elegí un color</span>
                      )}
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ivory/40">
                      {product.colors.length} colores disponibles
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {product.colors.map((variant) => {
                      const isSelected = selectedColor === variant.name;
                      return (
                        <button
                          key={variant.name}
                          type="button"
                          onClick={() => handleSelectColor(variant.name, variant.imageIndex)}
                          aria-pressed={isSelected}
                          className={`inline-flex items-center gap-2 border px-3 py-2 text-xs font-medium transition-all ${
                            isSelected
                              ? "border-gold bg-gold/15 text-ivory ring-1 ring-gold/50"
                              : colorError
                                ? "border-gold/60 text-ivory/80 hover:border-gold"
                                : "border-ivory/20 text-ivory/75 hover:border-gold hover:text-ivory"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-ivory/35 shadow-inner"
                            style={{ backgroundColor: variant.hex }}
                          />
                          <span>{variant.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  {colorError ? (
                    <p className="mt-2 text-xs font-medium text-gold-light">
                      Elegí un color antes de sumar al bolso.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {product.sizes?.length ? (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="eyebrow text-gold">
                      Talle{size ? `: ${size}` : ""}
                    </p>
                    {product.sizeGuide ? (
                      <button
                        type="button"
                        onClick={() => setShowSizeGuide(true)}
                        aria-haspopup="dialog"
                        aria-expanded={showSizeGuide}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-gold/45 bg-gold/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-gold transition-colors hover:border-gold hover:bg-gold hover:text-on-gold"
                      >
                        <Ruler className="h-3.5 w-3.5" />
                        Encontrá tu talle
                      </button>
                    ) : (
                      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ivory/35">
                        Consultá equivalencias
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {product.sizes.map((option) => (
                      <button
                        key={String(option)}
                        type="button"
                        onClick={() => {
                          setSize(option);
                          setSizeError(false);
                        }}
                        aria-pressed={size === option}
                        className={`flex h-11 min-w-[3rem] items-center justify-center border px-3 font-mono text-sm transition-colors ${
                          size === option
                            ? "border-gold bg-gold font-bold text-on-gold"
                            : sizeError
                              ? "border-gold/60 text-ivory/80 hover:border-gold"
                              : "border-ivory/20 text-ivory/75 hover:border-gold hover:text-gold"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  {sizeError ? (
                    <p className="mt-2 text-xs font-medium text-gold-light">
                      Elegí un talle antes de sumar al bolso.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {priceOnRequest ? (
            <a
              href={inquiry}
              target="_blank"
              rel="noopener noreferrer"
              className="gold-button mt-7 flex w-full items-center justify-center gap-2 px-6 py-4 text-xs"
            >
              Consultar precio y disponibilidad por WhatsApp
              <ArrowUpRight className="h-4 w-4" />
            </a>
          ) : (
            <>
              {product.colors?.length || product.sizes?.length ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border border-ivory/15 bg-ink-2/75 px-3.5 py-2.5 text-xs">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/50">
                    Tu selección
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {product.colors?.length ? (
                      <span className="inline-flex items-center gap-1.5 text-ivory/80">
                        <span className="text-ivory/45">Color:</span>
                        {selectedColorVariant ? (
                          <strong className="inline-flex items-center gap-1.5 font-semibold text-gold">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-ivory/40"
                              style={{ backgroundColor: selectedColorVariant.hex }}
                            />
                            {selectedColorVariant.name}
                          </strong>
                        ) : (
                          <span className="text-ivory/45">Sin elegir</span>
                        )}
                      </span>
                    ) : null}
                    {product.sizes?.length ? (
                      <span className="inline-flex items-center gap-1 text-ivory/80">
                        <span className="text-ivory/45">Talle:</span>
                        {size ? (
                          <strong className="font-mono font-bold text-gold">{size}</strong>
                        ) : (
                          <span className="text-ivory/45">Sin elegir</span>
                        )}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <div className={`flex items-center justify-between border border-ivory/20 sm:w-32 ${soldOut ? "hidden" : ""}`}>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Restar una unidad"
                    className="flex h-12 w-11 items-center justify-center text-ivory/70 hover:text-gold"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-sm text-ivory">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(10, q + 1))}
                    aria-label="Sumar una unidad"
                    className="flex h-12 w-11 items-center justify-center text-ivory/70 hover:text-gold"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {soldOut ? (
                  <button
                    type="button"
                    onClick={() => setAlertOpen(true)}
                    className="gold-button flex flex-1 items-center justify-center gap-2 px-6 py-4 text-xs"
                  >
                    <BellRing className="h-4 w-4" />
                    Sin stock · Avisame cuando ingrese
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="gold-button flex flex-1 items-center justify-center gap-2 px-6 py-4 text-xs"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Sumar al bolso
                  </button>
                )}
              </div>
              {(colorError || sizeError) && !soldOut ? (
                <p className="mt-2.5 text-xs font-medium text-gold-light">
                  {colorError && sizeError
                    ? "Seleccioná un color y un talle para poder sumar este producto al bolso."
                    : colorError
                      ? "Seleccioná un color para poder sumar este producto al bolso."
                      : "Seleccioná un talle para poder sumar este producto al bolso."}
                </p>
              ) : null}

              <a
                href={inquiry}
                target="_blank"
                rel="noopener noreferrer"
                className="ghost-button mt-3 flex w-full items-center justify-center gap-2 px-6 py-4 text-xs"
              >
                Consultar por WhatsApp
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </>
          )}

          {/* Resumen técnico destacado */}
          {highlightCards.length > 0 ? (
            <div className="mt-10">
              <div className="flex items-center justify-between">
                <p className="eyebrow text-gold">Resumen técnico</p>
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/35">
                  {highlightCards.length} claves en cancha
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {highlightCards.map((item) => (
                  <div
                    key={item.label}
                    className="min-w-0 border border-ivory/12 bg-ink-2/60 px-3.5 py-3 transition-colors hover:border-gold/40"
                  >
                    <div className="flex items-center gap-1.5">
                      <item.icon className="h-3.5 w-3.5 shrink-0 text-gold" strokeWidth={1.6} />
                      <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/45">
                        {item.label}
                      </span>
                    </div>
                    <p className="mt-1.5 break-words text-xs font-semibold leading-snug text-ivory">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Descripción detallada */}
          {detailedDescription ? (
            <div className="mt-9 border-t border-ivory/10 pt-7">
              <p className="eyebrow text-gold">Descripción y rendimiento</p>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-ivory/70">
                {detailedDescription
                  .split(/\n{2,}/)
                  .map((paragraph) => paragraph.trim())
                  .filter(Boolean)
                  .map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
              </div>
            </div>
          ) : null}

          {/* Ficha técnica completa */}
          <div className="mt-9">
            <div className="flex items-center justify-between">
              <p className="eyebrow text-gold">Ficha técnica completa</p>
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/35">
                {completeSpecs.length} especificaciones
              </span>
            </div>
            <dl className="mt-4 divide-y divide-ivory/10 border-y border-ivory/12">
              {completeSpecs.map((spec) => (
                <div
                  key={spec.label}
                  className="grid grid-cols-[minmax(96px,0.44fr)_minmax(0,1fr)] items-baseline gap-3 py-3 sm:gap-4"
                >
                  <dt className="min-w-0 break-words font-mono text-[10px] uppercase tracking-[0.12em] text-ivory/45">
                    {spec.label}
                  </dt>
                  <dd className="min-w-0 break-words text-right text-sm font-medium text-ivory/85">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-8 divide-y divide-ivory/10 border-y border-ivory/10">
            {[
              {
                title: "Envíos y retiro",
                content:
                  "Despachamos a todo el país desde Mar del Plata en 24/48 h hábiles. El costo se calcula con tu código postal por WhatsApp. También podés retirar sin cargo en Neuquén 491.",
              },
              {
                title: "Cambios y garantía",
                content:
                  "Producto original con garantía de marca. Si el talle no te queda, coordinamos el cambio por WhatsApp dentro de los 30 días, con el producto sin uso.",
              },
              {
                title: "Formas de pago",
                content:
                  "Transferencia bancaria con 20% OFF o tarjetas de crédito en 6 cuotas sin interés. Coordinamos el medio de pago al cerrar el pedido por WhatsApp.",
              },
            ].map((item) => (
              <details key={item.title} className="group py-4">
                <summary className="flex list-none items-center justify-between text-sm font-semibold text-ivory">
                  {item.title}
                  <ChevronDown className="h-4 w-4 text-gold transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-xs leading-relaxed text-ivory/50">{item.content}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {related.length ? (
        <section className="border-t border-ivory/10 py-16 md:py-20">
          <div className="container">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow text-gold">Seguí mirando</p>
                <h2 className="display mt-2 text-3xl text-ivory md:text-5xl">
                  Para completar tu bolso
                </h2>
              </div>
              <Link
                href={`/tienda/${product.category}`}
                className="hidden items-center gap-2 border-b border-ivory/25 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-ivory/70 hover:border-gold hover:text-gold sm:flex"
              >
                Ver {category?.label} <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              {related.map((item, index) => (
                <Reveal key={item.slug} delay={index * 60}>
                  <ProductCard product={item} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <div className="container pb-24 lg:pb-12">
        <Link
          href={`/tienda/${product.category}`}
          className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/40 hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Volver a {category?.label}
        </Link>
      </div>

      {/* Barra móvil */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ivory/15 bg-ink/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] uppercase tracking-[0.12em] text-ivory/45">
              {product.shortName}
            </p>
            {variantSummary ? (
              <p className="truncate font-mono text-[10px] text-gold/90">{variantSummary}</p>
            ) : null}
            <p className="font-display text-xl text-gold">
              {priceOnRequest ? (isVisitorMode() ? "Precio al lanzamiento" : "Consultar precio") : formatARS(transfer)}
            </p>
          </div>
          {priceOnRequest ? (
            <a
              href={inquiry}
              target="_blank"
              rel="noopener noreferrer"
              className="gold-button px-5 py-3 text-center text-[10px]"
            >
              Consultar
            </a>
          ) : (
            <button
              type="button"
              onClick={soldOut ? () => setAlertOpen(true) : handleAdd}
              className="gold-button flex items-center gap-1.5 px-5 py-3 text-[10px]"
            >
              {soldOut ? <BellRing className="h-3.5 w-3.5" /> : null}
              {soldOut ? "Avisame" : "Sumar"}
            </button>
          )}
        </div>
      </div>

      <StockAlertDialog
        open={alertOpen}
        onClose={closeAlert}
        slug={product.slug}
        productName={product.name}
        variant={variantSummary || undefined}
      />

      {/* Modal superpuesto de Tabla de talles */}
      {product.sizeGuide && showSizeGuide ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Tabla de talles de ${product.shortName}`}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
        >
          <button
            type="button"
            aria-label="Cerrar tabla de talles"
            onClick={() => setShowSizeGuide(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/80 backdrop-blur-sm"
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden border border-gold/40 bg-ink-2 shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between gap-3 border-b border-ivory/12 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 text-gold" />
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory">
                  Tabla de talles
                  {product.sizeGuide.subtitle ? (
                    <span className="text-gold"> · {product.sizeGuide.subtitle}</span>
                  ) : null}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                aria-label="Cerrar tabla de talles"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-ivory/20 text-ivory/80 transition-colors hover:border-gold hover:bg-gold hover:text-on-gold"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-auto bg-white p-2 sm:p-4">
              {product.sizeGuide.diagramUrl ? (
                <img
                  src={product.sizeGuide.diagramUrl}
                  alt={`Tabla de medidas de ${product.shortName}`}
                  className="mx-auto max-h-[76vh] w-full object-contain"
                />
              ) : product.sizeGuide.rows?.length ? (
                <div className="text-[#141414]">
                  <table className="w-full border-collapse text-center text-sm">
                    <thead>
                      <tr className="bg-[#141414] text-white">
                        {product.sizeGuide.columns.map((column) => (
                          <th key={column} className="px-2 py-2 text-xs font-semibold uppercase tracking-wide">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {product.sizeGuide.rows.map((row, index) => {
                        const selected = size !== undefined && String(size) === row.label;
                        const available = product.sizes?.some((option) => String(option) === row.label);
                        return (
                          <tr
                            key={row.label}
                            className={
                              selected ? "bg-[#d9b25e] font-bold" : index % 2 ? "bg-[#f3f1ec]" : "bg-white"
                            }
                          >
                            <td className={`px-2 py-2 font-semibold ${available ? "" : "text-[#9a968d]"}`}>{row.label}</td>
                            {row.values.map((value, i) => (
                              <td key={i} className={`px-2 py-2 ${available ? "" : "text-[#9a968d]"}`}>
                                {value}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {product.sizeGuide.note ? (
                    <p className="mt-3 px-1 text-xs leading-relaxed text-[#55524b]">{product.sizeGuide.note}</p>
                  ) : null}
                  <p className="mt-1 px-1 text-[11px] text-[#8a867d]">
                    En gris, los talles que este modelo no trae.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {lightbox !== null && gallery.length ? (
        <ImageLightbox
          images={gallery}
          index={Math.min(lightbox, gallery.length - 1)}
          title={product.name}
          onClose={() => setLightbox(null)}
          onIndexChange={(next) => {
            setLightbox(next);
            emblaApi?.scrollTo(next);
          }}
        />
      ) : null}
    </div>
  );
}
