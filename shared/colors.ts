/**
 * Separa el color del nombre de un producto, para agrupar los colores de un mismo modelo.
 * "Zapatillas Adidas Crazyquick Boost Padel M Negro/Rosa 2026" →
 *   { base: "zapatillas adidas crazyquick boost padel m", color: "Negro/Rosa", year: "2026" }
 */
const COLOR_WORDS = new Set(
  (
    "blanco blanca blancos negro negra azul azules rojo roja rosa rosado verde gris amarillo amarilla naranja " +
    "morado morada lila violeta beige marino celeste plata plateado dorado oro fucsia coral turquesa burdeos " +
    "granate menta lima crudo caqui khaki mostaza salmon salmón marron marrón chocolate arena hueso nude camel " +
    "multicolor bicolor fluor flúor neon neón oscuro claro claros oscuros petroleo petróleo cobalto royal navy " +
    "black white blue red pink green grey gray yellow orange purple silver gold indigo fog cloud core " +
    "carbon carbón grafito antracita aqua cian cyan magenta vino cereza ceniza perla marfil ivory volt mint lavanda"
  ).split(" "),
);
const CONNECTORS = new Set(["y", "con", "-", "&", "/"]);

export function splitColor(title: string) {
  let text = title.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  let year = "";
  const yearMatch = text.match(/\s(20\d{2})$/);
  if (yearMatch) {
    year = yearMatch[1];
    text = text.slice(0, -yearMatch[0].length).trim();
  }
  const tokens = text.split(" ");
  const colorTokens: string[] = [];
  while (tokens.length > 2) {
    const last = tokens[tokens.length - 1];
    const parts = last.toLowerCase().split("/").filter(Boolean);
    const isColor =
      parts.length > 0 && parts.every((part) => COLOR_WORDS.has(part.normalize("NFC")) || CONNECTORS.has(part));
    if (!isColor && !(CONNECTORS.has(last.toLowerCase()) && colorTokens.length)) break;
    colorTokens.unshift(tokens.pop()!);
  }
  const base = tokens
    .join(" ")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
  const color = colorTokens.join(" ").replace(/^(y|con)\s+/i, "").trim();
  return { base, color, year };
}
