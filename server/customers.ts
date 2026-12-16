import { and, desc, eq, gt, inArray, isNotNull } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { customerSessions, customers, webOrderItems, webOrders, type CustomerRow, type WebOrderRow } from "../drizzle/schema";
import { publicCatalog, requireAdmin, requirePerm } from "./admin";
import { getDb } from "./db";
import { sheetsToXlsx, type XlsxCell } from "./reports";

/**
 * Cuentas de clientes y pedidos de la tienda web.
 *
 * - El cliente puede registrarse (email + contraseña) o comprar como invitado.
 * - Cada pedido que se finaliza queda guardado (con o sin cuenta) y después se
 *   manda por WhatsApp como antes. Con cuenta, el cliente ve sus pedidos y su
 *   estado en /cuenta.
 * - El admin ve clientes, compras y quién aceptó recibir promociones.
 *
 * Las contraseñas se guardan con scrypt (sal aleatoria por cliente). La sesión
 * es un token aleatorio en una cookie HttpOnly; en la base solo queda su hash.
 */

const COOKIE = "psm_cliente";
const SESSION_MS = 1000 * 60 * 60 * 24 * 60; // 60 días
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 8;

export const ORDER_STATUSES = [
  { value: "nuevo", label: "Recibido" },
  { value: "confirmado", label: "Confirmado" },
  { value: "preparando", label: "En preparación" },
  { value: "enviado", label: "Enviado" },
  { value: "listo_retiro", label: "Listo para retirar" },
  { value: "entregado", label: "Entregado" },
  { value: "cancelado", label: "Cancelado" },
] as const;
const STATUS_VALUES = new Set<string>(ORDER_STATUSES.map((s) => s.value));
const statusLabel = (value: string) => ORDER_STATUSES.find((s) => s.value === value)?.label ?? value;

/** Número de pedido que ve el cliente. */
export const orderNumber = (id: number) => 1000 + id;

const clean = (value: unknown, max: number) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

/* ----------------------------- contraseñas ----------------------------- */

const scrypt = promisify(crypto.scrypt) as (
  password: string | Buffer,
  salt: Buffer,
  keylen: number,
  options: crypto.ScryptOptions,
) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password.normalize("NFKC"), salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// Hash de relleno: si el email no existe igual se calcula un scrypt, así la respuesta tarda lo mismo.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword(crypto.randomBytes(12).toString("hex")));

/* ------------------------------- sesiones ------------------------------- */

const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

