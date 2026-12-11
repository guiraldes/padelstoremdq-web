import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import type { AdminProduct } from "./api";

/* ------------------------------------------------------------------ */
/* Códigos                                                             */
/* ------------------------------------------------------------------ */

const ean13Check = (twelve: string) => {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(twelve[i]) * (i % 2 ? 3 : 1);
  return String((10 - (sum % 10)) % 10);
};

/** Código interno EAN-13 (prefijo 20 = uso interno del local) para productos sin código de fábrica. */
export const internalCode = (id: number) => {
  const twelve = `20${String(id).padStart(10, "0")}`;
  return twelve + ean13Check(twelve);
};

export const isValidEan13 = (code: string) => /^\d{13}$/.test(code) && ean13Check(code.slice(0, 12)) === code[12];

const clean = (code: string) => code.trim().replace(/\s+/g, "");
/** Compara EAN-13 / UPC-A / EAN-8 ignorando ceros a la izquierda. */
const digitsKey = (code: string) => (/^\d+$/.test(code) ? code.replace(/^0+/, "") : code.toLowerCase());

/**
 * Busca el producto de un código leído: código de barras cargado, código interno
 * o QR con el link del producto (/producto/slug).
 */
export function findByCode(products: AdminProduct[], raw: string): AdminProduct | null {
  const code = clean(raw);
  if (!code) return null;
  const url = code.match(/\/producto\/([^/?#\s]+)/i);
  if (url) {
    const slug = decodeURIComponent(url[1]).toLowerCase();
    return products.find((p) => p.slug.toLowerCase() === slug) ?? null;
  }
  const key = digitsKey(code);
  for (const product of products) {
    if ((product.barcodes ?? []).some((b) => digitsKey(b) === key)) return product;
  }
  if (/^20\d{11}$/.test(code)) {
    const id = Number(code.slice(2, 12));
    return products.find((p) => p.id === id) ?? null;
  }
  return null;
}

/** ¿Parece un código (y no una búsqueda por texto)? */
export const looksLikeCode = (text: string) => {
  const t = clean(text);
  return /^\d{6,14}$/.test(t) || /^https?:\/\//i.test(t) || /\/producto\//i.test(t);
};

/* ------------------------------------------------------------------ */
/* Lector USB / Bluetooth (funciona como teclado)                      */
/* ------------------------------------------------------------------ */

/**
 * Detecta lecturas de pistola: caracteres muy rápidos terminados en Enter.
 * Solo actúa cuando el foco NO está en un campo de texto (ahí lo maneja el propio campo).
 */
export function useScannerKeys(onCode: (code: string) => void, enabled = true) {
  const handler = useRef(onCode);
  handler.current = onCode;
  useEffect(() => {
    if (!enabled) return;
    let buffer = "";
    let last = 0;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const now = performance.now();
      if (now - last > 80) buffer = "";
      last = now;
      if (event.key === "Enter") {
        if (buffer.length >= 4) {
          event.preventDefault();
          handler.current(buffer);
        }
        buffer = "";
        return;
      }
      if (event.key.length === 1) buffer += event.key;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}

/* ------------------------------------------------------------------ */
/* Sonido                                                              */
/* ------------------------------------------------------------------ */

let audio: AudioContext | null = null;
export function beep(ok = true) {
  try {
    audio ??= new AudioContext();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = ok ? 1250 : 320;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + (ok ? 0.08 : 0.25));
    if (navigator.vibrate) navigator.vibrate(ok ? 40 : [60, 40, 60]);
  } catch {
    /* sin audio */
  }
}

/* ------------------------------------------------------------------ */
/* Cámara (celular / tablet)                                           */
/* ------------------------------------------------------------------ */

type Stopper = { stop: () => void };

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"];

/**
 * Lee códigos con la cámara. Usa el lector nativo del navegador (Chrome / Android)
 * y, si no existe (iPhone), carga ZXing desde CDN.
 * continuous=true sigue leyendo (para conteos); si no, se cierra tras la primera lectura.
 */
export function CameraScanner({
  onCode,
  onClose,
  continuous = false,
  title = "Escanear con la cámara",
}: {
  onCode: (code: string) => void;
  onClose: () => void;
  continuous?: boolean;
  title?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const [lastRead, setLastRead] = useState("");
  const handler = useRef(onCode);
  handler.current = onCode;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    let stopper: Stopper | null = null;
    let cancelled = false;
    let recent = { code: "", at: 0 };

    const found = (code: string) => {
      const now = Date.now();
      if (code === recent.code && now - recent.at < 1800) return;
      recent = { code, at: now };
      setLastRead(code);
      handler.current(code);
      if (!continuous) closeRef.current();
    };

    const start = async () => {
      const video = videoRef.current;
      if (!video) return;
      const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
      try {
        if (Detector) {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
          if (cancelled) return stream.getTracks().forEach((t) => t.stop());
          video.srcObject = stream;
          await video.play();
          const detector = new Detector({ formats: FORMATS });
          let timer = 0;
          const tick = async () => {
            if (cancelled) return;
            try {
              const codes = await detector.detect(video);
              if (codes[0]?.rawValue) found(codes[0].rawValue);
            } catch {
              /* cuadro sin código */
            }
            timer = window.setTimeout(tick, 180);
          };
          void tick();
          stopper = {
            stop: () => {
              window.clearTimeout(timer);
              stream.getTracks().forEach((t) => t.stop());
            },
          };
        } else {
          const url = "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";
          const zxing = (await import(/* @vite-ignore */ url)) as {
            BrowserMultiFormatReader: new () => {
              decodeFromConstraints: (
                c: MediaStreamConstraints,
                v: HTMLVideoElement,
                cb: (r: { getText: () => string } | undefined) => void,
              ) => Promise<Stopper>;
            };
          };
          if (cancelled) return;
          const reader = new zxing.BrowserMultiFormatReader();
          stopper = await reader.decodeFromConstraints({ video: { facingMode: "environment" } }, video, (result) => {
            if (result) found(result.getText());
          });
          if (cancelled) stopper.stop();
        }
      } catch (err) {
        setError(
          (err as Error).name === "NotAllowedError"
            ? "No hay permiso para usar la cámara. Habilitalo en el navegador."
            : "No se pudo abrir la cámara en este dispositivo.",
        );
      }
    };
    void start();
    return () => {
      cancelled = true;
      stopper?.stop();
    };
  }, [continuous]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4" onClick={onClose}>
      <div className="card w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-paper">
            <Camera size={16} className="text-gold" /> {title}
          </p>
          <button type="button" onClick={onClose} className="text-paper/50 hover:text-paper" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="relative aspect-[4/3] bg-black">
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          <div className="pointer-events-none absolute inset-x-10 top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-gold/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
        </div>
        <div className="px-4 py-3 text-xs text-paper/55">
          {error ? (
            <span className="text-red-300">{error}</span>
          ) : lastRead ? (
            <>Último leído: <span className="font-mono text-gold">{lastRead}</span></>
          ) : (
            "Apuntá al código de barras o QR. Se lee solo."
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dibujo EAN-13 (para etiquetas)                                      */
/* ------------------------------------------------------------------ */

const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
const R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

/** SVG (texto) de un EAN-13 válido. */
export function ean13Svg(code: string, height = 46) {
  if (!isValidEan13(code)) return "";
  const first = Number(code[0]);
  let bits = "101";
  for (let i = 1; i <= 6; i++) bits += (PARITY[first][i - 1] === "L" ? L : G)[Number(code[i])];
  bits += "01010";
  for (let i = 7; i <= 12; i++) bits += R[Number(code[i])];
  bits += "101";
  const guard = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);
  const quiet = 9;
  const width = bits.length + quiet * 2;
  let rects = "";
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== "1") continue;
    const h = guard.has(i) ? height + 5 : height;
    rects += `<rect x="${i + quiet}" y="0" width="1" height="${h}"/>`;
  }
  const text = (x: number, t: string) =>
    `<text x="${x}" y="${height + 13}" font-family="monospace" font-size="10" text-anchor="middle">${t}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + 15}" preserveAspectRatio="none">${rects}${text(4, code[0])}${text(quiet + 24, code.slice(1, 7))}${text(quiet + 71, code.slice(7))}</svg>`;
}

/** Código a imprimir en la etiqueta: el EAN de fábrica si es válido, si no el interno. */
export const labelCode = (product: AdminProduct) =>
  (product.barcodes ?? []).find((b) => isValidEan13(b)) ?? internalCode(product.id);

/** Abre una hoja imprimible con etiquetas (nombre, precio y código de barras). */
export function printLabels(list: AdminProduct[], copies = 1) {
  const money = (v: number) =>
    new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(v);
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const labels = list
    .flatMap((p) => Array.from({ length: copies }, () => p))
    .map((p) => {
      const price = Math.round(p.price * (1 - Math.min(90, p.promoPct ?? 0) / 100));
      const priceText = p.priceOnRequest || !p.price ? "Consultar" : money(price);
      const cash = p.priceOnRequest || !p.price ? "" : `<div class="cash">Efvo/transf. ${money(Math.round(price * 0.8))}</div>`;
      return `<div class="label"><div class="brand">${esc(p.brand)}</div><div class="name">${esc(p.shortName || p.name)}</div><div class="price">${priceText}</div>${cash}<div class="code">${ean13Svg(labelCode(p))}</div></div>`;
    })
    .join("");
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Etiquetas</title><style>
    @page{size:A4;margin:8mm}
    body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#000}
    .bar{padding:10px;font-size:13px;background:#f3f3f3;display:flex;gap:10px;align-items:center}
    .sheet{display:grid;grid-template-columns:repeat(3,62mm);gap:2mm;padding:2mm}
    .label{border:1px dashed #bbb;height:36mm;padding:2mm 3mm;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;break-inside:avoid}
    .brand{font-size:7pt;text-transform:uppercase;letter-spacing:.08em;color:#555}
    .name{font-size:8.5pt;font-weight:600;line-height:1.15;max-height:2.3em;overflow:hidden}
    .price{font-size:13pt;font-weight:800;margin-top:1mm}
    .cash{font-size:7pt;color:#333}
    .code{margin-top:auto;height:12mm}
    .code svg{width:100%;height:100%}
    @media print{.bar{display:none}.label{border-color:#eee}}
  </style></head><body><div class="bar"><b>${list.length} producto(s)</b> · 3 etiquetas por fila (62 × 36 mm)<button onclick="print()">Imprimir</button></div><div class="sheet">${labels}</div></body></html>`);
  win.document.close();
}
