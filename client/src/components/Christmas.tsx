import { useEffect, useRef, useState } from "react";
import { getPublicSettings } from "@/lib/publicSettings";

/**
 * Decoración navideña. Todo se dibuja encima del diseño original sin modificarlo:
 * cuando la temporada termina (fechas del panel → Sitio), estos componentes no
 * renderizan nada y la página queda exactamente como siempre.
 */

type Season = { active: boolean; snow: boolean; lights: boolean };
const OFF: Season = { active: false, snow: false, lights: false };

export function useSeason(): Season {
  const [season, setSeason] = useState<Season>(OFF);
  useEffect(() => {
    let alive = true;
    void getPublicSettings().then((data) => {
      const s = data?.season;
      if (alive && s?.active && s.theme === "navidad") {
        setSeason({ active: true, snow: s.snow !== false, lights: s.lights !== false });
      }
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
