import { and, eq, like } from "drizzle-orm";
import { products } from "../drizzle/schema";
import { getDb } from "./db";

/**
 * Lee la ficha técnica oficial de cada paleta Bullpadel en bullpadel.com y la carga en la tienda.
 * Las descripciones se arman con nuestras palabras a partir de esos datos.
 * BULLPADEL_OFFICIAL="2026" (año de las paletas a completar).
 */

const SITE = "https://www.bullpadel.com/es";
const UA = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36" };

const clean = (text: string) =>
  text
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&aacute;/g, "á")
    .replace(/&eacute;/g, "é")
    .replace(/&iacute;/g, "í")
    .replace(/&oacute;/g, "ó")
    .replace(/&uacute;/g, "ú")
    .replace(/&ntilde;/g, "ñ")
    .replace(/\s+/g, " ")
    .trim();

async function get(url: string) {
  const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30_000), redirect: "follow" });
  const text = response.ok ? await response.text() : "";
  if (!response.ok) console.log(`[bullpadel-oficial] ${url} → ${response.status}`);
  return text;
}

/** Ids de producto en bullpadel.com (colección 26), por slug de nuestra tienda. */
const IDS: Record<string, number[]> = {
  "vertex-05-geo": [5678],
  "ionic-power": [5691],
  "vertex-advanced": [5694],
  "vertex-05": [5677],
  "neuron-02": [5684],
  pearl: [5625],
  "ionic-control": [5692],
  "hack-hybrid": [5675],
  "vertex-woman": [5681],
  "flow-legend": [5687],
  "elite-woman": [5688],
  "xplo-comfort": [5683],
  "hack-04": [5674],
  "neuron-edge-02": [5685],
  xplo: [5682],
  wonder: [5686, 5689, 5690, 5693, 5680, 5679],
};

