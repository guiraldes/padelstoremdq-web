export type CategorySlug =
  | "paletas"
  | "calzado"
  | "bolsos"
  | "indumentaria"
  | "pelotas"
  | "accesorios";

export type Level = "Principiante" | "Intermedio" | "Avanzado";

export type ProductColorVariant = {
  name: string;
  hex: string;
  imageIndex: number;
};

export type ProductSizeGuide = {
  title: string;
  subtitle?: string;
  note?: string;
  diagramUrl?: string;
  columns: string[];
  rows: { label: string; values: string[] }[];
};

export type Product = {
  slug: string;
  name: string;
  shortName: string;
  category: CategorySlug;
  brand: string;
  price: number;
  priceUsd?: number;
  priceOnRequest?: boolean;
  /** Descuento extra por promoción (%). price ya lo trae aplicado. */
  promoPct?: number;
  /** Precio de lista en pesos antes de la promoción. */
  listPrice?: number;
  /** Fecha de alta (ms). */
  addedAt?: number;
  /** Unidades vendidas en el local (90 días). */
  soldUnits?: number;
  /** Subcategorías: "genero:hombre", "suela:clay", "economicas"… */
  tags?: string[];
  image: string;
  images?: string[];
  stock: number;
  badge?: "Preventa" | "Nuevo" | "Último stock" | "Sin stock" | "Consultar";
  summary: string;
  description?: string;
  shape?: string;
  balance?: string;
  core?: string;
  material?: string;
  levels: Level[];
  sizes?: Array<number | string>;
  colors?: ProductColorVariant[];
  sizeGuide?: ProductSizeGuide;
  specs: { label: string; value: string }[];
  featured?: boolean;
};

export const WHATSAPP_NUMBER = "5492236637538";
export const WHATSAPP_DISPLAY = "+54 9 223 663-7538";
export const EMAIL = "padelstoremdq@gmail.com";
export const ADDRESS = "Neuquén 491, Mar del Plata (CP 7600)";
export const INSTAGRAM = "https://instagram.com/PadelStoreMDQ";
export const FACEBOOK =
  "https://www.facebook.com/people/Padel-Store-MDQ/61581571209943/";
export const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Neuqu%C3%A9n+491,+Mar+del+Plata";

export const categories: {
  slug: CategorySlug;
  label: string;
  eyebrow: string;
  blurb: string;
  image: string;
}[] = [
  {
    slug: "paletas",
    label: "Paletas",
    eyebrow: "El arma",
    blurb: "Potencia, control o polivalencia. Te ayudamos a elegir según tu juego.",
    image: "/products/bullpadel-ionic-power-25-1-c5737e1dfc063dd0b217837120504742.png",
  },
  {
    slug: "calzado",
    label: "Zapatillas",
    eyebrow: "El piso",
    blurb: "Agarre y amortiguación para sintético y polvo de ladrillo.",
    image: "/products/img_0411-e50597005c0fc9cbab17799347089136.png",
  },
  {
    slug: "indumentaria",
    label: "Ropa",
    eyebrow: "El detalle",
    blurb: "Remeras, shorts, buzos y accesorios de las marcas que están en cancha.",
    image: "/products/munequeras-cortas-nox-blanco-rojo-1-b5a21617502cf2dfeb17642815755067-1024-1024-2db3094157473df76f17776501222250.png",
  },
  {
    slug: "bolsos",
    label: "Bolsos",
    eyebrow: "El traslado",
    blurb: "Paleteros y mochilas con espacio real para todo tu equipamiento.",
    image: "/products/img_0286-4bf1a26dcd5a5ae69117794051216248.png",
  },
  {
    slug: "pelotas",
    label: "Pelotas",
    eyebrow: "El punto",
    blurb: "Tubos de pelotas de las marcas que se usan en los torneos.",
    image: "/img/ball-detail.webp",
  },
  {
    slug: "accesorios",
    label: "Accesorios",
    eyebrow: "El resto",
    blurb: "Grips, protectores y repuestos. Decinos qué necesitás.",
    image: "/img/ball-detail.webp",
  },
];

