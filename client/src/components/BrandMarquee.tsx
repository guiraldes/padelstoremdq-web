import { getBrands } from "@/data/products";

export default function BrandMarquee() {
  const list = [...getBrands(), ...getBrands()];

  return (
    <section
      aria-label="Marcas disponibles"
      className="relative overflow-hidden border-y border-ivory/10 bg-ink-2/60 py-6"
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-ink to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-ink to-transparent" />

      <div className="flex w-max animate-marquee items-center gap-12 hover:[animation-play-state:paused]">
        {list.map((brand, index) => (
          <span key={`${brand}-${index}`} className="flex items-center gap-12">
            <span className="display whitespace-nowrap text-2xl text-ivory/45 transition-colors hover:text-gold md:text-3xl">
              {brand}
            </span>
            <span className="h-1 w-1 rounded-full bg-gold/50" />
          </span>
        ))}
      </div>
    </section>
  );
}
