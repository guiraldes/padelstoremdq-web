import { useEffect, useRef, useState } from "react";
import { getPublicSettings } from "@/lib/publicSettings";

/**
 * Decoración navideña. Todo se dibuja encima del diseño original sin modificarlo:
 * cuando la temporada termina (fechas del panel → Sitio), estos componentes no
 * renderizan nada y la página queda exactamente como siempre.
 */

type Season = { active: boolean; snow: boolean; lights: boolean; santa: boolean; tree: boolean; mistletoe: boolean; bows: boolean };
const OFF: Season = { active: false, snow: false, lights: false, santa: false, tree: false, mistletoe: false, bows: false };

let shared: Season | null = null;

export function useSeason(): Season {
  const [season, setSeason] = useState<Season>(shared ?? OFF);
  useEffect(() => {
    if (shared) return;
    let alive = true;
    void getPublicSettings().then((data) => {
      const x = data?.season;
      shared =
        x?.active && x.theme === "navidad"
          ? {
              active: true,
              snow: x.snow !== false,
              lights: x.lights !== false,
              santa: x.santa !== false,
              tree: x.tree !== false,
              mistletoe: x.mistletoe !== false,
              bows: x.bows !== false,
            }
          : OFF;
      if (alive) setSeason(shared);
    });
    return () => {
      alive = false;
    };
  }, []);
  return season;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ---------------- Nieve ---------------- */

export function Snowfall() {
  const season = useSeason();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!season.active || !season.snow || prefersReducedMotion()) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let width = 0;
    let height = 0;
    let frame = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const count = width < 640 ? 28 : 60;
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 2.2,
      speed: 0.25 + Math.random() * 0.7,
      drift: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5,
    }));
    const draw = () => {
      const light = document.documentElement.dataset.theme === "light";
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speed;
        f.drift += 0.01;
        f.x += Math.sin(f.drift) * 0.35;
        if (f.y > height + 5) {
          f.y = -5;
          f.x = Math.random() * width;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = light ? `rgba(150,175,205,${f.alpha})` : `rgba(255,255,255,${f.alpha * 0.85})`;
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [season.active, season.snow]);

  if (!season.active || !season.snow) return null;
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[45] h-full w-full" />;
}

/* ---------------- Guirnalda de luces (bajo el header) ---------------- */

const BULBS = ["#e63946", "#f4c430", "#2a9d58", "#4fa3ff", "#ff8fab"];
const STEP = 56;