async function officialById(slug: string, name: string) {
  const key = slug.replace(/^paleta-bullpadel-/, "").replace(/-20\d\d$/, "");
  const ids = IDS[key];
  if (!ids) return null;
  const wanted = modelTokens(name).filter((t) => !/^\d+$/.test(t));
  for (const id of ids) {
    const html = await get(`${SITE}/index.php?id_product=${id}&controller=product`);
    const title = clean(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").toLowerCase();
    if (!html) continue;
    if (ids.length > 1 && !wanted.every((t) => title.includes(t === "w" ? " w" : t))) continue;
    return { html, title, url: `${SITE}/index.php?id_product=${id}&controller=product` };
  }
  return null;
}

/** "Paleta Bullpadel Vertex 05 Geo 2026" → ["vertex","05","geo"] */
function modelTokens(name: string) {
  return name
    .toLowerCase()
    .replace(/^paleta\s+|^pala\s+/, "")
    .replace(/bullpadel/g, "")
    .replace(/\b20(2\d)\b/g, "")
    .replace(/\bwoman\b/g, "w")
    .replace(/\bcomfort\b/g, "cmf")
    .replace(/\bhybrid\b/g, "hyb")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

async function findOfficialUrl(name: string, yearShort: string) {
  const tokens = modelTokens(name);
  const html = await get(`${SITE}/index.php?controller=search&s=${encodeURIComponent(tokens.join(" "))}`);
  const links = [...new Set([...html.matchAll(/href="(https:\/\/www\.bullpadel\.com\/es\/[^"]*?\d+-pala-bullpadel-[^"]+?\.html)"/g)].map((m) => m[1]))];
  let best: { url: string; score: number } | null = null;
  for (const url of links) {
    if (/ltd|premier|pp\d\d|test|pack|bruselas|miami|newgiza|tour-finals/i.test(url)) continue;
    const slug = url.split("/").pop()!.replace(/^\d+-pala-bullpadel-/, "").replace(/\.html$/, "");
    const parts = slug.split("-");
    const hits = tokens.filter((t) => parts.includes(t)).length;
    const extra = parts.filter((p) => !tokens.includes(p) && p !== yearShort).length;
    const score = hits * 10 - extra * 3 + (parts.includes(yearShort) ? 2 : 0);
    if (hits === tokens.length && (!best || score > best.score)) best = { url, score };
  }
  return best?.url ?? null;
}

type Official = Record<string, string[]>;

function parseOfficial(html: string): Official {
  const data: Official = {};
  const add = (key: string, value: string) => {
    const k = key.toLowerCase().replace(/[.:]/g, "").trim();
    const v = value.trim();
    if (!k || !v) return;
    (data[k] ??= []).includes(v) || data[k].push(v);
  };
  // Viñetas: "• Peso aprox: 365-375 g"
  for (const m of clean(html.replace(/<(br|li|p|div)[^>]*>/gi, "\n§")).matchAll(/•\s*([^:•§]{2,40}):\s*([^•§]{1,80})/g)) add(m[1], m[2]);
  // Ficha técnica: <dt class="name">Balance</dt><dd class="value">Alto</dd>
  for (const m of html.matchAll(/<dt[^>]*class="[^"]*name[^"]*"[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*class="[^"]*value[^"]*"[^>]*>([\s\S]*?)<\/dd>/g)) {
    add(clean(m[1]), clean(m[2]));
  }
  return data;
}

const first = (data: Official, ...keys: string[]) => {
  for (const key of keys) if (data[key]?.length) return data[key][0];
  return null;
};

function pick<T>(seed: string, options: T[]) {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return options[hash % options.length];
}

function levelsFrom(text: string | null) {
  const t = (text ?? "").toLowerCase();
  if (/profesional|avanzad|experto/.test(t)) return ["Avanzado"] as const;
  if (/iniciaci|principiante/.test(t)) return ["Principiante"] as const;
  if (/intermedio/.test(t)) return ["Intermedio", "Avanzado"] as const;
  return ["Intermedio", "Avanzado"] as const;
}

function describe(name: string, f: { shape: string | null; balance: string | null; core: string | null; material: string | null; style: string | null; level: string | null; touch: string | null; techs: string[] }) {
  const model = name.replace(/^paleta\s+/i, "");
  const style = (f.style ?? "").toLowerCase();
  const focus = /ofens|ataque|potencia/.test(style)
    ? "potencia y juego ofensivo"
    : /defens|control/.test(style)
      ? "control y precisión"
      : "polivalencia entre ataque y defensa";
  const summary = `${model}: ${f.shape ? `forma ${f.shape.toLowerCase()}` : "paleta"}${f.balance ? `, balance ${f.balance.toLowerCase()}` : ""} y ${focus}.`;
  const p1 = `La ${model} es una paleta ${f.shape ? `de forma ${f.shape.toLowerCase()} ` : ""}pensada para ${focus}. ${pick(name, [
    "Bullpadel la diseñó junto a sus jugadores profesionales para responder en cada zona de la cancha.",
    "Es parte de la colección oficial de Bullpadel, con tecnología del circuito profesional.",
    "Combina la experiencia de Bullpadel en el circuito con materiales de alto rendimiento.",
  ])}`;
  const build = [
    f.material ? `caras de ${f.material}` : "",
    f.core ? `núcleo ${f.core}` : "",
    f.balance ? `balance ${f.balance.toLowerCase()}` : "",
  ].filter(Boolean);
  const p2 = build.length
    ? `Está construida con ${build.join(", ").replace(/, ([^,]*)$/, " y $1")}${f.touch ? `, con un tacto ${f.touch.toLowerCase()}` : ""}.${
        f.techs.length ? ` Suma las tecnologías ${f.techs.slice(0, 5).join(", ")}.` : ""
      }`
    : "";
  const p3 = f.level ? `Recomendada para jugadores de nivel ${f.level.toLowerCase()}.` : "";
  return { summary, description: [p1, p2, p3].filter(Boolean).join("\n\n") };
}

export async function bullpadelOfficialFromEnv() {
  const year = process.env.BULLPADEL_OFFICIAL?.trim();
  if (!year) return;
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select({ id: products.id, name: products.name, slug: products.slug })
    .from(products)
    .where(and(eq(products.category, "paletas"), like(products.name, `%Bullpadel%${year}%`)));
  const yearShort = year.slice(2);
  let done = 0;
  for (const row of rows) {
    try {
      // nombre sin caracteres invisibles
      const cleanName = row.name.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\s+/g, " ").trim();
      if (cleanName !== row.name) {
        await db.update(products).set({ name: cleanName, shortName: cleanName.replace(/^paleta\s+bullpadel\s+/i, "") }).where(eq(products.id, row.id));
        row.name = cleanName;
      }
      const page = await officialById(row.slug, row.name);
      const url = page?.url ?? (await findOfficialUrl(row.name, yearShort));
      if (!url) {
        console.log(`[bullpadel-oficial] sin página oficial: ${row.name}`);
        continue;
      }
      const data = parseOfficial(page?.html ?? (await get(url)));
      const shape = first(data, "forma", "way");
      const balanceText = first(data, "balance");
      const balanceNum = balanceText && /≈|\d/.test(balanceText) ? balanceText.replace(/≈\s*/, "") : null;
      const balanceWord = data["balance"]?.find((v) => /alto|medio|bajo/i.test(v)) ?? null;
      const balance = [balanceWord, balanceNum && /\d/.test(balanceNum) ? `${balanceNum.replace(/\s*cm$/i, "")} cm` : null].filter(Boolean).join(" · ") || null;
      const material = first(data, "comp exterior", "composición exterior", "outer composition");
      const core = first(data, "comp interior", "composición interior", "inner composition");
      const weight = first(data, "peso aprox", "peso");
      const profile = first(data, "perfil");
      const surface = first(data, "superficie de juego");
      const rough = first(data, "rugoso");
      const level = first(data, "nivel", "nivel de juego", "jugador");
      const style = first(data, "tipo de juego", "ideal para", "tipo");
      const touch = first(data, "tacto");
      const gender = first(data, "género");
      const techs = data["tecnologías"] ?? [];
      const specs = [
        shape ? { label: "Forma", value: shape } : null,
        balance ? { label: "Balance", value: balance } : null,
        weight ? { label: "Peso", value: weight.replace(/\.$/, "") } : null,
        profile ? { label: "Perfil", value: profile.replace(/\.$/, "") } : null,
        surface ? { label: "Superficie", value: surface.replace(/\.$/, "") } : null,
        material ? { label: "Cara", value: material.replace(/\.$/, "") } : null,
        core ? { label: "Núcleo", value: core.replace(/\.$/, "") } : null,
        rough ? { label: "Rugoso", value: rough.replace(/\.$/, "") } : null,
        touch ? { label: "Tacto", value: touch } : null,
        style ? { label: "Tipo de juego", value: style.replace(/\.$/, "") } : null,
        level ? { label: "Nivel", value: level.replace(/\.$/, "") } : null,
        gender ? { label: "Género", value: gender } : null,
        techs.length ? { label: "Tecnologías", value: techs.join(", ") } : null,
        { label: "Colección", value: `Bullpadel ${year}` },
      ].filter(Boolean) as { label: string; value: string }[];
      const copy = describe(row.name, { shape, balance, core, material, style, level, touch, techs });
      await db
        .update(products)
        .set({
          shape,
          balance,
          core: core?.replace(/\.$/, "") ?? null,
          material: material?.replace(/\.$/, "") ?? null,
          levels: [...levelsFrom(level)],
          specs,
          summary: copy.summary,
          description: copy.description,
        })
        .where(eq(products.id, row.id));
      done++;
      console.log(`[bullpadel-oficial] ${row.name} ← ${page?.title ?? url} · ${specs.map((s) => `${s.label}=${s.value}`).join(" | ")}`);
    } catch (error) {
      console.error(`[bullpadel-oficial] ${row.name}:`, (error as Error).message);
    }
  }
  console.log(`[bullpadel-oficial] ${done} de ${rows.length} paletas ${year} completadas`);
}
