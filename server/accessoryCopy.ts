import { splitColor } from "../shared/colors";

/** Textos propios para accesorios según su tipo (subcategoría). */
const TYPES: Record<string, { label: string; text: string }> = {
  "acc:grips": { label: "Overgrip / grip", text: "Mejora el agarre de la paleta y absorbe la transpiración para que no se te resbale en los puntos largos. Cambiarlo seguido mantiene el tacto y cuida la muñeca." },
  "acc:tambores": { label: "Tambor de overgrips", text: "Formato ahorro para tener siempre overgrips a mano: ideal para jugadores que cambian el grip seguido o para clubes y academias." },
  "acc:protectores": { label: "Protector de paleta", text: "Cubre el marco de la paleta y la protege de golpes contra el piso y las paredes, alargando su vida útil sin cambiar el tacto." },
  "acc:cordones": { label: "Cordón de paleta", text: "Repuesto de cordón para la muñeca: da seguridad en cada golpe y evita que la paleta se escape." },
  "acc:pesos": { label: "Peso / antivibrador", text: "Permite ajustar el peso y el balance de la paleta, o reducir las vibraciones que llegan al brazo." },
  "acc:spin": { label: "Accesorio spin", text: "Suma rugosidad a la cara de la paleta para generar más efecto en bandejas, víboras y cortados." },
  "acc:antisudor": { label: "Antisudor", text: "Mantiene las manos secas para un agarre firme durante todo el partido, aun en días de calor." },
  "acc:gorras": { label: "Gorra / visera", text: "Protege del sol y de la transpiración para jugar con la vista despejada." },
  "acc:vinchas": { label: "Vincha", text: "Sujeta el pelo y absorbe el sudor de la frente para jugar cómodo y concentrado." },
  "acc:toallas": { label: "Toalla", text: "Suave y absorbente, ideal para secarte entre punto y punto o para llevar en el bolso." },
  "acc:munequeras": { label: "Muñequeras", text: "De algodón absorbente: frenan el sudor antes de que llegue a la mano y al grip." },
  "acc:mangas": { label: "Manga de compresión", text: "Da sujeción y abriga el brazo, ayudando a la circulación y a la recuperación muscular." },
  "acc:ballclip": { label: "Ball clip", text: "Sujeta una pelota a la cintura o al short para tenerla siempre a mano al sacar." },
  "acc:zapatillas": { label: "Accesorio de zapatillas", text: "Para cuidar y mejorar tus zapatillas de pádel: comodidad, ajuste y más vida útil." },
  "acc:redes": { label: "Red / cubre red", text: "Equipamiento para la cancha: red reglamentaria o protección para el cable y los postes." },
  "acc:grabacion": { label: "Soporte de grabación", text: "Para filmar tus partidos y entrenamientos desde el vidrio o la reja y analizar tu juego." },
  "acc:entrenamiento": { label: "Material de entrenamiento", text: "Conos, escaleras y pelotas de reacción para trabajar velocidad, coordinación y reflejos." },
  "acc:canchas": { label: "Protección para canchas", text: "Protecciones para postes y estructuras de la cancha, más seguridad para los jugadores." },
  "acc:coderas": { label: "Muñequera / codera", text: "Da sujeción y estabilidad a la articulación, ayuda a prevenir molestias y a jugar con más confianza." },
  "acc:rodilleras": { label: "Rodillera / tobillera", text: "Sujeción y estabilidad para rodillas y tobillos en los cambios de dirección." },
  "acc:anteojos": { label: "Anteojos deportivos", text: "Protegen los ojos de impactos y del sol, con un calce firme para jugar sin distracciones." },
  "acc:estiramiento": { label: "Material de estiramiento", text: "Para entrar en calor, estirar y recuperar después de jugar: bandas, rodillos y más." },
  "acc:tapes": { label: "Tape / frío", text: "Para el cuidado diario del deportista: vendajes, sprays y frío para aliviar golpes y sobrecargas." },
  "acc:llaveros": { label: "Llavero", text: "Un detalle con estilo pádel para llevar en las llaves o colgar del bolso. Ideal para regalar." },
  "acc:joyas": { label: "Accesorio de joyería", text: "Diseños inspirados en el pádel para llevar tu deporte a todos lados. Un regalo ideal." },
  "acc:botellas": { label: "Botella / taza", text: "Para mantenerte hidratado en la cancha y llevar tu pasión por el pádel al día a día." },
};

export function describeAccessory(name: string, brand: string, tags: string[]) {
  const type = tags.map((tag) => TYPES[tag]).find(Boolean);
  const { color } = splitColor(name);
  const summary = `${type?.label ?? "Accesorio de pádel"} ${brand}${color ? ` en ${color.toLowerCase()}` : ""}.`;
  const description = [
    `${name}: ${type ? type.label.toLowerCase() : "accesorio"} de ${brand} para tu juego.`,
    type?.text ?? "",
    "¿Dudas? Escribinos por WhatsApp y te asesoramos.",
  ]
    .filter(Boolean)
    .join("\n\n");
  const specs = [
    type ? { label: "Tipo", value: type.label } : null,
    color ? { label: "Color", value: color } : null,
    { label: "Marca", value: brand },
  ].filter(Boolean) as { label: string; value: string }[];
  return { summary, description, specs };
}