export function Garland({ active }: { active: boolean }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!active) return;
    const update = () => setCount(Math.ceil(window.innerWidth / STEP) + 1);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [active]);
  if (!active) return null;
  const wire = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${STEP}' height='14'><path d='M0 2 Q ${STEP / 2} 14 ${STEP} 2' fill='none' stroke='#1f3b2a' stroke-width='1.6'/></svg>`,
  )}")`;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full h-6 overflow-hidden" style={{ backgroundImage: wire, backgroundRepeat: "repeat-x" }}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="xmas-bulb absolute"
          style={{
            left: i * STEP + STEP / 2 - 3.5,
            top: 7,
            background: BULBS[i % BULBS.length],
            color: BULBS[i % BULBS.length],
            animationDelay: `${(i % 7) * 0.35}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- Gorro de Papá Noel sobre el logo ---------------- */

export function SantaHat({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 52"
      className="pointer-events-none absolute -left-2.5 -top-3 h-7 w-8 -rotate-[18deg] drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)] sm:-left-3 sm:-top-3.5 sm:h-8 sm:w-9"
    >
      <path d="M8 40 C 14 14, 34 2, 54 10 C 46 16, 44 26, 46 40 Z" fill="#d62839" />
      <path d="M22 18 C 30 10, 42 8, 54 10" fill="none" stroke="#a4161a" strokeWidth="2" opacity=".5" />
      <rect x="4" y="36" width="46" height="11" rx="5.5" fill="#f8f9fa" />
      <circle cx="56" cy="11" r="6.5" fill="#f8f9fa" />
    </svg>
  );
}

/* ---------------- Muérdagos colgando del menú ---------------- */

function MistletoeSprig({ className = "", delay = "0s" }: { className?: string; delay?: string }) {
  return (
    <svg viewBox="0 0 60 78" aria-hidden="true" className={`xmas-sway absolute top-full ${className}`} style={{ animationDelay: delay }}>
      <line x1="30" y1="0" x2="30" y2="20" stroke="#c9a227" strokeWidth="1.2" />
      <g fill="#2f7d3b" stroke="#1d5427" strokeWidth=".8">
        <ellipse cx="18" cy="42" rx="14" ry="6" transform="rotate(-35 18 42)" />
        <ellipse cx="42" cy="42" rx="14" ry="6" transform="rotate(35 42 42)" />
        <ellipse cx="22" cy="56" rx="13" ry="5.5" transform="rotate(-70 22 56)" />
        <ellipse cx="38" cy="56" rx="13" ry="5.5" transform="rotate(70 38 56)" />
      </g>
      <g fill="#f4f1e8" stroke="#d6cfbd" strokeWidth=".6">
        <circle cx="27" cy="44" r="3.2" />
        <circle cx="33" cy="45" r="3.2" />
        <circle cx="30" cy="50" r="3.2" />
      </g>
      <path d="M30 24 C 20 14, 14 26, 30 27 C 46 26, 40 14, 30 24 Z" fill="#d62839" />
      <path d="M30 27 L 24 38 M30 27 L 36 38" stroke="#d62839" strokeWidth="3" strokeLinecap="round" />
      <circle cx="30" cy="25.5" r="3" fill="#a4161a" />
    </svg>
  );
}

export function Mistletoe({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none">
      <MistletoeSprig className="right-[6%] h-14 w-11 sm:h-16 sm:w-12" />
      <MistletoeSprig className="left-[38%] hidden h-14 w-11 md:block" delay="-1.2s" />
      <MistletoeSprig className="right-[30%] hidden h-12 w-10 lg:block" delay="-2.1s" />
    </div>
  );
}

/* ---------------- Papá Noel en trineo ---------------- */

export function SantaSleigh() {
  const season = useSeason();
  if (!season.active || !season.santa || prefersReducedMotion()) return null;
  return (
    <div aria-hidden="true" className="xmas-sleigh pointer-events-none fixed left-0 top-[120px] z-[46] w-44 sm:w-56">
      <svg viewBox="0 -10 232 100" className="h-auto w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]">
        {/* reno */}
        <g stroke="#5a3a22" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M168 46 L 162 64 M176 46 L 172 66 M196 46 L 200 64 M204 44 L 212 60" />
          <path d="M212 18 L 208 6 M208 10 L 202 4 M212 18 L 220 8 M217 11 L 224 8" />
        </g>
        <ellipse cx="186" cy="40" rx="24" ry="10" fill="#8b5a33" />
        <path d="M204 38 L 212 22" stroke="#8b5a33" strokeWidth="7" strokeLinecap="round" />
        <ellipse cx="215" cy="20" rx="8" ry="6" fill="#8b5a33" />
        <circle cx="223" cy="21" r="3" fill="#e63946" className="xmas-nose" />
        <circle cx="214" cy="17" r="1.2" fill="#1b1b1b" />
        {/* riendas */}
        <path d="M120 40 Q 145 30 170 38" stroke="#c9a227" strokeWidth="1.4" fill="none" />
        {/* bolsa de regalos */}
        <path d="M40 40 C 34 18, 52 6, 64 14 C 74 20, 72 34, 66 42 Z" fill="#6b4f2a" />
        <rect x="48" y="10" width="12" height="10" fill="#2a9d58" />
        <rect x="53" y="10" width="2.5" height="10" fill="#f4c430" />
        {/* trineo */}
        <path d="M36 40 L 122 40 L 128 30 L 132 34 L 124 58 L 44 58 C 36 58, 34 48, 36 40 Z" fill="#c1121f" />
        <path d="M44 48 L 120 48" stroke="#f4c430" strokeWidth="2" />
        <path d="M30 70 L 130 70 C 142 70, 146 62, 140 58" stroke="#c9a227" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M56 58 L 56 70 M108 58 L 108 70" stroke="#c9a227" strokeWidth="2.4" />
        {/* Papá Noel */}
        <circle cx="94" cy="30" r="13" fill="#d62839" />
        <path d="M104 26 L 116 32" stroke="#d62839" strokeWidth="6" strokeLinecap="round" />
        <circle cx="117" cy="33" r="3.2" fill="#f2d0b5" />
        <circle cx="96" cy="12" r="7" fill="#f2d0b5" />
        <path d="M88 13 C 88 24, 104 24, 104 13 C 100 18, 92 18, 88 13 Z" fill="#f8f9fa" />
        <path d="M89 8 L 100 8 L 92 -4 Z" fill="#d62839" />
        <rect x="88" y="6" width="14" height="4" rx="2" fill="#f8f9fa" />
        <circle cx="92" cy="-4" r="2.5" fill="#f8f9fa" />
        <circle cx="98" cy="12" r="1" fill="#1b1b1b" />
      </svg>
    </div>
  );
}

/* ---------------- Arbolito con regalos ---------------- */

export function ChristmasTree() {
  const season = useSeason();
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem("xmas-tree-hidden") === "1";
    } catch {
      return false;
    }
  });
  if (!season.active || !season.tree || hidden) return null;
  const balls: [number, number, string][] = [
    [52, 48, "#e63946"], [70, 58, "#f4c430"], [44, 76, "#4fa3ff"], [64, 84, "#e63946"],
    [80, 92, "#f4c430"], [36, 104, "#f4c430"], [56, 110, "#4fa3ff"], [78, 116, "#e63946"], [96, 110, "#ff8fab"],
  ];
  return (
    <div className="group fixed bottom-4 left-4 z-40 hidden w-32 lg:block">
      <button
        type="button"
        onClick={() => {
          setHidden(true);
          try {
            sessionStorage.setItem("xmas-tree-hidden", "1");
          } catch {
            /* sin almacenamiento */
          }
        }}
        aria-label="Ocultar arbolito"
        className="absolute -right-1 -top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-ivory/20 bg-ink/90 text-xs text-ivory opacity-0 transition-opacity group-hover:opacity-100"
      >
        ×
      </button>
      <svg viewBox="0 0 140 160" aria-hidden="true" className="h-auto w-full drop-shadow-[0_10px_16px_rgba(0,0,0,0.45)]">
        <rect x="58" y="126" width="16" height="16" fill="#6b4226" />
        <path d="M66 14 L 26 62 L 44 62 L 18 98 L 38 98 L 10 132 L 122 132 L 94 98 L 114 98 L 88 62 L 106 62 Z" fill="#1f6b3a" />
        <path d="M66 14 L 26 62 L 44 62 L 18 98 L 38 98 L 10 132 L 66 132 Z" fill="#2a8a4a" opacity=".55" />
        <path d="M34 62 Q 66 76 98 60 M24 98 Q 66 112 108 96" stroke="#f4c430" strokeWidth="2" fill="none" strokeDasharray="1 4" strokeLinecap="round" />
        {balls.map(([cx, cy, color], i) => (
          <circle key={i} cx={cx} cy={cy} r="4.2" fill={color} className="xmas-ornament" style={{ animationDelay: `${i * 0.3}s`, color }} />
        ))}
        <path d="M66 2 L 69.5 10.5 L 78.5 11 L 71.5 16.8 L 74 25.5 L 66 20.5 L 58 25.5 L 60.5 16.8 L 53.5 11 L 62.5 10.5 Z" fill="#f4c430" className="xmas-star" />
        {/* regalos */}
        <rect x="2" y="130" width="34" height="26" rx="2" fill="#c1121f" />
        <rect x="16" y="130" width="6" height="26" fill="#f4c430" />
        <rect x="2" y="140" width="34" height="6" fill="#f4c430" />
        <path d="M19 130 C 10 120, 6 128, 19 130 C 32 128, 28 120, 19 130 Z" fill="#f4c430" />
        <rect x="96" y="134" width="30" height="22" rx="2" fill="#2563eb" />
        <rect x="108" y="134" width="6" height="22" fill="#f8f9fa" />
        <path d="M111 134 C 103 125, 99 132, 111 134 C 123 132, 119 125, 111 134 Z" fill="#f8f9fa" />
        <rect x="70" y="140" width="24" height="16" rx="2" fill="#2a9d58" />
        <rect x="80" y="140" width="4" height="16" fill="#e63946" />
        <rect x="40" y="142" width="26" height="14" rx="2" fill="#f4c430" />
        <rect x="51" y="142" width="4" height="14" fill="#c1121f" />
      </svg>
    </div>
  );
}

/* ---------------- Moño de regalo en las tarjetas de producto ---------------- */

export function GiftBow() {
  const season = useSeason();
  if (!season.active || !season.bows) return null;
  return (
    <svg
      viewBox="0 0 64 56"
      aria-hidden="true"
      className="xmas-bow pointer-events-none absolute bottom-2 right-2 z-[1] h-9 w-10 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] sm:h-10 sm:w-11"
    >
      <path d="M32 26 C 18 6, 2 10, 6 24 C 9 34, 24 32, 32 26 Z" fill="#d62839" />
      <path d="M32 26 C 46 6, 62 10, 58 24 C 55 34, 40 32, 32 26 Z" fill="#d62839" />
      <path d="M32 26 C 22 14, 12 16, 12 22" stroke="#a4161a" strokeWidth="2" fill="none" />
      <path d="M32 26 C 42 14, 52 16, 52 22" stroke="#a4161a" strokeWidth="2" fill="none" />
      <path d="M30 29 L 18 52 L 24 50 L 27 55 L 32 32 Z" fill="#b5172a" />
      <path d="M34 29 L 46 52 L 40 50 L 37 55 L 32 32 Z" fill="#b5172a" />
      <ellipse cx="32" cy="27" rx="6" ry="5.5" fill="#a4161a" />
      <ellipse cx="30.5" cy="25.5" rx="2" ry="1.5" fill="#ffffff" opacity=".35" />
    </svg>
  );
}
