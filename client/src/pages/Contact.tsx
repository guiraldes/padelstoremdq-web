import { useState, type FormEvent } from "react";
import {
  ChevronDown,
  Clock,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from "lucide-react";
import {
  ADDRESS,
  EMAIL,
  INSTAGRAM,
  MAPS_URL,
  WHATSAPP_DISPLAY,
  whatsappLink,
} from "@/data/products";
import Reveal from "@/components/Reveal";

const faqs = [
  {
    id: "envios",
    title: "Envíos y retiro",
    content:
      "Despachamos a todo el país desde Mar del Plata en 24/48 h hábiles. El costo se calcula con tu código postal por WhatsApp. También podés retirar sin cargo en Neuquén 491, coordinando el horario con nosotros.",
  },
  {
    id: "cambios",
    title: "Cambios y garantía",
    content:
      "Todos los productos son originales y cuentan con garantía de marca. Si el talle o el modelo no te queda, escribinos dentro de los 30 días con el producto sin uso y coordinamos el cambio.",
  },
  {
    id: "comprar",
    title: "Cómo comprar",
    content:
      "Armá tu pedido en el carrito y finalizá por WhatsApp. Te confirmamos stock, el precio con 20% OFF por transferencia o las 6 cuotas sin interés, y coordinamos el envío o el retiro.",
  },
];

export default function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");

  const body = `Nombre: ${name}\nEmail: ${email}\nTeléfono: ${phone}\n\n${message}`;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !message.trim() || !email.trim()) {
      setStatus("Completá nombre, email y mensaje para enviar la consulta.");
      return;
    }
    setStatus("");
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(
      `Consulta desde la web — ${name}`,
    )}&body=${encodeURIComponent(body)}`;
    setStatus("Se abrió tu cliente de email con la consulta lista para enviar.");
  };

  return (
    <div>
      <section className="relative overflow-hidden border-b border-ivory/10">
        <div className="court-grid pointer-events-none absolute inset-0 opacity-25" />
        <div className="container relative py-14 md:py-20">
          <div className="flex items-center gap-3">
            <span className="h-px w-12 bg-gold" />
            <span className="eyebrow text-gold">Contacto</span>
          </div>
          <h1 className="display mt-5 max-w-3xl text-[clamp(3rem,7vw,6rem)] text-ivory">
            Hablemos de <span className="gold-text">tu juego.</span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-ivory/55 md:text-base">
            ¿Dudas con una paleta, un talle o un envío? Escribinos y te responde alguien que
            juega, no un bot.
          </p>
        </div>
      </section>

      <section className="container grid gap-12 py-12 md:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <Reveal>
          <div>
            <p className="eyebrow text-gold">Directo</p>
            <div className="mt-5 space-y-3">
              <a
                href={whatsappLink("¡Hola! Quiero hacer una consulta.")}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 border border-ivory/12 p-4 transition-colors hover:border-gold"
              >
                <MessageCircle className="h-5 w-5 text-gold" />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ivory/40">
                    WhatsApp
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-ivory">{WHATSAPP_DISPLAY}</p>
                </div>
              </a>
              <a
                href={`mailto:${EMAIL}`}
                className="group flex items-center gap-4 border border-ivory/12 p-4 transition-colors hover:border-gold"
              >
                <Mail className="h-5 w-5 text-gold" />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ivory/40">
                    Email
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-ivory">{EMAIL}</p>
                </div>
              </a>
              <a
                href={MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 border border-ivory/12 p-4 transition-colors hover:border-gold"
              >
                <MapPin className="h-5 w-5 text-gold" />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ivory/40">
                    Local
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-ivory">{ADDRESS}</p>
                </div>
              </a>
              <a
                href={INSTAGRAM}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 border border-ivory/12 p-4 transition-colors hover:border-gold"
              >
                <Instagram className="h-5 w-5 text-gold" />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ivory/40">
                    Instagram
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-ivory">@PadelStoreMDQ</p>
                </div>
              </a>
            </div>

            <div className="mt-4 flex items-start gap-3 border border-ivory/10 bg-ink-2/50 p-4">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <p className="text-xs leading-relaxed text-ivory/50">
                Atendemos consultas por WhatsApp de lunes a sábado. Los horarios de visita al
                local los coordinamos según disponibilidad.
              </p>
            </div>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <form onSubmit={onSubmit} className="border border-ivory/12 bg-ink-2/50 p-6 md:p-8">
            <p className="eyebrow text-gold">Escribinos</p>
            <h2 className="display mt-2 text-3xl text-ivory">Contanos qué necesitás</h2>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/45">
                  Nombre *
                </span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  className="mt-1.5 w-full border border-ivory/15 bg-transparent px-3 py-3 text-sm text-ivory outline-none placeholder:text-ivory/25 focus:border-gold"
                  placeholder="Tu nombre"
                />
              </label>
              <label className="block">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/45">
                  Teléfono
                </span>
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="tel"
                  className="mt-1.5 w-full border border-ivory/15 bg-transparent px-3 py-3 text-sm text-ivory outline-none placeholder:text-ivory/25 focus:border-gold"
                  placeholder="+54 9 223 …"
                />
              </label>
            </div>

            <label className="mt-4 block">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/45">
                Email *
              </span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="mt-1.5 w-full border border-ivory/15 bg-transparent px-3 py-3 text-sm text-ivory outline-none placeholder:text-ivory/25 focus:border-gold"
                placeholder="vos@email.com"
              />
            </label>

            <label className="mt-4 block">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ivory/45">
                Mensaje *
              </span>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                required
                rows={5}
                className="mt-1.5 w-full resize-none border border-ivory/15 bg-transparent px-3 py-3 text-sm text-ivory outline-none placeholder:text-ivory/25 focus:border-gold"
                placeholder="Ej: busco una paleta para nivel intermedio, con presupuesto de…"
              />
            </label>

            {status ? (
              <p className="mt-3 text-xs text-gold-light" role="status">
                {status}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                type="submit"
                className="gold-button inline-flex flex-1 items-center justify-center gap-2 px-6 py-3.5 text-[10px]"
              >
                <Send className="h-3.5 w-3.5" /> Enviar consulta
              </button>
              <a
                href={whatsappLink(
                  `¡Hola! Soy ${name || "un jugador"}. ${message || "Quiero asesoramiento."}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="ghost-button inline-flex flex-1 items-center justify-center gap-2 px-6 py-3.5 text-[10px]"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Por WhatsApp
              </a>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-ivory/35">
              El botón de email abre tu cliente de correo con el mensaje armado. Si preferís una
              respuesta inmediata, usá WhatsApp.
            </p>
          </form>
        </Reveal>
      </section>

      <section className="border-y border-ivory/10">
        <div className="grid lg:grid-cols-2">
          <div className="min-h-[360px] w-full">
            <iframe
              title="Mapa de Padel Store MDQ en Neuquén 491, Mar del Plata"
              src="https://www.google.com/maps?q=Neuquen%20491,%20Mar%20del%20Plata,%20Argentina&z=16&output=embed"
              className="h-full min-h-[360px] w-full grayscale-[35%] contrast-[1.05]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <div className="flex flex-col justify-center bg-ink-2/50 px-6 py-12 md:px-12">
            <p className="eyebrow text-gold">Dónde estamos</p>
            <h2 className="display mt-3 text-[clamp(2rem,4vw,3.4rem)] text-ivory">
              Neuquén 491
            </h2>
            <p className="mt-2 text-sm text-ivory/55">{ADDRESS}</p>
            <p className="mt-4 max-w-md text-xs leading-relaxed text-ivory/40">
              A pocas cuadras del centro. Si venís en auto, hay estacionamiento en las
              inmediaciones. Coordiná el horario por WhatsApp antes de pasar.
            </p>
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex w-fit items-center gap-2 border-b border-gold pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-gold"
            >
              Abrir en Google Maps
            </a>
          </div>
        </div>
      </section>

      <section className="container py-16 md:py-20">
        <p className="eyebrow text-gold">Antes de escribir</p>
        <h2 className="display mt-3 text-[clamp(2rem,4.5vw,3.6rem)] text-ivory">
          Preguntas frecuentes
        </h2>
        <div className="mt-8 max-w-3xl divide-y divide-ivory/10 border-y border-ivory/10">
          {faqs.map((faq) => (
            <details key={faq.id} id={faq.id} className="group scroll-mt-28 py-5">
              <summary className="flex list-none items-center justify-between gap-4 text-sm font-semibold text-ivory md:text-base">
                {faq.title}
                <ChevronDown className="h-4 w-4 shrink-0 text-gold transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-xs leading-relaxed text-ivory/50 md:text-sm">
                {faq.content}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
