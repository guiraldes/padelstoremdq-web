import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, ArrowUpRight, RotateCcw, Sparkles } from "lucide-react";
import {
  formatARS,
  transferPrice,
  whatsappLink,
  type Level,
  type Product,
  isUsdDisplay,
} from "@/data/products";
import { useProducts } from "@/data/catalog";
import ProductCard from "@/components/ProductCard";
import Reveal from "@/components/Reveal";

type Style = "potencia" | "control" | "equilibrio";
type Budget = "entry" | "mid" | "pro";

const levels: { value: Level; title: string; text: string }[] = [
  {
    value: "Principiante",
    title: "Estoy arrancando",
    text: "Juego hace menos de un año o pocas veces por semana.",
  },
  {
    value: "Intermedio",
    title: "Juego seguido",
    text: "Entreno o compito amateur y quiero mejorar.",
  },
  {
    value: "Avanzado",
    title: "Voy en serio",
    text: "Compito y busco rendimiento al máximo.",
  },
];

const styles: { value: Style; title: string; text: string; tag: string }[] = [
  {
    value: "potencia",
    title: "Pegar fuerte",
    text: "Me gusta cerrar puntos con smash y definir arriba.",
    tag: "Diamante · balance alto",
  },
  {
    value: "control",
    title: "Mandar el juego",
    text: "Prefiero colocar, defender y no regalar la pelota.",
    tag: "Redonda · balance bajo",
  },
  {
    value: "equilibrio",
    title: "Un poco de todo",
    text: "Quiero una paleta que rinda en ataque y defensa.",
    tag: "Híbrida o lágrima",
  },
];

const budgets: { value: Budget; title: string; text: string }[] = [
  { value: "entry", title: "Hasta $250.000", text: "Entrada inteligente, sin gastar de más." },
  { value: "mid", title: "$250.000 – $400.000", text: "El punto justo entre precio y prestaciones." },
  { value: "pro", title: "Más de $400.000", text: "Materiales y gama alta." },
];

const shapeScore = (product: Product, style: Style) => {
  const shape = product.shape?.toLowerCase() ?? "";
  const balance = product.balance?.toLowerCase() ?? "";
  if (style === "potencia") return shape.includes("diamante") || balance.includes("alto") ? 3 : 0;
  if (style === "control") return shape.includes("redonda") || balance.includes("bajo") ? 3 : 0;
  return shape.includes("híbrida") || shape.includes("lágrima") || balance.includes("medio") ? 3 : 0;
};

const budgetScore = (product: Product, budget: Budget) => {
  if (budget === "entry") return product.price <= 250000 ? 2 : 0;
  if (budget === "mid") return product.price > 250000 && product.price <= 400000 ? 2 : 0;
  return product.price > 400000 ? 2 : 0;
};

const styleLabel: Record<Style, string> = {
  potencia: "potencia",
  control: "control",
  equilibrio: "equilibrio",
};

