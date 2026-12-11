import { useState } from "react";
import { useAccount } from "@/context/AccountContext";
import { whatsappLink } from "@/data/products";

const input =
  "w-full border border-ivory/15 bg-transparent px-3 py-2.5 text-sm text-ivory outline-none placeholder:text-ivory/30 focus:border-gold";

/**
 * Ingreso y alta de cuenta. Se usa en /cuenta y dentro del carrito al finalizar.
 */
export default function AuthForm({
  initialMode = "login",
  compact = false,
  onDone,
}: {
  initialMode?: "login" | "register";
  compact?: boolean;
  onDone?: () => void;
}) {
  const { login, register } = useAccount();
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") await login(email.trim(), password);
      else await register({ firstName, lastName, email: email.trim(), phone, password, marketingOptIn: optIn, website });
      setPassword("");
      onDone?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={compact ? "space-y-3" : "space-y-4"} noValidate>
      <div className="grid grid-cols-2 border border-ivory/15">
        {(
          [
            ["login", "Ingresar"],
            ["register", "Crear cuenta"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setMode(value);
              setError("");
            }}
            className={`px-3 py-2.5 text-[11px] uppercase tracking-[0.12em] transition-colors ${
              mode === value ? "bg-gold/10 text-gold" : "text-ivory/55 hover:text-ivory"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "register" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <input className={input} value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Nombre" aria-label="Nombre" autoComplete="given-name" />
            <input className={input} value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Apellido" aria-label="Apellido" autoComplete="family-name" />
          </div>
          <input className={input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Teléfono / WhatsApp (con código de área)" aria-label="Teléfono" inputMode="tel" autoComplete="tel" />
        </>
      ) : null}

      <input className={input} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" type="email" autoComplete="email" />
      <input
        className={input}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={mode === "register" ? "Contraseña (mínimo 8 caracteres)" : "Contraseña"}
        aria-label="Contraseña"
        type="password"
        autoComplete={mode === "register" ? "new-password" : "current-password"}
      />

      {mode === "register" ? (
        <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ivory/65">
          <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-gold" />
          <span>Quiero recibir promociones y novedades de Padel Store MDQ por email o WhatsApp. Lo podés cambiar cuando quieras desde tu cuenta.</span>
        </label>
      ) : null}

      {/* Campo trampa para bots: las personas no lo ven. */}
      <input tabIndex={-1} aria-hidden="true" autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />

      {error ? <p className="text-xs text-gold-light">{error}</p> : null}

      <button type="submit" disabled={busy} className="gold-button flex w-full items-center justify-center px-6 py-3 text-xs disabled:opacity-60">
        {busy ? "Un momento…" : mode === "login" ? "Ingresar" : "Crear mi cuenta"}
      </button>

      {mode === "login" ? (
        <p className="text-center text-[11px] text-ivory/45">
          ¿Te olvidaste la contraseña?{" "}
          <a
            href={whatsappLink("¡Hola! Me olvidé la contraseña de mi cuenta en la tienda web.")}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gold/80 underline-offset-2 hover:text-gold hover:underline"
          >
            Escribinos por WhatsApp
          </a>
        </p>
      ) : null}
    </form>
  );
}