export const products: Product[] = [
  {
    slug: "paleta-adidas-metalbone-3-5-hrd-2026",
    name: "Paleta Adidas Metalbone 3.5 HRD+ 2026",
    shortName: "Metalbone 3.5 HRD+",
    category: "paletas",
    brand: "Adidas",
    price: 735000,
    image: "/products/img_1587-711ace58a6ae7e1afc17882018212323.png",
    stock: 1,
    badge: "Preventa",
    summary:
      "La Metalbone más agresiva de la temporada 2026, en preventa. Forma diamante y núcleo HRD+ para máxima potencia.",
    shape: "Diamante",
    balance: "Alto",
    core: "HRD+",
    levels: ["Avanzado"],
    featured: true,
    specs: [
      { label: "Forma", value: "Diamante" },
      { label: "Balance", value: "Alto" },
      { label: "Núcleo", value: "HRD+" },
      { label: "Temporada", value: "2026" },
      { label: "Disponibilidad", value: "Preventa" },
    ],
  },
  {
    slug: "paleta-kombat-geo-18k",
    name: "Paleta Kombat Geo 18K",
    shortName: "Kombat Geo 18K",
    category: "paletas",
    brand: "Kombat",
    price: 250000,
    image: "/products/kombat-geo6-d430e12a111f3f03c117870786943132.png",
    stock: 1,
    summary:
      "Carbono 18K, forma diamante y núcleo Black EVA de alta recuperación: una paleta pensada para pegar fuerte sin perder control.",
    shape: "Diamante",
    balance: "Alto",
    core: "Black EVA",
    material: "Carbono 18K",
    levels: ["Intermedio", "Avanzado"],
    specs: [
      { label: "Forma", value: "Diamante" },
      { label: "Balance", value: "Alto" },
      { label: "Núcleo", value: "Black EVA" },
      { label: "Cara", value: "Carbono 18K" },
    ],
  },
  {
    slug: "paleta-bullpadel-ionic-power-25",
    name: "Paleta Bullpadel Ionic Power 25",
    shortName: "Bullpadel Ionic Power",
    category: "paletas",
    brand: "Bullpadel",
    price: 416000,
    image: "/products/bullpadel-ionic-power-25-1-c5737e1dfc063dd0b217837120504742.png",
    stock: 1,
    summary:
      "Forma diamante, balance alto y núcleo Multieva para jugadores de nivel medio y avanzado que buscan potencia.",
    shape: "Diamante",
    balance: "Alto",
    core: "Multieva",
    levels: ["Intermedio", "Avanzado"],
    featured: true,
    specs: [
      { label: "Forma", value: "Diamante" },
      { label: "Balance", value: "Alto" },
      { label: "Núcleo", value: "Multieva" },
      { label: "Nivel", value: "Medio y avanzado" },
    ],
  },
  {
    slug: "paleta-bullpadel-bp10-evo-22",
    name: "Paleta Bullpadel BP10 Evo 22",
    shortName: "Bullpadel BP10 Evo",
    category: "paletas",
    brand: "Bullpadel",
    price: 221000,
    image: "/products/paleta-bullpadel-bp10-evo-22-1-ddc97b30c40c20387717837106629189.png",
    stock: 1,
    summary:
      "Forma redonda, balance bajo y núcleo SoftEva: la puerta de entrada ideal para empezar o mejorar tu juego.",
    shape: "Redonda",
    balance: "Bajo",
    core: "SoftEva",
    levels: ["Principiante"],
    specs: [
      { label: "Forma", value: "Redonda" },
      { label: "Balance", value: "Bajo" },
      { label: "Núcleo", value: "SoftEva" },
      { label: "Nivel", value: "Inicial" },
    ],
  },
  {
    slug: "paleta-trexx-dragon-ctrl-05-18k",
    name: "Paleta Trexx Dragon Ctrl 05 18K",
    shortName: "Trexx Dragon Ctrl",
    category: "paletas",
    brand: "Trexx",
    price: 369000,
    image: "/products/paleta-trexx-dragon-ctrl-05-18k-1-8f9216beb1750bd87417837095073731.png",
    stock: 1,
    badge: "Nuevo",
    summary:
      "Carbono 18K, forma lágrima, balance medio y núcleo Pro Eva Soft. Control moderno con salida cómoda.",
    shape: "Lágrima",
    balance: "Medio",
    core: "Pro Eva Soft",
    material: "Carbono 18K",
    levels: ["Intermedio", "Avanzado"],
    featured: true,
    specs: [
      { label: "Forma", value: "Lágrima" },
      { label: "Balance", value: "Medio" },
      { label: "Núcleo", value: "Pro Eva Soft" },
      { label: "Cara", value: "Carbono 18K" },
    ],
  },
  {
    slug: "paleta-trexx-condor-18k-2026",
    name: "Paleta Trexx Condor 18K 2026",
    shortName: "Trexx Condor 18K",
    category: "paletas",
    brand: "Trexx",
    price: 407900,
    image: "/products/paleta-trexx-condor-18k-2026-1-cf0f5af95f3ad39c6317837092415662.png",
    stock: 1,
    badge: "Nuevo",
    summary:
      "Forma híbrida, balance medio y núcleo Pro Eva Soft: polivalencia para atacar y defender con la misma paleta.",
    shape: "Híbrida",
    balance: "Medio",
    core: "Pro Eva Soft",
    material: "Carbono 18K",
    levels: ["Intermedio", "Avanzado"],
    featured: true,
    specs: [
      { label: "Forma", value: "Híbrida" },
      { label: "Balance", value: "Medio" },
      { label: "Núcleo", value: "Pro Eva Soft" },
      { label: "Cara", value: "Carbono 18K" },
      { label: "Temporada", value: "2026" },
    ],
  },
  {
    slug: "paleta-trexx-gold-pro-max-12k",
    name: "Paleta Trexx Gold Pro Max 12K",
    shortName: "Trexx Gold Pro Max",
    category: "paletas",
    brand: "Trexx",
    price: 345800,
    image: "/products/paleta-trexx-gold-pro-max-12k-1-e3eb4e26f6b98cd23617837083726764.png",
    stock: 1,
    summary:
      "Full carbono 12K, núcleo Pro Eva y balance medio-alto: una paleta polivalente para todo el partido.",
    shape: "Híbrida",
    balance: "Medio-alto",
    core: "Pro Eva",
    material: "Carbono 12K",
    levels: ["Intermedio", "Avanzado"],
    specs: [
      { label: "Forma", value: "Híbrida" },
      { label: "Balance", value: "Medio-alto" },
      { label: "Núcleo", value: "Pro Eva" },
      { label: "Cara", value: "Carbono 12K" },
    ],
  },
  {
    slug: "paleta-babolat-reflex",
    name: "Paleta Babolat Reflex",
    shortName: "Babolat Reflex",
    category: "paletas",
    brand: "Babolat",
    price: 284000,
    image: "/products/paleta-babolat-reflex-5-a9cc6024b268bd797e17836259289173.png",
    stock: 1,
    summary:
      "Liviana, con punto dulce amplio y marco híbrido: ideal para quienes están dando sus primeros pasos en el pádel.",
    shape: "Híbrida",
    balance: "Bajo",
    core: "EVA suave",
    levels: ["Principiante"],
    featured: true,
    specs: [
      { label: "Forma", value: "Híbrida" },
      { label: "Balance", value: "Bajo" },
      { label: "Punto dulce", value: "Amplio" },
      { label: "Nivel", value: "Inicial" },
    ],
  },
  {
    slug: "paleta-siux-fenix-pro-5-black-2025",
    name: "Paleta Siux Fenix Pro 5 Black 2025 Leo Augsburger",
    shortName: "Siux Fenix Pro 5",
    category: "paletas",
    brand: "Siux",
    price: 510000,
    image: "/products/siux-fenix-pro-5-black-2025-leo-augsburger-1-82e7056b4b2ece46ff17836240764892.png",
    stock: 1,
    summary:
      "La paleta de Leo Augsburger: carbono 24K, forma diamante y núcleo Black EVA para máxima potencia.",
    shape: "Diamante",
    balance: "Alto",
    core: "Black EVA",
    material: "Carbono 24K",
    levels: ["Avanzado"],
    featured: true,
    specs: [
      { label: "Forma", value: "Diamante" },
      { label: "Balance", value: "Alto" },
      { label: "Núcleo", value: "Black EVA" },
      { label: "Cara", value: "Carbono 24K" },
      { label: "Modelo", value: "Leo Augsburger" },
    ],
  },
  {
    slug: "paleta-royal-padel-cross-light-2025",
    name: "Paleta Royal Padel Cross Light 2025",
    shortName: "Royal Padel Cross Light",
    category: "paletas",
    brand: "Royal Padel",
    price: 246000,
    image: "/products/d_nq_np_2x_758517-mla106860722449_022026-f-4419e6398dd4ee941017805093789943.png",
    stock: 1,
    summary:
      "Forma redonda, fibra de vidrio con carbono y núcleo EVA suave: pensada para cuidar el codo sin perder juego.",
    shape: "Redonda",
    balance: "Bajo",
    core: "EVA suave",
    material: "Fibra de vidrio y carbono",
    levels: ["Principiante", "Intermedio"],
    specs: [
      { label: "Forma", value: "Redonda" },
      { label: "Balance", value: "Bajo" },
      { label: "Núcleo", value: "EVA suave" },
      { label: "Cara", value: "Fibra de vidrio con carbono" },
    ],
  },
  {
    slug: "paleta-snauwaert-vasa",
    name: "Paleta Snauwaert Vasa",
    shortName: "Snauwaert Vasa",
    category: "paletas",
    brand: "Snauwaert",
    price: 115000,
    image: "/products/paleta-snauwaert-vasa-311a2603fb52e0c83b17327981241486-1024-1024-f2abe987c0b3eca2a017805067968689.png",
    stock: 1,
    summary:
      "Una opción polivalente y durable, con una relación precio-calidad difícil de igualar.",
    levels: ["Principiante", "Intermedio"],
    specs: [
      { label: "Perfil", value: "Polivalente" },
      { label: "Durabilidad", value: "Alta" },
      { label: "Nivel", value: "Inicial e intermedio" },
    ],
  },
  {
    slug: "paleta-bullpadel-flow-light-25",
    name: "Paleta Bullpadel Flow Light 25",
    shortName: "Bullpadel Flow Light",
    category: "paletas",
    brand: "Bullpadel",
    price: 375000,
    image: "/products/paleta-bullpadel-flow-light-25-2-32bfd20921a39faef717544804321735-1024-1024-6b5829f92db9e78d7a17805058793150.png",
    stock: 1,
    summary:
      "Forma redonda, balance bajo y muy liviana: ideal para jugadoras de nivel medio a avanzado.",
    shape: "Redonda",
    balance: "Bajo",
    levels: ["Intermedio", "Avanzado"],
    specs: [
      { label: "Forma", value: "Redonda" },
      { label: "Balance", value: "Bajo" },
      { label: "Peso", value: "Liviana" },
      { label: "Nivel", value: "Medio a avanzado" },
    ],
  },
  {
    slug: "zapatillas-trexx-pro-court-2026-blancas",
    name: "Zapatillas Trexx Pro Court 2026 Blancas",
    shortName: "Trexx Pro Court Blancas",
    category: "calzado",
    brand: "Trexx",
    price: 149000,
    image: "/products/img_0411-e50597005c0fc9cbab17799347089136.png",
    stock: 3,
    badge: "Nuevo",
    summary:
      "Zapatillas de pádel diseñadas para césped sintético. Talles 41 a 43, con stock limitado.",
    sizes: [41, 42, 43],
    levels: ["Principiante", "Intermedio", "Avanzado"],
    specs: [
      { label: "Superficie", value: "Césped sintético" },
      { label: "Talles disponibles", value: "41, 42, 43" },
      { label: "Temporada", value: "2026" },
    ],
  },
  {
    slug: "zapatillas-trexx-pro-court-2026-negras",
    name: "Zapatillas Trexx Pro Court 2026 Negras",
    shortName: "Trexx Pro Court Negras",
    category: "calzado",
    brand: "Trexx",
    price: 149000,
    image: "/products/quitar-fondo-de-zapatilla-png-7e5045245c3dacf2ad17799336653025.png",
    stock: 3,
    badge: "Nuevo",
    summary:
      "Zapatillas de pádel para césped sintético, en negro. Talles 41 a 43, con stock limitado.",
    sizes: [41, 42, 43],
    levels: ["Principiante", "Intermedio", "Avanzado"],
    specs: [
      { label: "Superficie", value: "Césped sintético" },
      { label: "Talles disponibles", value: "41, 42, 43" },
      { label: "Temporada", value: "2026" },
    ],
  },
  {
    slug: "zapatillas-x-trust-pro-clay-blue",
    name: "Zapatillas X-Trust Pro Clay - Blue",
    shortName: "X-Trust Pro Clay",
    category: "calzado",
    brand: "X-Trust",
    price: 150000,
    image: "/products/img_0093-6cb87d8ea319c66ad617793065980766.png",
    stock: 1,
    summary:
      "Suela para polvo de ladrillo, gran agarre y amortiguación para entrenar y competir.",
    levels: ["Intermedio", "Avanzado"],
    specs: [
      { label: "Superficie", value: "Polvo de ladrillo" },
      { label: "Agarre", value: "Alto" },
      { label: "Amortiguación", value: "Alta" },
      { label: "Talles", value: "Consultar por WhatsApp" },
    ],
  },
  {
    slug: "mochila-nox-pro-series-camel",
    name: "Mochila Nox Pro Series Camel",
    shortName: "Mochila Nox Camel",
    category: "bolsos",
    brand: "Nox",
    price: 195000,
    image: "/products/img_0289-947fceceb2fb63dcf717794062283216.png",
    stock: 1,
    summary:
      "28 litros, compartimento acolchado para paleta o notebook y lugar ventilado para zapatillas.",
    levels: ["Principiante", "Intermedio", "Avanzado"],
    specs: [
      { label: "Capacidad", value: "28 litros" },
      { label: "Porta paleta", value: "Acolchado, apto notebook" },
      { label: "Zapatillas", value: "Compartimento ventilado" },
    ],
  },
  {
    slug: "paletero-bullpadel-vertex-negro",
    name: "Paletero Bullpadel Vertex Negro",
    shortName: "Paletero Vertex",
    category: "bolsos",
    brand: "Bullpadel",
    price: 315000,
    image: "/products/img_0286-4bf1a26dcd5a5ae69117794051216248.png",
    stock: 1,
    summary:
      "Dos compartimentos térmicos para 4 paletas y compartimento ventilado para ropa y calzado.",
    levels: ["Principiante", "Intermedio", "Avanzado"],
    featured: true,
    specs: [
      { label: "Paletas", value: "Hasta 4" },
      { label: "Térmico", value: "Sí, doble compartimento" },
      { label: "Ventilación", value: "Ropa y calzado" },
    ],
  },
  {
    slug: "paletero-odpro-bigger",
    name: "Paletero Odpro Bigger",
    shortName: "Paletero Odpro Bigger",
    category: "bolsos",
    brand: "Odpro",
    price: 120000,
    image: "/products/img_0283-c6e3272689e36558f117794047500348.png",
    stock: 1,
    summary:
      "Gran capacidad para paletas, ropa y accesorios, con correas acolchadas y múltiples compartimentos.",
    levels: ["Principiante", "Intermedio", "Avanzado"],
    specs: [
      { label: "Capacidad", value: "Gran capacidad" },
      { label: "Correas", value: "Acolchadas" },
      { label: "Compartimentos", value: "Múltiples" },
    ],
  },
  {
    slug: "paletero-nox-at10-team-blanco",
    name: "Paletero Nox AT10 Team Blanco",
    shortName: "Paletero Nox AT10",
    category: "bolsos",
    brand: "Nox",
    price: 231000,
    image: "/products/paletero-nox-at10-team-blanco-1-1690b21b38772e719617602072159910-1024-1024-37f843458706abd56417775687171946.png",
    stock: 1,
    summary:
      "42 litros, compartimento térmico y lugar para zapatillas. Línea AT10 de Agustín Tapia.",
    levels: ["Principiante", "Intermedio", "Avanzado"],
    featured: true,
    specs: [
      { label: "Capacidad", value: "42 litros" },
      { label: "Térmico", value: "Sí" },
      { label: "Zapatillas", value: "Compartimento exclusivo" },
      { label: "Línea", value: "AT10 · Agustín Tapia" },
    ],
  },
  {
    slug: "mochila-nox-pro-series-black",
    name: "Mochila Nox Pro Series Black",
    shortName: "Mochila Nox Black",
    category: "bolsos",
    brand: "Nox",
    price: 195000,
    image: "/products/img_0302-ea6490dec2236f64a817794074108449.png",
    stock: 0,
    badge: "Sin stock",
    summary:
      "28 litros, compartimento acolchado para paleta o notebook y lugar ventilado para zapatillas. Reponiendo stock.",
    levels: ["Principiante", "Intermedio", "Avanzado"],
    specs: [
      { label: "Capacidad", value: "28 litros" },
      { label: "Porta paleta", value: "Acolchado, apto notebook" },
      { label: "Zapatillas", value: "Compartimento ventilado" },
    ],
  },
  {
    slug: "munequeras-cortas-nox-blanco-rojo",
    name: "Muñequeras Cortas Nox Blanco Rojo",
    shortName: "Muñequeras Nox",
    category: "indumentaria",
    brand: "Nox",
    price: 20000,
    image: "/products/munequeras-cortas-nox-blanco-rojo-1-b5a21617502cf2dfeb17642815755067-1024-1024-2db3094157473df76f17776501222250.png",
    stock: 1,
    summary:
      "Pack x2, con tecnología Balance Fresh para absorber el sudor y mantener el grip firme.",
    levels: ["Principiante", "Intermedio", "Avanzado"],
    specs: [
      { label: "Contenido", value: "Pack x2" },
      { label: "Tecnología", value: "Balance Fresh" },
      { label: "Uso", value: "Absorción de sudor" },
    ],
  },
];