export default function Advisor() {
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Level | null>(null);
  const [style, setStyle] = useState<Style | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);

  const products = useProducts();
  const paletas = useMemo(
    () => products.filter((p) => p.category === "paletas" && p.stock > 0),
    [products],
  );

  const recommendations = useMemo(() => {
    if (!level || !style || !budget) return [];
    return paletas
      .map((product) => {
        let score = 0;
        if (product.levels.includes(level)) score += 5;
        score += shapeScore(product, style);
        score += budgetScore(product, budget);
        return { product, score };
      })
      .sort((a, b) => b.score - a.score || a.product.price - b.product.price)
      .slice(0, 3)
      .map((item) => item.product);
  }, [paletas, level, style, budget]);

  const progress = [level, style, budget].filter(Boolean).length;
  const done = Boolean(level && style && budget);

  const reset = () => {
    setStep(0);
    setLevel(null);
    setStyle(null);
    setBudget(null);
  };

  return (
    <div>
      <section className="relative overflow-hidden border-b border-ivory/10">
        <div className="court-grid pointer-events-none absolute inset-0 opacity-25" />
        <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
        <div className="container relative py-14 md:py-20">
          <div className="flex items-center gap-3">
            <span className="h-px w-12 bg-gold" />
            <span className="eyebrow text-gold">Asesor de paletas</span>
          </div>
          <h1 className="display mt-5 max-w-3xl text-[clamp(3rem,7vw,6rem)] text-ivory">
            Encontrá tu paleta en <span className="gold-text">90 segundos.</span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-ivory/55 md:text-base">
            Tres preguntas, cero vueltas. Te recomendamos solo paletas que tenemos en stock y
            te explicamos por qué encajan con tu juego.
          </p>
        </div>
      </section>

      <section className="container py-12 md:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-4">
            <div className="h-1 flex-1 bg-ivory/10">
              <div
                className="h-full bg-gold transition-all duration-700"
                style={{ width: `${(progress / 3) * 100}%` }}
              />
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ivory/40">
              0{progress} / 03
            </span>
          </div>

          {!done ? (
            <div className="mt-10">
              <p className="eyebrow text-gold">
                Pregunta 0{step + 1} —{" "}
                {step === 0 ? "Tu nivel" : step === 1 ? "Tu estilo" : "Tu presupuesto"}
              </p>
              <h2 className="display mt-3 text-[clamp(2rem,4.5vw,3.4rem)] text-ivory">
                {step === 0
                  ? "¿Cómo estás jugando hoy?"
                  : step === 1
                    ? "¿Cómo te gusta ganar los puntos?"
                    : "¿Cuánto querés invertir?"}
              </h2>

              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {(step === 0
                  ? levels
                  : step === 1
                    ? styles
                    : budgets
                ).map((option, index) => {
                  const isSelected =
                    step === 0
                      ? level === (option as { value: Level }).value
                      : step === 1
                        ? style === (option as { value: Style }).value
                        : budget === (option as { value: Budget }).value;

                  const select = () => {
                    if (step === 0) setLevel((option as { value: Level }).value);
                    if (step === 1) setStyle((option as { value: Style }).value);
                    if (step === 2) setBudget((option as { value: Budget }).value);
                    window.setTimeout(() => setStep((s) => Math.min(2, s + 1)), 180);
                  };

                  return (
                    <button
                      key={(option as { value: string }).value}
                      type="button"
                      onClick={select}
                      aria-pressed={isSelected}
                      className={`group flex h-full flex-col items-start border p-5 text-left transition-all duration-300 ${
                        isSelected
                          ? "border-gold bg-gold/10"
                          : "border-ivory/15 hover:border-gold/60 hover:bg-ivory/[0.03]"
                      }`}
                    >
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-gold/70">
                        0{index + 1}
                      </span>
                      <span className="display mt-3 text-xl text-ivory">
                        {(option as { title: string }).title}
                      </span>
                      <span className="mt-2 text-xs leading-relaxed text-ivory/50">
                        {(option as { text: string }).text}
                      </span>
                      {"tag" in option ? (
                        <span className="mt-4 font-mono text-[9px] uppercase tracking-[0.1em] text-gold/60">
                          {(option as { tag: string }).tag}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                  className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/40 transition-colors hover:text-gold disabled:opacity-30"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Atrás
                </button>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ivory/25">
                  Sin registro · sin vueltas
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="eyebrow text-gold">Resultado</p>
                  <h2 className="display mt-2 text-[clamp(2.2rem,5vw,4rem)] text-ivory">
                    Tus paletas <span className="gold-text">ideales.</span>
                  </h2>
                  <p className="mt-3 max-w-lg text-sm text-ivory/55">
                    Perfil: nivel {level?.toLowerCase()}, estilo {style ? styleLabel[style] : ""} y
                    presupuesto{" "}
                    {budget === "entry"
                      ? "de entrada"
                      : budget === "mid"
                        ? "intermedio"
                        : "de gama alta"}
                    . Ordenadas de mayor a menor afinidad.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-2 border border-ivory/20 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ivory/70 transition-colors hover:border-gold hover:text-gold"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reiniciar
                </button>
              </div>

              <div className="mt-8 space-y-3">
                {recommendations.map((product, index) => (
                  <Reveal key={product.slug} delay={index * 80}>
                    <div className="flex flex-col gap-4 border border-ivory/12 bg-ink-2/60 p-4 sm:flex-row sm:items-center sm:p-5">
                      <div className="flex items-center gap-4 sm:w-56">
                        <span className="font-display text-3xl text-gold/70">
                          0{index + 1}
                        </span>
                        <Link
                          href={`/producto/${product.slug}`}
                          className="h-20 w-20 shrink-0 bg-ivory/5"
                        >
                          <img
                            src={product.image}
                            alt={product.name}
                            className="h-full w-full object-contain p-1"
                          />
                        </Link>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-gold/80">
                          {product.brand}
                        </p>
                        <Link
                          href={`/producto/${product.slug}`}
                          className="mt-0.5 block text-base font-bold text-ivory hover:text-gold-light"
                        >
                          {product.shortName}
                        </Link>
                        <p className="mt-1 text-xs leading-relaxed text-ivory/50">
                          {product.shape ? `${product.shape} · ` : ""}
                          {product.balance ? `balance ${product.balance.toLowerCase()}` : ""}
                          {product.core ? ` · núcleo ${product.core}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-5 sm:flex-col sm:items-end">
                        <div className="text-right">
                          <p className="font-display text-xl text-gold">
                            {formatARS(transferPrice(product.price))}
                          </p>
                          <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-ivory/35">
                            {isUsdDisplay() ? "solo de contado" : "con transferencia"}
                          </p>
                        </div>
                        <Link
                          href={`/producto/${product.slug}`}
                          className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ivory/70 hover:text-gold"
                        >
                          Ver ficha <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>

              <div className="mt-10 flex flex-col items-start gap-4 border border-gold/25 bg-gold/[0.06] p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                  <div>
                    <p className="text-sm font-bold text-ivory">¿Querés que lo veamos juntos?</p>
                    <p className="mt-1 text-xs leading-relaxed text-ivory/55">
                      Contanos tu perfil por WhatsApp y te damos una segunda opinión honesta.
                    </p>
                  </div>
                </div>
                <a
                  href={whatsappLink(
                    `¡Hola! Hice el test de paletas. Soy nivel ${level}, busco ${style} y mi presupuesto es ${
                      budget === "entry" ? "hasta $250.000" : budget === "mid" ? "$250.000-$400.000" : "más de $400.000"
                    }. ¿Me ayudan a elegir?`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gold-button inline-flex shrink-0 items-center gap-2 px-6 py-3.5 text-[10px]"
                >
                  Hablar con un asesor <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="border-t border-ivory/10 py-16">
        <div className="container">
          <div className="flex items-end justify-between">
            <h2 className="display text-3xl text-ivory md:text-4xl">Todo el arsenal</h2>
            <Link
              href="/tienda/paletas"
              className="inline-flex items-center gap-2 border-b border-ivory/25 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ivory/70 hover:border-gold hover:text-gold"
            >
              Ver paletas <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {paletas.slice(0, 4).map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
