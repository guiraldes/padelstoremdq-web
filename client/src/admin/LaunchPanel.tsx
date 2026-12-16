import { useEffect, useState } from "react";
import { api } from "./api";

type Launch = { enabled: boolean; openAt: string };

/** Modo construcción: el público ve "Nos estamos renovando" con la cuenta regresiva; los administradores, el sitio. */
export default function LaunchPanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [launch, setLaunch] = useState<Launch | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ launch: Launch }>("/admin/settings/launch")
      .then((data) => setLaunch(data.launch))
      .catch((error) => notify((error as Error).message, true));
  }, [notify]);

  if (!launch) return null;

  const save = async (patch: Partial<Launch>) => {
    const next = { ...launch, ...patch };
    if (patch.enabled === false && !window.confirm("¿Abrir la tienda al público? Todos van a poder ver el sitio.")) return;
    setBusy(true);
    try {
      const data = await api<{ launch: Launch }>("/admin/settings/launch", { method: "PUT", body: JSON.stringify(next) });
      setLaunch(data.launch);
      notify(data.launch.enabled ? "Sitio en construcción: el público ve la cuenta regresiva" : "¡Tienda abierta al público!");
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
          <h2 className="text-xl font-semibold text-paper">Sitio en construcción</h2>
          <p className="mt-1 text-sm text-paper/55">
            Con esto activado, el público ve la pantalla "Nos estamos renovando" con la cuenta regresiva. Vos y el equipo
            entran con el usuario de administrador y ven la tienda completa. El panel y la caja funcionan igual.
          </p>
        </div>
        <span className={`pill ${launch.enabled ? "pill-on" : "pill-muted"}`}>{launch.enabled ? "Solo administradores" : "Abierta al público"}</span>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label htmlFor="open-at">Apertura (cuenta regresiva, hora Argentina)</label>
          <input id="open-at" type="datetime-local" value={launch.openAt} onChange={(e) => setLaunch({ ...launch, openAt: e.target.value })} />
        </div>
        <button type="button" className="btn btn-gold" disabled={busy} onClick={() => void save({})}>
          Guardar fecha
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {launch.enabled ? (
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void save({ enabled: false })}>
            Abrir la tienda al público
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void save({ enabled: true })}>
            Volver a "en construcción"
          </button>
        )}
      </div>
    </div>
  );
}
