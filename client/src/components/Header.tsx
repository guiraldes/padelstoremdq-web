import { useEffect, useRef, useState } from "react";
import { getPublicSettings } from "@/lib/publicSettings";
import { Garland, Mistletoe, SantaHat, useSeason } from "./Christmas";
import { Link, useLocation } from "wouter";
import { ChevronLeft, ChevronRight, LogOut, Menu, Minus, Plus, Search, ShoppingBag, X, MessageCircle } from "lucide-react";
import UserMenu from "./UserMenu";
import { logoutEverywhere, useStaffUser } from "@/lib/staffSession";
import { useAccount } from "@/context/AccountContext";
import { categories, hasTag, subcategories, whatsappLink, type CategorySlug } from "@/data/products";
import { useProducts } from "@/data/catalog";
import { useCart } from "@/context/CartContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useHomeView } from "@/lib/homeView";
import SearchOverlay from "./SearchOverlay";
import ThemeToggle from "./ThemeToggle";
import CurrencyToggle from "./CurrencyToggle";

/** Menú principal: Novedades, categorías, Marcas, Más vendidos y Outlet. */
const navItems: { href: string; label: string; highlight?: boolean; secondary?: boolean; category?: CategorySlug }[] = [
  { href: "/tienda?orden=novedades", label: "Novedades", highlight: true },
  ...categories.map((c) => ({ href: `/tienda/${c.slug}`, label: c.label, category: c.slug })),
  { href: "/marcas", label: "Marcas" },
  { href: "/tienda?orden=mas-vendidos", label: "Más vendidos" },
  { href: "/tienda?outlet=1", label: "Outlet" },
  { href: "/asesor", label: "Asesor", secondary: true },
  { href: "/nosotros", label: "Nosotros", secondary: true },
];

/** Mensajes de la cinta superior: se editan y se pausan desde el panel (/admin → Sitio). */
function useTicker() {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    void getPublicSettings().then((data) => {
      if (!alive || !data?.ticker?.enabled) return;
      setItems((data.ticker.items ?? []).filter(Boolean));
    });
    return () => {
      alive = false;
    };
  }, []);
  return items;
}

/** Ícono del logo de la marca (se oculta si todavía no hay logo cargado). */
function BrandLogo({ brand }: { brand: string }) {
  const [ok, setOk] = useState(true);
  const slug = brand
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!ok) return <span className="inline-block h-5 w-6 shrink-0" aria-hidden="true" />;
  return (
    <img
      src={`/api/site-images/brand-${slug}`}
      alt=""
      aria-hidden="true"
      loading="lazy"
      onError={() => setOk(false)}
      className="brand-logo h-5 w-6 shrink-0 object-contain"
    />
  );
}

