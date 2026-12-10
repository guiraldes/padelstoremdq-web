/**
 * Fichas de la Pro Line Bullpadel 2027 (datos técnicos publicados por la marca y tiendas
 * especializadas), con descripciones propias.
 */
type Spec = { label: string; value: string };
export type PaletaSheet = {
  match: RegExp;
  shape: string | null;
  balance: string | null;
  core: string | null;
  material: string | null;
  levels: ("Principiante" | "Intermedio" | "Avanzado")[];
  player?: string;
  weight?: string;
  extra?: Spec[];
  summary: string;
  description: string;
};

export const BULLPADEL_2027: PaletaSheet[] = [
  {
    match: /hack 05 2027/i,
    shape: "Diamante",
    balance: "Alto (26,5 cm)",
    core: "MultiEVA",
    material: "Tricarbon 18K",
    levels: ["Avanzado"],
    player: "Paquito Navarro",
    weight: "365–375 g",
    extra: [{ label: "Superficie", value: "522 cm²" }, { label: "Tacto", value: "Intermedio / duro" }],
    summary: "La paleta de Paquito Navarro, rediseñada para 2027: potencia explosiva y aceleración en el remate.",
    description:
      "La Hack 05 es la más ofensiva de la Pro Line 2027. Forma diamante, balance alto y caras de Tricarbon 18K que dan una salida de bola seca y potente en cada remate.\n\nPara 2027 estrena una arquitectura de marco más aerodinámica que mejora la velocidad del golpe y el núcleo MultiEVA aporta un tacto intermedio-duro con buena respuesta en bolas rápidas.\n\nIdeal para jugadores avanzados de juego agresivo que definen los puntos desde arriba.",
  },
  {
    match: /vertex 05 geo 2027/i,
    shape: "Geométrica",
    balance: "Medio-alto",
    core: "MultiEVA",
    material: "X-Tend Carbon 12K",
    levels: ["Intermedio", "Avanzado"],
    player: "Pablo Cardona",
    weight: "365–375 g",
    summary: "La Vertex de Pablo Cardona con cabeza geométrica: potencia de la saga con un punto dulce más amplio.",
    description:
      "La Vertex 05 Geo toma el ADN polivalente-ofensivo de la Vertex 05 y lo lleva a un formato geométrico, con más superficie útil en la parte alta de la cabeza.\n\nEl resultado es una paleta que pega fuerte pero perdona más los golpes descentrados, con buena estabilidad en volea y en bandeja.\n\nPara jugadores de nivel intermedio-avanzado que buscan potencia sin perder control.",
  },
  {
    match: /vertex 05 w 2027/i,
    shape: "Diamante",
    balance: "Medio-alto",
    core: "MultiEVA",
    material: "Carbono",
    levels: ["Intermedio", "Avanzado"],
    player: "Delfi Brea",
    weight: "355–365 g",
    summary: "La Vertex de Delfi Brea: el ataque de la Vertex con menos peso y más manejo.",
    description:
      "La Vertex 05 W mantiene la forma diamante y el carácter ofensivo de la saga, pero con un peso más contenido y un balance más moderado.\n\nEso se traduce en una paleta rápida de mano, fácil de manejar en la red y con potencia suficiente para cerrar los puntos.\n\nPensada para jugadoras de nivel intermedio-avanzado de juego polivalente u ofensivo.",
  },
  {
    match: /vertex 05 2027/i,
    shape: "Diamante",
    balance: "Medio-alto (25,5 cm)",
    core: "MultiEVA",
    material: "X-Tend Carbon 12K",
    levels: ["Intermedio", "Avanzado"],
    player: "Juan Tello",
    weight: "365–375 g",
    extra: [{ label: "Superficie", value: "530 cm²" }],
    summary: "La paleta de Juan Tello: la más polivalente entre las diamante de Bullpadel, potencia y control en equilibrio.",
    description:
      "La Vertex 05 es una de las paletas más completas de la colección 2027. Forma diamante con un balance algo más bajo que la Hack, lo que la hace más manejable en defensa sin perder pegada arriba.\n\nCaras de X-Tend Carbon 12K, núcleo MultiEVA y el sistema CustomWeight para ajustar peso y balance a tu gusto.\n\nPara jugadores de nivel intermedio-avanzado que atacan pero no quieren renunciar al control.",
  },
  {
    match: /neuron 02 edge 2027/i,
    shape: "Geométrica",
    balance: "Alto (26 cm)",
    core: "HardEVA",
    material: "X-Tend Carbon 3K",
    levels: ["Avanzado"],
    player: "Fede Chingotto",
    weight: "365–375 g",
    extra: [{ label: "Superficie", value: "535 cm²" }, { label: "Tacto", value: "Duro" }],
    summary: "La Neuron de Fede Chingotto en formato geométrico: precisión y estabilidad con más pegada arriba.",
    description:
      "La Neuron 02 Edge lleva la saga del control a una cabeza geométrica, con más superficie y un balance un poco más alto que la Neuron clásica.\n\nNúcleo HardEVA y caras de X-Tend Carbon 3K: tacto duro, muy preciso, con una salida de bola controlada que se nota en globos, bandejas y voleas.\n\nPara jugadores avanzados que construyen el punto y necesitan precisión.",
  },
  {
    match: /neuron 2027/i,
    shape: "Híbrida",
    balance: "Medio (25,5 cm)",
    core: "HardEVA",
    material: "X-Tend Carbon 3K",
    levels: ["Intermedio", "Avanzado"],
    weight: "365–375 g",
    extra: [{ label: "Superficie", value: "525 cm²" }],
    summary: "La Neuron 2027: control, estabilidad y un punto dulce amplio para dirigir el juego.",
    description:
      "La Neuron es la paleta de control de Bullpadel. Su forma híbrida y el balance medio dan una sensación muy estable y un punto dulce amplio.\n\nNúcleo HardEVA y caras de X-Tend Carbon 3K con rugoso 3D para ganar efecto en bandejas y víboras.\n\nPara jugadores de nivel intermedio-avanzado que juegan con paciencia y precisión.",
  },
  {
    match: /xplo 2027/i,
    shape: "Geométrica",
    balance: "Alto",
    core: "MultiEVA",
    material: "X-Tend Carbon 3K",
    levels: ["Avanzado"],
    player: "Martín Di Nenno",
    weight: "365–375 g",
    summary: "La paleta de Martín Di Nenno: la más potente de la historia de Bullpadel.",
    description:
      "La Xplo es la apuesta de Bullpadel por la potencia máxima. Forma geométrica, balance alto y caras de X-Tend Carbon 3K para una pegada explosiva.\n\nEl núcleo MultiEVA aporta salida de bola sin volverse incontrolable, y la cabeza amplia ayuda a encontrar el punto dulce en el remate.\n\nPara jugadores avanzados de perfil ofensivo.",
  },
  {
    match: /pearl 2027/i,
    shape: "Diamante",
    balance: "Medio-alto",
    core: "MultiEVA",
    material: "Fibrix",
    levels: ["Intermedio", "Avanzado"],
    player: "Bea González",
    weight: "355–365 g",
    summary: "La paleta de Bea González: potencia fácil de activar con un peso contenido.",
    description:
      "La Pearl es la paleta ofensiva de la línea femenina 2027. Forma diamante, caras de Fibrix y núcleo MultiEVA.\n\nLa combinación da un tacto más amable y una potencia que sale sin tanto esfuerzo, ideal para atacar sin cargar el brazo.\n\nPara jugadoras de nivel intermedio-avanzado de juego ofensivo.",
  },
  {
    match: /elite 02 2027/i,
    shape: "Híbrida",
    balance: "Medio (25,5 cm)",
    core: "MultiEVA",
    material: "Carbono",
    levels: ["Intermedio", "Avanzado"],
    player: "Gemma Triay",
    weight: "350–360 g",
    summary: "La paleta de Gemma Triay: polivalencia, fluidez y un marco más aerodinámico.",
    description:
      "La Elite 02 sucede a la Elite W con un nuevo diseño híbrido y la tecnología Total Channel, que hace el marco más aerodinámico y estable.\n\nEs una paleta rápida de mano, equilibrada entre ataque y defensa, que reduce el esfuerzo en partidos largos.\n\nPara jugadoras de nivel intermedio-avanzado de juego técnico y polivalente.",
  },
  {
    match: /wonder 2027/i,
    shape: "Lágrima",
    balance: "Medio",
    core: "MultiEVA",
    material: "Fibrix",
    levels: ["Intermedio"],
    player: "Claudia Fernández",
    weight: "350–360 g",
    summary: "La paleta de Claudia Fernández: control y versatilidad con poco peso.",
    description:
      "La Wonder es la opción de control de la línea femenina 2027. Liviana, manejable y con un balance medio que da seguridad en defensa.\n\nSu tacto amable ayuda a dirigir la pelota con precisión y a sostener partidos largos sin cansar el brazo.\n\nPara jugadoras de nivel intermedio que priorizan el control.",
  },
  {
    match: /flow legend 2027/i,
    shape: "Diamante",
    balance: "Medio-alto",
    core: "MultiEVA",
    material: "Fibrix",
    levels: ["Intermedio", "Avanzado"],
    player: "Alejandra Salazar",
    weight: "350–360 g",
    extra: [{ label: "Tacto", value: "Intermedio" }],
    summary: "Homenaje a Alejandra Salazar: diamante liviana, rápida y de perfil ofensivo.",
    description:
      "La Flow Legend está inspirada en el juego de Alejandra Salazar. Forma diamante, peso liviano y caras de Fibrix con tacto intermedio.\n\nSe siente rápida en la mano y con carácter ofensivo, sin la rigidez de las paletas de potencia más duras.\n\nPara jugadoras de nivel intermedio-avanzado que buscan velocidad y ataque.",
  },
  {
    match: /icon 2027/i,
    shape: "Híbrida",
    balance: "Medio",
    core: "MultiEVA",
    material: "Carbono",
    levels: ["Intermedio", "Avanzado"],
    player: "Homenaje a Juan Martín Díaz",
    weight: "365–375 g",
    extra: [{ label: "Tacto", value: "Medio" }],
    summary: "Homenaje a Juan Martín Díaz: forma híbrida muy equilibrada para rendir en ataque y en defensa.",
    description:
      "La Icon es la paleta homenaje a Juan Martín Díaz. Forma híbrida, tacto medio y un balance que permite rendir tanto en defensa como en ataque.\n\nEs una paleta noble y polivalente, fácil de adaptar a distintos estilos de juego.\n\nPara jugadores de nivel intermedio-avanzado que buscan equilibrio.",
  },
];

export function bullpadelSheet(name: string) {
  return BULLPADEL_2027.find((sheet) => sheet.match.test(name)) ?? null;
}
