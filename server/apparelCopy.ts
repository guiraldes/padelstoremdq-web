import { splitColor } from "../shared/colors";

/**
 * Textos propios para la ropa (descripción corta y larga) y detalles del producto:
 * color, colección, género y tipo de prenda. No copia textos de terceros.
 */

type ApparelInput = { slug: string; name: string; brand: string; tags: string[]; sizes?: string[] | null };

function pick<T>(seed: string, options: T[]) {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return options[hash % options.length];
}

const GENDER: Record<string, { label: string; phrase: string }> = {
  "genero:hombre": { label: "Hombre", phrase: "para hombre" },
  "genero:mujer": { label: "Mujer", phrase: "para mujer" },
  "genero:junior": { label: "Junior", phrase: "para chicos" },
};

type Garment = { label: string; noun: string; plural: boolean; female: boolean; text: string };

/** Tipo de prenda según el título (o la subcategoría si el título no lo dice). */
const GARMENTS: { match: RegExp; garment: Garment }[] = [
  { match: /chomba|\bpolo\b/i, garment: { label: "Chomba", noun: "chomba", plural: false, female: true, text: "El cuello con botones le da un look más prolijo, ideal para jugar y para usar después del partido." } },
  { match: /musculosa|tank/i, garment: { label: "Musculosa", noun: "musculosa", plural: false, female: true, text: "Sin mangas, deja los brazos totalmente libres para el swing y ventila mejor en los días de calor." } },
  { match: /\btop\b|sujetador|bra\b/i, garment: { label: "Top deportivo", noun: "top deportivo", plural: false, female: false, text: "Da sujeción durante los desplazamientos y los saltos, con un tejido elástico que acompaña el movimiento." } },
  { match: /vestido/i, garment: { label: "Vestido", noun: "vestido", plural: false, female: false, text: "Una sola prenda cómoda para todo el partido, con corte que no limita los movimientos." } },
  { match: /falda|pollera/i, garment: { label: "Pollera", noun: "pollera", plural: false, female: true, text: "Suele incluir short interno para jugar cómoda y con libertad de movimiento." } },
  { match: /malla|calza|legging|tight/i, garment: { label: "Calza", noun: "calza", plural: false, female: true, text: "Ajusta al cuerpo sin apretar y acompaña cada flexión, ideal para entrenar y jugar en días frescos." } },
  { match: /short|bermuda/i, garment: { label: "Short", noun: "short", plural: false, female: false, text: "Corte que permite flexionar y desplazarse sin limitaciones, con bolsillos para guardar las pelotas." } },
  { match: /pantal[oó]n|jogger|chandal/i, garment: { label: "Pantalón", noun: "pantalón", plural: false, female: false, text: "Pensado para entrar en calor, entrenar en días fríos o usar antes y después del partido." } },
  { match: /campera|chaqueta|jacket|rompevientos|chaleco/i, garment: { label: "Campera", noun: "campera", plural: false, female: true, text: "Abriga en la entrada en calor y en los días de viento, sin restar libertad a los brazos." } },
  { match: /buzo|sudadera|hoodie|sweat/i, garment: { label: "Buzo", noun: "buzo", plural: false, female: false, text: "Abriga en la entrada en calor y en los días frescos, con un tejido suave y cómodo." } },
  { match: /calcet|medias|socks/i, garment: { label: "Medias", noun: "medias", plural: true, female: true, text: "Con zonas acolchadas para amortiguar los impactos y un tejido que ayuda a evitar ampollas." } },
  { match: /camiseta|remera|t-?shirt|playera|jersey|\btee\b/i, garment: { label: "Remera", noun: "remera", plural: false, female: true, text: "Tejido liviano y transpirable que se seca rápido, para mantenerte fresco en los puntos largos." } },
];

const TAG_GARMENT: Record<string, RegExp> = {
  remeras: /remera/i,
  chombas: /chomba/i,
  pantalones: /pantal/i,
  "pantalones-calzas": /pantal/i,
  buzos: /buzo/i,
  medias: /medias/i,
  polleras: /pollera/i,
  vestidos: /vestido/i,
  tops: /\btop\b/i,
};

function garmentFor(name: string, tags: string[]) {
  const direct = GARMENTS.find((g) => g.match.test(name));
  if (direct) return direct.garment;
  for (const tag of tags) {
    const key = tag.replace(/^ropa:(hombre|mujer|junior)-/, "");
    const re = TAG_GARMENT[key];
    if (re) return GARMENTS.find((g) => re.test(g.garment.label))?.garment ?? null;
  }
  return null;
}

