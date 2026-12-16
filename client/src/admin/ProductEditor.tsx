import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, ScanBarcode, X } from "lucide-react";
import { beep, CameraScanner, internalCode } from "./scanner";
import { can } from "./perm";
import {
  api,
  badges,
  categories,
  levels,
  marginOf,
  marginOnPrice,
  parseNum,
  priceFromMarkup,
  money,
  processImage,
  type AdminProduct,
  type UploadImage,
} from "./api";

type Props = {
  product: AdminProduct | null;
  /** Dólar oficial BCRA vigente, para pasar de USD a pesos. */
  exchangeRate: number;
  onClose: () => void;
  onSaved: (message: string) => void;
};

type FormState = {
  name: string;
  slug: string;
  shortName: string;
  category: string;
  brand: string;
  price: string;
  costUsd: string;
  marginPct: string;
  priceUsd: string;
  promoPct: string;
  tags: string[];
  barcodes: string;
  priceOnRequest: boolean;
  stock: string;
  badge: string;
  summary: string;
  description: string;
  shape: string;
  balance: string;
  core: string;
  material: string;
  levels: string[];
  sizes: string;
  specs: string;
  featured: boolean;
  active: boolean;
};

function initialState(product: AdminProduct | null): FormState {
  return {
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    shortName: product?.shortName ?? "",
    category: product?.category ?? "paletas",
    brand: product?.brand ?? "",
    price: product ? String(product.price) : "",
    costUsd: product?.costUsd ? product.costUsd.toFixed(2) : "",
    marginPct: (() => {
      const margin = marginOf(product?.priceUsd, product?.costUsd);
      return margin === null ? "" : (margin * 100).toFixed(1);
    })(),
    priceUsd: product?.priceUsd ? product.priceUsd.toFixed(2) : "",
    promoPct: product?.promoPct ? String(product.promoPct) : "",
    tags: product?.tags ?? [],
    barcodes: (product?.barcodes ?? []).join("\n"),
    priceOnRequest: product?.priceOnRequest ?? false,
    stock: product ? String(product.stock) : "1",
    badge: product?.badge ?? "",
    summary: product?.summary ?? "",
    description: product?.description ?? "",
    shape: product?.shape ?? "",
    balance: product?.balance ?? "",
    core: product?.core ?? "",
    material: product?.material ?? "",
    levels: product?.levels ?? [],
    sizes: (product?.sizes ?? []).join(", "),
    specs: (product?.specs ?? []).map((spec) => `${spec.label}: ${spec.value}`).join("\n"),
    featured: product?.featured ?? false,
    active: product?.active ?? true,
  };
}

const field =
  "rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-paper outline-none focus:border-gold admin-full";

const num = (value: string) => parseNum(value);