// Catálogo vivo: arranca con la semilla real y, cuando la base responde,
// se reemplaza por los productos administrados desde el panel.
/** Usuario "visitante": ve la tienda en construcción pero sin precios. */
export const isVisitorMode = () =>
  typeof window !== "undefined" && (window as unknown as { __PSM_VISITOR__?: boolean }).__PSM_VISITOR__ === true;

const hidePrice = (product: Product): Product =>
  isVisitorMode()
    ? { ...product, price: 0, priceUsd: undefined, listPrice: undefined, promoPct: undefined, priceOnRequest: true }
    : product;

let liveProducts: Product[] = isVisitorMode() ? products.map(hidePrice) : products;

export const getLiveProducts = () => liveProducts;

export function setLiveProducts(next: Product[]) {
  liveProducts = (next.length ? next : products).map(hidePrice);
}

export const getBrands = () =>
  Array.from(new Set(getLiveProducts().map((p) => p.brand))).sort((a, b) =>
    a.localeCompare(b, "es"),
  );

export const getPriceBounds = () => {
  const prices = getLiveProducts()
    .filter((product) => !product.priceOnRequest)
    .map((product) => product.price);
  return {
    min: prices.length ? Math.min(...prices) : 0,
    max: prices.length ? Math.max(...prices) : 0,
  };
};

