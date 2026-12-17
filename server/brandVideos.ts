import { eq } from "drizzle-orm";
import { Router } from "express";
import { siteSettings } from "../drizzle/schema";
import { requirePerm } from "./admin";
import { getDb } from "./db";

/**
 * Videos oficiales de temporada de cada marca, leídos del feed público del canal de YouTube
 * de la marca. Se muestran insertados desde YouTube: no se descargan ni se copian.
 * Desde el panel se puede fijar qué video mostrar por marca (pegando el link).
 */

type Video = { id: string; title: string; published: string };
type BrandFeed = { brand: string; channelUrl: string | null; videos: Video[]; pinned: string | null; error?: string };

/** Marcas y canales oficiales posibles (se prueba en orden). */
const BRANDS: { brand: string; id?: string; handles: string[] }[] = [
  { brand: "Bullpadel", handles: ["user/bullpadel", "c/bullpadel", "c/Bullpadel", "@bullpadel"] },
  { brand: "Nox", handles: ["user/noxpadel", "c/NoxPadel", "c/NoxPadelOfficial", "user/NoxPadelOfficial", "c/NOX", "@NoxPadelOfficial"] },
  { brand: "Adidas", handles: ["user/adidaspadel", "c/adidaspadel"] },
  { brand: "Siux", handles: ["c/SiuxPadel", "@SiuxPadel"] },
];

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";
const SEASON = /(2027|2026|colecci[oó]n|collection|presenta|nueva|new|launch|lanzamiento|campa[ñn]a|campaign|pro ?line|pure padel)/i;

async function resolveChannel(handles: string[]) {
  const problems: string[] = [];
  for (const h of handles) {
    const url = `https://www.youtube.com/${h}`;
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "es-AR,es;q=0.9", Cookie: "CONSENT=YES+1" } });
      if (!r.ok) {
        problems.push(`${h}: ${r.status}`);
        continue;
      }
      const html = await r.text();
      const m =
        html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ||
        html.match(/"externalId":"(UC[\w-]{22})"/) ||
        html.match(/<meta itemprop="identifier" content="(UC[\w-]{22})"/) ||
        html.match(/"browseId":"(UC[\w-]{22})"/);
      if (m) return { id: m[1], url, problems };
      problems.push(`${h}: sin id`);
    } catch (error) {
      problems.push(`${h}: ${(error as Error).message}`);
    }
  }
  return { id: null, url: null, problems };
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

async function readFeed(channelId: string): Promise<Video[]> {
  const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`feed ${r.status}`);
  const xml = await r.text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .map(([, e]) => ({
      id: e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1] ?? "",
      title: decode(e.match(/<title>([^<]*)<\/title>/)?.[1] ?? ""),
      published: e.match(/<published>([^<]+)<\/published>/)?.[1] ?? "",
    }))
    .filter((v) => /^[\w-]{11}$/.test(v.id));
}

/** Extrae el id de un link de YouTube (watch, youtu.be, shorts, embed) o un id suelto. */
export function youtubeId(value: unknown): string | null {
  const s = String(value ?? "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

async function readPins(): Promise<Record<string, string>> {
  const db = await getDb();
  if (!db) return {};
  try {
    const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, "seasonVideos")).limit(1);
    return (row?.value as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}

let cache: { at: number; data: Omit<BrandFeed, "pinned">[] } | null = null;
let loading: Promise<Omit<BrandFeed, "pinned">[]> | null = null;

async function feeds(fresh = false) {
  if (!fresh && cache && Date.now() - cache.at < 6 * 3600_000) return cache.data;
  loading ??= (async () => {
    const data = await Promise.all(
      BRANDS.map(async ({ brand, id, handles }) => {
        try {
          const ch = id ? { id, url: `https://www.youtube.com/${handles[0]}`, problems: [] as string[] } : await resolveChannel(handles);
          if (!ch.id) return { brand, channelUrl: null, videos: [] as Video[], error: `canal no encontrado (${ch.problems.join(", ")})` };
          const all = await readFeed(ch.id);
          const season = all.filter((v) => SEASON.test(v.title));
          return { brand, channelUrl: ch.url, videos: (season.length ? season : all).slice(0, 6), error: all.length ? undefined : `feed vacío (${ch.id})` };
        } catch (error) {
          return { brand, channelUrl: null, videos: [] as Video[], error: (error as Error).message };
        }
      }),
    );
    cache = { at: Date.now(), data };
    loading = null;
    for (const b of data) console.log(`[videos] ${b.brand}: ${b.channelUrl ?? "-"} · ${b.videos.length} videos ${b.error ?? ""}`);
    return data;
  })();
  return loading;
}

export async function brandVideos(fresh = false): Promise<BrandFeed[]> {
  const [data, pins] = await Promise.all([feeds(fresh), readPins()]);
  return data.map((b) => ({ ...b, pinned: pins[b.brand] ?? null }));
}

export function createBrandVideosRouter() {
  const router = Router();
  router.get("/public/brand-videos", async (req, res) => {
    try {
      res.set("Cache-Control", "no-store").json({ brands: await brandVideos(req.query.fresh === "1") });
    } catch {
      res.status(500).json({ error: "No se pudieron leer los videos" });
    }
  });
  /** Fija el video de una marca (link de YouTube) o lo vuelve automático (vacío). */
  router.put("/admin/settings/season-videos", requirePerm("sitio"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const pins = await readPins();
    const brand = String(req.body?.brand ?? "");
    if (!BRANDS.some((b) => b.brand === brand)) return void res.status(400).json({ error: "Marca desconocida" });
    const raw = String(req.body?.url ?? "").trim();
    if (raw) {
      const id = youtubeId(raw);
      if (!id) return void res.status(400).json({ error: "No reconozco ese link de YouTube" });
      pins[brand] = id;
    } else delete pins[brand];
    await db.insert(siteSettings).values({ key: "seasonVideos", value: pins }).onDuplicateKeyUpdate({ set: { value: pins } });
    res.json({ ok: true, pins });
  });
  return router;
}