export default function ProductEditor({ product, exchangeRate, onClose, onSaved }: Props) {
  const [form, setForm] = useState<FormState>(() => initialState(product));
  const [scanning, setScanning] = useState(false);
  const showCost = can("costos");

  const fromUsd = (priceUsd: number | null, patch: Partial<FormState>) => {
    setForm((prev) => ({
      ...prev,
      ...patch,
      ...(priceUsd !== null && priceUsd > 0
        ? {
            priceUsd: patch.priceUsd ?? priceUsd.toFixed(2),
            price: exchangeRate > 0 ? String(Math.round(priceUsd * exchangeRate)) : prev.price,
          }
        : {}),
    }));
  };

  // Costo → si hay % cargado, recalcula el precio. Si no hay %, no toca nada (el margen actual se muestra aparte).
  const changeCost = (value: string) => {
    const cost = num(value);
    const markup = num(form.marginPct);
    if (cost && cost > 0 && markup !== null) fromUsd(priceFromMarkup(cost, markup), { costUsd: value });
    else setForm((prev) => ({ ...prev, costUsd: value }));
  };

  // % sobre el costo → precio = costo × (1 + %).
  const changeMargin = (value: string) => {
    const cost = num(form.costUsd);
    const markup = num(value);
    if (cost && cost > 0 && markup !== null) fromUsd(priceFromMarkup(cost, markup), { marginPct: value });
    else setForm((prev) => ({ ...prev, marginPct: value }));
  };

  // Precio escrito a mano → recalcula el % sobre el costo (si hay costo).
  const changePriceUsd = (value: string) => {
    const price = num(value);
    const m = marginOf(price, num(form.costUsd));
    fromUsd(price, { priceUsd: value, ...(m === null ? {} : { marginPct: (m * 100).toFixed(1) }) });
  };

  const [image, setImage] = useState<UploadImage | null>(null);
  const [gallery, setGallery] = useState<UploadImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const storedImageCount = product?.images.length ?? 0;
  const pendingMainImageCount = storedImageCount === 0 && image ? 1 : 0;
  const galleryCount = Math.min(10, storedImageCount + pendingMainImageCount + gallery.length);

  const toggleLevel = (level: string) =>
    setForm((prev) => ({
      ...prev,
      levels: prev.levels.includes(level)
        ? prev.levels.filter((item) => item !== level)
        : [...prev.levels, level],
    }));

  const pickImage = async (file: File | undefined, target: "main" | "gallery") => {
    if (!file) return;
    setError("");
    try {
      const processed = await processImage(file);
      if (target === "main") setImage(processed);
      else {
        const storedCount = product?.images.length ?? 0;
        const pendingMainCount = storedCount === 0 && image ? 1 : 0;
        setGallery((prev) =>
          [...prev, processed].slice(0, Math.max(0, 10 - storedCount - pendingMainCount)),
        );
      }
    } catch {
      setError("No se pudo leer la imagen. Probá con JPG, PNG o WebP.");
    }
  };

  const save = async () => {
    if (!form.name.trim()) {
      setError("El nombre del producto es obligatorio.");
      return;
    }
    if (!form.priceOnRequest && !(num(form.priceUsd) ?? 0)) {
      setError("Cargá el precio de lista en dólares (o marcá “Consultar precio”).");
      return;
    }
    setBusy(true);
    setError("");
    const { priceUsd: priceUsdText, marginPct: _margin, costUsd: costText, ...rest } = form;
    const payload = {
      ...rest,
      costUsd: num(costText),
      promoPct: Math.min(90, Math.max(0, Math.round(num(form.promoPct) ?? 0))),
      ...(!form.priceOnRequest && num(priceUsdText) ? { priceUsd: num(priceUsdText) } : {}),
      price: Number(form.price.replace(/[^\d]/g, "")) || 0,
      stock: Number(form.stock.replace(/[^\d]/g, "")) || 0,
      specs: form.specs,
      sizes: form.sizes,
      barcodes: form.barcodes,
      image: image ? { mime: image.mime, data: image.data } : undefined,
    };
    try {
      if (product) {
        await api(`/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify(payload) });
        for (const extra of gallery) {
          await api(`/admin/products/${product.id}/images`, {
            method: "POST",
            body: JSON.stringify({ image: { mime: extra.mime, data: extra.data } }),
          });
        }
        onSaved("Producto actualizado");
      } else {
        const created = await api<{ id: number }>("/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        for (const extra of gallery.slice(0, Math.max(0, 10 - (image ? 1 : 0)))) {
          await api(`/admin/products/${created.id}/images`, {
            method: "POST",
            body: JSON.stringify({ image: { mime: extra.mime, data: extra.data } }),
          });
        }
        onSaved("Producto creado");
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Editor de producto">
      <div className="card w-full max-w-3xl p-6 md:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.68rem] uppercase tracking-[0.2em] text-gold">Catálogo</p>
            <h2 className="mt-1 text-2xl font-semibold text-paper">
              {product ? "Editar producto" : "Nuevo producto"}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost" aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          <div>
            <label>Imagen principal</label>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="thumb flex aspect-square w-full items-center justify-center"
            >
              {image ? (
                <img src={image.preview} alt="Vista previa" className="h-full w-full object-contain" />
              ) : product?.images[0] ? (
                <img src={product.images[0].url} alt={product.name} className="h-full w-full object-contain" />
              ) : (
                <span className="flex flex-col items-center gap-2 text-xs text-paper/50">
                  <ImagePlus size={22} />
                  Subir foto
                </span>
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => void pickImage(event.target.files?.[0], "main")}
            />
            <p className="mt-2 text-[0.7rem] leading-relaxed text-paper/45">
              Se recorta en 1024×1024 y se guarda en WebP. Ideal: foto del producto con fondo
              transparente o blanco.
            </p>

            <>
              <label className="mt-5">
                Galería ({galleryCount}/10)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {product?.images.map((img) => (
                  <div key={img.id} className="thumb relative aspect-square">
                    <img src={img.url} alt="" className="h-full w-full object-contain" />
                    <button
                      type="button"
                      onClick={async () => {
                        await api(`/admin/images/${img.id}`, { method: "DELETE" });
                        onSaved("Imagen eliminada");
                      }}
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-paper/80 hover:text-white"
                      aria-label="Eliminar imagen"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                {gallery.map((img, index) => (
                  <div key={`${img.preview}-${index}`} className="thumb relative aspect-square">
                    <img src={img.preview} alt="Imagen pendiente" className="h-full w-full object-contain" />
                    <button
                      type="button"
                      onClick={() => setGallery((prev) => prev.filter((_, item) => item !== index))}
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-paper/80 hover:text-white"
                      aria-label="Quitar imagen pendiente"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  disabled={galleryCount >= 10}
                  className="thumb flex aspect-square items-center justify-center text-paper/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ImagePlus size={18} />
                </button>
              </div>
              <input
                ref={galleryRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void pickImage(event.target.files?.[0], "gallery")}
              />
              {gallery.length > 0 && (
                <p className="mt-2 text-[0.7rem] text-gold">{gallery.length} imagen(es) por subir al guardar</p>
              )}
            </>
          </div>

          <div className="grid gap-4">
            <div className="rounded-xl border border-line bg-panel-2/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="!mb-0 flex items-center gap-1.5"><ScanBarcode size={14} className="text-gold" /> Códigos de barras / QR</label>
                <button type="button" className="btn btn-ghost px-2.5 py-1 text-xs" onClick={() => setScanning(true)}>
                  <Camera size={13} /> Escanear
                </button>
              </div>
              <textarea
                className={`${field} mt-2 font-mono`}
                rows={2}
                placeholder="Escaneá con la pistola o escribí el EAN. Uno por línea (ej. un código por color o talle)."
                value={form.barcodes}
                onChange={(e) => update("barcodes", e.target.value)}
              />
              <p className="mt-1 text-[0.68rem] text-paper/45">
                {product ? (
                  <>Código interno (si no tiene de fábrica): <span className="font-mono text-paper/70">{internalCode(product.id)}</span> · se imprime en las etiquetas.</>
                ) : (
                  "Al guardar se le asigna además un código interno para imprimir etiquetas."
                )}
              </p>
            </div>
            {scanning ? (
              <CameraScanner
                onClose={() => setScanning(false)}
                onCode={(code) => {
                  beep();
                  setForm((prev) => {
                    const list = prev.barcodes.split(/[\s,;]+/).filter(Boolean);
                    return list.includes(code) ? prev : { ...prev, barcodes: [...list, code].join("\n") };
                  });
                }}
              />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label>Nombre</label>
                <input className={field} value={form.name} onChange={(e) => update("name", e.target.value)} />
              </div>
              {form.category === "calzado" || form.category === "pelotas" ? (
                <div className="sm:col-span-2">
                  <label>Subcategorías</label>
                  <div className="flex flex-wrap gap-2">
                    {(form.category === "calzado"
                      ? [
                          ["genero:hombre", "Hombre"],
                          ["genero:mujer", "Mujer"],
                          ["genero:junior", "Junior"],
                          ["suela:clay", "Suela clay/espiga"],
                          ["suela:omni", "Suela omni"],
                          ["suela:mixta", "Suela mixta"],
                          ["economicas", "Económicas"],
                        ]
                      : [
                          ["pelotas:tubo", "Tubo"],
                          ["pelotas:pack", "Pack"],
                          ["pelotas:caja", "Caja"],
                          ["pelotas:junior", "Junior"],
                          ["pelotas:lanzapelotas", "Lanzapelotas"],
                          ["pelotas:carros", "Tubos, carros y canastos"],
                          ["pelotas:presurizador", "Presurizador"],
                        ]
                    ).map(([tag, label]) => {
                      const on = form.tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              tags: on ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
                            }))
                          }
                          className={`rounded-full border px-3 py-1 text-xs ${
                            on ? "border-gold bg-gold/15 text-gold" : "border-line text-paper/60 hover:text-paper"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
              <div>
                <label>Marca</label>
                <input className={field} value={form.brand} onChange={(e) => update("brand", e.target.value)} />
              </div>
              <div>
                <label>Categoría</label>
                <select
                  className={field}
                  value={form.category}
                  onChange={(e) => update("category", e.target.value)}
                >
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Etiqueta</label>
                <select className={field} value={form.badge} onChange={(e) => update("badge", e.target.value)}>
                  {badges.map((badge) => (
                    <option key={badge} value={badge}>
                      {badge || "Sin etiqueta"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-xl border border-gold/25 bg-gold/5 p-4 sm:col-span-2">
                <p className="text-[0.68rem] uppercase tracking-[0.2em] text-gold">{showCost ? "Costo, margen y precio" : "Precio"}</p>
                <div className={`mt-3 grid gap-3 ${showCost ? "sm:grid-cols-4" : "sm:grid-cols-2"}`}>
                  {showCost ? (<>
                  <div>
                    <label>Costo (USD)</label>
                    <input
                      className={field}
                      inputMode="decimal"
                      placeholder="0,00"
                      value={form.costUsd}
                      onChange={(e) => changeCost(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>% sobre el costo</label>
                    <input
                      className={field}
                      inputMode="decimal"
                      placeholder="ej. 40"
                      value={form.marginPct}
                      onChange={(e) => changeMargin(e.target.value)}
                    />
                  </div>
                  </>) : null}
                  <div>
                    <label>Precio final (USD)</label>
                    <input
                      className={field}
                      inputMode="decimal"
                      value={form.priceUsd}
                      onChange={(e) => changePriceUsd(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>En pesos (automático)</label>
                    <input
                      className={`${field} opacity-70`}
                      readOnly
                      tabIndex={-1}
                      value={form.price ? money(Number(form.price.replace(/[^\d]/g, "")) || 0) : "—"}
                    />
                  </div>
                </div>
                {(() => {
                  const cost = num(form.costUsd);
                  const price = num(form.priceUsd);
                  const promo = num(form.promoPct) ?? 0;
                  if (!cost || !price) return null;
                  const list = price;
                  const promoPrice = promo ? list * (1 - promo / 100) : list;
                  const transfer = promoPrice * 0.8;
                  const rows: [string, number][] = [
                    ["Precio de lista", list],
                    ...(promo ? ([[`Con promo −${promo}%`, promoPrice]] as [string, number][]) : []),
                    ["Con transferencia (−20%)", transfer],
                  ];
                  return (
                    <div className="mt-3 overflow-hidden rounded-lg border border-line">
                      <table className="w-full text-xs">
                        <thead className="bg-panel-3 text-paper/50">
                          <tr>
                            <th className="px-3 py-1.5 text-left font-medium">Venta</th>
                            <th className="px-3 py-1.5 text-right font-medium">Precio</th>
                            <th className="px-3 py-1.5 text-right font-medium">Ganancia</th>
                            <th className="px-3 py-1.5 text-right font-medium">% s/costo</th>
                            <th className="px-3 py-1.5 text-right font-medium">% s/venta</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map(([label, value]) => {
                            const profit = value - cost;
                            const bad = profit < 0;
                            return (
                              <tr key={label} className="border-t border-line">
                                <td className="px-3 py-1.5 text-paper/75">{label}</td>
                                <td className="px-3 py-1.5 text-right text-paper">
                                  US$ {value.toFixed(2)}
                                  <span className="block text-[0.65rem] text-paper/40">
                                    {exchangeRate > 0 ? money(Math.round(value * exchangeRate)) : ""}
                                  </span>
                                </td>
                                <td className={`px-3 py-1.5 text-right ${bad ? "text-red-300" : "text-emerald-300"}`}>
                                  US$ {profit.toFixed(2)}
                                </td>
                                <td className={`px-3 py-1.5 text-right ${bad ? "text-red-300" : "text-paper"}`}>
                                  {((profit / cost) * 100).toFixed(1)}%
                                </td>
                                <td className={`px-3 py-1.5 text-right ${bad ? "text-red-300" : "text-paper/70"}`}>
                                  {(((marginOnPrice(value, cost) ?? 0)) * 100).toFixed(1)}%
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
                <p className="mt-2 text-[0.7rem] leading-relaxed text-paper/50" hidden={!showCost}>
                  Fórmula: precio = costo × (1 + % sobre el costo). Ej.: costo US$ 100 + 10% = US$ 110. Si
                  escribís el precio a mano, el % se recalcula solo. Los números se pueden escribir con coma
                  (1.234,50) o con punto. En la tienda se pasa a pesos con el dólar oficial BCRA
                  {exchangeRate > 0 ? ` (hoy $ ${Math.round(exchangeRate)})` : ""}. El costo y el margen no se publican.
                </p>

                <div className="mt-4 border-t border-gold/20 pt-4">
                  <label>Promoción: descuento extra (%)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    {[0, 10, 15, 20, 25, 30].map((pct) => {
                      const active = (Math.round(num(form.promoPct) ?? 0)) === pct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => update("promoPct", pct ? String(pct) : "")}
                          className={`rounded-full border px-3 py-1 text-xs ${
                            active ? "border-gold bg-gold/15 text-gold" : "border-line text-paper/60 hover:text-paper"
                          }`}
                        >
                          {pct ? `${pct}%` : "Sin promo"}
                        </button>
                      );
                    })}
                    <input
                      className="w-24 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-sm text-paper outline-none focus:border-gold"
                      inputMode="numeric"
                      placeholder="Otro %"
                      value={form.promoPct}
                      onChange={(e) => update("promoPct", e.target.value.replace(/[^\d]/g, "").slice(0, 2))}
                    />
                  </div>
                  {(num(form.promoPct) ?? 0) > 0 && num(form.priceUsd) ? (
                    <p className="mt-2 text-[0.7rem] text-paper/60">
                      En la tienda se ve con la etiqueta “Promo −{Math.round(num(form.promoPct) ?? 0)}%” y el precio de
                      lista tachado. Precio con promo: US$ {((num(form.priceUsd) ?? 0) * (1 - Math.min(90, num(form.promoPct) ?? 0) / 100)).toFixed(2)}
                      {" "}({money(Math.round((Number(form.price.replace(/[^\d]/g, "")) || 0) * (1 - Math.min(90, num(form.promoPct) ?? 0) / 100)))}). El 20% por
                      transferencia se suma aparte.
                    </p>
                  ) : null}
                </div>
              </div>
              <div>
                <label>Stock</label>
                <input
                  className={field}
                  inputMode="numeric"
                  value={form.stock}
                  onChange={(e) => update("stock", e.target.value)}
                />
              </div>
              <label className="check-label sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.priceOnRequest}
                  onChange={(e) => update("priceOnRequest", e.target.checked)}
                  className="h-4 w-4 accent-[#d9b25e]"
                />
                Mostrar “Consultar precio y disponibilidad” (no publica el importe)
              </label>
            </div>

            <div>
              <label>Descripción corta</label>
              <textarea
                className={field}
                rows={2}
                value={form.summary}
                onChange={(e) => update("summary", e.target.value)}
              />
            </div>
            <div>
              <label>Descripción larga (opcional)</label>
              <textarea
                className={field}
                rows={3}
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label>Forma</label>
                <input className={field} value={form.shape} onChange={(e) => update("shape", e.target.value)} />
              </div>
              <div>
                <label>Balance</label>
                <input className={field} value={form.balance} onChange={(e) => update("balance", e.target.value)} />
              </div>
              <div>
                <label>Núcleo</label>
                <input className={field} value={form.core} onChange={(e) => update("core", e.target.value)} />
              </div>
              <div>
                <label>Material</label>
                <input className={field} value={form.material} onChange={(e) => update("material", e.target.value)} />
              </div>
            </div>

            <div>
              <label>Niveles</label>
              <div className="flex flex-wrap gap-2">
                {levels.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => toggleLevel(level)}
                    className={`pill ${
                      form.levels.includes(level) ? "pill-on" : "pill-muted"
                    } cursor-pointer`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label>Talles (separados por coma)</label>
                <input
                  className={field}
                  placeholder="Ej: S, M, L, XL, XXL o 41, 42, 43"
                  value={form.sizes}
                  onChange={(e) => update("sizes", e.target.value)}
                />
              </div>
              <div>
                <label>Slug / URL (opcional)</label>
                <input className={field} value={form.slug} onChange={(e) => update("slug", e.target.value)} />
              </div>
            </div>

            <div>
              <label>Especificaciones (una por línea: "Forma: Diamante")</label>
              <textarea
                className={field}
                rows={4}
                value={form.specs}
                onChange={(e) => update("specs", e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-5">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => update("featured", e.target.checked)}
                  className="h-4 w-4 accent-[#d9b25e]"
                />
                Destacado en la portada
              </label>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => update("active", e.target.checked)}
                  className="h-4 w-4 accent-[#d9b25e]"
                />
                Visible en el sitio
              </label>
            </div>
          </div>
        </div>

        {error && (
          <p className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="btn btn-gold" onClick={() => void save()} disabled={busy}>
            {busy && <Loader2 size={15} className="animate-spin" />}
            {product ? "Guardar cambios" : "Crear producto"}
          </button>
        </div>
      </div>
    </div>
  );
}