export type ExchangeRateInfo = {
  rate: number;
  date: string;
  source: string;
  currencyCode?: "USD";
  description?: string;
  fetchedAt?: string;
  stale?: boolean;
};

export const DEFAULT_OFFICIAL_USD_RATE = 1618;

let displayCurrency: "ARS" | "USD" = "ARS";
let displayUsdRate = DEFAULT_OFFICIAL_USD_RATE;

export function setDisplayCurrency(currency: "ARS" | "USD", usdRate: number) {
  displayCurrency = currency;
  displayUsdRate = usdRate > 0 ? usdRate : DEFAULT_OFFICIAL_USD_RATE;
}

export const formatARS = (value: number) =>
  displayCurrency === "USD"
    ? `US$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(
        Math.round(value / displayUsdRate),
      )}`
    : new Intl.NumberFormat("es-AR", {
        style: "currency",
        currency: "ARS",
        maximumFractionDigits: 0,
      }).format(value);

/** true cuando el visitante eligió ver los precios en dólares (solo de contado, sin cuotas). */
export const isUsdDisplay = () => displayCurrency === "USD";

export const transferPrice = (price: number) => Math.round(price * 0.8);

/** Precio destacado: en pesos, el de transferencia (20% OFF); en dólares, el de lista (contado). */
export const displayPrice = (price: number) => (isUsdDisplay() ? price : transferPrice(price));

