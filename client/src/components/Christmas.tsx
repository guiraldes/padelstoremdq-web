import { useEffect, useId, useRef, useState } from "react";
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

/**
 * Estética: "Navidad negro y oro". Todo en la paleta de la marca (oro, marfil, negro),
 * con toques de bordó y verde esmeralda. Los dorados salen de variables CSS
 * (--xmas-g1…g4) para que en fondo claro se vean más profundos.
 */

/** Id único y válido para usar dentro de url(#…) en SVG. */
function useSvgId(prefix: string) {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

/** Degradé dorado de marca (se adapta al tema claro). */
function GoldStops() {
  return (
    <>
      <stop offset="0" style={{ stopColor: "var(--xmas-g1)" }} />
      <stop offset=".3" style={{ stopColor: "var(--xmas-g2)" }} />
      <stop offset=".62" style={{ stopColor: "var(--xmas-g3)" }} />
      <stop offset="1" style={{ stopColor: "var(--xmas-g4)" }} />
    </>
  );
}

/** Puntos de una estrella de n puntas (para estrellas facetadas). */
function starPoints(cx: number, cy: number, outer: number, inner: number, points = 5) {
  const out: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

/** Estrella facetada: cada punta tiene una cara clara y una oscura, como metal tallado. */
function FacetedStar({ cx, cy, outer, inner, light, dark }: { cx: number; cy: number; outer: number; inner: number; light: string; dark: string }) {
  const pts = starPoints(cx, cy, outer, inner);
  const facets = pts.map((p, i) => {
    const next = pts[(i + 1) % pts.length];
    return (
      <path
        key={i}
        d={`M${cx} ${cy} L${p[0].toFixed(2)} ${p[1].toFixed(2)} L${next[0].toFixed(2)} ${next[1].toFixed(2)} Z`}
        fill={i % 2 === 0 ? light : dark}
      />
    );
  });
  return <g>{facets}</g>;
}

/** Destello de 4 puntas. */
const GLINT = "M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1 Z";

/* ---------------- Nieve con profundidad y destellos dorados ---------------- */

function makeSprite(size: number, rgb: string, hardness: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(hardness, `rgba(${rgb},0.85)`);
  grad.addColorStop(Math.min(1, hardness + 0.25), `rgba(${rgb},0.25)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeGlint(size: number, rgb: string) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const m = size / 2;
  const glow = g.createRadialGradient(m, m, 0, m, m, m * 0.6);
  glow.addColorStop(0, `rgba(${rgb},0.9)`);
  glow.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);
  g.fillStyle = `rgba(${rgb},1)`;
  g.beginPath();
  g.moveTo(m, 0);
  g.quadraticCurveTo(m, m, size, m);
  g.quadraticCurveTo(m, m, m, size);
  g.quadraticCurveTo(m, m, 0, m);
  g.quadraticCurveTo(m, m, m, 0);
  g.fill();
  return c;
}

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

    const sprites = {
      dark: { crisp: makeSprite(32, "255,252,244", 0.35), soft: makeSprite(32, "255,248,232", 0.05), glint: makeGlint(32, "242,213,151") },
      light: { crisp: makeSprite(32, "140,160,190", 0.35), soft: makeSprite(32, "160,178,205", 0.05), glint: makeGlint(32, "150,104,26") },
    };

    const small = width < 640;
    const flakes = Array.from({ length: small ? 34 : 70 }, () => {
      const z = Math.random();
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        z,
        r: 0.7 + z * z * 3.2,
        speed: 0.18 + z * 0.75,
        drift: Math.random() * Math.PI * 2,
        sway: 0.15 + z * 0.35,
        alpha: 0.22 + z * 0.55,
      };
    });
    const glints = Array.from({ length: small ? 5 : 11 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 7 + Math.random() * 7,
      phase: Math.random() * Math.PI * 2,
      speed: 0.08 + Math.random() * 0.18,
    }));

    const draw = () => {
      const set = document.documentElement.dataset.theme === "light" ? sprites.light : sprites.dark;
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speed;
        f.drift += 0.008 + f.z * 0.006;
        f.x += Math.sin(f.drift) * f.sway;
        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        const d = f.r * 4.2;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(f.z > 0.82 ? set.soft : set.crisp, f.x - d / 2, f.y - d / 2, d, d);
      }
      for (const g of glints) {
        g.phase += 0.018;
        g.y += g.speed;
        if (g.y > height + 10) {
          g.y = -10;
          g.x = Math.random() * width;
        }
        const a = Math.max(0, Math.sin(g.phase));
        if (a < 0.02) continue;
        const s = g.size * (0.6 + a * 0.5);
        ctx.globalAlpha = a * a * 0.85;
        ctx.drawImage(set.glint, g.x - s / 2, g.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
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

/* ---------------- Guirnalda de luces cálidas (bajo el header) ---------------- */

const STEP = 64;
/** Luces cálidas: blanco cálido y champagne, con un rubí cada tanto. */
const BULBS = ["#fff3d1", "#f2d597", "#fff3d1", "#e7b85a", "#fff3d1", "#e0475a"];
/** Dos lamparitas por tramo del cable, colgando de la curva. */
const BULB_T = [0.27, 0.73];
const wireY = (t: number) => 3 + 24 * t * (1 - t);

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
    `<svg xmlns='http://www.w3.org/2000/svg' width='${STEP}' height='18'><path d='M0 3 Q ${STEP / 2} 15 ${STEP} 3' fill='none' stroke='#8a6420' stroke-width='1.6' stroke-linecap='round'/><path d='M0 2.6 Q ${STEP / 2} 14.6 ${STEP} 2.6' fill='none' stroke='#f2d597' stroke-opacity='.55' stroke-width='.6'/></svg>`,
  )}")`;
  const bulbs: { left: number; top: number; color: string; delay: number }[] = [];
  for (let i = 0; i < count; i++) {
    BULB_T.forEach((t, j) => {
      const n = i * BULB_T.length + j;
      bulbs.push({ left: i * STEP + t * STEP - 3, top: wireY(t) + 0.5, color: BULBS[n % BULBS.length], delay: (n * 0.23) % 3.4 });
    });
  }
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full h-7 overflow-hidden" style={{ backgroundImage: wire, backgroundRepeat: "repeat-x" }}>
      {bulbs.map((b, i) => (
        <span
          key={i}
          className="xmas-bulb"
          style={{ left: b.left, top: b.top, ["--bulb" as string]: b.color, animationDelay: `-${b.delay.toFixed(2)}s` }}
        />
      ))}
    </div>
  );
}

/* ---------------- Gorro de Papá Noel sobre el logo ---------------- */

export function SantaHat({ active }: { active: boolean }) {
  const id = useSvgId("hat");
  if (!active) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 54"
      className="pointer-events-none absolute -left-2.5 -top-3 h-7 w-8 -rotate-[18deg] drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)] sm:-left-3 sm:-top-3.5 sm:h-8 sm:w-9"
    >
      <defs>
        <linearGradient id={`${id}-v`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ef5466" />
          <stop offset=".42" stopColor="#c01d31" />
          <stop offset="1" stopColor="#6a0914" />
        </linearGradient>
        <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#f3eee4" />
          <stop offset="1" stopColor="#c9bfac" />
        </linearGradient>
        <radialGradient id={`${id}-p`} cx=".38" cy=".35" r=".7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".6" stopColor="#f3eee4" />
          <stop offset="1" stopColor="#bdb29d" />
        </radialGradient>
      </defs>
      <path d="M8 41 C 13 15, 33 2, 54 10 C 46 16, 43 26, 46 41 Z" fill={`url(#${id}-v)`} />
      <path d="M31 13 C 39 10, 47 12, 53 11 C 46 17, 43 26, 45 37 C 40 29, 36 20, 31 13 Z" fill="#3a0209" opacity=".28" />
      <path d="M14 35 C 18 23, 26 13, 39 8" stroke="#ffffff" strokeOpacity=".22" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <g fill={`url(#${id}-f)`}>
        <rect x="4" y="37" width="46" height="12" rx="6" />
        {[8, 14, 20, 26, 32, 38, 44].map((x) => (
          <circle key={x} cx={x} cy={38.5} r={3.1} />
        ))}
      </g>
      <path d="M7 46 Q 27 50 47 46" stroke="#a89c86" strokeOpacity=".45" strokeWidth="1" fill="none" />
      <circle cx="56" cy="11" r="6.8" fill={`url(#${id}-p)`} />
      <circle cx="54" cy="8.6" r="1.6" fill="#fff" opacity=".8" />
    </svg>
  );
}

/* ---------------- Adornos colgando del menú (bolas de vidrio, pelota dorada, estrella) ---------------- */

type OrnamentKind = "padel" | "ruby" | "emerald" | "star";

function Ornament({ kind, thread, className = "", delay = "0s", duration = "4.2s" }: { kind: OrnamentKind; thread: number; className?: string; delay?: string; duration?: string }) {
  const id = useSvgId("orn");
  const h = thread + 46;
  const cy = thread + 27;
  const sphere: Record<Exclude<OrnamentKind, "star">, [string, string, string, string]> = {
    padel: ["var(--xmas-g1)", "var(--xmas-g2)", "var(--xmas-g3)", "var(--xmas-g4)"],
    ruby: ["#ff9aa5", "#c8283d", "#7a1020", "#33050c"],
    emerald: ["#9cf0c6", "#1f8a5c", "#0f4d36", "#041c13"],
  };
  return (
    <svg
      viewBox={`0 0 40 ${h}`}
      aria-hidden="true"
      className={`xmas-sway absolute top-full h-auto ${className}`}
      style={{ animationDelay: delay, animationDuration: duration }}
    >
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <GoldStops />
        </linearGradient>
        {kind !== "star" ? (
          <radialGradient id={`${id}-s`} cx=".36" cy=".3" r=".78">
            <stop offset="0" style={{ stopColor: sphere[kind][0] }} />
            <stop offset=".22" style={{ stopColor: sphere[kind][1] }} />
            <stop offset=".68" style={{ stopColor: sphere[kind][2] }} />
            <stop offset="1" style={{ stopColor: sphere[kind][3] }} />
          </radialGradient>
        ) : null}
      </defs>
      {/* hilo dorado */}
      <line x1="20" y1="0" x2="20" y2={thread + 4} stroke="var(--xmas-g3)" strokeOpacity=".9" strokeWidth=".9" />
      {kind === "star" ? (
        <g className="xmas-star-glow">
          <circle cx="20" cy={cy - 2} r="3" fill="none" stroke="var(--xmas-g3)" strokeWidth="1" transform={`translate(0 ${-17})`} />
          <FacetedStar cx={20} cy={cy - 2} outer={16} inner={6.6} light="var(--xmas-g2)" dark="var(--xmas-g4)" />
          <circle cx="20" cy={cy - 2} r="1.6" fill="var(--xmas-g1)" />
        </g>
      ) : (
        <>
          {/* argolla y tapa */}
          <circle cx="20" cy={thread + 5.5} r="2" fill="none" stroke="var(--xmas-g3)" strokeWidth="1" />
          <rect x="15" y={thread + 7} width="10" height="6" rx="1" fill={`url(#${id}-g)`} />
          <path d={`M16.5 ${thread + 7.5} V${thread + 12.5} M19 ${thread + 7.5} V${thread + 12.5} M21.5 ${thread + 7.5} V${thread + 12.5} M24 ${thread + 7.5} V${thread + 12.5}`} stroke="var(--xmas-g4)" strokeOpacity=".55" strokeWidth=".6" />
          {/* esfera */}
          <circle cx="20" cy={cy} r="16" fill={`url(#${id}-s)`} />
          {kind === "padel" ? (
            <g fill="none" strokeLinecap="round">
              <path d={`M11 ${cy - 13} Q 21 ${cy} 11 ${cy + 13}`} stroke="var(--xmas-g4)" strokeOpacity=".55" strokeWidth="2" />
              <path d={`M29 ${cy - 13} Q 19 ${cy} 29 ${cy + 13}`} stroke="var(--xmas-g4)" strokeOpacity=".55" strokeWidth="2" />
              <path d={`M11 ${cy - 13} Q 21 ${cy} 11 ${cy + 13}`} stroke="#fffaf0" strokeOpacity=".7" strokeWidth=".7" />
              <path d={`M29 ${cy - 13} Q 19 ${cy} 29 ${cy + 13}`} stroke="#fffaf0" strokeOpacity=".7" strokeWidth=".7" />
            </g>
          ) : (
            <path d={`M6 ${cy + 3} Q 20 ${cy + 9} 34 ${cy + 3}`} stroke="var(--xmas-g2)" strokeOpacity=".7" strokeWidth="1.1" fill="none" strokeDasharray="0.1 2.6" strokeLinecap="round" />
          )}
          {/* brillo del vidrio */}
          <ellipse cx="14" cy={cy - 7} rx="4.6" ry="2.6" fill="#fff" opacity=".55" transform={`rotate(-35 14 ${cy - 7})`} />
          <circle cx="11.5" cy={cy - 2.5} r="1" fill="#fff" opacity=".5" />
          <path d={`M30 ${cy + 7} A 13 13 0 0 1 22 ${cy + 13}`} stroke="#fff" strokeOpacity=".22" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function Mistletoe({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none">
      <Ornament kind="padel" thread={30} className="right-[6%] w-9 sm:w-11" />
      <Ornament kind="ruby" thread={14} className="left-[38%] hidden w-10 md:block" delay="-1.4s" duration="4.8s" />
      <Ornament kind="star" thread={38} className="right-[30%] hidden w-10 lg:block" delay="-2.3s" duration="5.4s" />
      <Ornament kind="emerald" thread={6} className="right-[19%] hidden w-8 xl:block" delay="-0.7s" duration="3.9s" />
    </div>
  );
}

/* ---------------- Papá Noel en trineo (silueta dorada con estela) ---------------- */

function Reindeer({ x, y, nose = false }: { x: number; y: number; nose?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="26" cy="26" rx="17" ry="7.4" transform="rotate(-8 26 26)" />
      <path d="M36 22 C 40 16, 44 12, 47 8 L 51.5 11 C 48 15, 45 21, 42 27 Z" />
      <ellipse cx="50" cy="9" rx="5.6" ry="3.6" transform="rotate(16 50 9)" />
      <ellipse cx="55" cy="11.2" rx="3.3" ry="2.2" />
      <path d="M46.5 6.5 L 43.5 1.5 L 48.5 5 Z" />
      <path d="M10.5 22.5 L 4.5 19 L 8 24.5 Z" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M38 30 L 46 34.5 L 50.5 30.5 M34.5 31 L 41.5 38.5 L 47 37.5" strokeWidth="2.6" />
        <path d="M14.5 30 L 6.5 36 L 0.5 37 M17.5 31 L 10.5 39.5 L 4 42.5" strokeWidth="2.6" />
        <path d="M48 6 C 46.5 0, 42.5 -3, 38 -4 M44 -1 L 42.5 -6.5 M41 -3 L 36 -0.5 M50.5 6 C 52.5 0, 51 -4, 48.5 -7.5 M51.5 -1.5 L 55.5 -4.5" strokeWidth="1.4" />
      </g>
      {nose ? <circle cx="58.3" cy="11.2" r="1.9" fill="#ff4d5e" stroke="none" className="xmas-twinkle" style={{ filter: "drop-shadow(0 0 2.5px #ff4d5e)" }} /> : null}
    </g>
  );
}

const TRAIL = Array.from({ length: 16 }, (_, i) => ({
  x: 64 - i * 4.1,
  y: 74 + Math.sin(i * 0.8) * 3.2 - i * 0.5,
  r: 1.7 - i * 0.085,
  o: 1 - i / 16,
}));

export function SantaSleigh() {
  const season = useSeason();
  const id = useSvgId("sleigh");
  if (!season.active || !season.santa || prefersReducedMotion()) return null;
  const gold = `url(#${id}-g)`;
  return (
    <div aria-hidden="true" className="xmas-sleigh pointer-events-none fixed left-0 top-[150px] z-[46] w-52 sm:w-72">
      <svg viewBox="-2 -12 302 106" className="h-auto w-full drop-shadow-[0_0_10px_rgba(217,178,94,0.35)]">
        <defs>
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1="0" y1="-10" x2="300" y2="90">
            <GoldStops />
          </linearGradient>
        </defs>
        {/* estela de polvo dorado */}
        <g fill="var(--xmas-g2)">
          {TRAIL.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={Math.max(0.4, p.r)} opacity={p.o * 0.9} />
          ))}
          {[
            [52, 66, 0.9, "0s"],
            [30, 80, 0.7, "-.6s"],
            [14, 70, 0.55, "-1.2s"],
          ].map(([x, y, s, d], i) => (
            <path key={i} d={GLINT} transform={`translate(${x} ${y}) scale(${s})`} className="xmas-twinkle" style={{ animationDelay: d as string }} />
          ))}
        </g>
        <g fill={gold} stroke={gold}>
          {/* riendas */}
          <path d="M139 37 Q 172 30 198 45 M198 45 Q 224 36 250 36" fill="none" strokeWidth=".9" />
          {/* bolsa de regalos */}
          <path d="M84 53 C 80 37, 86 25, 97 24 C 104 24, 107 30, 104 37 C 102 43, 100 48, 100 53 Z" stroke="none" />
          <path d="M93 25 L 97 19 L 101 25" fill="none" strokeWidth="1.4" />
          {/* Papá Noel */}
          <circle cx="113" cy="44" r="13" stroke="none" />
          <circle cx="119" cy="27" r="6.6" stroke="none" />
          <path d="M118 33 C 116 38, 126 40, 125 32 Z" stroke="none" />
          <path d="M112.5 25.5 Q 108 12 97 16.5 L 99.5 19.5 Q 108 18 114 27 Z" stroke="none" />
          <circle cx="97" cy="17" r="2.6" stroke="none" />
          <path d="M119 41 L 138 37" fill="none" strokeWidth="5" strokeLinecap="round" />
          {/* trineo */}
          <path d="M70 53 C 66 41, 68 30, 76 28 C 81 28, 83 32, 81 36 C 79 41, 80 47, 84 53 Z" stroke="none" />
          <path d="M70 53 L 141 53 C 147 53, 151 47, 151 41 L 151 35 C 151 30, 157 28, 159 32 C 161 36, 157 39, 155 39 L 155 47 C 155 59, 147 67, 133 67 L 85 67 C 75 67, 68 61, 70 53 Z" stroke="none" />
          <path d="M76 59 L 146 59" stroke="var(--xmas-g4)" strokeOpacity=".6" strokeWidth="1" fill="none" />
          <path d="M86 67 L 86 79 M130 67 L 130 79" fill="none" strokeWidth="2.4" />
          <path d="M64 79 L 147 79 C 161 79, 167 71, 161 63 C 157 59, 151 61, 153 65" fill="none" strokeWidth="3" strokeLinecap="round" />
          {/* renos */}
          <Reindeer x={180} y={20} />
          <Reindeer x={236} y={12} nose />
        </g>
      </svg>
    </div>
  );
}

/* ---------------- Árbol de luces en espiral con regalos ---------------- */

const TREE = (() => {
  const turns = 5.4;
  const apexY = 30;
  const baseY = 138;
  const maxR = 44;
  const pts: { x: number; y: number; z: number }[] = [];
  const N = 260;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const a = t * turns * Math.PI * 2;
    const r = 2 + maxR * t;
    pts.push({ x: 70 + r * Math.sin(a), y: apexY + (baseY - apexY) * t + r * 0.2 * Math.cos(a), z: Math.cos(a) });
  }
  const run = (front: boolean) => {
    let d = "";
    let pen = false;
    for (const p of pts) {
      if ((p.z >= 0) === front) {
        d += `${pen ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        pen = true;
      } else pen = false;
    }
    return d;
  };
  const lights = pts.filter((_, i) => i % 7 === 3).map((p, i) => ({ ...p, i }));
  return { front: run(true), back: run(false), lights };
})();

function Gift({ x, y, w, h, box, shade, ribbon }: { x: number; y: number; w: number; h: number; box: string; shade: string; ribbon: string }) {
  const cx = x + w / 2;
  return (
    <g>
      <rect x={x} y={y + 4} width={w} height={h - 4} fill={box} />
      <rect x={x + w * 0.62} y={y + 4} width={w * 0.38} height={h - 4} fill={shade} opacity=".35" />
      <rect x={x - 1.5} y={y} width={w + 3} height={5.5} fill={box} />
      <rect x={x - 1.5} y={y + 4.2} width={w + 3} height={1.3} fill="#000" opacity=".25" />
      <rect x={cx - 2} y={y} width={4} height={h} fill={ribbon} />
      <path d={`M${cx} ${y} C ${cx - 9} ${y - 9}, ${cx - 13} ${y - 1}, ${cx} ${y} Z M${cx} ${y} C ${cx + 9} ${y - 9}, ${cx + 13} ${y - 1}, ${cx} ${y} Z`} fill={ribbon} />
      <circle cx={cx} cy={y - 0.5} r="2" fill={ribbon} />
    </g>
  );
}

export function ChristmasTree() {
  const season = useSeason();
  const id = useSvgId("tree");
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem("xmas-tree-hidden") === "1";
    } catch {
      return false;
    }
  });
  if (!season.active || !season.tree || hidden) return null;
  const gold = `url(#${id}-g)`;
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-40 hidden w-32 lg:block">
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
        className="absolute -right-1 -top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-ivory/20 bg-ink/90 text-xs text-ivory opacity-50 transition-opacity pointer-events-auto hover:opacity-100 focus:opacity-100"
      >
        ×
      </button>
      <svg viewBox="0 0 140 176" aria-hidden="true" className="h-auto w-full">
        <defs>
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="120" y2="176">
            <GoldStops />
          </linearGradient>
          <linearGradient id={`${id}-c`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1f7a52" stopOpacity=".55" />
            <stop offset="1" stopColor="#06281b" stopOpacity=".75" />
          </linearGradient>
          <radialGradient id={`${id}-h`} cx=".5" cy=".55" r=".5">
            <stop offset="0" style={{ stopColor: "var(--xmas-g2)", stopOpacity: 0.28 }} />
            <stop offset="1" style={{ stopColor: "var(--xmas-g2)", stopOpacity: 0 }} />
          </radialGradient>
          <radialGradient id={`${id}-s`} cx=".5" cy=".5" r=".5">
            <stop offset="0" style={{ stopColor: "var(--xmas-g1)", stopOpacity: 0.9 }} />
            <stop offset="1" style={{ stopColor: "var(--xmas-g2)", stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        {/* sombra en el piso y halo cálido */}
        <ellipse cx="70" cy="167" rx="60" ry="5" fill="#000" className="xmas-floor" />
        <ellipse cx="70" cy="92" rx="62" ry="78" fill={`url(#${id}-h)`} />
        {/* cono */}
        <path d="M70 26 L 24 140 Q 70 152 116 140 Z" fill={`url(#${id}-c)`} />
        {/* espiral: atrás tenue, adelante firme */}
        <path d={TREE.back} fill="none" stroke={gold} strokeWidth=".7" opacity=".35" />
        {TREE.lights
          .filter((p) => p.z < 0)
          .map((p) => (
            <circle key={p.i} cx={p.x} cy={p.y} r="1.1" fill="var(--xmas-g2)" opacity=".45" />
          ))}
        <path d={TREE.front} fill="none" stroke={gold} strokeWidth="1.1" />
        {TREE.lights
          .filter((p) => p.z >= 0)
          .map((p) => (
            <g key={p.i} className="xmas-twinkle" style={{ animationDelay: `-${((p.i * 0.37) % 2.8).toFixed(2)}s` }}>
              <circle cx={p.x} cy={p.y} r="4.2" fill={`url(#${id}-s)`} />
              <circle cx={p.x} cy={p.y} r="1.7" fill={p.i % 5 === 2 ? "#ff6b7a" : "#fff6dc"} />
            </g>
          ))}
        {/* estrella */}
        <circle cx="70" cy="21" r="15" fill={`url(#${id}-s)`} className="xmas-star-pulse" />
        <FacetedStar cx={70} cy={21} outer={10} inner={4.2} light="var(--xmas-g1)" dark="var(--xmas-g3)" />
        {/* regalos */}
        <Gift x={18} y={140} w={32} h={26} box="#141416" shade="#000" ribbon={gold} />
        <Gift x={92} y={145} w={28} h={21} box="#8f1626" shade="#3a0209" ribbon={gold} />
        <Gift x={54} y={152} w={24} h={14} box="#f3eee4" shade="#b9ad95" ribbon={gold} />
      </svg>
    </div>
  );
}

/* ---------------- Moño de raso en las tarjetas de producto ---------------- */

export function GiftBow() {
  const season = useSeason();
  const id = useSvgId("bow");
  if (!season.active || !season.bows) return null;
  return (
    <svg
      viewBox="0 0 64 58"
      aria-hidden="true"
      className="xmas-bow pointer-events-none absolute bottom-2 right-2 z-[1] h-9 w-10 drop-shadow-[0_4px_5px_rgba(0,0,0,0.45)] sm:h-10 sm:w-11"
    >
      <defs>
        <linearGradient id={`${id}-l`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0566a" />
          <stop offset=".35" stopColor="#c01d31" />
          <stop offset=".7" stopColor="#7a0f1d" />
          <stop offset="1" stopColor="#a8192c" />
        </linearGradient>
        <linearGradient id={`${id}-r`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2475b" />
          <stop offset=".4" stopColor="#b3182b" />
          <stop offset=".75" stopColor="#6e0a17" />
          <stop offset="1" stopColor="#9c1628" />
        </linearGradient>
        <linearGradient id={`${id}-t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8192c" />
          <stop offset="1" stopColor="#5a0812" />
        </linearGradient>
        <radialGradient id={`${id}-k`} cx=".4" cy=".35" r=".7">
          <stop offset="0" stopColor="#e2475b" />
          <stop offset="1" stopColor="#6e0a17" />
        </radialGradient>
      </defs>
      {/* colas con corte en V */}
      <path d="M29 30 L 16 53 L 21.5 51 L 24 56.5 L 32.5 33 Z" fill={`url(#${id}-t)`} stroke="var(--xmas-g3)" strokeWidth=".7" />
      <path d="M35 30 L 48 53 L 42.5 51 L 40 56.5 L 31.5 33 Z" fill={`url(#${id}-t)`} stroke="var(--xmas-g3)" strokeWidth=".7" />
      {/* lazos */}
      <path d="M32 27 C 19 6, 1 9, 5 25 C 8 35, 24 33, 32 27 Z" fill={`url(#${id}-l)`} stroke="var(--xmas-g3)" strokeWidth=".7" />
      <path d="M32 27 C 45 6, 63 9, 59 25 C 56 35, 40 33, 32 27 Z" fill={`url(#${id}-r)`} stroke="var(--xmas-g3)" strokeWidth=".7" />
      {/* pliegues del raso */}
      <path d="M32 27 C 23 17, 13 15, 10 21 C 15 19, 24 21, 32 27 Z" fill="#3a0209" opacity=".35" />
      <path d="M32 27 C 41 17, 51 15, 54 21 C 49 19, 40 21, 32 27 Z" fill="#3a0209" opacity=".35" />
      <path d="M9 14 C 13 11, 19 12, 24 16" stroke="#fff" strokeOpacity=".45" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M43 15 C 47 12, 52 12, 55 14" stroke="#fff" strokeOpacity=".3" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      {/* nudo */}
      <rect x="26.5" y="21.5" width="11" height="11" rx="4" fill={`url(#${id}-k)`} stroke="var(--xmas-g3)" strokeWidth=".7" />
      <path d="M29 24 Q 32 23 35 24" stroke="#fff" strokeOpacity=".4" strokeWidth=".9" fill="none" strokeLinecap="round" />
    </svg>
  );
}
