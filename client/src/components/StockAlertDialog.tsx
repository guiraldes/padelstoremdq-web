import { BellRing, CheckCircle2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";

type Props = {
  open: boolean;
  onClose: () => void;
  slug: string;
  productName: string;
  variant?: string;
};

const SAVED_KEY = "psmdq-stock-alert-contact";

/**
 * Formulario "Avisame cuando ingrese": guarda los datos del cliente para que
 * la tienda le avise cuando el producto vuelva a tener stock.
 */
export default function StockAlertDialog({ open, onClose, slug, productName, variant }: Props) {
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", website: "" });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setState("idle");
    setError("");
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null");
      if (saved) setForm((current) => ({ ...current, ...saved, website: "" }));
    } catch {
      /* sin datos guardados */
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", esc);
    };
  }, [open, onClose]);

  if (!open) return null;

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setState("sending");
    try {
      const response = await fetch("/api/public/stock-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, slug, variant }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error ?? "No se pudo registrar el aviso");
      try {
        const { website: _ignored, ...contact } = form;
        localStorage.setItem(SAVED_KEY, JSON.stringify(contact));
      } catch {
        /* navegador sin almacenamiento */
      }
      setState("done");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  };

  const field =
    "w-full border border-ivory/20 bg-ink-2 px-4 py-3 text-sm text-ivory placeholder:text-ivory/35 outline-none transition-colors focus:border-gold";

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-alert-title"
        className="relative w-full max-w-md border border-ivory/15 bg-ink p-6 shadow-[0_30px_80px_rgba(0,0,0,0.6)] sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 text-ivory/50 transition-colors hover:text-gold"
        >
          <X className="h-5 w-5" />
        </button>

        {state === "done" ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-gold" strokeWidth={1.4} />
            <h2 className="mt-4 font-display text-2xl uppercase tracking-wide text-ivory">¡Listo, {form.firstName}!</h2>
            <p className="mt-3 text-sm leading-relaxed text-ivory/70">
              Te vamos a avisar por WhatsApp o email apenas ingrese <span className="text-ivory">{productName}</span>
              {variant ? ` (${variant})` : ""}.
            </p>
            <button type="button" onClick={onClose} className="gold-button mt-6 px-8 py-3 text-xs">
              Seguir mirando
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="eyebrow flex items-center gap-2 text-gold">
              <BellRing className="h-3.5 w-3.5" /> Aviso de stock
            </p>
            <h2 id="stock-alert-title" className="mt-3 pr-6 font-display text-2xl uppercase leading-tight tracking-wide text-ivory">
              Avisame cuando ingrese
            </h2>
            <p className="mt-2 text-sm text-ivory/65">
              {productName}
              {variant ? <span className="text-gold"> · {variant}</span> : null}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <input className={field} placeholder="Nombre" autoComplete="given-name" required value={form.firstName} onChange={update("firstName")} />
              <input className={field} placeholder="Apellido" autoComplete="family-name" required value={form.lastName} onChange={update("lastName")} />
            </div>
            <input className={`${field} mt-3`} type="email" placeholder="Email" autoComplete="email" inputMode="email" required value={form.email} onChange={update("email")} />
            <input className={`${field} mt-3`} type="tel" placeholder="Teléfono (ej. 223 555-1234)" autoComplete="tel" inputMode="tel" required value={form.phone} onChange={update("phone")} />
            <input
              className="hidden"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={form.website}
              onChange={update("website")}
              name="website"
            />

            {error ? <p className="mt-3 text-xs font-medium text-gold-light">{error}</p> : null}

            <button type="submit" disabled={state === "sending"} className="gold-button mt-5 flex w-full items-center justify-center gap-2 px-6 py-4 text-xs disabled:opacity-60">
              <BellRing className="h-4 w-4" />
              {state === "sending" ? "Registrando..." : "Avisarme cuando haya stock"}
            </button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-ivory/40">
              Usamos tus datos solo para avisarte de este producto. Sin spam.
            </p>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
