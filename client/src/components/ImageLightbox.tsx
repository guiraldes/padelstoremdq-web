import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";

type Props = {
  images: string[];
  index: number;
  title: string;
  onClose: () => void;
  onIndexChange: (index: number) => void;
};

/**
 * Visor de fotos a pantalla completa. En compu: clic para hacer zoom (2,5x) y mover el mouse para
 * recorrer la foto. En celular: doble toque para zoom y arrastrar para recorrer. Flechas y teclado
 * para pasar de foto; Esc para cerrar.
 */
export default function ImageLightbox({ images, index, title, onClose, onIndexChange }: Props) {
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const lastTap = useRef(0);
  const touchStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const go = useCallback(
    (delta: number) => {
      setZoomed(false);
      onIndexChange((index + delta + images.length) % images.length);
    },
    [index, images.length, onIndexChange],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [go, onClose]);

  const pointTo = (clientX: number, clientY: number, target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    setOrigin({
      x: Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100)),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-black/95"
      role="dialog"
      aria-modal="true"
      aria-label={`Fotos de ${title}`}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <span className="font-mono text-xs text-white/60">
          {index + 1} / {images.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white hover:border-white"
            aria-label={zoomed ? "Alejar" : "Acercar"}
          >
            {zoomed ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white hover:border-white"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div
        className="relative flex-1 overflow-hidden"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <img
          src={images[index]}
          alt={`${title}, foto ${index + 1} de ${images.length}`}
          draggable={false}
          className={`absolute inset-0 m-auto h-full w-full select-none object-contain p-4 transition-transform duration-200 ${
            zoomed ? "cursor-zoom-out" : "cursor-zoom-in"
          }`}
          style={{
            transform: zoomed ? "scale(2.5)" : "scale(1)",
            transformOrigin: `${origin.x}% ${origin.y}%`,
            touchAction: zoomed ? "none" : "pan-y",
          }}
          onClick={(event) => {
            pointTo(event.clientX, event.clientY, event.currentTarget);
            setZoomed((z) => !z);
          }}
          onMouseMove={(event) => {
            if (zoomed) pointTo(event.clientX, event.clientY, event.currentTarget);
          }}
          onTouchStart={(event) => {
            const t = event.touches[0];
            const now = Date.now();
            if (now - lastTap.current < 300) {
              pointTo(t.clientX, t.clientY, event.currentTarget);
              setZoomed((z) => !z);
            }
            lastTap.current = now;
            touchStart.current = { x: t.clientX, y: t.clientY, ox: origin.x, oy: origin.y };
          }}
          onTouchMove={(event) => {
            if (!zoomed || !touchStart.current) return;
            const t = event.touches[0];
            const rect = event.currentTarget.getBoundingClientRect();
            const dx = ((t.clientX - touchStart.current.x) / rect.width) * 100;
            const dy = ((t.clientY - touchStart.current.y) / rect.height) * 100;
            setOrigin({
              x: Math.min(100, Math.max(0, touchStart.current.ox - dx)),
              y: Math.min(100, Math.max(0, touchStart.current.oy - dy)),
            });
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            touchStart.current = null;
            if (zoomed || !start || images.length < 2) return;
            const t = event.changedTouches[0];
            const dx = t.clientX - start.x;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - start.y)) go(dx < 0 ? 1 : -1);
          }}
        />

        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              aria-label="Foto siguiente"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        ) : null}
      </div>

      {images.length > 1 ? (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3">
          {images.map((image, i) => (
            <button
              key={`${image}-${i}`}
              type="button"
              onClick={() => {
                setZoomed(false);
                onIndexChange(i);
              }}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded border bg-white ${
                i === index ? "border-[#d9b25e]" : "border-white/20 opacity-60 hover:opacity-100"
              }`}
              aria-label={`Ver foto ${i + 1}`}
            >
              <img src={image} alt="" className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
