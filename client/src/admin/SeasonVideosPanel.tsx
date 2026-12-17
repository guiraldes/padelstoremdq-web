import { useEffect, useState } from "react";
import { api } from "./api";

type Video = { id: string; title: string; published: string };
type BrandFeed = { brand: string; channelUrl: string | null; videos: Video[]; pinned: string | null; error?: string };

/** Elegir el video oficial de cada marca para la página /temporada. */
export default function SeasonVideosPanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [feeds, setFeeds] = useState<BrandFeed[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = (fresh = false) =>
    api<{ brands: BrandFeed[] }>(`/public/brand-videos${fresh ? "?fresh=1" : ""}`)
      .then((d) => setFeeds(d.brands))
      .catch((e) => notify((e as Error).message, true));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (brand: string, url: string) => {
    try {
      await api("/admin/settings/season-videos", { method: "PUT", body: JSON.stringify({ brand, url }) });
      notify(url ? `Video de ${brand} fijado` : `${brand} vuelve al último video oficial`);
      setDrafts((d) => ({ ...d, [brand]: "" }));
      await load();
    } catch (e) {
      notify((e as Error).message, true);
    }
  };

  return (
    <div className="card mb-6 max-w-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-paper">Videos de temporada</h2>
          <p className="mt-1 text-sm text-paper/55">
            La página <a className="text-gold hover:underline" href="/temporada" target="_blank" rel="noreferrer">/temporada</a> muestra el video
            oficial de cada marca, tomado de su canal de YouTube. Si querés otro, pegá el link y queda fijo.
          </p>
        </div>
        <button type="button" className="btn btn-ghost text-xs" onClick={() => void load(true)}>
          Buscar videos nuevos
        </button>
      </div>
      {!feeds ? <p className="mt-4 text-sm text-paper/50">Cargando…</p> : null}
      <div className="mt-4 grid gap-4">
        {feeds?.map((f) => {
          const current = f.pinned ?? f.videos[0]?.id ?? null;
          const title = f.videos.find((v) => v.id === current)?.title ?? (current ? "Video fijado a mano" : "");
          return (
            <div key={f.brand} className="flex flex-wrap gap-4 border-t border-line pt-4">
              <div className="thumb aspect-video w-40 shrink-0 overflow-hidden">
                {current ? <img src={`https://i.ytimg.com/vi/${current}/mqdefault.jpg`} alt="" className="h-full w-full object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-paper">
                  {f.brand} <span className="text-xs font-normal text-paper/45">{f.pinned ? "· fijado" : current ? "· automático" : ""}</span>
                </p>
                <p className="truncate text-sm text-paper/65">{title || (f.error ? `No encontré el canal (${f.error})` : "Sin video todavía")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    className="min-w-[200px] flex-1"
                    placeholder="Pegá un link de YouTube"
                    value={drafts[f.brand] ?? ""}
                    onChange={(e) => setDrafts((d) => ({ ...d, [f.brand]: e.target.value }))}
                  />
                  <button type="button" className="btn btn-gold text-xs" disabled={!drafts[f.brand]} onClick={() => void save(f.brand, drafts[f.brand] ?? "")}>
                    Fijar
                  </button>
                  {f.pinned ? (
                    <button type="button" className="btn btn-ghost text-xs" onClick={() => void save(f.brand, "")}>
                      Automático
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
