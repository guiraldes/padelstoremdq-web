import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api, type TickerSettings } from "./api";

export default function SitePanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [ticker, setTicker] = useState<TickerSettings | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ ticker: TickerSettings }>("/admin/settings")
      .then((data) => {
        setTicker(data.ticker);
        setText(data.ticker.items.join("\n"));
      })
      .catch((error) => notify((error as Error).message, true));
  }, [notify]);

  const save = async (enabled: boolean) => {
    setBusy(true);
    try {
      const items = text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const data = await api<{ ticker: TickerSettings }>("/admin/settings/ticker", {
        method: "PUT",
        body: JSON.stringify({ enabled, items }),
      });
      setTicker(data.ticker);
      notify(data.ticker.enabled ? "Cinta publicada" : "Cinta guardada (pausada)");
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  if (!ticker) {
    return <p className="text-sm text-paper/50">Cargando…</p>;
  }

  return (
    <div className="card max-w-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-paper">Cinta superior animada</h2>
          <p className="mt-1 text-sm text-paper/55">
            La franja con mensajes que se mueve arriba de todo del sitio.
          </p>
        </div>
        <span className={`pill ${ticker.enabled ? "pill-on" : "pill-muted"}`}>
          {ticker.enabled ? "Visible en el sitio" : "Pausada"}
        </span>
      </div>

      <div className="mt-5">
        <label htmlFor="ticker-items">Mensajes (uno por línea)</label>
        <textarea
          id="ticker-items"
          rows={6}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="w-full rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-paper outline-none focus:border-gold"
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn btn-gold" disabled={busy} onClick={() => void save(true)}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : null} Guardar y mostrar
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void save(false)}>
          Guardar y pausar
        </button>
      </div>
      <p className="mt-3 text-xs text-paper/35">Los cambios se ven en el sitio en hasta un minuto.</p>
    </div>
  );
}