const BRAND_NOTES: Record<string, string> = {
  adidas: "Adidas aplica en su ropa de pádel la experiencia de sus líneas de tenis y running.",
  asics: "Asics diseña su indumentaria pensando en la comodidad durante partidos largos.",
  babolat: "Babolat, marca nacida en el mundo de la raqueta, viste a jugadores de pádel y tenis.",
  bullpadel: "Bullpadel es una marca especialista en pádel: sus prendas son las que usan muchos jugadores del circuito profesional.",
  head: "Head combina su trayectoria en tenis y pádel en prendas cómodas y resistentes.",
  joma: "Joma ofrece muy buena relación entre precio, calidad y durabilidad.",
  lacoste: "Lacoste suma su estilo clásico de cancha a prendas cómodas para jugar.",
  nox: "Nox es una marca nacida en el pádel, con ropa de la línea de sus jugadores profesionales.",
  siux: "Siux es una marca especializada en pádel, con diseños llamativos y pensados para la cancha.",
  wilson: "Wilson trae al pádel su experiencia de décadas en ropa de tenis.",
};

export function describeApparel(input: ApparelInput) {
  const { color, year } = splitColor(input.name);
  const gender = input.tags.map((tag) => GENDER[tag]).find(Boolean);
  const garment = garmentFor(input.name, input.tags);
  const brandNote = BRAND_NOTES[input.brand.trim().toLowerCase()];
  const pro = input.tags.includes("ropa:jugadores");
  let model = input.name.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if (year && model.endsWith(year)) model = model.slice(0, -year.length).trim();
  if (color && model.toLowerCase().endsWith(color.toLowerCase())) model = model.slice(0, -color.length).trim();

  const noun = garment?.noun ?? "prenda";
  const article = garment ? (garment.plural ? "Unas" : garment.female ? "Una" : "Un") : "Una";
  const summary = `${garment ? `${garment.label} de pádel` : "Ropa de pádel"} ${input.brand}${gender ? ` ${gender.phrase}` : ""}${
    color ? ` en ${color.toLowerCase()}` : ""
  }. ${pick(input.slug, [
    "Comodidad y libertad de movimiento para tus partidos.",
    "Para jugar cómodo y concentrado en cada punto.",
    "Para jugar cómodo y con estilo.",
  ])}`;

  const p1 = `${model}: ${article.toLowerCase()} ${noun} ${input.brand}${gender ? ` ${gender.phrase}` : ""} ${pick(input.slug + "a", [
    "ideal para acompañar cada movimiento en la cancha.",
    "para jugar cómodo de principio a fin.",
    "que combina rendimiento y estilo dentro y fuera de la cancha.",
  ])}`.replace(/^./, (c) => c.toUpperCase());
  const p2 = garment?.text ?? "";
  const p3 = [
    pro ? "Es parte de la línea que usan los jugadores profesionales del circuito." : "",
    brandNote ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  const p4 = [
    color || year ? `Color: ${color || "según foto"}${year ? ` · Colección ${year}` : ""}.` : "",
    input.sizes?.length
      ? "Si tenés dudas con el talle, escribinos por WhatsApp y te asesoramos."
      : "Consultanos por WhatsApp los talles disponibles.",
  ]
    .filter(Boolean)
    .join(" ");
  const description = [p1, p2, p3, p4].filter(Boolean).join("\n\n");

  const specs = [
    color ? { label: "Color", value: color } : null,
    year ? { label: "Colección", value: year } : null,
    gender ? { label: "Género", value: gender.label } : null,
    garment ? { label: "Tipo de prenda", value: garment.label } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return { summary, description, specs };
}

/** Pasa los nombres de prendas al uso argentino (camiseta → remera, falda → pollera, etc.). */
export function localizeApparelName(title: string) {
  return title
    .replace(/\bCamisetas?\b/gi, (m) => (m.toLowerCase().endsWith("s") ? "Remeras" : "Remera"))
    .replace(/\bCalcetines\b/gi, "Medias")
    .replace(/\bFaldas?\b/gi, (m) => (m.toLowerCase().endsWith("s") ? "Polleras" : "Pollera"))
    .replace(/\bSudaderas?\b/gi, (m) => (m.toLowerCase().endsWith("s") ? "Buzos" : "Buzo"))
    .replace(/\bChaquetas?\b/gi, (m) => (m.toLowerCase().endsWith("s") ? "Camperas" : "Campera"))
    .replace(/\bPolos?\b(?!\s*(?:ralph|club))/g, (m) => (m.endsWith("s") ? "Chombas" : "Chomba"))
    .replace(/\bMallas?\b/gi, (m) => (m.toLowerCase().endsWith("s") ? "Calzas" : "Calza"));
}