export default function Header() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { count, openCart } = useCart();
  const { customer } = useAccount();
  const staffUser = useStaffUser();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const ticker = useTicker();
  const season = useSeason();
  const homeView = useHomeView();
  /** En el inicio simple la cinta queda quieta y no hay guirnaldas colgando. */
  const simpleHome = location === "/" && homeView === "simple";
  const products = useProducts();
  /** Submenú abierto en el menú del celular (por ejemplo, Zapatillas). */
  const [subMenu, setSubMenu] = useState<CategorySlug | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  /** Menú desplegable de escritorio abierto (categoría con submenús). */
  const [mega, setMega] = useState<CategorySlug | null>(null);
  const megaTimer = useRef<number | undefined>(undefined);
  const openMega = (slug: CategorySlug | null) => {
    window.clearTimeout(megaTimer.current);
    setMega(slug);
  };
  const closeMegaSoon = () => {
    window.clearTimeout(megaTimer.current);
    megaTimer.current = window.setTimeout(() => setMega(null), 160);
  };

  useEffect(() => {
    setOpen(false);
    setMega(null);
  }, [location]);

  useEffect(() => {
    if (!open) {
      setSubMenu(null);
      setOpenGroup(null);
    }
  }, [open]);

  const closeMenu = () => setOpen(false);
  const brandsOf = (slug: CategorySlug) =>
    [...new Set(products.filter((p) => p.category === slug).map((p) => p.brand))].sort((a, b) =>
      a.localeCompare(b, "es"),
    );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  return (
    <>
      {ticker.length && simpleHome ? (
        <p className="bg-gold px-4 py-2 text-center text-sm font-bold leading-snug text-on-gold">{ticker[0]}</p>
      ) : ticker.length ? (
      <div className="relative z-50 overflow-hidden border-b border-ivory/10 bg-ink text-[10px] uppercase tracking-[0.2em] text-gold/90">
        <div className="flex w-max animate-marquee items-center gap-10 py-2 pl-4">
          {[...ticker, ...ticker, ...ticker, ...ticker].map((item, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap">
              {item}
              <span className="h-1 w-1 rounded-full bg-gold/60" />
            </span>
          ))}
        </div>
      </div>
      ) : null}

      <header
        className={`sticky top-0 z-50 border-b transition-all duration-500 ${
          scrolled
            ? "border-ivory/10 bg-ink/92 backdrop-blur-xl"
            : "border-transparent bg-ink/70 backdrop-blur-md"
        }`}
      >
        <Garland active={season.active && season.lights && !simpleHome} />
        <Mistletoe active={season.active && season.mistletoe && !simpleHome} />
        <div className="container flex h-[74px] items-center justify-between gap-4 sm:gap-6">
          <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3.5">
          {/* Logo original ovalado: queda siempre a la vista porque el encabezado es fijo. */}
          <Link
            href="/"
            aria-label="Padel Store MDQ, inicio"
            className={`flex shrink-0 items-center justify-center ${isDark ? "" : "rounded-full bg-[#0a0a0b] p-1.5"}`}
          >
            <img
              src="/img/padelstoremdq-emblema.webp"
              alt="Logo de Padel Store MDQ"
              width={318}
              height={288}
              decoding="async"
              className={`w-auto object-contain ${isDark ? "h-11 sm:h-14 xl:h-[60px]" : "h-9 sm:h-11"}`}
            />
          </Link>
          <Link
            href="/"
            className="group relative flex shrink-0 items-center py-1"
            aria-label="Padel Store MDQ — Performance Series, inicio"
          >
            <img
              src="/img/padelstoremdq-header-logo.webp"
              alt="PadelStoreMDQ Performance Series"
              width={1200}
              height={328}
              decoding="async"
              fetchPriority="high"
              className={`h-auto w-[112px] min-[400px]:w-[128px] object-contain transition-all duration-300 group-hover:scale-[1.03] sm:h-11 sm:w-auto sm:max-w-[210px] md:h-12 md:max-w-[235px] ${
                isDark
                  ? "drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] drop-shadow-[0_0_10px_rgba(212,175,55,0.24)]"
                  : "drop-shadow-[0_2px_5px_rgba(12,12,15,0.28)] drop-shadow-[0_1px_1.5px_rgba(12,12,15,0.22)]"
              }`}
            />
            <SantaHat active={season.active} />
          </Link>
          </div>


          <div className="flex items-center gap-1 sm:gap-2">
            <CurrencyToggle className="hidden sm:flex" />
            {/* En el celular, el cambio de fondo está en el menú. */}
            <span className="hidden sm:contents">
              <ThemeToggle />
            </span>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Buscar productos"
              className="flex h-10 w-10 items-center justify-center text-ivory/80 transition-colors hover:text-gold"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <a
              href={whatsappLink("¡Hola! Quiero hacer una consulta sobre equipamiento de pádel.")}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Escribinos por WhatsApp"
              className="hidden h-10 w-10 items-center justify-center text-ivory/80 transition-colors hover:text-gold sm:flex"
            >
              <MessageCircle className="h-[18px] w-[18px]" />
            </a>

            <UserMenu />

            <button
              type="button"
              onClick={openCart}
              aria-label={`Abrir carrito, ${count} productos`}
              className="relative flex h-10 items-center gap-2 pl-2 pr-1 text-ivory/90 transition-colors hover:text-gold"
            >
              <ShoppingBag className="h-[18px] w-[18px] shrink-0" />
              <span className="flex h-5 min-w-5 items-center justify-center bg-gold px-1 font-mono text-[10px] font-bold text-on-gold">
                {count}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              className="flex h-10 w-10 items-center justify-center text-ivory xl:hidden"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Menú de categorías en su propia franja (compu): letra más grande y en una sola línea. */}
        <nav className="hidden border-t border-ivory/10 xl:block" aria-label="Categorías">
          <div className="container flex h-12 items-center justify-center gap-7 2xl:gap-10">
            {navItems.filter((item) => !item.secondary).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onMouseEnter={() => openMega(item.category && subcategories[item.category] ? item.category : null)}
                onMouseLeave={closeMegaSoon}
                onFocus={() => openMega(item.category && subcategories[item.category] ? item.category : null)}
                className={`relative whitespace-nowrap py-2 text-sm font-semibold uppercase tracking-[0.1em] transition-colors ${
                  item.highlight
                    ? "rounded-full bg-gold px-4 py-1.5 text-on-gold"
                    : isActive(item.href)
                      ? "text-gold"
                      : "text-ivory/80 hover:text-ivory"
                }`}
              >
                {item.label}
                {isActive(item.href) ? (
                  <span className="absolute inset-x-0 -bottom-0.5 h-px bg-gold" />
                ) : null}
              </Link>
            ))}
          </div>
        </nav>

        {mega && subcategories[mega] ? (
          <div
            className="absolute inset-x-0 top-full hidden border-b border-ivory/10 bg-ink/97 shadow-[0_30px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl xl:block"
            onMouseEnter={() => openMega(mega)}
            onMouseLeave={closeMegaSoon}
          >
            <div className="container flex flex-wrap gap-x-12 gap-y-8 py-9">
              {subcategories[mega]!.map((group) => {
                if (group.brands) {
                  const brands = brandsOf(mega);
                  if (!brands.length) return null;
                  return (
                    <div key={group.title} className="min-w-[170px]">
                      <p className="mb-4 text-base font-semibold text-ivory">{group.title}</p>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                        {brands.map((brand) => (
                          <Link
                            key={brand}
                            href={`/tienda/${mega}?brand=${encodeURIComponent(brand)}`}
                            className="flex items-center gap-2.5 text-sm text-ivory/60 transition-colors hover:text-gold"
                          >
                            <BrandLogo brand={brand} />
                            {brand}
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                }
                if (group.href) {
                  return (
                    <div key={group.title}>
                      <Link href={group.href} className="text-base font-semibold text-ivory transition-colors hover:text-gold">
                        {group.title}
                      </Link>
                    </div>
                  );
                }
                if (group.tag) {
                  if (!products.some((p) => p.category === mega && hasTag(p, group.tag!))) return null;
                  return (
                    <div key={group.title}>
                      <Link
                        href={`/tienda/${mega}?sub=${encodeURIComponent(group.tag)}`}
                        className="text-base font-semibold text-ivory transition-colors hover:text-gold"
                      >
                        {group.title}
                      </Link>
                    </div>
                  );
                }
                const items = (group.items ?? []).filter((item) =>
                  products.some((p) => p.category === mega && hasTag(p, item.tag)),
                );
                if (!items.length) return null;
                return (
                  <div key={group.title} className="min-w-[150px]">
                    <p className="mb-4 text-base font-semibold text-ivory">{group.title}</p>
                    <ul className="space-y-2.5">
                      {items.map((item) => (
                        <li key={item.tag}>
                          <Link
                            href={`/tienda/${mega}?sub=${encodeURIComponent(item.tag)}`}
                            className="text-sm text-ivory/60 transition-colors hover:text-gold"
                          >
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {group.allTag ? (
                      <Link
                        href={`/tienda/${mega}?sub=${encodeURIComponent(group.allTag)}`}
                        className="mt-5 inline-block text-sm font-semibold text-gold hover:text-gold-light"
                      >
                        Ver todo
                      </Link>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div
          className={`overflow-hidden border-t border-ivory/10 bg-ink transition-[max-height] duration-500 xl:hidden ${
            open ? "max-h-[85vh] overflow-y-auto" : "max-h-0"
          }`}
        >
          {subMenu ? (
            <nav className="container flex flex-col py-4" aria-label="Submenú">
              <div className="flex items-center justify-between border-b border-ivory/10 pb-4">
                <button
                  type="button"
                  onClick={() => {
                    setSubMenu(null);
                    setOpenGroup(null);
                  }}
                  className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.12em] text-ivory"
                >
                  <ChevronLeft className="h-5 w-5" />
                  {categories.find((c) => c.slug === subMenu)?.label}
                </button>
                <Link href={`/tienda/${subMenu}`} onClick={closeMenu} className="text-sm font-semibold text-gold">
                  Ver todo
                </Link>
              </div>
              {(subcategories[subMenu] ?? []).map((group) => {
                const isOpen = openGroup === group.title;
                if (group.href) {
                  return (
                    <Link
                      key={group.title}
                      href={group.href}
                      onClick={closeMenu}
                      className="border-b border-ivory/8 py-4 text-lg font-semibold text-ivory/90"
                    >
                      {group.title}
                    </Link>
                  );
                }
                if (group.tag) {
                  return (
                    <Link
                      key={group.title}
                      href={`/tienda/${subMenu}?sub=${encodeURIComponent(group.tag)}`}
                      onClick={closeMenu}
                      className="border-b border-ivory/8 py-4 text-lg font-semibold text-ivory/90"
                    >
                      {group.title}
                    </Link>
                  );
                }
                const links: { label: string; href: string; brand?: string }[] = group.brands
                  ? brandsOf(subMenu).map((brand) => ({
                      brand,
                      label: brand,
                      href: `/tienda/${subMenu}?brand=${encodeURIComponent(brand)}`,
                    }))
                  : (group.items ?? [])
                      // Oculta las subcategorías que todavía no tienen productos.
                      .filter((item) => products.some((p) => p.category === subMenu && hasTag(p, item.tag)))
                      .map((item) => ({
                        label: item.label,
                        href: `/tienda/${subMenu}?sub=${encodeURIComponent(item.tag)}`,
                      }));
                if (group.allTag && links.length && products.some((p) => p.category === subMenu && hasTag(p, group.allTag!))) {
                  links.push({ label: "Ver todo", href: `/tienda/${subMenu}?sub=${encodeURIComponent(group.allTag)}` });
                }
                if (!links.length) return null;
                return (
                  <div key={group.title} className="border-b border-ivory/8">
                    <button
                      type="button"
                      onClick={() => setOpenGroup(isOpen ? null : group.title)}
                      className="flex w-full items-center justify-between py-4 text-left text-lg font-semibold text-ivory/90"
                      aria-expanded={isOpen}
                    >
                      {group.title}
                      {isOpen ? <Minus className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                    </button>
                    {isOpen ? (
                      <div className="flex flex-col pb-3 pl-4">
                        {links.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={closeMenu}
                            className="flex items-center gap-3 py-2.5 text-base text-ivory/70 hover:text-gold"
                          >
                            {link.brand ? <BrandLogo brand={link.brand} /> : null}
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </nav>
          ) : (
          <nav className="container flex flex-col py-4" aria-label="Menú móvil">
            {navItems.map((item) =>
              item.category && subcategories[item.category] ? (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => setSubMenu(item.category!)}
                  className="flex items-center justify-between border-b border-ivory/8 py-3.5 text-left text-lg font-semibold text-ivory/90"
                >
                  <span className={isActive(item.href) ? "text-gold" : ""}>{item.label}</span>
                  <ChevronRight className="h-5 w-5 text-ivory/50" />
                </button>
              ) : (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between border-b border-ivory/8 py-3.5 ${
                  item.secondary
                    ? "text-xs font-semibold uppercase tracking-[0.14em] text-ivory/55"
                    : "text-lg font-semibold text-ivory/90"
                }`}
              >
                {item.highlight ? (
                  <span className="rounded-full bg-gold px-4 py-1 text-base font-bold text-on-gold">{item.label}</span>
                ) : (
                  <span className={isActive(item.href) ? "text-gold" : ""}>{item.label}</span>
                )}
                <ChevronRight className="h-5 w-5 text-ivory/50" />
              </Link>
              ),
            )}
            <ThemeToggle withLabel />
            <CurrencyToggle withLabel />
            {staffUser || customer ? (
              <button
                type="button"
                onClick={() => void logoutEverywhere()}
                className="flex items-center justify-between border-b border-ivory/8 py-3.5 text-left text-lg font-semibold text-gold"
              >
                <span>Cerrar sesión{staffUser ? ` · ${staffUser.name}` : customer ? ` · ${customer.firstName}` : ""}</span>
                <LogOut className="h-5 w-5" />
              </button>
            ) : null}
            <Link
              href="/ofertas"
              className="mt-4 flex items-center justify-center bg-gold px-4 py-3 text-xs font-extrabold uppercase tracking-[0.14em] text-on-gold"
            >
              Ver beneficios por transferencia
            </Link>
          </nav>
          )}
        </div>
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