export const installment = (price: number, months = 6) =>
  Math.round(price / months);

export const getProduct = (slug: string) =>
  getLiveProducts().find((p) => p.slug === slug);

/** Submenús por categoría: grupos de subcategorías (etiquetas de producto). */
export const subcategories: Partial<
  Record<
    CategorySlug,
    { title: string; tag?: string; href?: string; allTag?: string; items?: { label: string; tag: string }[]; brands?: boolean }[]
  >
> = {
  paletas: [
    { title: "Paletas más vendidas", href: "/tienda/paletas?orden=mas-vendidos" },
    {
      title: "Paletas por género",
      items: [
        { label: "Hombre", tag: "genero:hombre" },
        { label: "Mujer", tag: "genero:mujer" },
        { label: "Junior", tag: "genero:junior" },
      ],
    },
    {
      title: "Paletas por nivel",
      items: [
        { label: "Iniciación", tag: "nivel:iniciacion" },
        { label: "Intermedio", tag: "nivel:intermedio" },
        { label: "Avanzado", tag: "nivel:avanzado" },
      ],
    },
    {
      title: "Destacados",
      items: [
        { label: "Paletas económicas", tag: "economicas" },
        { label: "Packs de paletas", tag: "pack" },
      ],
    },
    { title: "Marcas", brands: true },
  ],
  accesorios: [
    {
      title: "Accesorios para paletas",
      items: [
        { label: "Grips y overgrips", tag: "acc:grips" },
        { label: "Tambores", tag: "acc:tambores" },
        { label: "Protectores", tag: "acc:protectores" },
        { label: "Cordones", tag: "acc:cordones" },
        { label: "Pesos y antivibradores", tag: "acc:pesos" },
        { label: "Accesorios spin (arena)", tag: "acc:spin" },
        { label: "Antisudor", tag: "acc:antisudor" },
      ],
    },
    {
      title: "Accesorios de ropa",
      items: [
        { label: "Gorras, gorros y viseras", tag: "acc:gorras" },
        { label: "Vinchas", tag: "acc:vinchas" },
        { label: "Toallas", tag: "acc:toallas" },
        { label: "Muñequeras de algodón", tag: "acc:munequeras" },
        { label: "Mangas de compresión", tag: "acc:mangas" },
        { label: "Ball clip (sujetabolas)", tag: "acc:ballclip" },
        { label: "Accesorios de zapatillas", tag: "acc:zapatillas" },
      ],
    },
    {
      title: "Accesorios para canchas",
      items: [
        { label: "Redes y cubre redes", tag: "acc:redes" },
        { label: "Soporte de grabación", tag: "acc:grabacion" },
        { label: "Conos, escaleras y pelotas de reacción", tag: "acc:entrenamiento" },
        { label: "Protecciones para canchas", tag: "acc:canchas" },
      ],
    },
    {
      title: "Protecciones y medicina deportiva",
      items: [
        { label: "Muñequeras y coderas", tag: "acc:coderas" },
        { label: "Rodilleras y tobilleras", tag: "acc:rodilleras" },
        { label: "Anteojos deportivos", tag: "acc:anteojos" },
        { label: "Material de estiramiento", tag: "acc:estiramiento" },
        { label: "Tapes, sprays y bolsas de frío", tag: "acc:tapes" },
      ],
    },
    {
      title: "Otros accesorios",
      items: [
        { label: "Llaveros", tag: "acc:llaveros" },
        { label: "Joyas", tag: "acc:joyas" },
        { label: "Botellas y tazas", tag: "acc:botellas" },
      ],
    },
    { title: "Marcas", brands: true },
  ],
  bolsos: [
    {
      title: "Tipos de bolsos",
      items: [
        { label: "Paleteros", tag: "bolsos:paleteros" },
        { label: "Mochilas", tag: "bolsos:mochilas" },
        { label: "Fundas", tag: "bolsos:fundas" },
        { label: "Neceseres", tag: "bolsos:neceseres" },
      ],
    },
    { title: "Marcas", brands: true },
  ],
  indumentaria: [
    {
      title: "Ropa de hombre",
      allTag: "genero:hombre",
      items: [
        { label: "Camisetas", tag: "ropa:hombre-remeras" },
        { label: "Chombas", tag: "ropa:hombre-chombas" },
        { label: "Pantalones", tag: "ropa:hombre-pantalones" },
        { label: "Buzos y camperas", tag: "ropa:hombre-buzos" },
        { label: "Medias", tag: "ropa:hombre-medias" },
        { label: "Jugadores profesionales", tag: "ropa:jugadores+genero:hombre" },
      ],
    },
    {
      title: "Ropa de mujer",
      allTag: "genero:mujer",
      items: [
        { label: "Camisetas", tag: "ropa:mujer-remeras" },
        { label: "Polleras", tag: "ropa:mujer-polleras" },
        { label: "Vestidos", tag: "ropa:mujer-vestidos" },
        { label: "Pantalones y calzas", tag: "ropa:mujer-pantalones-calzas" },
        { label: "Tops deportivos", tag: "ropa:mujer-tops" },
        { label: "Buzos y camperas", tag: "ropa:mujer-buzos" },
        { label: "Jugadoras profesionales", tag: "ropa:jugadores+genero:mujer" },
      ],
    },
    {
      title: "Ropa junior",
      allTag: "genero:junior",
      items: [
        { label: "Camisetas", tag: "ropa:junior-remeras" },
        { label: "Pantalones", tag: "ropa:junior-pantalones" },
        { label: "Buzos", tag: "ropa:junior-buzos" },
      ],
    },
    { title: "Marcas", brands: true },
  ],
  calzado: [
    {
      title: "Zapatillas por género",
      items: [
        { label: "Hombre", tag: "genero:hombre" },
        { label: "Mujer", tag: "genero:mujer" },
        { label: "Junior", tag: "genero:junior" },
      ],
    },
    {
      title: "Zapatillas por tipo de suela",
      items: [
        { label: "Clay / Espiga", tag: "suela:clay" },
        { label: "Omni", tag: "suela:omni" },
        { label: "Mixta", tag: "suela:mixta" },
      ],
    },
    { title: "Zapatillas económicas", tag: "economicas" },
    { title: "Marcas", brands: true },
  ],
  pelotas: [
    {
      title: "Pelotas",
      items: [
        { label: "Tubos de pelotas", tag: "pelotas:tubo" },
        { label: "Packs de pelotas", tag: "pelotas:pack" },
        { label: "Cajas de pelotas", tag: "pelotas:caja" },
        { label: "Pelotas junior", tag: "pelotas:junior" },
      ],
    },
    {
      title: "Accesorios",
      items: [
        { label: "Máquina lanzapelotas", tag: "pelotas:lanzapelotas" },
        { label: "Tubos, carros y canastos", tag: "pelotas:carros" },
        { label: "Presurizadores", tag: "pelotas:presurizador" },
      ],
    },
    { title: "Marcas", brands: true },
  ],
};

