/**
 * Fichas técnicas de los tubos de pelotas, por modelo. Datos de los fabricantes
 * (Head, Bullpadel, Wilson, Nox, Babolat, Siux, Adidas) redactados con nuestras palabras.
 */

type Spec = { label: string; value: string };
type BallModel = { match: RegExp; specs: Spec[] };

const tube = (n: number) => ({ label: "Contenido", value: `Tubo de ${n} pelotas` });

/** El orden importa: los modelos más específicos van primero. */
const MODELS: BallModel[] = [
  // Head
  { match: /head padel pro s\+/i, specs: [
    { label: "Velocidad", value: "Rápida" },
    { label: "Núcleo", value: "Caucho natural, 15% más grueso" },
    { label: "Fieltro", value: "Compacto, de alta fricción" },
    { label: "Ideal para", value: "Juego rápido y canchas lentas o con frío" },
    { label: "Nivel", value: "Intermedio / avanzado / competición" },
  ] },
  { match: /head padel pro\+/i, specs: [
    { label: "Velocidad", value: "Media" },
    { label: "Núcleo", value: "Caucho sintético de pared fina, retiene la presión" },
    { label: "Fieltro", value: "Alta fricción, desarrollado para pádel" },
    { label: "Ideal para", value: "Control y precisión; más duradera que la Pro S+" },
    { label: "Nivel", value: "Intermedio / avanzado / competición" },
  ] },
  { match: /head one/i, specs: [
    { label: "Velocidad", value: "Lenta" },
    { label: "Durabilidad", value: "Alta" },
    { label: "Ideal para", value: "Principiantes y juego recreativo, fácil de controlar" },
    { label: "Nivel", value: "Iniciación" },
  ] },
  { match: /head padel team/i, specs: [
    { label: "Velocidad", value: "Media" },
    { label: "Ideal para", value: "Entrenamiento y partidos amistosos" },
    { label: "Nivel", value: "Iniciación / intermedio" },
  ] },
  { match: /head (tour|championship)/i, specs: [
    { label: "Deporte", value: "Tenis (también se usa para pádel recreativo)" },
    { label: "Tipo", value: "Pelota presurizada todo terreno" },
  ] },
  { match: /head stage 2/i, specs: [
    { label: "Deporte", value: "Tenis infantil" },
    { label: "Edad", value: "8 a 9 años" },
    { label: "Tipo", value: "Baja compresión (Stage 2, punto naranja)" },
  ] },
  // Bullpadel
  { match: /bullpadel premium pro/i, specs: [
    { label: "Velocidad", value: "Rápida, bote vivo" },
    { label: "Núcleo", value: "Caucho de alta densidad, mantiene la presión" },
    { label: "Fieltro", value: "Sintético premium, resistente al desgaste" },
    { label: "Ideal para", value: "Competición y jugadores habituales" },
    { label: "Nivel", value: "Intermedio / avanzado" },
  ] },
  { match: /bullpadel next pro/i, specs: [
    { label: "Velocidad", value: "Máxima" },
    { label: "Núcleo", value: "Caucho de alta densidad" },
    { label: "Fieltro", value: "Natural, de máxima calidad" },
    { label: "Homologación", value: "Federación Internacional de Pádel (FIP)" },
    { label: "Condiciones", value: "Baja altitud" },
    { label: "Nivel", value: "Avanzado / competición" },
  ] },
  { match: /bullpadel next/i, specs: [
    { label: "Velocidad", value: "Alta" },
    { label: "Homologación", value: "Federación Internacional de Pádel (FIP)" },
    { label: "Ideal para", value: "Partidos y torneos" },
    { label: "Nivel", value: "Intermedio / avanzado" },
  ] },
  // Wilson
  { match: /wilson padel premier speed/i, specs: [
    { label: "Velocidad", value: "Rápida, bote vivo" },
    { label: "Fieltro", value: "Dura-Weave" },
    { label: "Homologación", value: "Pelota oficial de Premier Padel" },
    { label: "Ideal para", value: "Canchas lentas y días fríos" },
    { label: "Nivel", value: "Intermedio / avanzado" },
  ] },
  { match: /wilson padel premier/i, specs: [
    { label: "Velocidad", value: "Controlada" },
    { label: "Fieltro", value: "Dura-Weave" },
    { label: "Homologación", value: "Pelota oficial de Premier Padel" },
    { label: "Ideal para", value: "Canchas rápidas, calor, humedad o altura" },
    { label: "Nivel", value: "Intermedio / avanzado" },
  ] },
  { match: /tubo de pelotas wilson padel$/i, specs: [
    { label: "Velocidad", value: "Media" },
    { label: "Ideal para", value: "Entrenamiento y juego recreativo" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  // Nox
  { match: /nox pro titanium/i, specs: [
    { label: "Velocidad", value: "Media-alta" },
    { label: "Núcleo", value: "Caucho reforzado, mantiene la presión" },
    { label: "Fieltro", value: "Alta calidad, respuesta pareja" },
    { label: "Ideal para", value: "Competición y entrenamiento intenso" },
    { label: "Nivel", value: "Intermedio / avanzado" },
  ] },
  { match: /nerbo\+? ?speed|nerbo\+/i, specs: [
    { label: "Velocidad", value: "Media-alta, bote vivo" },
    { label: "Núcleo", value: "Goma presurizada" },
    { label: "Fieltro", value: "Alta calidad" },
    { label: "Durabilidad", value: "Alta" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  { match: /nox nerbo/i, specs: [
    { label: "Velocidad", value: "Media" },
    { label: "Núcleo", value: "Goma presurizada" },
    { label: "Ideal para", value: "Entrenamiento y juego recreativo" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  // Babolat
  { match: /babolat ace/i, specs: [
    { label: "Velocidad", value: "Rápida, la más veloz de Babolat" },
    { label: "Ideal para", value: "Competición" },
    { label: "Nivel", value: "Intermedio / avanzado" },
  ] },
  { match: /babolat court/i, specs: [
    { label: "Velocidad", value: "Media, bote estable" },
    { label: "Durabilidad", value: "Alta" },
    { label: "Ideal para", value: "Entrenamiento y juego recreativo" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  // Siux
  { match: /siux neo s\b/i, specs: [
    { label: "Velocidad", value: "Rápida" },
    { label: "Núcleo", value: "Caucho presurizado" },
    { label: "Ideal para", value: "Frío, humedad y nivel del mar (ideal en Mar del Plata)" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  { match: /siux neo/i, specs: [
    { label: "Velocidad", value: "Media, equilibrio entre velocidad y control" },
    { label: "Durabilidad", value: "Alta" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  // Adidas
  { match: /adidas speed rx/i, specs: [
    { label: "Velocidad", value: "Rápida, bote explosivo" },
    { label: "Núcleo", value: "Caucho de alta densidad" },
    { label: "Peso", value: "58 g" },
    { label: "Diámetro", value: "6,75 cm" },
    { label: "Rebote", value: "144 a 147 cm" },
    { label: "Nivel", value: "Intermedio / avanzado" },
  ] },
  // Otras marcas
  { match: /tecnifibre padel team/i, specs: [
    { label: "Velocidad", value: "Media" },
    { label: "Ideal para", value: "Entrenamiento y partidos amistosos" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  { match: /lok fresh/i, specs: [
    { label: "Velocidad", value: "Media" },
    { label: "Ideal para", value: "Juego recreativo" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
  { match: /starvie padel master/i, specs: [
    { label: "Velocidad", value: "Media" },
    { label: "Ideal para", value: "Partidos y entrenamiento" },
    { label: "Nivel", value: "Todos los niveles" },
  ] },
];

/** Devuelve la ficha técnica completa para un tubo de pelotas, o null si no es un modelo conocido. */
export function ballSpecsFor(name: string, brand: string): Spec[] | null {
  if (!/^(tubo|caja) (de )?pelotas/i.test(name)) return null;
  const model = MODELS.find((entry) => entry.match.test(name));
  if (!model) return null;
  const x4 = /\(x4\)/i.test(name);
  const box = /^caja/i.test(name);
  const modelName = name.replace(/^(tubo|caja) (de )?pelotas\s*/i, "").replace(new RegExp(`^${brand.replace(/\s+/g, "\\s*")}\\s*`, "i"), "").trim();
  return [
    { label: "Marca", value: brand },
    { label: "Modelo", value: modelName || name },
    box ? { label: "Contenido", value: "Caja con varios tubos" } : tube(x4 ? 4 : 3),
    ...(model.specs.some((spec) => spec.label === "Tipo") ? [] : [{ label: "Tipo", value: "Pelota presurizada" }]),
    ...model.specs,
  ];
}
