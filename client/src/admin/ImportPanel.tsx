import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { api, categories } from "./api";

type Status = {
  running: boolean;
  category: string;
  found: number;
  created: number;
  skipped: number;
  images: number;
  imagesLinked: number;
  message: string;
  error: string | null;
  finishedAt: string | null;
};

export default function ImportPanel({ notify, onDone }: { notify: (t: string, e?: boolean) => void; onDone: () => void }) {
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("bolsos");
  const [status, setStatus] = useState<Status | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const wasRunning = useRef(false);

  const poll = useCallback(async () => {
    try {
      const data = await api<Status>("/admin/import/status");
      if (wasRunning.current && !data.running) doneRef.current();
      wasRunning.current = data.running;
      setStatus(data);
    } catch {
      /* sin conexión: se reintenta en el próximo ciclo */
    }
  }, []);

  useEffect(() => {
    void poll();
    const id = window.setInterval(() => void poll(), 3000);
    return () => window.clearInterval(id);
  }, [poll]);

  const start = async () => {
    try {
      await api("/admin/import/shopify", { method: "POST", body: JSON.stringify({ url, category }) });
      notify("Importación iniciada");
      void poll();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  return (
    <div className="card mt-5 max-w-2xl p-6">
      <h2 className="text-xl font-semibold text-paper">Importar productos de padelproshop.com</h2>
      <p className="mt-1 text-sm text-paper/55">
        Pegá la dirección de una categoría (por ejemplo …/collections/bolsas-padel). Se cargan como “precio a
        consultar” y sin stock, con sus fotos. Los que ya existen no se duplican.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input
          placeholder="https://padelproshop.com/es-ar/collections/…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto">
          {categories.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="btn btn-gold mt-4"
        disabled={!url.trim() || status?.running}
        onClick={() => void start()}
      >
        {status?.running ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Importar
      </button>
      {status && (status.running || status.finishedAt) ? (
        <div className="mt-4 rounded-lg border border-line p-3 text-sm">
          <p className={status.error ? "text-red-300" : "text-paper"}>{status.error ?? status.message}</p>
          <p className="mt-1 text-xs text-paper/50">
            {status.found} encontrados · {status.created} nuevos · {status.skipped} ya estaban · {status.images} fotos
            guardadas{status.imagesLinked ? ` · ${status.imagesLinked} enlazadas` : ""}
          </p>
        </div>
      ) : null}
    </div>
  );
}