/** ¿El producto tiene la subcategoría? Acepta combinaciones con "+" (todas deben estar). */
const LEVEL_TAGS: Record<string, string> = { "nivel:iniciacion": "Principiante", "nivel:intermedio": "Intermedio", "nivel:avanzado": "Avanzado" };

/** ¿El producto tiene la subcategoría? Acepta combinaciones con "+"; "nivel:*" usa los niveles de la paleta. */
export const hasTag = (product: { tags?: string[] | null; levels?: string[] | null }, tag: string) =>
  tag.split("+").every((part) =>
    LEVEL_TAGS[part] ? Boolean(product.levels?.includes(LEVEL_TAGS[part])) : Boolean(product.tags?.includes(part)),
  );

export const subcategoryLabel = (tag: string, category?: CategorySlug) => {
  const scoped = category ? { [category]: subcategories[category] } : subcategories;
  for (const groups of Object.values(scoped)) {
    for (const group of groups ?? []) {
      if (group.tag === tag || group.allTag === tag) return group.title;
      const inGroup = group.items?.find((entry) => entry.tag === tag);
      if (inGroup && category === "indumentaria") return `${inGroup.label} ${group.title.replace(/^Ropa /, "")}`;
      const item = group.items?.find((entry) => entry.tag === tag);
      if (item) return item.label;
    }
  }
  return tag;
};

export const getCategory = (slug?: string) =>
  categories.find((c) => c.slug === slug);

export const categoryCount = (slug: CategorySlug) =>
  getLiveProducts().filter((p) => p.category === slug).length;

export const relatedProducts = (product: Product, limit = 4) =>
  getLiveProducts()
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => {
      const score = (p: Product) =>
        (p.category === product.category ? 2 : 0) +
        (p.brand === product.brand ? 1 : 0);
      return score(b) - score(a);
    })
    .slice(0, limit);

export const whatsappLink = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
