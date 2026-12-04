import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { Search, X, ArrowUpRight } from "lucide-react";
import { categories, formatARS, isUsdDisplay, transferPrice } from "@/data/products";
import { useProducts } from "@/data/catalog";

type SearchOverlayProps = {
  open: boolean;
  onClose: () => void;
};

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export default function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const products = useProducts();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return [];
    return products
      .filter((p) => {
        const haystack = normalize(
          `${p.name} ${p.brand} ${p.category} ${p.shape ?? ""} ${p.summary}`,
        );
        return q.split(/\s+/).every((word) => haystack.includes(word));
      })
      .slice(0, 6);
  }, [query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-ink/85 px-4 pt-24 backdrop-blur-md sm:pt-32">
      <button
        type="button"
        aria-label="Cerrar búsqueda"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
        tabIndex={-1}
      />

      <div className="relative z-10 w-full max-w-2xl border border-ivory/15 bg-ink-2 shadow-[0_40px_120px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-3 border-b border-ivory/10 px-5 py-4">
          <Search className="h-5 w-5 text-gold" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscá por paleta, marca o categoría…"
            aria-label="Buscar productos"
            className="h-8 flex-1 bg-transparent text-base text-ivory outline-none placeholder:text-ivory/35"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center text-ivory/50 transition-colors hover:text-ivory"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="p-4">
              <p className="eyebrow">Atajos</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {categories.map((category) => (
                  <Link
                    key={category.slug}
                    href={`/tienda/${category.slug}`}
                    onClick={onClose}
                    className="border border-ivory/15 px-3 py-2 text-xs uppercase tracking-[0.12em] text-ivory/75 transition-colors hover:border-gold hover:text-gold"
                  >
                    {category.label}
                  </Link>
                ))}
                <Link
                  href="/tienda?brand=Bullpadel"
                  onClick={onClose}
                  className="border border-ivory/15 px-3 py-2 text-xs uppercase tracking-[0.12em] text-ivory/75 transition-colors hover:border-gold hover:text-gold"
                >
                  Bullpadel
                </Link>
                <Link
                  href="/tienda?brand=Trexx"
                  onClick={onClose}
                  className="border border-ivory/15 px-3 py-2 text-xs uppercase tracking-[0.12em] text-ivory/75 transition-colors hover:border-gold hover:text-gold"
                >
                  Trexx
                </Link>
              </div>
              <p className="mt-6 text-xs leading-relaxed text-ivory/40">
                Tip: probá con “diamante”, “liviana” o “18K”.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-display text-2xl text-ivory">Sin resultados</p>
              <p className="mt-2 text-sm text-ivory/50">
                No encontramos “{query}”. Escribinos y lo conseguimos.
              </p>
              <Link
                href="/contacto"
                onClick={onClose}
                className="mt-5 inline-flex items-center gap-2 border-b border-gold pb-1 text-xs font-bold uppercase tracking-[0.14em] text-gold"
              >
                Pedir por WhatsApp <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <ul>
              {results.map((product) => (
                <li key={product.slug}>
                  <Link
                    href={`/producto/${product.slug}`}
                    onClick={onClose}
                    className="flex items-center gap-4 px-3 py-3 transition-colors hover:bg-ivory/5"
                  >
                    <div className="h-16 w-16 shrink-0 bg-ivory/5">
                      <img
                        src={product.image}
                        alt=""
                        className="h-full w-full object-contain p-1"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-gold/80">
                        {product.brand}
                      </p>
                      <p className="truncate text-sm font-semibold text-ivory">
                        {product.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-ivory">
                        {product.priceOnRequest
                          ? "Consultar precio"
                          : formatARS(transferPrice(product.price))}
                      </p>
                      <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ivory/40">
                        {product.priceOnRequest ? "precio y disponibilidad" : isUsdDisplay() ? "contado" : "transferencia"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
