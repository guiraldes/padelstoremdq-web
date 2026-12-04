import { Link } from "wouter";
import { ArrowUpRight, CreditCard, Percent, ShieldCheck, Truck } from "lucide-react";
import { formatARS, transferPrice } from "@/data/products";
import { useProducts } from "@/data/catalog";
import ProductCard from "@/components/ProductCard";
import Reveal from "@/components/Reveal";

export default function Offers() {
  const products = useProducts();
  const ranked = [...products]
    .filter((p) => p.stock > 0)
    .sort((a, b) => b.price - a.price)
    .slice(0, 8);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-ivory/10">
        <div className="court-grid pointer-events-none absolute inset-0 opacity-25" />
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-gold/10 blur-3xl" />
        <div className="container relative grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="flex items-center gap-3">
              <span className="h-px w-12 bg-gold" />
              <span className="eyebrow text-gold">Beneficios de compra</span>
            </div>
            <h1 className="display mt-5 text-[clamp(3rem,7vw,6rem)] text-ivory">
              20% OFF
              <br />
              <span className="gold-text">por transferencia.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-ivory/55 md:text-base">
              Todo el catálogo tiene dos precios: el de lista y el de transferencia. El que ves
              destacado en cada producto ya incluye el 20% de descuento, sin cupones ni mínimos.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/tienda" className="gold-button inline-flex items-center gap-2 px-7 py-4 text-xs">
                Ver catálogo <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link href="/asesor" className="ghost-button inline-flex items-center gap-2 px-7 py-4 text-xs">
                Encontrá tu paleta
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Percent, title: "20% OFF", text: "Pagando por transferencia bancaria." },
              { icon: CreditCard, title: "6 cuotas", text: "Sin interés con tarjetas bancarias." },
              { icon: Truck, title: "Envío nacional", text: "Desde Mar del Plata a todo el país." },
              { icon: ShieldCheck, title: "Originales", text: "Garantía y respaldo de cada marca." },
            ].map((item) => (
              <div key={item.title} className="border border-ivory/12 bg-ink-2/60 p-5">
                <item.icon className="h-5 w-5 text-gold" strokeWidth={1.4} />
                <p className="display mt-4 text-xl text-ivory">{item.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ivory/45">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-12 md:py-16">
        <div className="flex flex-col gap-4 border-b border-ivory/10 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow text-gold">Mayor ahorro</p>
            <h2 className="display mt-2 text-[clamp(2rem,4vw,3.4rem)] text-ivory">
              Donde más se nota
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-ivory/45">
            Cuanto más alta la gama, más pesa el descuento. Estos son los productos con mayor
            ahorro absoluto pagando por transferencia.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {ranked.map((product, index) => (
            <Reveal key={product.slug} delay={(index % 4) * 60}>
              <div className="relative">
                <span className="absolute -top-2 left-3 z-10 bg-gold px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-ink">
                  Ahorrás {formatARS(product.price - transferPrice(product.price))}
                </span>
                <ProductCard product={product} />
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-t border-ivory/10 bg-ink-2/40">
        <div className="container py-14">
          <div className="grid gap-8 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Elegí tu equipamiento",
                text: "Sumá los productos al bolso. El total ya se muestra con el descuento por transferencia.",
              },
              {
                step: "02",
                title: "Cerramos por WhatsApp",
                text: "Te pasamos el alias o CBU y coordinamos envío o retiro en el local.",
              },
              {
                step: "03",
                title: "Recibilo y jugá",
                text: "Despachamos en 24/48 h o lo retirás en Neuquén 491 cuando te quede cómodo.",
              },
            ].map((item) => (
              <div key={item.step} className="border-t border-ivory/15 pt-5">
                <p className="font-mono text-[10px] tracking-[0.16em] text-gold/70">{item.step}</p>
                <p className="display mt-2 text-2xl text-ivory">{item.title}</p>
                <p className="mt-2 text-xs leading-relaxed text-ivory/45">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
