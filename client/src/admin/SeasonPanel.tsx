import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api, type SeasonSettings } from "./api";

/** Decoración navideña: se activa sola entre dos fechas y después el sitio vuelve al diseño original. */
export default function SeasonPanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [season, setSeason] = useState<SeasonSettings | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ season: SeasonSettings }>("/admin/settings")
      .then((data) => setSeason(data.season))
      .catch((error) => notify((error as Error).message, true));
  }, [notify]);

  if (!season) return null;
  const set = (patch: Partial<SeasonSettings>) => setSeason((prev) => (prev ? { ...prev, ...patch } : prev));

  const save = async (patch: Partial<SeasonSettings> = {}) => {
    setBusy(true);
    try {
      const data = await api<{ season: SeasonSettings }>("/admin/settings/season", {
        method: "PUT",
        body: JSON.stringify({ ...season, ...patch }),
      });
      setSeason(data.season);
      notify(data.season.activeNow ? "Decoración navideña visible en el sitio" : "Guardado: hoy el sitio se ve con el diseño original");
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card mb-6 max-w-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-paper">🎄 Decoración navideña</h2>
          <p className="mt-1 text-sm text-paper/55">
            Estilo negro y oro: nieve con destellos, luces cálidas, adornos colgando, Papá Noel en trineo, árbol de luces con regalos, moños en los productos y gorro en el logo. Fuera de las fechas el sitio queda
            exactamente como el original.
          </p>
        </div>
        <span className={`pill ${season.activeNow ? "pill-on" : "pill-muted"}`}>
          {season.activeNow ? "Visible hoy" : "No se ve hoy"}
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="season-from">Desde</label>
          <input id="season-from" type="date" value={season.from} onChange={(e) => set({ from: e.target.value })} />
        </div>
        <div>
          <label htmlFor="season-until">Hasta (incluido)</label>
          <input id="season-until" type="date" value={season.until} onChange={(e) => set({ until: e.target.value })} />
        </div>
      </div>
      <div className="mt-4 grid gap-2 text-sm text-paper/75 sm:grid-cols-2">
        {(
          [
            ["snow", "❄️ Nieve con destellos dorados"],
            ["lights", "💡 Guirnalda de luces cálidas bajo el menú"],
            ["mistletoe", "✨ Adornos colgando del menú"],
            ["santa", "🎅 Papá Noel en trineo cruzando la pantalla"],
            ["tree", "🎄 Árbol de luces con regalos (abajo a la izquierda, en compu)"],
            ["bows", "🎀 Moños de regalo en los productos"],
          ] as [keyof SeasonSettings, string][]
        ).map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={Boolean(season[key])} onChange={(e) => set({ [key]: e.target.checked })} /> {label}
          </label>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn btn-gold" disabled={busy} onClick={() => void save({ enabled: true })}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : null} Guardar y activar
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void save({ enabled: false })}>
          Apagar ahora
        </button>
      </div>
      <p className="mt-3 text-xs text-paper/35">
        Se apaga sola después de la fecha "Hasta". Los cambios se ven en el sitio en hasta un minuto.
      </p>
    </div>
  );
}
