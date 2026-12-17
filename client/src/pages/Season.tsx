import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Play } from "lucide-react";
import { useProducts } from "@/data/catalog";
import ProductCard from "@/components/ProductCard";

type Video = { id: string; title: string; published: string };
type BrandFeed = { brand: string; channelUrl: string | null; videos: Video[]; pinned: string | null };

const BRAND_COPY: Record<string, string> = {
  Bullpadel: "Hack, Vertex, Neuron y la XPLO: la ProLine 2027 del equipo profesional.",
  Nox: "100% Pure Padel: la colección 2027 de Agustín Tapia y Miguel Lamperti.",
  Adidas: "Metalbone de Ale Galán y la gama Arrow Hit.",
  Siux: "Del control absoluto a la potencia pura: la colección 2027.",
};

const REEL = ["/img/player-smash.webp", "/img/racket-wall.webp", "/img/ball-detail.webp", "/img/court-night.webp"];

/** Reproductor liviano: muestra la miniatura y carga YouTube recién al tocar play. */
function YouTubePlayer({ video, brand }: { video: Video | null; brand: string }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => setPlaying(false), [video?.id]);
  if (!video) {
    return (
      <div className="flex aspect-video items-center justify-center border border-ivory/12 bg-ink-2 p-6 text-center text-sm text-ivory/55">
        Todavía no hay un video oficial cargado para {brand}. Se elige desde Panel → Sitio → Videos de temporada.
      </div>
    );
  }
  return (
    <div className="relative aspect-video overflow-hidden border border-ivory/12 bg-black">
      {playing ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1`}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 text-left" aria-label={`Reproducir ${video.title}`}>
          <img
            src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover opacity-70 transition duration-[1200ms] group-hover:scale-105 group-hover:opacity-90"
          />
          <span className="absolute inset-0 flex flex-col justify-between bg-[linear-gradient(0deg,rgba(8,8,10,.92),transparent_60%)] p-5 sm:p-7">
            <span className="font-display text-4xl uppercase leading-none gold-text sm:text-6xl">{brand}</span>
            <span className="flex items-end justify-between gap-4">
              <span>
                <span className="line-clamp-2 block text-base font-extrabold text-ivory sm:text-lg">{video.title}</span>
                <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-ivory/55">Video oficial · YouTube</span>
              </span>
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gold text-on-gold shadow-[0_0_0_10px_rgba(217,178,94,.15)] transition-transform group-hover:scale-110">
                <Play className="ml-1 h-6 w-6 fill-current" />
              </span>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}

export default function Season() {
  const products = useProducts();
  const [feeds, setFeeds] = useState<BrandFeed[]>([]);
  const [active, setActive] = useState(0);
  const [videoId, setVideoId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/public/brand-videos", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { brands: [] }))
      .then((d: { brands: BrandFeed[] }) => setFeeds(d.brands ?? []))
      .catch(() => setFeeds([]));
  }, []);

  const feed = feeds[active];
  const brand = feed?.brand ?? "";
  const videos = feed?.videos ?? [];
  const current: Video | null = useMemo(() => {
    if (!feed) return null;
    const id = videoId ?? feed.pinned ?? videos[0]?.id ?? null;
    if (!id) return null;
    return videos.find((v) => v.id === id) ?? { id, title: `${feed.brand} · nueva temporada`, published: "" };
  }, [feed, videos, videoId]);

  const rackets = useMemo(() => {
    if (!brand) return [];
    const mine = products.filter((p) => p.brand.toLowerCase() === brand.toLowerCase() && p.category === "paletas");
    const y27 = mine.filter((p) => /2027/.test(p.name));
    return (y27.length ? y27 : mine.filter((p) => /2026/.test(p.name))).slice(0, 4);
  }, [products, brand]);

  return (
    <main>
      {/* Banner principal tipo video */}
      <section className="relative isolate flex min-h-[min(86svh,760px)] items-end overflow-hidden border-b border-ivory/10">
        <div className="absolute inset-0 -z-20" aria-hidden="true">
          {REEL.map((src, i) => (
            <img key={src} src={src} alt="" className="season-reel absolute inset-0 h-full w-full object-cover" style={{ animationDelay: `${i * 6 - 1}s` }} />
          ))}
        </div>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,8,10,.9),rgba(8,8,10,.45)_50%,rgba(8,8,10,.05)),linear-gradient(0deg,#08080a,transparent_45%)]" />
        <div className="court-grid absolute inset-0 -z-10 opacity-20" />
        <div className="container pb-16 pt-14">
          <span className="inline-flex items-center gap-2.5 border border-ivory/25 bg-ink/50 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ivory">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#e63946]" /> Temporada 2027
          </span>
          <h1 className="mt-5 max-w-[12ch] font-display text-[clamp(3rem,7.2vw,7rem)] uppercase leading-[0.88]">
            La nueva temporada <span className="gold-text">llegó a La Feliz.</span>
          </h1>
          <p className="mt-5 max-w-md text-ivory/70">
            Lo nuevo de Bullpadel, Nox, Adidas y Siux, en Mar del Plata. Probalas en el local de Neuquén 491 o pedilas con envío a todo el país.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#videos" className="gold-button inline-flex min-h-12 items-center gap-2 px-6 text-xs font-extrabold uppercase tracking-[0.08em]">
              Ver videos oficiales
            </a>
            <Link href="/tienda/paletas" className="inline-flex min-h-12 items-center gap-2 border border-ivory/30 px-6 text-xs font-extrabold uppercase tracking-[0.08em] text-ivory hover:border-gold hover:text-gold">
              Ver paletas
            </Link>
          </div>
        </div>
        <span className="season-progress absolute bottom-0 left-0 h-[3px] bg-gold" />
      </section>

      {/* Nueva temporada: videos oficiales + paletas */}
      <section id="videos" className="container py-16 sm:py-24">
        <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-gold">
          <span className="h-px w-10 bg-gold" /> Nueva temporada · videos oficiales
        </div>
        <h2 className="mt-4 font-display text-[clamp(2.6rem,6vw,5.2rem)] uppercase leading-[0.88]">
          Temporada <span className="gold-text">2027</span>
        </h2>
        <p className="mt-4 max-w-2xl text-ivory/65">Las presentaciones oficiales de cada marca y, al lado, las paletas de esa colección que ya tenemos en la tienda.</p>

        <div className="mt-9 flex gap-2 overflow-x-auto pb-1" role="tablist">
          {feeds.map((f, i) => (
            <button
              key={f.brand}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => {
                setActive(i);
                setVideoId(null);
              }}
              className={`min-h-11 shrink-0 border px-5 text-[13px] font-bold uppercase tracking-[0.06em] transition-colors ${
                i === active ? "gold-button border-transparent" : "border-ivory/15 text-ivory/70 hover:border-gold/60 hover:text-ivory"
              }`}
            >
              {f.brand}
            </button>
          ))}
          {!feeds.length ? <span className="text-sm text-ivory/45">Cargando videos…</span> : null}
        </div>

        {feed ? (
          <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <div>
              <YouTubePlayer video={current} brand={brand} />
              {videos.length > 1 ? (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {videos.slice(0, 6).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVideoId(v.id)}
                      className={`w-40 shrink-0 text-left ${current?.id === v.id ? "opacity-100" : "opacity-60 hover:opacity-100"}`}
                    >
                      <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" className={`aspect-video w-full object-cover ${current?.id === v.id ? "ring-2 ring-gold" : ""}`} />
                      <span className="mt-1 line-clamp-2 block text-xs text-ivory/75">{v.title}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/40">
                Se reproduce desde el canal oficial de {brand} en YouTube
                {feed.channelUrl ? (
                  <>
                    {" · "}
                    <a href={feed.channelUrl} target="_blank" rel="noreferrer" className="text-gold hover:underline">
                      ver canal
                    </a>
                  </>
                ) : null}
              </p>
            </div>
            <aside>
              <h3 className="font-display text-4xl uppercase leading-none">{brand} 2027</h3>
              <p className="mb-5 mt-2 text-ivory/60">{BRAND_COPY[brand] ?? ""}</p>
              {rackets.length ? (
                <div className="grid grid-cols-2 gap-3">
                  {rackets.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <p className="border border-ivory/10 p-5 text-sm text-ivory/55">Todavía no hay paletas {brand} de esta temporada cargadas en la tienda.</p>
              )}
              <Link
                href={`/tienda/paletas?brand=${encodeURIComponent(brand)}`}
                className="mt-5 inline-flex min-h-12 items-center gap-2 border border-ivory/30 px-6 text-xs font-extrabold uppercase tracking-[0.08em] text-ivory hover:border-gold hover:text-gold"
              >
                Ver todo {brand} <ArrowUpRight className="h-4 w-4" />
              </Link>
            </aside>
          </div>
        ) : null}
      </section>
    </main>
  );
}