function readCookie(req: Request, name: string) {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

function isHttps(req: Request) {
  return req.secure || req.headers["x-forwarded-proto"] === "https";
}

function setCookie(req: Request, res: Response, value: string, maxAgeMs: number) {
  const parts = [
    `${COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    "SameSite=Lax",
  ];
  if (isHttps(req)) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

async function startSession(req: Request, res: Response, customerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Base de datos no disponible");
  const token = crypto.randomBytes(32).toString("base64url");
  await db.insert(customerSessions).values({
    customerId,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + SESSION_MS),
  });
  setCookie(req, res, token, SESSION_MS);
}

async function currentCustomer(req: Request): Promise<CustomerRow | null> {
  const token = readCookie(req, COOKIE);
  if (!token || token.length > 200) return null;
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select({ customer: customers })
    .from(customerSessions)
    .innerJoin(customers, eq(customers.id, customerSessions.customerId))
    .where(and(eq(customerSessions.tokenHash, sha256(token)), gt(customerSessions.expiresAt, new Date())))
    .limit(1);
  return row?.customer ?? null;
}

/** Lo que el propio cliente puede ver de su cuenta (nunca el hash). */
function publicCustomer(c: CustomerRow) {
  return {
    id: c.id,
    firstName: c.firstName,
    lastName: c.lastName,
    email: c.email,
    phone: c.phone,
    address: c.address ?? "",
    city: c.city ?? "",
    province: c.province ?? "",
    postalCode: c.postalCode ?? "",
    marketingOptIn: c.marketingOptIn,
    createdAt: c.createdAt,
  };
}

/* ---------------------------- límites de uso ---------------------------- */

const buckets = new Map<string, { count: number; reset: number }>();
function hit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || entry.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > max;
}
const clientIp = (req: Request) => String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0].trim();

/* ------------------------------ validación ------------------------------ */

type ProfileInput = {
  firstName: string;
  lastName: string;
  phone: string;
  address: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
};

function readProfile(body: Record<string, unknown>): ProfileInput | string {
  const firstName = clean(body.firstName, 80);
  const lastName = clean(body.lastName, 80);
  const phone = clean(body.phone, 40);
  const digits = phone.replace(/\D/g, "");
  if (!firstName || !lastName) return "Completá nombre y apellido";
  if (digits.length < 8 || digits.length > 15) return "Revisá el teléfono (con código de área)";
  return {
    firstName,
    lastName,
    phone,
    address: clean(body.address, 200) || null,
    city: clean(body.city, 80) || null,
    province: clean(body.province, 80) || null,
    postalCode: clean(body.postalCode, 12) || null,
  };
}

/* -------------------------------- pedidos -------------------------------- */

type OrderWithItems = WebOrderRow & { number: number; statusLabel: string; items: (typeof webOrderItems.$inferSelect)[] };

async function ordersWithItems(rows: WebOrderRow[]): Promise<OrderWithItems[]> {
  const db = await getDb();
  if (!db || !rows.length) return [];
  const items = await db
    .select()
    .from(webOrderItems)
    .where(inArray(webOrderItems.orderId, rows.map((r) => r.id)));
  return rows.map((order) => ({
    ...order,
    number: orderNumber(order.id),
    statusLabel: statusLabel(order.status),
    items: items.filter((item) => item.orderId === order.id),
  }));
}

/** Versión para el cliente: sin notas internas del admin. */
function orderForCustomer(order: OrderWithItems) {
  const { adminNote: _adminNote, ...rest } = order;
  return rest;
}

const when = (d: Date | null | undefined) =>
  d
    ? new Intl.DateTimeFormat("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(d))
    : "";

export function createCustomersRouter() {
  const router = Router();

  /* ------------------------------ cuenta ------------------------------ */

  router.post("/public/account/register", async (req, res) => {
    if (hit(`reg:${clientIp(req)}`, 10, 60 * 60 * 1000)) {
      res.status(429).json({ error: "Demasiados intentos. Probá de nuevo más tarde." });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (clean(body.website, 50)) {
      // Trampa para bots. Si alguna vez la llena el autocompletado de una persona, que vea un aviso.
      res.status(400).json({ error: "No pudimos crear la cuenta. Recargá la página y probá de nuevo." });
      return;
    }
    const profile = readProfile(body);
    if (typeof profile === "string") {
      res.status(400).json({ error: profile });
      return;
    }
    const email = clean(body.email, 160).toLowerCase();
    const password = String(body.password ?? "");
    if (!EMAIL.test(email)) {
      res.status(400).json({ error: "Revisá el email" });
      return;
    }
    if (password.length < MIN_PASSWORD || password.length > 200) {
      res.status(400).json({ error: `La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres` });
      return;
    }
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "No disponible en este momento" });
      return;
    }
    try {
      const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, email)).limit(1);
      if (existing) {
        res.status(409).json({ error: "Ya hay una cuenta con ese email. Probá ingresar." });
        return;
      }
      const optIn = body.marketingOptIn === true;
      const result = await db.insert(customers).values({
        ...profile,
        email,
        passwordHash: await hashPassword(password),
        marketingOptIn: optIn,
        marketingOptInAt: optIn ? new Date() : null,
        lastLoginAt: new Date(),
      });
      const id = Number((result as unknown as [{ insertId: number }])[0].insertId);
      await startSession(req, res, id);
      const [created] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
      res.json({ customer: publicCustomer(created) });
    } catch (error) {
      const code = (error as { code?: string; cause?: { code?: string } })?.cause?.code ?? (error as { code?: string })?.code;
      if (code === "ER_DUP_ENTRY") {
        res.status(409).json({ error: "Ya hay una cuenta con ese email. Probá ingresar." });
        return;
      }
      console.error("[clientes] Error al registrar:", error);
      res.status(500).json({ error: "No se pudo crear la cuenta" });
    }
  });

  router.post("/public/account/login", async (req, res) => {
    const ip = clientIp(req);
    const email = clean(req.body?.email, 160).toLowerCase();
    const password = String(req.body?.password ?? "");
    if (hit(`login-ip:${ip}`, 20, 15 * 60 * 1000) || hit(`login-mail:${email}`, 8, 15 * 60 * 1000)) {
      res.status(429).json({ error: "Demasiados intentos. Probá de nuevo en 15 minutos." });
      return;
    }
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "No disponible en este momento" });
      return;
    }
    try {
      const [customer] = email
        ? await db.select().from(customers).where(eq(customers.email, email)).limit(1)
        : [];
      const ok = await verifyPassword(password.slice(0, 200), customer?.passwordHash ?? (await getDummyHash()));
      if (!customer || !ok) {
        res.status(401).json({ error: "Email o contraseña incorrectos" });
        return;
      }
      buckets.delete(`login-mail:${email}`);
      await db.update(customers).set({ lastLoginAt: new Date() }).where(eq(customers.id, customer.id));
      await startSession(req, res, customer.id);
      res.json({ customer: publicCustomer(customer) });
    } catch (error) {
      console.error("[clientes] Error al ingresar:", error);
      res.status(500).json({ error: "No se pudo ingresar" });
    }
  });

  router.post("/public/account/logout", async (req, res) => {
    const token = readCookie(req, COOKIE);
    const db = await getDb();
    if (token && db) {
      await db.delete(customerSessions).where(eq(customerSessions.tokenHash, sha256(token))).catch(() => undefined);
    }
    setCookie(req, res, "", 0);
    res.json({ ok: true });
  });

  router.get("/public/account/me", async (req, res) => {
    const customer = await currentCustomer(req).catch(() => null);
    res.set("Cache-Control", "no-store").json({ customer: customer ? publicCustomer(customer) : null });
  });

  router.put("/public/account/me", async (req, res) => {
    const customer = await currentCustomer(req);
    if (!customer) {
      res.status(401).json({ error: "Tenés que ingresar a tu cuenta" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const profile = readProfile(body);
    if (typeof profile === "string") {
      res.status(400).json({ error: profile });
      return;
    }
    const optIn = body.marketingOptIn === true;
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "No disponible en este momento" });
      return;
    }
    await db
      .update(customers)
      .set({
        ...profile,
        marketingOptIn: optIn,
        marketingOptInAt: optIn ? (customer.marketingOptIn ? customer.marketingOptInAt : new Date()) : null,
      })
      .where(eq(customers.id, customer.id));
    const [updated] = await db.select().from(customers).where(eq(customers.id, customer.id)).limit(1);
    res.json({ customer: publicCustomer(updated) });
  });

  router.put("/public/account/password", async (req, res) => {
    const customer = await currentCustomer(req);
    if (!customer) {
      res.status(401).json({ error: "Tenés que ingresar a tu cuenta" });
      return;
    }
    if (hit(`pass:${customer.id}`, 8, 15 * 60 * 1000)) {
      res.status(429).json({ error: "Demasiados intentos. Probá de nuevo en 15 minutos." });
      return;
    }
    const current = String(req.body?.current ?? "");
    const next = String(req.body?.next ?? "");
    if (!(await verifyPassword(current.slice(0, 200), customer.passwordHash))) {
      res.status(400).json({ error: "La contraseña actual no es correcta" });
      return;
    }
    if (next.length < MIN_PASSWORD || next.length > 200) {
      res.status(400).json({ error: `La contraseña nueva tiene que tener al menos ${MIN_PASSWORD} caracteres` });
      return;
    }
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "No disponible en este momento" });
      return;
    }
    await db.update(customers).set({ passwordHash: await hashPassword(next) }).where(eq(customers.id, customer.id));
    // Cierra las otras sesiones y deja abierta solo esta.
    await db.delete(customerSessions).where(eq(customerSessions.customerId, customer.id));
    await startSession(req, res, customer.id);
    res.json({ ok: true });
  });

  router.get("/public/account/orders", async (req, res) => {
    const customer = await currentCustomer(req);
    if (!customer) {
      res.status(401).json({ error: "Tenés que ingresar a tu cuenta" });
      return;
    }
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "No disponible en este momento" });
      return;
    }
    const rows = await db
      .select()
      .from(webOrders)
      .where(eq(webOrders.customerId, customer.id))
      .orderBy(desc(webOrders.createdAt))
      .limit(200);
    const orders = await ordersWithItems(rows);
    res.set("Cache-Control", "no-store").json({ orders: orders.map(orderForCustomer) });
  });

  /* ------------------------------ pedidos ------------------------------ */

  /**
   * Guarda el pedido que se arma en el carrito. Los precios se toman del
   * catálogo del servidor (no del navegador). Si hay sesión y el cliente no
   * eligió "invitado", el pedido queda en su cuenta.
   */
  router.post("/public/orders", async (req, res) => {
    if (hit(`order:${clientIp(req)}`, 30, 60 * 60 * 1000)) {
      res.status(429).json({ error: "Demasiados pedidos. Probá de nuevo más tarde." });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
    if (!rawItems.length) {
      res.status(400).json({ error: "El carrito está vacío" });
      return;
    }
    const asGuest = body.guest === true;
    const customer = asGuest ? null : await currentCustomer(req).catch(() => null);
    if (!asGuest && !customer) {
      res.status(401).json({ error: "Tu sesión se cerró. Ingresá de nuevo o comprá como invitado." });
      return;
    }

    const firstName = clean(body.firstName ?? customer?.firstName, 80);
    const lastName = clean(body.lastName ?? customer?.lastName, 80);
    const phone = clean(body.phone ?? customer?.phone, 40);
    const email = clean(body.email ?? customer?.email, 160).toLowerCase();
    if (!firstName || phone.replace(/\D/g, "").length < 6) {
      res.status(400).json({ error: "Completá tu nombre y un teléfono para que podamos coordinar el pedido." });
      return;
    }
    if (email && !EMAIL.test(email)) {
      res.status(400).json({ error: "Revisá el email" });
      return;
    }
    const delivery = body.delivery === "retiro" ? "retiro" : "envio";

    const catalog = await publicCatalog();
    const bySlug = new Map(catalog.products.map((p) => [p.slug, p]));
    const items: { slug: string; name: string; brand: string; size: string | null; color: string | null; qty: number; unitPrice: number }[] = [];
    for (const raw of rawItems as Record<string, unknown>[]) {
      const product = bySlug.get(clean(raw?.slug, 200));
      const qty = Math.max(1, Math.min(99, Math.floor(Number(raw?.qty) || 0)));
      if (!product || !qty) continue;
      items.push({
        slug: product.slug,
        name: product.name,
        brand: product.brand,
        size: clean(raw?.size, 40) || null,
        color: clean(raw?.color, 60) || null,
        qty,
        unitPrice: product.priceOnRequest ? 0 : product.price,
      });
    }
    if (!items.length) {
      res.status(400).json({ error: "Los productos del carrito ya no están disponibles" });
      return;
    }
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const total = Math.round(subtotal * 0.8); // precio con transferencia (20% OFF)
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "No disponible en este momento" });
      return;
    }
    try {
      const result = await db.insert(webOrders).values({
        customerId: customer?.id ?? null,
        guest: !customer,
        firstName,
        lastName: lastName || "",
        email: email || null,
        phone,
        delivery,
        address: delivery === "envio" ? clean(body.address ?? customer?.address, 200) || null : null,
        city: delivery === "envio" ? clean(body.city ?? customer?.city, 80) || null : null,
        province: delivery === "envio" ? clean(body.province ?? customer?.province, 80) || null : null,
        postalCode: delivery === "envio" ? clean(body.postalCode ?? customer?.postalCode, 12) || null : null,
        note: clean(body.note, 500) || null,
        subtotal,
        total,
        itemsCount: items.reduce((sum, item) => sum + item.qty, 0),
        currencyView: body.currencyView === "USD" ? "USD" : "ARS",
        rate: String(catalog.exchangeRate.rate ?? ""),
      });
      const orderId = Number((result as unknown as [{ insertId: number }])[0].insertId);
      await db.insert(webOrderItems).values(
        items.map((item) => ({
          orderId,
          productSlug: item.slug,
          name: item.name,
          brand: item.brand,
          size: item.size,
          color: item.color,
          qty: item.qty,
          unitPrice: item.unitPrice,
        })),
      );
      res.json({ ok: true, id: orderId, number: orderNumber(orderId), subtotal, total, linked: Boolean(customer) });
    } catch (error) {
      console.error("[pedidos] Error al guardar:", error);
      res.status(500).json({ error: "No se pudo guardar el pedido" });
    }
  });

  /* ------------------------------- admin ------------------------------- */

  async function loadCustomers() {
    const db = await getDb();
    if (!db) return null;
    const list = await db.select().from(customers).orderBy(desc(customers.createdAt)).limit(10000);
    const orders = await db.select().from(webOrders).where(isNotNull(webOrders.customerId)).limit(20000);
    const items = orders.length
      ? await db.select().from(webOrderItems).where(inArray(webOrderItems.orderId, orders.map((o) => o.id)))
      : [];
    const itemsByOrder = new Map<number, typeof items>();
    for (const item of items) itemsByOrder.set(item.orderId, [...(itemsByOrder.get(item.orderId) ?? []), item]);
    return list.map((c) => {
      const own = orders.filter((o) => o.customerId === c.id);
      const valid = own.filter((o) => o.status !== "cancelado");
      const bought = new Map<string, number>();
      for (const order of valid) for (const item of itemsByOrder.get(order.id) ?? []) bought.set(item.name, (bought.get(item.name) ?? 0) + item.qty);
      const brands = new Set<string>();
      for (const order of valid) for (const item of itemsByOrder.get(order.id) ?? []) if (item.brand) brands.add(item.brand);
      const lastOrderAt = own.reduce<Date | null>((latest, o) => (!latest || o.createdAt > latest ? o.createdAt : latest), null);
      const { passwordHash: _hash, ...safe } = c;
      return {
        ...safe,
        ordersCount: own.length,
        totalSpent: valid.reduce((sum, o) => sum + o.total, 0),
        lastOrderAt,
        products: Array.from(bought.entries()).map(([name, qty]) => ({ name, qty })),
        brands: Array.from(brands),
      };
    });
  }

  router.get("/admin/customers", requirePerm("clientes"), async (_req, res) => {
    try {
      const list = await loadCustomers();
      if (!list) {
        res.status(503).json({ error: "Base de datos no disponible" });
        return;
      }
      res.json({
        customers: list,
        summary: {
          total: list.length,
          optIn: list.filter((c) => c.marketingOptIn).length,
          withOrders: list.filter((c) => c.ordersCount > 0).length,
        },
      });
    } catch (error) {
      console.error("[clientes] Error al listar:", error);
      res.status(500).json({ error: "No se pudieron cargar los clientes" });
    }
  });

  router.get("/admin/customers/export.xlsx", requirePerm("clientes"), async (_req, res) => {
    const list = await loadCustomers();
    if (!list) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const h = (v: string): XlsxCell => ({ v, s: 1 });
    const header = [h("Nombre"), h("Apellido"), h("Email"), h("Teléfono"), h("Ciudad"), h("Provincia"), h("Acepta promociones"), h("Pedidos"), h("Total comprado ($)"), h("Último pedido"), h("Productos comprados"), h("Alta")];
    const row = (c: NonNullable<typeof list>[number]) => [
      c.firstName,
      c.lastName,
      c.email,
      c.phone,
      c.city ?? "",
      c.province ?? "",
      c.marketingOptIn ? "Sí" : "No",
      c.ordersCount,
      c.totalSpent,
      when(c.lastOrderAt),
      c.products.map((p) => `${p.qty} x ${p.name}`).join("; "),
      when(c.createdAt),
    ];
    res.set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.set("Content-Disposition", `attachment; filename="clientes-padelstoremdq.xlsx"`);
    res.send(
      sheetsToXlsx([
        { name: "Aceptan promociones", rows: [header, ...list.filter((c) => c.marketingOptIn).map(row)], widths: [16, 16, 30, 18, 16, 16, 12, 9, 16, 16, 60, 16], freezeRow: 1 },
        { name: "Todos los clientes", rows: [header, ...list.map(row)], widths: [16, 16, 30, 18, 16, 16, 12, 9, 16, 16, 60, 16], freezeRow: 1 },
      ]),
    );
  });

  router.delete("/admin/customers/:id", requirePerm("clientes"), async (req, res) => {
    const id = Number(req.params.id);
    const db = await getDb();
    if (!db || !Number.isFinite(id)) {
      res.status(400).json({ error: "Cliente inválido" });
      return;
    }
    // Los pedidos quedan (para las ventas), pero sin vínculo con la cuenta.
    await db.update(webOrders).set({ customerId: null }).where(eq(webOrders.customerId, id));
    await db.delete(customerSessions).where(eq(customerSessions.customerId, id));
    await db.delete(customers).where(eq(customers.id, id));
    res.json({ ok: true });
  });

  /**
   * Para "me olvidé la contraseña": genera una contraseña temporal que el admin
   * le pasa al cliente (que después la cambia desde Mi cuenta). Se muestra una sola vez.
   */
  router.post("/admin/customers/:id/reset-password", requirePerm("clientes"), async (req, res) => {
    const id = Number(req.params.id);
    const db = await getDb();
    if (!db || !Number.isFinite(id)) {
      res.status(400).json({ error: "Cliente inválido" });
      return;
    }
    const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    const bytes = crypto.randomBytes(10);
    const temp = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    await db.update(customers).set({ passwordHash: await hashPassword(temp) }).where(eq(customers.id, id));
    await db.delete(customerSessions).where(eq(customerSessions.customerId, id));
    res.json({ ok: true, password: temp });
  });

  router.get("/admin/orders", requirePerm("clientes"), async (_req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const rows = await db.select().from(webOrders).orderBy(desc(webOrders.createdAt)).limit(2000);
    res.json({ orders: await ordersWithItems(rows), statuses: ORDER_STATUSES });
  });

  router.put("/admin/orders/:id", requirePerm("clientes"), async (req, res) => {
    const id = Number(req.params.id);
    const db = await getDb();
    if (!db || !Number.isFinite(id)) {
      res.status(400).json({ error: "Pedido inválido" });
      return;
    }
    const patch: Partial<typeof webOrders.$inferInsert> = {};
    if (req.body?.status !== undefined) {
      const status = String(req.body.status);
      if (!STATUS_VALUES.has(status)) {
        res.status(400).json({ error: "Estado inválido" });
        return;
      }
      patch.status = status;
    }
    if (req.body?.trackingCode !== undefined) patch.trackingCode = clean(req.body.trackingCode, 80) || null;
    if (req.body?.adminNote !== undefined) patch.adminNote = clean(req.body.adminNote, 1000) || null;
    if (!Object.keys(patch).length) {
      res.status(400).json({ error: "Nada para actualizar" });
      return;
    }
    await db.update(webOrders).set(patch).where(eq(webOrders.id, id));
    res.json({ ok: true });
  });

  return router;
}
