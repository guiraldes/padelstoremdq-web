import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X, Truck, Store, UserRound } from "lucide-react";
import {
  formatARS,
  installment,
  whatsappLink,
  WHATSAPP_NUMBER,
  isUsdDisplay,
  displayPrice,
} from "@/data/products";
import { useCart } from "@/context/CartContext";
import { accountApi, useAccount, type Customer } from "@/context/AccountContext";
import AuthForm, { type AuthFormHandle } from "@/components/AuthForm";

const field =
  "w-full border border-ivory/15 bg-transparent px-3 py-2.5 text-sm text-ivory outline-none placeholder:text-ivory/30 focus:border-gold";

export default function CartDrawer() {
  const { entries, isOpen, closeCart, setQty, remove, clear, listTotal, transferTotal, savings } =
    useCart();
  const { customer, logout } = useAccount();
  // Sin sesión: primero elige "con mi cuenta" o "como invitado".
  const [mode, setMode] = useState<"cuenta" | "invitado" | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [delivery, setDelivery] = useState<"envio" | "retiro">("envio");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ number: number | null; url: string; linked: boolean } | null>(null);
  const authRef = useRef<AuthFormHandle>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");

  // Al ingresar con la cuenta se completan los datos guardados.
  useEffect(() => {
    if (!customer) return;
    setAddress((v) => v || customer.address);
    setCity((v) => v || customer.city);
    setPostalCode((v) => v || customer.postalCode);
  }, [customer]);

  useEffect(() => {
    if (!isOpen) setDone(null);
  }, [isOpen]);

  const usingAccount = Boolean(customer) && mode !== "invitado";

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, closeCart]);

  const buildMessage = (orderNumber: number | null, buyerName: string, buyerPhone: string, withAccount = usingAccount) => {
    const lines = entries
      .map((entry) => {
        const variantParts = [
          entry.color ? `Color: ${entry.color}` : null,
          entry.size ? `Talle: ${entry.size}` : null,
        ].filter(Boolean);
        const variantText = variantParts.length ? ` | ${variantParts.join(" | ")}` : "";
        return `• ${entry.qty} x ${entry.product.name}${variantText} — ${formatARS(
          entry.product.price * entry.qty,
        )}`;
      })
      .join("\n");
    const place = [address.trim(), city.trim(), postalCode.trim() ? `CP ${postalCode.trim()}` : ""]
      .filter(Boolean)
      .join(", ");
    return [
      orderNumber
        ? `¡Hola Padel Store MDQ! Quiero cerrar el pedido N° ${orderNumber}:`
        : "¡Hola Padel Store MDQ! Quiero cerrar este pedido:",
      "",
      lines,
      "",
      ...(isUsdDisplay()
        ? [`Total de contado: ${formatARS(listTotal)}`]
        : [
            `Subtotal de lista: ${formatARS(listTotal)}`,
            `Total con 20% OFF por transferencia: ${formatARS(transferTotal)}`,
          ]),
      delivery === "envio"
        ? `Entrega: envío a domicilio${place ? ` (${place})` : " (a cotizar según código postal)"}`
        : "Entrega: retiro en Neuquén 491, Mar del Plata",
      "",
      `Nombre: ${buyerName}`,
      `Teléfono: ${buyerPhone}`,
      ...(withAccount ? ["Compra con cuenta registrada en la web."] : []),
    ].join("\n");
  };

  // Con cuenta pero sin sesión todavía: el botón de abajo crea la cuenta (o ingresa) y sigue con el pedido.
  const needsAuth = mode === "cuenta" && !customer;

  const finish = async () => {
    if (!entries.length || busy) return;
    if (!needsAuth) {
      await checkout();
      return;
    }
    setError("");
    setBusy(true);
    const created = await authRef.current?.submit();
    setBusy(false);
    // Si falta algún dato, el aviso aparece en el formulario y no se abre nada.
    if (created) await checkout(created);
  };

  const checkout = async (accountOverride?: Customer) => {
    if (!entries.length) return;
    const buyer = accountOverride ?? (usingAccount ? customer : null);
    const withAccount = Boolean(buyer);
    const buyerName = buyer ? `${buyer.firstName} ${buyer.lastName}` : name.trim();
    const buyerPhone = buyer ? buyer.phone : phone.trim();
    if (!withAccount) {
      if (!name.trim() || phone.replace(/\D/g, "").length < 6) {
        setError("Completá tu nombre y un teléfono para que podamos coordinar el pedido.");
        return;
      }
    }
    setError("");
    setBusy(true);
    // Se abre la pestaña ya, para que el navegador no la bloquee.
    const win = window.open("", "_blank");
    const [firstName, ...rest] = buyerName.split(" ");
    try {
      const order = await accountApi<{ number: number; linked: boolean }>("/public/orders", {
        method: "POST",
        body: JSON.stringify({
          guest: !withAccount,
          items: entries.map((e) => ({ slug: e.slug, qty: e.qty, size: e.size, color: e.color })),
          firstName: withAccount ? undefined : firstName,
          lastName: withAccount ? undefined : rest.join(" "),
          phone: withAccount ? undefined : buyerPhone,
          email: withAccount ? undefined : email.trim(),
          delivery,
          address,
          city,
          postalCode,
          currencyView: isUsdDisplay() ? "USD" : "ARS",
        }),
      });
      const url = whatsappLink(buildMessage(order.number, buyerName, buyerPhone, withAccount));
      if (win) win.location.href = url;
      clear();
      setDone({ number: order.number, url, linked: order.linked });
    } catch (err) {
      win?.close();
      setError(
        `${(err as Error).message} Si querés, podés mandarnos el pedido igual por WhatsApp desde el botón de abajo.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const sendWithoutSaving = () => {
    const buyerName = usingAccount && customer ? `${customer.firstName} ${customer.lastName}` : name.trim();
    const buyerPhone = usingAccount && customer ? customer.phone : phone.trim();
    window.open(whatsappLink(buildMessage(null, buyerName, buyerPhone)), "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className={`fixed inset-0 z-[95] flex justify-end transition-opacity duration-300 ${
        isOpen ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      aria-hidden={!isOpen}
    >
          <button
            type="button"
            aria-label="Cerrar carrito"
            onClick={closeCart}
            className="absolute inset-0 h-full w-full cursor-default bg-ink/80 backdrop-blur-sm"
            tabIndex={-1}
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Tu bolso de compras"
            className={`relative flex h-full w-full max-w-md flex-col border-l border-ivory/15 bg-ink-2 shadow-[-30px_0_80px_rgba(0,0,0,0.6)] transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${
              isOpen ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <header className="flex items-center justify-between border-b border-ivory/10 px-6 py-5">
              <div>
                <p className="eyebrow">Pedido</p>
                <h2 className="display mt-1 text-2xl text-ivory">Tu bolso</h2>
              </div>
              <button
                type="button"
                onClick={closeCart}
                aria-label="Cerrar carrito"
                className="flex h-10 w-10 items-center justify-center border border-ivory/15 text-ivory/70 transition-colors hover:border-gold hover:text-gold"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {done ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <CheckCircle2 className="h-12 w-12 text-gold" />
                <p className="display mt-6 text-3xl text-ivory">
                  {done.number ? `Pedido N° ${done.number}` : "Pedido armado"}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-ivory/55">
                  Lo guardamos. Mandanos el mensaje de WhatsApp para confirmar stock, pago y entrega.
                </p>
                <a href={done.url} target="_blank" rel="noopener noreferrer" className="gold-button mt-7 px-6 py-3 text-xs">
                  Abrir WhatsApp con el pedido
                </a>
                {done.linked ? (
                  <Link href="/cuenta" onClick={closeCart} className="mt-4 text-xs uppercase tracking-[0.14em] text-gold/80 hover:text-gold">
                    Seguir mi pedido en Mi cuenta
                  </Link>
                ) : (
                  <p className="mt-4 text-[11px] text-ivory/40">
                    ¿Querés seguir tus próximos pedidos? <Link href="/cuenta" onClick={closeCart} className="text-gold/80 hover:text-gold">Creá tu cuenta</Link>.
                  </p>
                )}
              </div>
            ) : entries.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-ivory/15">
                  <ShoppingBag className="h-8 w-8 text-gold/70" />
                </div>
                <p className="display mt-6 text-3xl text-ivory">Todavía está vacío</p>
                <p className="mt-3 text-sm leading-relaxed text-ivory/50">
                  Tu próxima paleta está a un click. Mirá el catálogo o contanos cómo jugás.
                </p>
                <Link
                  href="/tienda"
                  onClick={closeCart}
                  className="gold-button mt-7 px-6 py-3 text-xs"
                >
                  Ver catálogo
                </Link>
                <Link
                  href="/asesor"
                  onClick={closeCart}
                  className="mt-3 text-xs uppercase tracking-[0.14em] text-gold/80 hover:text-gold"
                >
                  Encontrá tu paleta
                </Link>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto px-6 py-5">
                  <ul className="space-y-5">
                    {entries.map((entry) => {
                      const colorVariant = entry.color
                        ? entry.product.colors?.find((c) => c.name === entry.color)
                        : undefined;
                      const thumbSrc =
                        colorVariant && entry.product.images?.[colorVariant.imageIndex]
                          ? entry.product.images[colorVariant.imageIndex]
                          : entry.product.image;
                      return (
                      <li
                        key={`${entry.slug}-${entry.size ?? "u"}-${entry.color ?? "c"}`}
                        className="flex gap-4 border-b border-ivory/8 pb-5"
                      >
                        <Link
                          href={`/producto/${entry.slug}`}
                          onClick={closeCart}
                          className="h-24 w-20 shrink-0 bg-ivory/5"
                        >
                          <img
                            src={thumbSrc}
                            alt={entry.product.name}
                            className="h-full w-full object-contain p-1"
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-gold/80">
                            {entry.product.brand}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-ivory">
                            {entry.product.shortName}
                          </p>
                          {entry.color || entry.size ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {entry.color ? (
                                <span className="inline-flex items-center gap-1.5 border border-gold/35 bg-gold/10 px-2 py-0.5 text-[11px] font-medium text-ivory">
                                  {colorVariant ? (
                                    <span
                                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-ivory/40"
                                      style={{ backgroundColor: colorVariant.hex }}
                                    />
                                  ) : null}
                                  <span>
                                    Color: <strong className="text-gold">{entry.color}</strong>
                                  </span>
                                </span>
                              ) : null}
                              {entry.size ? (
                                <span className="inline-flex items-center border border-ivory/20 bg-ivory/5 px-2 py-0.5 font-mono text-[11px] font-medium text-ivory">
                                  Talle: <strong className="ml-1 text-gold">{entry.size}</strong>
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                          <div className="mt-3 flex items-center justify-between">
                            <div className="flex items-center border border-ivory/15">
                              <button
                                type="button"
                                onClick={() =>
                                  setQty(entry.slug, entry.qty - 1, entry.size, entry.color)
                                }
                                aria-label={`Quitar una unidad de ${entry.product.shortName}`}
                                className="flex h-8 w-8 items-center justify-center text-ivory/70 hover:text-gold"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center font-mono text-xs text-ivory">
                                {entry.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setQty(entry.slug, entry.qty + 1, entry.size, entry.color)
                                }
                                aria-label={`Agregar una unidad de ${entry.product.shortName}`}
                                className="flex h-8 w-8 items-center justify-center text-ivory/70 hover:text-gold"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-ivory">
                                {formatARS(displayPrice(entry.product.price) * entry.qty)}
                              </p>
                              <p className="text-[10px] text-ivory/35 line-through">
                                {formatARS(entry.product.price * entry.qty)}
                              </p>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(entry.slug, entry.size, entry.color)}
                          aria-label={`Quitar ${entry.product.shortName}`}
                          className="h-6 text-ivory/30 transition-colors hover:text-gold"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                      );
                    })}
                  </ul>

                  <div className="mt-6 space-y-2 text-sm">
                    {isUsdDisplay() ? null : (
                      <>
                        <div className="flex justify-between text-ivory/55">
                          <span>Subtotal de lista</span>
                          <span>{formatARS(listTotal)}</span>
                        </div>
                        <div className="flex justify-between text-gold">
                          <span>Ahorro por transferencia (20%)</span>
                          <span>-{formatARS(savings)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between border-t border-ivory/10 pt-3">
                      <span className="font-display text-xl text-ivory">Total</span>
                      <span className="font-display text-2xl text-gold">
                        {formatARS(isUsdDisplay() ? listTotal : transferTotal)}
                      </span>
                    </div>
                    <p className="text-[11px] text-ivory/40">
                      {isUsdDisplay()
                        ? "Solo de contado."
                        : `o 6 cuotas sin interés de ${formatARS(installment(listTotal))}`}
                    </p>
                    <p className="text-[11px] text-ivory/40">
                      Envío a calcular según tu código postal.
                    </p>
                  </div>

                  <div className="mt-6 border border-ivory/10 p-4">
                    <p className="eyebrow">Datos del pedido</p>

                    {usingAccount && customer ? (
                      <div className="mt-3 flex items-start justify-between gap-3 border border-gold/30 bg-gold/5 p-3">
                        <div className="min-w-0 text-xs leading-relaxed text-ivory/70">
                          <p className="flex items-center gap-1.5 font-semibold text-ivory">
                            <UserRound className="h-3.5 w-3.5 text-gold" /> {customer.firstName} {customer.lastName}
                          </p>
                          <p className="truncate">{customer.email} · {customer.phone}</p>
                          <p className="mt-1 text-[11px] text-gold/80">Vas a poder seguir este pedido desde Mi cuenta.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void logout();
                            setMode(null);
                          }}
                          className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-ivory/45 hover:text-gold"
                        >
                          No soy yo
                        </button>
                      </div>
                    ) : mode === null ? (
                      <div className="mt-3 space-y-2">
                        <button
                          type="button"
                          onClick={() => setMode("cuenta")}
                          className="w-full border border-gold/50 bg-gold/10 p-3 text-left transition-colors hover:border-gold"
                        >
                          <span className="block text-sm font-semibold text-gold">Comprar con mi cuenta</span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-ivory/55">
                            Ingresá o creá tu cuenta en un minuto y seguí el estado y el envío de tu pedido.
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode("invitado")}
                          className="w-full border border-ivory/15 p-3 text-left transition-colors hover:border-ivory/40"
                        >
                          <span className="block text-sm font-semibold text-ivory">Comprar como invitado</span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-ivory/50">
                            Sin registrarte: solo tu nombre y teléfono.
                          </span>
                        </button>
                      </div>
                    ) : mode === "cuenta" ? (
                      <div className="mt-3">
                        <AuthForm ref={authRef} compact hideSubmit initialMode="register" onModeChange={setAuthMode} />
                        <button type="button" onClick={() => setMode("invitado")} className="mt-3 w-full text-center text-[11px] uppercase tracking-[0.12em] text-ivory/45 hover:text-gold">
                          Prefiero comprar como invitado
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3">
                        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre y apellido" aria-label="Nombre y apellido" className={field} autoComplete="name" />
                        <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Teléfono / WhatsApp" inputMode="tel" aria-label="Teléfono" className={field} autoComplete="tel" />
                        <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email (opcional)" type="email" aria-label="Email" className={field} autoComplete="email" />
                        <button type="button" onClick={() => setMode(customer ? null : "cuenta")} className="w-full text-center text-[11px] uppercase tracking-[0.12em] text-ivory/45 hover:text-gold">
                          {customer ? "Usar mi cuenta" : "Mejor quiero comprar con cuenta"}
                        </button>
                      </div>
                    )}

                    {usingAccount || mode === "invitado" || needsAuth ? (
                      <div className="mt-3 space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setDelivery("envio")}
                            className={`flex items-center justify-center gap-2 border px-3 py-2.5 text-[11px] uppercase tracking-[0.1em] transition-colors ${
                              delivery === "envio"
                                ? "border-gold bg-gold/10 text-gold"
                                : "border-ivory/15 text-ivory/60"
                            }`}
                          >
                            <Truck className="h-3.5 w-3.5" /> Envío
                          </button>
                          <button
                            type="button"
                            onClick={() => setDelivery("retiro")}
                            className={`flex items-center justify-center gap-2 border px-3 py-2.5 text-[11px] uppercase tracking-[0.1em] transition-colors ${
                              delivery === "retiro"
                                ? "border-gold bg-gold/10 text-gold"
                                : "border-ivory/15 text-ivory/60"
                            }`}
                          >
                            <Store className="h-3.5 w-3.5" /> Retiro
                          </button>
                        </div>
                        {delivery === "envio" ? (
                          <>
                            <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Dirección (opcional)" aria-label="Dirección" className={field} autoComplete="street-address" />
                            <div className="grid grid-cols-[1fr_7rem] gap-2">
                              <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Ciudad" aria-label="Ciudad" className={field} />
                              <input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} placeholder="CP" aria-label="Código postal" className={field} />
                            </div>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                    {error ? (
                      <div className="mt-3 text-xs text-gold-light">
                        <p>{error}</p>
                        {/Si querés/.test(error) ? (
                          <button type="button" onClick={sendWithoutSaving} className="mt-2 underline underline-offset-2 hover:text-gold">
                            Enviar por WhatsApp sin guardar
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>

                <footer className="border-t border-ivory/10 px-6 py-5">
                  <button
                    type="button"
                    onClick={() => void finish()}
                    disabled={busy || (!usingAccount && mode === null)}
                    className="gold-button flex w-full items-center justify-center gap-2 px-6 py-4 text-xs disabled:opacity-50"
                  >
                    {busy
                      ? "Un momento…"
                      : needsAuth
                        ? authMode === "register"
                          ? "Crear cuenta y finalizar"
                          : "Ingresar y finalizar"
                        : "Finalizar por WhatsApp"}
                  </button>
                  <p className="mt-3 text-center text-[10px] leading-relaxed text-ivory/35">
                    {!usingAccount && mode === null
                      ? "Elegí si comprás con tu cuenta o como invitado."
                      : needsAuth
                        ? "Creamos tu cuenta, guardamos el pedido y se abre WhatsApp con todo armado. No se cobra nada en este paso."
                      : "Guardamos el pedido y se abre WhatsApp con todo armado. No se cobra nada en este paso."}
                    <br />
                    Transferencia bancaria o coordinamos el medio de pago.
                  </p>
                  <p className="mt-2 text-center font-mono text-[9px] tracking-[0.12em] text-ivory/25">
                    +{WHATSAPP_NUMBER.replace(/(\d{2})(\d{1})(\d{3})(\d{3})(\d{4})/, "$1 9 $3 $4-$5")}
                  </p>
                </footer>
              </>
            )}
          </aside>
    </div>
  );
}
