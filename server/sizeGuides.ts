/**
 * Guías de talles de zapatillas por marca (EU → UK / US / largo de pie en cm).
 * Fuente: guías de talles de zapatillas de pádel publicadas por padelmarket.com por marca
 * (Mizuno: tabla de sportsshoes.com, sin cm). Son orientativas: ante la duda, el talle mayor.
 */

type Guide = {
  title: string;
  subtitle?: string;
  note?: string;
  columns: string[];
  rows: { label: string; values: string[] }[];
};

const NOTE =
  "Medí tu pie descalzo, del talón a la punta del dedo más largo, y buscá ese largo en la tabla. Si estás entre dos talles, elegí el más grande.";

/** "EU | UK | US | CM" por línea. */
function table(raw: string) {
  return raw
    .trim()
    .split("\n")
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .map(([eu, ...rest]) => ({ label: eu, values: rest }));
}

const STANDARD_COLUMNS = ["UK", "US", "Largo de pie (cm)"];

const GUIDES: Record<string, { rows: string; columns?: string[]; subtitle?: string }> = {
  adidas: {
    subtitle: "Adidas",
    rows: `36 | 3.5 | 4 | 22.1
36 2/3 | 4 | 4.5 | 22.5
37 1/3 | 4.5 | 5 | 22.9
38 | 5 | 5.5 | 23.3
38 2/3 | 5.5 | 6 | 23.8
39 1/3 | 6 | 6.5 | 24.2
40 | 6.5 | 7 | 24.6
40 2/3 | 7 | 7.5 | 25
41 1/3 | 7.5 | 8 | 25.5
42 | 8 | 8.5 | 25.9
42 2/3 | 8.5 | 9 | 26.3
43 1/3 | 9 | 9.5 | 26.7
44 | 9.5 | 10 | 27.1
44 2/3 | 10 | 10.5 | 27.6
45 1/3 | 10.5 | 11 | 28
46 | 11 | 11.5 | 28.4
46 2/3 | 11.5 | 12 | 28.8
47 1/3 | 12 | 12.5 | 29.3`,
  },
  asics: {
    subtitle: "Asics",
    rows: `36 | 3 | 4 | 22.5
37 | 3.5 | 4.5 | 23
37.5 | 4 | 5 | 23.5
38 | 4.5 | 5.5 | 24
39 | 5 | 6 | 24.5
39.5 | 5.5 | 6.5 | 25
40 | 6 | 7 | 25.25
40.5 | 6.5 | 7.5 | 25.5
41.5 | 7 | 8 | 26
42 | 7.5 | 8.5 | 26.5
42.5 | 8 | 9 | 27
43.5 | 8.5 | 9.5 | 27.5
44 | 9 | 10 | 28
44.5 | 9.5 | 10.5 | 28.25
45 | 10 | 11 | 28.5
46 | 10.5 | 11.5 | 29
46.5 | 11 | 12 | 29.5`,
  },
  babolat: {
    subtitle: "Babolat",
    rows: `39 | 6 | 6.5 | 24.5
40 | 6.5 | 7 | 25
40.5 | 7 | 7.5 | 25.5
41 | 7.5 | 8 | 26
42 | 8 | 8.5 | 26.5
42.5 | 8.5 | 9 | 27
43 | 9 | 9.5 | 27.5
44 | 9.5 | 10 | 28
44.5 | 10 | 10.5 | 28.5
45 | 10.5 | 11 | 29
46 | 11 | 11.5 | 29.5
46.5 | 11.5 | 12 | 30
47 | 12 | 12.5 | 30.5
48 | 12.5 | 13 | 31`,
  },
  bullpadel: {
    subtitle: "Bullpadel",
    rows: `36 | 3.5 | 4.5 | 22.5
37 | 4 | 5 | 23.1
37.5 | 4.5 | 5.5 | 23.4
38 | 5 | 6 | 23.8
38.5 | 5.25 | 6.25 | 24.1
39 | 5.5 | 6.5 | 24.5
40 | 6.5 | 7.5 | 25.2
41 | 7 | 8 | 25.9
42 | 8 | 9 | 26.6
42.5 | 8.5 | 9.5 | 27.0
43 | 9 | 10 | 27.3
43.5 | 9.25 | 10.25 | 27.7
44 | 9.5 | 10.5 | 28.0
44.5 | 10 | 11 | 28.3
45 | 10.5 | 11.5 | 28.6
46 | 11 | 12 | 29.3`,
  },
  "drop shot": {
    subtitle: "Drop Shot",
    rows: `39 | 6 | 7.5 | 25.3
40 | 6.5 | 8 | 26
41 | 7 | 8.5 | 26.5
42 | 8 | 9 | 27
43 | 8.5 | 9.5 | 27.5
44 | 9 | 10 | 28
45 | 10 | 10.5 | 28.5
46 | 11 | 11.5 | 29.5
47 | 11.5 | 12 | 30`,
  },
  head: {
    subtitle: "Head",
    rows: `38.5 | 5.5 | 6 | 24.5
39 | 6 | 6.5 | 25
40 | 6.5 | 7 | 25.5
40.5 | 7 | 7.5 | 26
41 | 7.5 | 8 | 26.5
42 | 8 | 8.5 | 27
42.5 | 8.5 | 9 | 27.5
43 | 9 | 9.5 | 28
44 | 9.5 | 10 | 28.5
44.5 | 10 | 10.5 | 29
45 | 10.5 | 11 | 29.5
46 | 11 | 11.5 | 30
46.5 | 11.5 | 12 | 30.5
47 | 12 | 12.5 | 31
48 | 12.5 | 13 | 31.5
48.5 | 13 | 13.5 | 32`,
  },
  joma: {
    subtitle: "Joma",
    rows: `36 | 3 | 4.5 | 22.9
37 | 3.5 | 5 | 23.45
37.5 | 4 | 5.5 | 23.8
38 | 4.5 | 6 | 24.25
39 | 5 | 6.5 | 24.9
40 | 6 | 7 | 25.45
40.5 | 6.5 | 7.5 | 25.95
41 | 7 | 8 | 26.2
42 | 8 | 9 | 26.75
42.5 | 8.5 | 9.5 | 27.15
43 | 9 | 10 | 27.45
43.5 | 9.5 | 10.5 | 27.8
44 | 10 | 11 | 28.1
44.5 | 10.5 | 12 | 28.6
45 | 11 | 12.5 | 29.0
46 | 12 | 14 | 29.55
47 | 13 | 15 | 30.2`,
  },
  "lacoste-hombre": {
    subtitle: "Lacoste hombre",
    rows: `39.5 | 6 | 7 | 25
40 | 6.5 | 7.5 | 25.5
40.5 | 7 | 8 | 26
41 | 7.5 | 8.5 | 26.5
42 | 8 | 9 | 27
42.5 | 8.5 | 9.5 | 27.5
43 | 9 | 10 | 28
44 | 9.5 | 10.5 | 28.5
44.5 | 10 | 11 | 29
45 | 10.5 | 11.5 | 29.5
46 | 11 | 12 | 30
46.5 | 11.5 | 12.5 | 30.5`,
  },
  "lacoste-mujer": {
    subtitle: "Lacoste mujer",
    rows: `35.5 | 3 | 5 | 22.5
36 | 3.5 | 5.5 | 23
37 | 4 | 6 | 23.5
37.5 | 4.5 | 6.5 | 24
38 | 5 | 7 | 24.5
39 | 5.5 | 7.5 | 25
39.5 | 6 | 8 | 25.5
40 | 6.5 | 8.5 | 26
40.5 | 7 | 9 | 26.5
41 | 7.5 | 9.5 | 27
42 | 8 | 10 | 27.5`,
  },
  mizuno: {
    subtitle: "Mizuno",
    columns: ["UK", "US hombre", "US mujer"],
    rows: `36 | 3.5 | 6 | –
36.5 | 4 | 6.5 | –
37 | 4.5 | 5.5 | 7
38 | 5 | 6 | 7.5
38.5 | 5.5 | 6.5 | 8
39 | 6 | 7 | 8.5
40 | 6.5 | 7.5 | 9
40.5 | 7 | 8 | 9.5
41 | 7.5 | 8.5 | 10
42 | 8 | 9 | 10.5
42.5 | 8.5 | 9.5 | 11
43 | 9 | 10 | 11.5
44 | 9.5 | 10.5 | 12
44.5 | 10 | 11 | –
45 | 10.5 | 11.5 | –
46 | 11 | 12 | –
46.5 | 11.5 | 12.5 | –
47 | 12 | 13 | –`,
  },
  nox: {
    subtitle: "Nox",
    rows: `36 | 4 | 5 | 22.8
37 | 4.5 | 5.5 | 23.5
38 | 5 | 6 | 24.2
39 | 6 | 6.5 | 24.8
40 | 6.5 | 7 | 25.5
41 | 7 | 8 | 26.2
42 | 8 | 9 | 26.8
43 | 8.5 | 9.5 | 27.5
44 | 9 | 10 | 28.2
45 | 10 | 11 | 28.8
46 | 11 | 12 | 29.5
47 | 12 | 13 | 30.2
48 | 13 | 14 | 30.8`,
  },
  wilson: {
    subtitle: "Wilson",
    rows: `36 | 3.5 | 4 | 22
36 2/3 | 4 | 4.5 | 22.5
37 1/3 | 4.5 | 5 | 23
38 | 5 | 5.5 | 23.5
38 2/3 | 5.5 | 6 | 24
39 1/3 | 6 | 6.5 | 24.5
40 | 6.5 | 7 | 25
40 2/3 | 7 | 7.5 | 25.5
41 1/3 | 7.5 | 8 | 26
42 | 8 | 8.5 | 26.5
42 2/3 | 8.5 | 9 | 27
43 1/3 | 9 | 9.5 | 27.5
44 | 9.5 | 10 | 28
44 2/3 | 10 | 10.5 | 28.5
45 1/3 | 10.5 | 11 | 29
46 | 11 | 11.5 | 29.5
46 2/3 | 11.5 | 12 | 30
47 1/3 | 12 | 12.5 | 30.5
48 | 12.5 | 13 | 31`,
  },
};

/** Guía para la marca (y el género, en marcas con tabla separada). null si no hay tabla confiable. */
export function sizeGuideFor(brand: string, tags: string[] = [], name = ""): Guide | null {
  const key = brand.trim().toLowerCase();
  let id = key;
  if (key === "lacoste") {
    const female = tags.includes("genero:mujer") || /\bmujer\b|\bwomen\b|\bw\b/i.test(name);
    id = female ? "lacoste-mujer" : "lacoste-hombre";
  }
  const guide = GUIDES[id];
  if (!guide) return null;
  return {
    title: "Guía de talles",
    subtitle: guide.subtitle,
    note: NOTE,
    columns: ["EU", ...(guide.columns ?? STANDARD_COLUMNS)],
    rows: table(guide.rows),
  };
}
