import { splitColor } from "../shared/colors";

/**
 * Textos propios para las zapatillas (descripción corta y larga), armados con los datos
 * de cada producto: marca, modelo, género, suela, color y colección. No copia textos de terceros.
 */

type ShoeInput = { slug: string; name: string; brand: string; tags: string[]; sizes?: string[] | null };

/** Elige siempre la misma variante para el mismo producto (para que no cambie en cada corrida). */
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

const SOLES: Record<string, { short: string; long: string }> = {
  "suela:clay": {
    short: "suela espiga",
    long: "La suela de dibujo espiga (clay) es la más usada en pádel: agarra bien en el césped sintético con arena y permite girar y frenar sin trabarse.",
  },
  "suela:omni": {
    short: "suela omni",
    long: "La suela omni, con muchos tacos chicos, está pensada para canchas con bastante arena suelta: da tracción extra donde la espiga tiende a resbalar.",
  },
  "suela:mixta": {
    short: "suela mixta",
    long: "La suela mixta combina zonas de espiga y de tacos omni, una opción versátil si jugás en canchas distintas o con arena variable.",
  },
};

/** Datos de la marca que son de conocimiento general (sin promesas técnicas de modelos puntuales). */
const BRAND_NOTES: Record<string, string> = {
  adidas: "Adidas lleva al pádel la experiencia de su línea de running y tenis.",
  asics: "Asics es reconocida por la amortiguación de sus zapatillas, una ventaja en partidos largos.",
  babolat: "Babolat viene del mundo de la raqueta y diseña su calzado para los desplazamientos laterales.",
  bullpadel: "Bullpadel es una marca especializada en pádel, con modelos que usan muchos jugadores del circuito.",
  head: "Head combina su experiencia en tenis y pádel en un calzado pensado para la cancha.",
  joma: "Joma ofrece una muy buena relación entre precio, durabilidad y comodidad.",
  lacoste: "Lacoste suma su estilo clásico a un calzado de cancha cómodo y resistente.",
  mizuno: "Mizuno es conocida por la estabilidad y el confort de sus zapatillas deportivas.",
  nox: "Nox es una marca nacida en el pádel, con modelos de la línea de sus jugadores profesionales.",
  wilson: "Wilson trae al pádel su experiencia de décadas en el calzado de tenis.",
  "drop shot": "Drop Shot es una marca especializada en pádel, con diseños pensados para el juego intenso.",
  kanso: "Kanso diseña calzado de pádel con foco en la comodidad y la estabilidad.",
};

function features(name: string) {
  const out: string[] = [];
  if (/\bboost\b/i.test(name)) out.push("la espuma Boost de Adidas en la entresuela, que devuelve energía en cada paso");
  if (/\bgel\b/i.test(name)) out.push("la amortiguación GEL de Asics, que suaviza los impactos");
  if (/vibram/i.test(name)) out.push("suela Vibram, conocida por su durabilidad y agarre");
  if (/\bwave\b/i.test(name)) out.push("la tecnología Wave de Mizuno, que aporta estabilidad");
  return out;
}

const join = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;

export function describeShoe(input: ShoeInput) {
  const { color, year } = splitColor(input.name);
  const gender = input.tags.map((tag) => GENDER[tag]).find(Boolean);
  const soleKeys = input.tags.filter((tag) => SOLES[tag]);
  const soles = soleKeys.map((tag) => SOLES[tag]);
  const budget = input.tags.includes("economicas");
  const brandNote = BRAND_NOTES[input.brand.trim().toLowerCase()];
  const extras = features(input.name);
  let model = input.name
    .replace(/^zapatillas?\s+(de\s+p[aá]del\s+)?/i, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (year && model.endsWith(year)) model = model.slice(0, -year.length).trim();
  if (color && model.toLowerCase().endsWith(color.toLowerCase())) model = model.slice(0, -color.length).trim();

  // Descripción corta (una línea, se ve debajo del título)
  const shortParts = [
    `Zapatillas de pádel ${input.brand}${gender ? ` ${gender.phrase}` : ""}`,
    soles.length ? `con ${soles.map((s) => s.short).join(" y ")}` : "",
    color ? `en ${color.toLowerCase()}` : "",
  ].filter(Boolean);
  const shortEnd = budget
    ? "Una opción accesible para jugar seguido."
    : pick(input.slug, [
        "Agarre, estabilidad y comodidad para tus partidos.",
        "Pensadas para moverte rápido y con seguridad en la cancha.",
        "Comodidad y soporte para jugar tranquilo todo el partido.",
      ]);
  const summary = `${shortParts.join(" ")}. ${shortEnd}`;

  // Descripción larga (varios párrafos)
  const p1 = pick(input.slug + "a", [
    `Las ${model} son zapatillas de pádel ${gender ? `${gender.phrase} ` : ""}pensadas para acompañar los cambios de ritmo, los desplazamientos laterales y las frenadas de cada punto.`,
    `Con las ${model} tenés un calzado ${gender ? `${gender.phrase} ` : ""}diseñado para lo que pide el pádel: arrancar rápido, frenar seguro y moverte de lado a lado sin perder estabilidad.`,
    `Las ${model} están hechas para la cancha de pádel${gender ? `, en versión ${gender.label.toLowerCase()}` : ""}: buscan el equilibrio entre agarre, sujeción del pie y comodidad durante todo el partido.`,
  ]);
  const p2 = [soles.map((s) => s.long).join(" "), extras.length ? `Suman ${join(extras)}.` : ""]
    .filter(Boolean)
    .join(" ");
  const p3 = [
    brandNote ?? "",
    budget
      ? "Son una alternativa accesible para quienes empiezan, juegan varias veces por semana o buscan un segundo par para entrenar."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  const p4 = [
    color || year ? `Color: ${color || "según foto"}${year ? ` · Colección ${year}` : ""}.` : "",
    input.sizes?.length
      ? `Talles disponibles del ${input.sizes[0]} al ${input.sizes[input.sizes.length - 1]} (numeración europea). Si tenés dudas con el talle, usá "Encontrá tu talle" o escribinos por WhatsApp y te asesoramos.`
      : "Consultanos por WhatsApp los talles disponibles.",
  ]
    .filter(Boolean)
    .join(" ");
  const description = [p1, p2, p3, p4].filter(Boolean).join("\n\n");

  // Detalles del producto: color, colección y género
  const specs = [
    color ? { label: "Color", value: color } : null,
    year ? { label: "Colección", value: year } : null,
    gender ? { label: "Género", value: gender.label } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return { summary, description, specs };
}
