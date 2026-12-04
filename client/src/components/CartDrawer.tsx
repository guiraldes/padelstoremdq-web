import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Minus, Plus, ShoppingBag, Trash2, X, Truck, Store } from "lucide-react";
import {
  formatARS,
  installment,
  whatsappLink,
  WHATSAPP_NUMBER,
  isUsdDisplay,
  displayPrice,
} from "@/data/products";
import { useCart } from "@/context/CartContext";

export default function CartDrawer() {
  const { entries, isOpen, closeCart, setQty, remove, listTotal, transferTotal, savings } =
    useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [delivery, setDelivery] = useState<"envio" | "retiro">("envio");
  const [error, setError] = useState("");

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

  const checkout = () => {
    if (!entries.length) return;
    if (!name.trim() || phone.replace(/\D/g, "").length < 6) {
      setError("Completá tu nombre y un teléfono para que podamos coordinar el pedido.");
      return;
    }
    setError("");

    const lines = entries
      .map(
        (entry) => {
          const variantParts = [
            entry.color ? `Color: ${entry.color}` : null,
            entry.size ? `Talle: ${entry.size}` : null,
          ].filter(Boolean);
          const variantText = variantParts.length ? ` | ${variantParts.join(" | ")}` : "";
          return `• ${entry.qty} x ${entry.product.name}${variantText} — ${formatARS(
            entry.product.price * entry.qty,
          )}`;
        },
      )
      .join("\n");

    const message = [
      "¡Hola Padel Store MDQ! Quiero cerrar este pedido:",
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
        ? "Entrega: envío a domicilio (a cotizar según código postal)"
        : "Entrega: retiro en Neuquén 491, Mar del Plata",
      "",
      `Nombre: ${name.trim()}`,
      `Teléfono: ${phone.trim()}`,
    ].join("\n");

    window.open(whatsappLink(message), "_blank", "noopener,noreferrer");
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

            {entries.length === 0 ? (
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
                    <div className="mt-3 space-y-3">
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Nombre y apellido"
                        aria-label="Nombre y apellido"
                        className="w-full border border-ivory/15 bg-transparent px-3 py-2.5 text-sm text-ivory outline-none placeholder:text-ivory/30 focus:border-gold"
                      />
                      <input
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="Teléfono / WhatsApp"
                        inputMode="tel"
                        aria-label="Teléfono"
                        className="w-full border border-ivory/15 bg-transparent px-3 py-2.5 text-sm text-ivory outline-none placeholder:text-ivory/30 focus:border-gold"
                      />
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
                    </div>
                    {error ? <p className="mt-3 text-xs text-gold-light">{error}</p> : null}
                  </div>
                </div>

                <footer className="border-t border-ivory/10 px-6 py-5">
                  <button
                    type="button"
                    onClick={checkout}
                    className="gold-button flex w-full items-center justify-center gap-2 px-6 py-4 text-xs"
                  >
                    Finalizar por WhatsApp
                  </button>
                  <p className="mt-3 text-center text-[10px] leading-relaxed text-ivory/35">
                    Se abre WhatsApp con el pedido armado. No se cobra nada en este paso.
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
