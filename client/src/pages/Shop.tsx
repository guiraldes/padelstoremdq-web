import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearch } from "wouter";
import { ChevronDown, Filter, SlidersHorizontal, X } from "lucide-react";
import {
  categories,
  formatARS,
  getBrands,
  getCategory,
  getPriceBounds,
  subcategories,
  hasTag,
  subcategoryLabel,
  type CategorySlug,
} from "@/data/products";
import { useProducts } from "@/data/catalog";
import ProductCard from "@/components/ProductCard";
import Reveal from "@/components/Reveal";

type SortKey = "relevancia" | "novedades" | "mas-vendidos" | "precio-asc" | "precio-desc" | "nombre";

const sortOptions: { value: SortKey; label: string }[] = [
  { value: "relevancia", label: "Relevancia" },
  { value: "novedades", label: "Más nuevos" },
  { value: "mas-vendidos", label: "Más vendidos" },
  { value: "precio-asc", label: "Menor precio" },
  { value: "precio-desc", label: "Mayor precio" },
  { value: "nombre", label: "Nombre A-Z" },
];

export default function Shop() {
  const params = useParams<{ categoria?: string }>();
  const search = useSearch();
  const [, navigate] = useLocation();
  const query = new URLSearchParams(search);
  const initialBrand = query.get("brand");
  const orderParam = query.get("orden");
  const initialSort: SortKey =
    orderParam === "novedades" || orderParam === "mas-vendidos" ? orderParam : "relevancia";
  const outlet = query.get("outlet") === "1";
  const sub = query.get("sub");

  const activeCategory = params.categoria as CategorySlug | undefined;
  const category = getCategory(activeCategory);
  const products = useProducts();
  const brands = getBrands();
  const priceBounds = getPriceBounds();

  const [selectedBrands, setSelectedBrands] = useState<string[]>(
    initialBrand ? [initialBrand] : [],
  );
  const [maxPrice, setMaxPrice] = useState(priceBounds.max);
  const [onlyStock, setOnlyStock] = useState(false);
  const [sort, setSort] = useState<SortKey>(initialSort);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedBrands(initialBrand ? [initialBrand] : []);
    setMaxPrice(priceBounds.max);
    setOnlyStock(false);
    setSort(initialSort);
  }, [initialBrand, activeCategory, initialSort]);

  useEffect(() => {
    document.body.style.overflow = filtersOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [filtersOpen]);

  const availableBrands = useMemo(() => {
    const scoped = activeCategory
      ? products.filter((p) => p.category === activeCategory)
      : products;
    return brands.filter((brand) => scoped.some((p) => p.brand === brand));
  }, [activeCategory]);

  const filtered = useMemo(() => {
    const list = products.filter((product) => {
      if (activeCategory && product.category !== activeCategory) return false;
      if (outlet && !product.promoPct) return false;
      if (sub && !hasTag(product, sub)) return false;
      if (selectedBrands.length && !selectedBrands.includes(product.brand)) return false;
      if (!product.priceOnRequest && product.price > maxPrice) return false;
      if (onlyStock && product.stock === 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "precio-asc" || sort === "precio-desc") {
        if (a.priceOnRequest !== b.priceOnRequest) return a.priceOnRequest ? 1 : -1;
        return sort === "precio-asc" ? a.price - b.price : b.price - a.price;
      }
      if (sort === "nombre") return a.shortName.localeCompare(b.shortName, "es");
      if (sort === "novedades") return (b.addedAt ?? 0) - (a.addedAt ?? 0);
      if (sort === "mas-vendidos") {
        const score = (p: typeof a) => (p.soldUnits ?? 0) * 10 + (p.featured ? 5 : 0) + (p.stock > 0 ? 1 : 0);
        return score(b) - score(a);
      }
      if (a.stock === 0 && b.stock > 0) return 1;
      if (b.stock === 0 && a.stock > 0) return -1;
      return 0;
    });
  }, [activeCategory, selectedBrands, maxPrice, onlyStock, sort, outlet, sub]);

  const toggleBrand = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand],
    );
  };

  const resetFilters = () => {
    setSelectedBrands([]);
    setMaxPrice(priceBounds.max);
    setOnlyStock(false);
    setSort(initialSort);
    if (initialBrand) navigate(activeCategory ? `/tienda/${activeCategory}` : "/tienda");
  };

  const activeFilters =
    selectedBrands.length + (onlyStock ? 1 : 0) + (maxPrice < priceBounds.max ? 1 : 0);

  const title = outlet
    ? "Outlet"
    : category
      ? sub
        ? `${category.label} · ${subcategoryLabel(sub, category.slug)}`
        : category.label
      : initialSort === "novedades"
        ? "Novedades"
        : initialSort === "mas-vendidos"
          ? "Más vendidos"
          : initialBrand
            ? initialBrand
            : "Todo el catálogo";
  const description = outlet
    ? "Productos en promoción, con descuento extra por tiempo limitado."
    : initialSort === "novedades" && !category
      ? "Lo último que entró a la tienda."
      : initialSort === "mas-vendidos" && !category
        ? "Lo que más se llevan nuestros clientes."
        : category
    ? category.blurb
    : "Paletas, calzado, bolsos y accesorios de pádel de las marcas que están en cancha. Precios con 20% OFF por transferencia y 6 cuotas sin interés.";

  const FilterPanel = (
    <div className="space-y-8">
      <div>
        <div className="flex items-center justify-between">
          <p className="eyebrow text-gold">Marca</p>
          {selectedBrands.length ? (
            <button
              type="button"
              onClick={() => setSelectedBrands([])}
              className="font-mono text-[9px] uppercase tracking-[0.12em] text-ivory/40 hover:text-gold"
            >
              Limpiar
            </button>
          ) : null}
        </div>
        <div className="mt-4 space-y-2.5">
          {availableBrands.map((brand) => (
            <label key={brand} className="group flex cursor-pointer items-center gap-3">
              <span
                className={`flex h-4 w-4 items-center justify-center border transition-colors ${
                  selectedBrands.includes(brand)
                    ? "border-gold bg-gold text-on-gold"
                    : "border-ivory/25 group-hover:border-gold/60"
                }`}
              >
                {selectedBrands.includes(brand) ? (
                  <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden="true">
                    <path
                      d="M2 6.2 4.6 9 10 3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : null}
              </span>
              <input
                type="checkbox"
                checked={selectedBrands.includes(brand)}
                onChange={() => toggleBrand(brand)}
                className="sr-only"
              />
              <span className="text-sm text-ivory/65 transition-colors group-hover:text-ivory">
                {brand}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <p className="eyebrow text-gold">Precio</p>
          <span className="font-mono text-[10px] text-ivory/50">hasta {formatARS(maxPrice)}</span>
        </div>
        <input
          type="range"
          min={priceBounds.min}
          max={priceBounds.max}
          step={5000}
          value={maxPrice}
          onChange={(event) => setMaxPrice(Number(event.target.value))}
          aria-label="Precio máximo"
          className="mt-4 h-1 w-full appearance-none bg-ivory/15 accent-[#d9b25e]"
        />
        <div className="mt-2 flex justify-between font-mono text-[9px] text-ivory/35">
          <span>{formatARS(priceBounds.min)}</span>
          <span>{formatARS(priceBounds.max)}</span>
        </div>
      </div>

      <div>
        <p className="eyebrow text-gold">Disponibilidad</p>
        <label className="group mt-4 flex cursor-pointer items-center justify-between gap-3">
          <span className="text-sm text-ivory/65">Solo con stock</span>
          <span
            className={`relative h-5 w-9 border transition-colors ${
              onlyStock ? "border-gold bg-gold/20" : "border-ivory/25"
            }`}
          >
            <span
              className={`absolute top-0.5 h-3.5 w-3.5 transition-all ${
                onlyStock ? "left-[18px] bg-gold" : "left-0.5 bg-ivory/50"
              }`}
            />
          </span>
          <input
            type="checkbox"
            checked={onlyStock}
            onChange={(event) => setOnlyStock(event.target.checked)}
            className="sr-only"
          />
        </label>
      </div>

      {activeFilters > 0 ? (
        <button
          type="button"
          onClick={resetFilters}
          className="w-full border border-ivory/20 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-ivory/70 transition-colors hover:border-gold hover:text-gold"
        >
          Reiniciar filtros
        </button>
      ) : null}
    </div>
  );

  return (
    <div>
      <section className="relative overflow-hidden border-b border-ivory/10">
        <div className="court-grid pointer-events-none absolute inset-0 opacity-30" />
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
        <div className="container relative py-14 md:py-20">
          <nav className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ivory/35">
            <Link href="/" className="hover:text-gold">
              Inicio
            </Link>
            <span>/</span>
            <Link href="/tienda" className="hover:text-gold">
              Tienda
            </Link>
            {category ? (
              <>
                <span>/</span>
                <span className="text-gold">{category.label}</span>
              </>
            ) : null}
          </nav>

          <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-gold">
                {category ? category.eyebrow : "Catálogo completo"}
              </p>
              <h1 className="display mt-3 text-[clamp(3rem,7vw,5.6rem)] text-ivory">{title}</h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-ivory/55">{description}</p>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ivory/40">
              {filtered.length} {filtered.length === 1 ? "producto" : "productos"}
            </p>
          </div>

          {activeCategory && subcategories[activeCategory] ? (
            <div className="mt-8 space-y-3">
              {subcategories[activeCategory]!.filter((group) => !group.brands && !group.href).map((group) => (
                <div key={group.title} className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/40">
                    {group.items ? group.title.replace(/^Zapatillas /, "").replace(/^Ropa /, "").replace(/^Paletas por /, "") : ""}
                  </span>
                  {(group.items ?? [{ label: group.title, tag: group.tag! }])
                    .filter((item) => products.some((p) => p.category === activeCategory && hasTag(p, item.tag)))
                    .map((item) => (
                    <Link
                      key={item.tag}
                      href={sub === item.tag ? `/tienda/${activeCategory}` : `/tienda/${activeCategory}?sub=${encodeURIComponent(item.tag)}`}
                      className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                        sub === item.tag
                          ? "border-gold bg-gold text-on-gold"
                          : "border-ivory/20 text-ivory/75 hover:border-gold hover:text-gold"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-2">
            <Link
              href="/tienda"
              className={`border px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                !activeCategory
                  ? "border-gold bg-gold text-on-gold"
                  : "border-ivory/15 text-ivory/60 hover:border-gold hover:text-gold"
              }`}
            >
              Todo
            </Link>
            {categories.map((item) => (
              <Link
                key={item.slug}
                href={`/tienda/${item.slug}`}
                className={`border px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                  activeCategory === item.slug
                    ? "border-gold bg-gold text-on-gold"
                    : "border-ivory/15 text-ivory/60 hover:border-gold hover:text-gold"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-10 md:py-14">
        <div className="flex gap-10">
          <aside className="hidden w-56 shrink-0 lg:block">
            <div className="sticky top-28 xl:top-40">{FilterPanel}</div>
          </aside>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3 border-b border-ivory/10 pb-4">
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="flex items-center gap-2 border border-ivory/20 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ivory/75 lg:hidden"
              >
                <Filter className="h-4 w-4" />
                Filtros {activeFilters ? `(${activeFilters})` : ""}
              </button>

              <p className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/35 sm:block">
                Ordenar por
              </p>

              <div className="relative ml-auto">
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  aria-label="Ordenar productos"
                  className="appearance-none border border-ivory/20 bg-ink px-4 py-2.5 pr-9 text-[10px] font-bold uppercase tracking-[0.12em] text-ivory/75 outline-none focus:border-gold"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value} className="bg-ink">
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ivory/50" />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <SlidersHorizontal className="h-8 w-8 text-gold/60" />
                <p className="display mt-5 text-3xl text-ivory">Nada con esos filtros</p>
                <p className="mt-2 max-w-sm text-sm text-ivory/50">
                  Probá ampliar el rango de precio o quitando alguna marca.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="gold-button mt-6 px-6 py-3 text-xs"
                >
                  Reiniciar filtros
                </button>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-3">
                {filtered.map((product, index) => (
                  <Reveal key={product.slug} delay={(index % 3) * 50}>
                    <ProductCard product={product} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div
        className={`fixed inset-0 z-[85] flex justify-start transition-opacity duration-300 lg:hidden ${
          filtersOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!filtersOpen}
      >
            <button
              type="button"
              aria-label="Cerrar filtros"
              onClick={() => setFiltersOpen(false)}
              className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
            />
            <div
              className={`relative h-full w-[85%] max-w-sm overflow-y-auto border-r border-ivory/15 bg-ink-2 p-6 transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${
                filtersOpen ? "translate-x-0" : "-translate-x-full"
              }`}
            >
              <div className="mb-8 flex items-center justify-between">
                <p className="display text-2xl text-ivory">Filtros</p>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  aria-label="Cerrar filtros"
                  className="flex h-9 w-9 items-center justify-center border border-ivory/15 text-ivory/70"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {FilterPanel}
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="gold-button mt-8 w-full px-4 py-3 text-xs"
              >
                Ver {filtered.length} productos
              </button>
            </div>
      </div>
    </div>
  );
}
