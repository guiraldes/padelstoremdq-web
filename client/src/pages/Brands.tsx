import { useMemo } from "react";
import { Link } from "wouter";
import { ChevronRight } from "lucide-react";
import { useProducts } from "@/data/catalog";

/** Listado de marcas con la cantidad de productos de cada una. */
export default function Brands() {
  const products = useProducts();
  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) counts.set(product.brand, (counts.get(product.brand) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [products]);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-ivory/10">
        <div className="court-grid pointer-events-none absolute inset-0 opacity-25" />
        <div className="container relative py-14 md:py-20">
          <div className="flex items-center gap-3">
            <span className="h-px w-12 bg-gold" />
            <span className="eyebrow text-gold">Las que están en cancha</span>
          </div>
          <h1 className="display mt-5 text-[clamp(3rem,7vw,6rem)] text-ivory">Marcas</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ivory/55 md:text-base">
            Elegí una marca para ver todos sus productos.
          </p>
        </div>
      </section>
      <section className="container py-10 md:py-14">
        <div className="grid gap-px border border-ivory/10 bg-ivory/10 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map(([brand, count]) => (
            <Link
              key={brand}
              href={`/tienda?brand=${encodeURIComponent(brand)}`}
              className="group flex items-center justify-between bg-ink px-6 py-5 transition-colors hover:bg-ink-2"
            >
              <span className="display text-2xl text-ivory group-hover:text-gold">{brand}</span>
              <span className="flex items-center gap-3 font-mono text-[11px] text-ivory/40">
                {count} {count === 1 ? "producto" : "productos"}
                <ChevronRight className="h-4 w-4 text-ivory/50 group-hover:text-gold" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
