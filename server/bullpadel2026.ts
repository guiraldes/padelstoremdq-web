/**
 * Fichas técnicas oficiales de Bullpadel (colección 26, bullpadel.com) con descripciones propias.
 */
type Spec = { label: string; value: string };
export type Sheet2026 = {
  match: RegExp;
  shape: string;
  balance: string;
  core: string;
  material: string;
  levels: ("Principiante" | "Intermedio" | "Avanzado")[];
  specs: Spec[];
  summary: string;
  description: string;
};

const s = (pairs: [string, string][]) => pairs.filter(([, v]) => v).map(([label, value]) => ({ label, value }));

export const BULLPADEL_2026: Sheet2026[] = [
  {
    match: /hack 04 2026/i,
    shape: "Diamante", balance: "Alto (≈ 26,4 cm)", core: "MultiEVA", material: "TriCarbon 18K", levels: ["Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "522 cm²"], ["Rugoso", "3D Grain"], ["Tipo de juego", "Ofensivo"], ["Nivel", "Profesional"], ["Género", "Hombre"], ["Jugador", "Paquito Navarro"], ["Tecnologías", "Total Channel, Tricore, Air React Channel, Ease Vibe, Custom Weight, Smart Holes, Hesacore, Vibradrive, Carbon Tube"]]),
    summary: "La paleta de Paquito Navarro: más rápida, potente y ágil para jugar al ataque.",
    description:
      "La Hack 04 es la evolución de una de las sagas más potentes de Bullpadel, pensada para jugadores que les gusta acelerar el juego y definir arriba.\n\nForma diamante, balance alto y caras de TriCarbon 18K, una fibra exclusiva de la marca que da una salida de bola potente. El canal perimetral Total Channel mejora la aerodinámica y la rigidez del marco, y la superficie rugosa 3D ayuda a imprimir efecto.\n\nIncluye Custom Weight para ajustar peso y balance, y amortiguadores Ease Vibe para cuidar el brazo. Para jugadores avanzados y profesionales de perfil ofensivo.",
  },
  {
    match: /hack hybrid 2026/i,
    shape: "Híbrida", balance: "Medio (≈ 25 cm)", core: "MultiEVA", material: "Aluminized Carbon 18K", levels: ["Intermedio", "Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "529 cm²"], ["Rugoso", "3D Grain"], ["Tacto", "Intermedio / blando"], ["Tipo de juego", "Defensivo / contraataque"], ["Nivel", "Profesional"], ["Género", "Hombre"], ["Tecnologías", "Hack Core, Tricore, Total Channel, Air React Channel, Smart Holes, Ease Vibe, Custom Weight, Hesacore, Vibradrive, Carbon Tube"]]),
    summary: "La Hack en formato híbrido: control y contraataque con la tecnología de la Hack 04.",
    description:
      "La Hack 04 Hybrid lleva la estructura de la Hack 04 a una forma híbrida, con un balance más bajo y un punto dulce más amplio.\n\nEs una paleta pensada para jugadores que construyen desde atrás y salen al contraataque: mucha maniobrabilidad, control y un tacto intermedio-blando gracias al carbono aluminizado 18K y al núcleo MultiEVA.\n\nMantiene el Total Channel, el triple puente Tricore y el sistema de pesos para ajustar el balance hasta ±1 cm.",
  },
  {
    match: /vertex 05 geo 2026/i,
    shape: "Geométrica", balance: "Alto (≈ 26 cm)", core: "MultiEVA", material: "X-Tend Carbon 3K", levels: ["Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "541 cm²"], ["Rugoso", "Top Spin"], ["Tacto", "Intermedio"], ["Tipo de juego", "Ofensivo / polivalente"], ["Nivel", "Profesional"], ["Género", "Hombre"], ["Jugador", "Pablo Cardona"], ["Tecnologías", "Vertex Core, Curv:aktiv, Air Power, Geometric Shape, Ease Vibe, Custom Weight, Hesacore, Vibradrive, Carbon Tube"]]),
    summary: "La Vertex más ofensiva, de Pablo Cardona: cabeza geométrica con más superficie y pegada.",
    description:
      "La Vertex 05 Geo es la versión más agresiva de la saga Vertex. Su marco geométrico agranda la superficie de golpeo y suma peso arriba para pegar más fuerte.\n\nConserva la polivalencia de la Vertex, pero con un perfil claramente ofensivo: caras de X-Tend Carbon 3K, núcleo MultiEVA y rugoso Top Spin para el efecto.\n\nDesarrollada junto a Pablo Cardona para jugadores avanzados que buscan potencia y estabilidad.",
  },
  {
    match: /vertex 05 2026/i,
    shape: "Diamante", balance: "Medio-alto (≈ 25,4 cm)", core: "MultiEVA", material: "X-Tend Carbon 12K", levels: ["Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "530 cm²"], ["Rugoso", "Top Spin"], ["Tipo de juego", "Polivalente"], ["Nivel", "Profesional"], ["Género", "Hombre"], ["Jugador", "Juan Tello"], ["Tecnologías", "Vertex Core, Curv:aktiv, Air Power, Ease Vibe, Custom Weight, Hesacore, Vibradrive, Carbon Tube"]]),
    summary: "La paleta de Juan Tello: la Vertex más completa, para atacar, defender y hacer transiciones.",
    description:
      "La Vertex 05 es la nueva versión de la paleta más vendida de Bullpadel: más completa, reactiva y estable que nunca.\n\nForma diamante con balance medio-alto, caras de X-Tend Carbon 12K y núcleo MultiEVA. Las mejoras en Curv:aktiv y Air Power optimizan la transmisión de energía y la aerodinámica.\n\nUna paleta total para jugadores avanzados que quieren rendir en defensa, en ataque y en las transiciones.",
  },
  {
    match: /vertex woman 2026|vertex 05 w 2026/i,
    shape: "Diamante", balance: "Medio (≈ 25,4 cm)", core: "MultiEVA", material: "Fibrix", levels: ["Intermedio", "Avanzado"],
    specs: s([["Peso", "350–360 g"], ["Perfil", "38 mm"], ["Superficie", "530 cm²"], ["Rugoso", "Top Spin"], ["Tacto", "Intermedio"], ["Tipo de juego", "Polivalente"], ["Nivel", "Profesional / avanzado"], ["Género", "Mujer"], ["Tecnologías", "Curv:aktiv, Air Power, Custom Weight, Carbon Tube"]]),
    summary: "La Vertex femenina: más liviana y manejable, sin perder potencia ni control.",
    description:
      "La Vertex 05 Woman es la versión más ligera de la saga Vertex, pensada para ganar agilidad en la cancha.\n\nCon caras de Fibrix, núcleo MultiEVA y un balance medio, se siente fluida en la mano: firme en defensa, rápida en ataque y consistente en las transiciones.\n\nIdeal para jugadoras de nivel intermedio-avanzado que buscan libertad de movimiento y solidez en los puntos importantes.",
  },
  {
    match: /vertex advanced? 2026/i,
    shape: "Diamante", balance: "Medio", core: "Evalastic", material: "Glaphite", levels: ["Intermedio"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Rugoso", "Top Spin"], ["Tacto", "Intermedio"], ["Tipo de juego", "Polivalente"], ["Nivel", "Medio"], ["Género", "Hombre"], ["Tecnologías", "Air React Channel, Carbon Tube, Top Spin"]]),
    summary: "Diamante accesible con ADN Vertex: potencia y control para jugadores en progreso.",
    description:
      "La Vertex Advance trae el concepto Vertex a un nivel más accesible. Forma diamante para pegar fuerte sin renunciar al control.\n\nSus caras de Glaphite (fibra de vidrio y carbono) y el núcleo Evalastic dan un tacto cómodo que absorbe bien los impactos, y el marco con Air React Channel la hace más rápida de mover.\n\nPara jugadores de nivel intermedio que quieren dar el salto a una paleta más ofensiva.",
  },
  {
    match: /neuron edge 02 2026|neuron 02 edge 2026/i,
    shape: "Geométrica", balance: "Alto (≈ 26 cm)", core: "MultiEVA", material: "X-Tend Carbon 3K", levels: ["Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "535 cm²"], ["Rugoso", "3D Grain"], ["Tacto", "Seco y sólido"], ["Tipo de juego", "Ofensivo"], ["Nivel", "Profesional"], ["Género", "Hombre"], ["Jugador", "Fede Chingotto"], ["Tecnologías", "PrismLock, Neuron Core, Air Power, Geometric Shape, Ease Vibe, Custom Weight, Smart Holes, Hesacore, Vibradrive, Carbon Tube"]]),
    summary: "La Neuron de Fede Chingotto con cabeza geométrica: precisión con más potencia.",
    description:
      "La Neuron 02 Edge combina la precisión de la saga Neuron con un marco geométrico que suma potencia y velocidad.\n\nLa estructura PrismLock reduce las torsiones en el impacto y mantiene la paleta estable; las caras de X-Tend Carbon 3K y el núcleo MultiEVA dan un tacto seco y sólido.\n\nInspirada en el juego de Fede Chingotto, para jugadores avanzados que buscan precisión ofensiva.",
  },
  {
    match: /neuron 02 2026/i,
    shape: "Híbrida", balance: "Medio (≈ 25,5 cm)", core: "MultiEVA", material: "X-Tend Carbon 3K", levels: ["Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "525 cm²"], ["Rugoso", "3D Grain"], ["Tacto", "Firme y seco"], ["Tipo de juego", "Defensivo / control"], ["Nivel", "Profesional"], ["Género", "Hombre"], ["Jugador", "Fede Chingotto"], ["Tecnologías", "PrismLock, Neuron Core, Air Power, Ease Vibe, Custom Weight, Smart Holes, Hesacore, Vibradrive, Carbon Tube"]]),
    summary: "La paleta de control de Fede Chingotto: precisión, estabilidad y manejo.",
    description:
      "La Neuron 02 está pensada para jugadores que priorizan el control y la precisión por sobre la potencia.\n\nSu forma híbrida, el marco PrismLock y el corazón Neuron Core reparten las fuerzas del impacto y evitan torsiones, para una paleta muy estable. Caras de X-Tend Carbon 3K y núcleo MultiEVA con un tacto firme.\n\nIncluye Custom Weight y amortiguación Ease Vibe. Para jugadores avanzados que construyen el punto.",
  },
  {
    match: /xplo comfort 2026|xplo cmf 2026/i,
    shape: "Geométrica", balance: "Alto (≈ 26,5 cm)", core: "MultiEVA", material: "Fibrix", levels: ["Intermedio", "Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "535 cm²"], ["Rugoso", "3D Grain"], ["Tacto", "Intermedio"], ["Tipo de juego", "Ofensivo"], ["Nivel", "Profesional / avanzado"], ["Género", "Hombre"], ["Tecnologías", "Geo Core, Air Power, Wave System, Hexature, Smart Holes, Ease Vibe, Custom Weight, Vibradrive, Carbon Tube"]]),
    summary: "La potencia de la Xplo con un tacto más cómodo y fácil de manejar.",
    description:
      "La Xplo Comfort ofrece la misma potencia explosiva de la Xplo con un tacto más blando, para dominar la cancha sin necesitar tanta fuerza física.\n\nMarco geométrico, balance alto y estructura hexagonal para estabilidad; las caras de Fibrix (vidrio y carbono) y el núcleo MultiEVA suavizan el golpe.\n\nPara jugadores ofensivos de nivel intermedio-avanzado que buscan pegada con comodidad.",
  },
  {
    match: /xplo 2026/i,
    shape: "Geométrica", balance: "Alto (≈ 26,5 cm)", core: "MultiEVA", material: "X-Tend Carbon 12K", levels: ["Avanzado"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Superficie", "535 cm²"], ["Rugoso", "3D Grain"], ["Tacto", "Intermedio / duro"], ["Tipo de juego", "Ofensivo"], ["Nivel", "Profesional"], ["Género", "Hombre"], ["Jugador", "Martín Di Nenno"], ["Tecnologías", "Geometric Core, Air Power, Wave System, Hexature, Smart Holes, Ease Vibe, Custom Weight, Hesacore, Vibradrive, Carbon Tube"]]),
    summary: "La paleta de Martín Di Nenno: la más potente que hizo Bullpadel.",
    description:
      "La Xplo es la apuesta de Bullpadel por la potencia máxima, desarrollada a partir del juego de Martín Di Nenno.\n\nMarco geométrico, balance alto y caras de X-Tend Carbon 12K para una pegada explosiva; el Wave System y el Air Power aceleran el swing y transmiten más energía a la pelota.\n\nSe puede ajustar con Custom Weight. Para jugadores avanzados de perfil netamente ofensivo.",
  },
  {
    match: /pearl 2026/i,
    shape: "Diamante", balance: "Alto (≈ 26 cm)", core: "MultiEVA", material: "Fibrix", levels: ["Avanzado"],
    specs: s([["Peso", "355–365 g"], ["Perfil", "38 mm"], ["Superficie", "531 cm²"], ["Rugoso", "3D Grain"], ["Tipo de juego", "Ofensivo"], ["Nivel", "Avanzado / profesional"], ["Género", "Mujer"], ["Jugadora", "Bea González"], ["Tecnologías", "Trinamic, Air React Channel, Custom Weight, Vibradrive, Carbon Tube"]]),
    summary: "La paleta de Bea González: “Easy Power”, potencia que sale natural.",
    description:
      "La Pearl es la paleta ofensiva de Bea González, pensada para jugadoras que combinan potencia, agilidad y estilo.\n\nForma diamante y balance alto, con caras de Fibrix y núcleo MultiEVA para un tacto cómodo. El corazón triangular Trinamic y el canal aerodinámico ayudan a acelerar rápido sin perder control.\n\nPara jugadoras avanzadas que quieren atacar con facilidad.",
  },
  {
    match: /flow legend 2026/i,
    shape: "Diamante", balance: "Alto (≈ 26 cm)", core: "MultiEVA", material: "Fibrix", levels: ["Avanzado"],
    specs: s([["Peso", "350–360 g"], ["Perfil", "38 mm"], ["Superficie", "523 cm²"], ["Rugoso", "3D Grain"], ["Tacto", "Intermedio"], ["Tipo de juego", "Ofensivo"], ["Nivel", "Profesional / avanzado"], ["Género", "Mujer"], ["Jugadora", "Homenaje a Alejandra Salazar"], ["Tecnologías", "Flow Force, Vibradrive, Carbon Tube"]]),
    summary: "Homenaje a Alejandra Salazar: diamante liviana con control y un plus de potencia.",
    description:
      "La Flow Legend rinde homenaje a la carrera de Alejandra Salazar, cuatro veces número 1 del mundo.\n\nForma diamante y peso liviano, con caras de Fibrix y núcleo MultiEVA de tacto intermedio. La tecnología Flow Force refuerza el corazón y el marco para transmitir mejor la energía.\n\nPara jugadoras avanzadas que buscan equilibrio entre ligereza, control y potencia.",
  },
  {
    match: /elite woman 2026|elite w 2026/i,
    shape: "Híbrida", balance: "Medio (≈ 25,8 cm)", core: "MultiEVA", material: "Fibrix", levels: ["Avanzado"],
    specs: s([["Peso", "350–360 g"], ["Perfil", "38 mm"], ["Superficie", "524 cm²"], ["Rugoso", "3D Grain"], ["Tacto", "Intermedio"], ["Tipo de juego", "Polivalente"], ["Nivel", "Profesional / avanzado"], ["Género", "Mujer"], ["Jugadora", "Gemma Triay"], ["Tecnologías", "Elite Core, Air React Channel, Vibradrive, Carbon Tube"]]),
    summary: "La paleta de Gemma Triay: elegancia, control y potencia en un formato liviano.",
    description:
      "La Elite W es la paleta de Gemma Triay, pensada para jugadoras que buscan rendimiento y estilo.\n\nForma híbrida y peso liviano para un juego versátil, con buena maniobrabilidad desde el fondo y en la red. Caras de Fibrix, núcleo MultiEVA y el corazón reforzado Elite Core.\n\nPara jugadoras avanzadas de juego polivalente.",
  },
  {
    match: /wonder 2026/i,
    shape: "Híbrida", balance: "Medio (≈ 25,7 cm)", core: "MultiEVA", material: "Fibrix", levels: ["Avanzado"],
    specs: s([["Peso", "350–360 g"], ["Perfil", "38 mm"], ["Superficie", "517 cm²"], ["Rugoso", "3D Grain"], ["Tipo de juego", "Polivalente"], ["Nivel", "Avanzado / profesional"], ["Género", "Mujer"], ["Jugadora", "Claudia Fernández"], ["Tecnologías", "ExoFrame, Air React Channel, Custom Weight, Vibradrive, Carbon Tube"]]),
    summary: "La paleta de Claudia Fernández: liviana, ágil y sorprendentemente firme.",
    description:
      "La Wonder es la paleta de Claudia Fernández, “La Niña Maravilla”, un modelo nuevo desarrollado con el Bullpadel-Lab.\n\nEl ExoFrame recorre todo el marco lateral y le da solidez sin sumar peso. Caras de Fibrix con tacto cómodo, núcleo MultiEVA y forma híbrida para un juego polivalente.\n\nPara jugadoras avanzadas que buscan velocidad de reacción y control.",
  },
  {
    match: /ionic power 2026/i,
    shape: "Diamante", balance: "Alto", core: "MultiEVA", material: "Glaphite", levels: ["Intermedio"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Rugoso", "3D Grain"], ["Tacto", "Intermedio"], ["Tipo de juego", "Ofensivo"], ["Nivel", "Medio"], ["Género", "Hombre"], ["Tecnologías", "XForce, Carbon Tube"]]),
    summary: "Diamante de balance alto para jugadores intermedios que quieren más potencia.",
    description:
      "La Ionic Power es una paleta muy manejable y efectiva, pensada para sumar potencia al juego.\n\nSu forma diamante y el balance alto concentran la inercia en la cabeza para pegar fuerte; las caras de Glaphite (vidrio y carbono) y el núcleo MultiEVA dan un tacto intermedio y cómodo.\n\nPara jugadores de nivel intermedio de juego ofensivo.",
  },
  {
    match: /ionic control 2026/i,
    shape: "Redonda", balance: "Bajo", core: "MultiEVA", material: "Glaphite", levels: ["Intermedio"],
    specs: s([["Peso", "365–375 g"], ["Perfil", "38 mm"], ["Rugoso", "3D Grain"], ["Tacto", "Intermedio"], ["Tipo de juego", "Defensivo / control"], ["Nivel", "Medio"], ["Género", "Hombre"], ["Tecnologías", "XForce, Carbon Tube"]]),
    summary: "Forma redonda y punto dulce amplio: máximo control sin perder potencia para definir.",
    description:
      "La Ionic Control es la opción de control de la línea Ionic. Forma redonda, balance bajo y un punto dulce amplio que perdona los golpes descentrados.\n\nCaras de Glaphite y núcleo MultiEVA para una experiencia cómoda y estable, con suficiente potencia para cerrar los puntos.\n\nPara jugadores de nivel intermedio que quieren perfeccionar su técnica.",
  },
];

export function bullpadel2026Sheet(name: string) {
  return BULLPADEL_2026.find((sheet) => sheet.match.test(name)) ?? null;
}
