import { and, desc, eq, inArray } from "drizzle-orm";
import { Router } from "express";
import { products, stockAlerts } from "../drizzle/schema";
import { requireAdmin, requirePerm } from "./admin";
import { getDb } from "./db";
import { sheetsToXlsx, type XlsxCell } from "./reports";

/**
 * Avisos de stock: el cliente deja nombre, apellido, email y teléfono en un
 * producto sin stock; la tienda ve cuántos interesados hay por producto y les
 * avisa por WhatsApp o email cuando ingresa mercadería.
 */

const clean = (value: unknown, max: number) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Límite simple por IP para evitar abusos del formulario público.
const hits = new Map<string, { count: number; reset: number }>();
function tooMany(ip: string) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + 60 * 60 * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 20;
}

export function createStockAlertsRouter() {
  const router = Router();

  router.post("/public/stock-alerts", async (req, res) => {
    const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0].trim();
    if (tooMany(ip)) {
      res.status(429).json({ error: "Demasiados pedidos. Probá de nuevo más tarde." });
      return;
    }
    const body = req.body ?? {};
    if (clean(body.website, 50)) {
      res.json({ ok: true }); // trampa para bots
      return;
    }
    const slug = clean(body.slug, 200);
    const firstName = clean(body.firstName, 80);
    const lastName = clean(body.lastName, 80);
    const email = clean(body.email, 160).toLowerCase();
    const phone = clean(body.phone, 40);
    const variant = clean(body.variant, 80) || null;
    const digits = phone.replace(/\D/g, "");
    if (!slug) {
      res.status(400).json({ error: "Producto inválido" });
      return;
    }
    if (!firstName || !lastName) {
      res.status(400).json({ error: "Completá nombre y apellido" });
      return;
    }
    if (!EMAIL.test(email)) {
      res.status(400).json({ error: "Revisá el email" });
      return;
    }
    if (digits.length < 8 || digits.length > 15) {
      res.status(400).json({ error: "Revisá el teléfono (con código de área)" });
      return;
    }
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "No disponible en este momento" });
      return;
    }
    try {
      const [product] = await db
        .select({ id: products.id, name: products.name, brand: products.brand })
        .from(products)
        .where(eq(products.slug, slug))
        .limit(1);
      if (!product) {
        res.status(404).json({ error: "Producto no encontrado" });
        return;
      }
      const productId = product.id;
      const existing = await db
        .select({ id: stockAlerts.id, variant: stockAlerts.variant })
        .from(stockAlerts)
        .where(and(eq(stockAlerts.productId, productId), eq(stockAlerts.email, email), eq(stockAlerts.status, "pendiente")));
      const same = existing.find((row) => (row.variant ?? null) === variant);
      if (same) {
        await db.update(stockAlerts).set({ firstName, lastName, phone }).where(eq(stockAlerts.id, same.id));
      } else {
        await db.insert(stockAlerts).values({
          productId,
          productName: product.name,
          brand: product.brand,
          variant,
          firstName,
          lastName,
          email,
          phone,
        });
      }
      res.json({ ok: true });
    } catch (error) {
      console.error("[avisos] Error al guardar:", error);
      res.status(500).json({ error: "No se pudo guardar el aviso" });
    }
  });

  async function loadAlerts() {
    const db = await getDb();
    if (!db) return null;
    const rows = await db.select().from(stockAlerts).orderBy(desc(stockAlerts.createdAt)).limit(5000);
    const ids = Array.from(new Set(rows.map((row) => row.productId)));
    const stock = ids.length
      ? await db
          .select({ id: products.id, stock: products.stock, slug: products.slug })
          .from(products)
          .where(inArray(products.id, ids))
      : [];
    const byId = new Map(stock.map((row) => [row.id, row]));
    const alerts = rows.map((row) => ({
      ...row,
      stock: byId.get(row.productId)?.stock ?? null,
      slug: byId.get(row.productId)?.slug ?? null,
      deleted: !byId.has(row.productId),
    }));
    const groups = new Map<number, { productId: number; productName: string; brand: string | null; slug: string | null; stock: number | null; pending: number; notified: number; total: number; lastAt: Date }>();
    for (const alert of alerts) {
      const group = groups.get(alert.productId) ?? {
        productId: alert.productId,
        productName: alert.productName,
        brand: alert.brand,
        slug: alert.slug,
        stock: alert.stock,
        pending: 0,
        notified: 0,
        total: 0,
        lastAt: alert.createdAt,
      };
      group.total += 1;
      if (alert.status === "pendiente") group.pending += 1;
      else group.notified += 1;
      if (alert.createdAt > group.lastAt) group.lastAt = alert.createdAt;
      groups.set(alert.productId, group);
    }
    const products_ = Array.from(groups.values()).sort(
      (a, b) => Number((b.stock ?? 0) > 0 && b.pending > 0) - Number((a.stock ?? 0) > 0 && a.pending > 0) || b.pending - a.pending || b.total - a.total,
    );
    const summary = {
      total: alerts.length,
      pending: alerts.filter((a) => a.status === "pendiente").length,
      notified: alerts.filter((a) => a.status !== "pendiente").length,
      people: new Set(alerts.map((a) => a.email)).size,
      readyToNotify: alerts.filter((a) => a.status === "pendiente" && (a.stock ?? 0) > 0).length,
    };
    return { alerts, products: products_, summary };
  }

  router.get("/admin/stock-alerts", requirePerm("interesados"), async (_req, res) => {
    try {
      const data = await loadAlerts();
      if (!data) {
        res.status(503).json({ error: "Base de datos no disponible" });
        return;
      }
      res.json(data);
    } catch (error) {
      console.error("[avisos] Error al listar:", error);
      res.status(500).json({ error: "No se pudieron cargar los avisos" });
    }
  });

  /** Marca avisos como avisados (o los vuelve a pendiente). Body: { ids: number[], status }. */
  router.post("/admin/stock-alerts/status", requirePerm("interesados"), async (req, res) => {
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number).filter((n: number) => Number.isFinite(n) && n > 0).slice(0, 2000);
    const status = req.body?.status === "pendiente" ? "pendiente" : "avisado";
    const db = await getDb();
    if (!db || !ids.length) {
      res.status(400).json({ error: "Sin avisos para actualizar" });
      return;
    }
    await db
      .update(stockAlerts)
      .set({ status, notifiedAt: status === "avisado" ? new Date() : null })
      .where(inArray(stockAlerts.id, ids));
    res.json({ ok: true, updated: ids.length });
  });

  router.delete("/admin/stock-alerts/:id", requirePerm("interesados"), async (req, res) => {
    const id = Number(req.params.id);
    const db = await getDb();
    if (!db || !Number.isFinite(id)) {
      res.status(400).json({ error: "Aviso inválido" });
      return;
    }
    await db.delete(stockAlerts).where(eq(stockAlerts.id, id));
    res.json({ ok: true });
  });

  router.get("/admin/stock-alerts/export.xlsx", requirePerm("interesados"), async (_req, res) => {
    const data = await loadAlerts();
    if (!data) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const h = (v: string): XlsxCell => ({ v, s: 1 });
    const when = (d: Date | null) =>
      d
        ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" }).format(new Date(d))
        : "";
    const productRows: XlsxCell[][] = [
      [{ v: "Padel Store MDQ · Interesados por producto", s: 5 }],
      [`Generado: ${when(new Date())} · ${data.summary.total} pedidos de aviso de ${data.summary.people} personas`],
      [],
      [h("Producto"), h("Marca"), h("Stock actual"), h("Pendientes"), h("Avisados"), h("Total"), h("Último pedido")],
      ...data.products.map((p) => [p.productName, p.brand ?? "", p.stock ?? "Borrado", p.pending, p.notified, p.total, when(p.lastAt)]),
    ];
    const alertRows: XlsxCell[][] = [
      [h("Fecha"), h("Producto"), h("Marca"), h("Talle / variante"), h("Nombre"), h("Apellido"), h("Email"), h("Teléfono"), h("Estado"), h("Avisado el"), h("Stock actual")],
      ...data.alerts.map((a) => [
        when(a.createdAt),
        a.productName,
        a.brand ?? "",
        a.variant ?? "",
        a.firstName,
        a.lastName,
        a.email,
        a.phone,
        a.status === "pendiente" ? "Pendiente" : "Avisado",
        when(a.notifiedAt),
        a.stock ?? "Borrado",
      ]),
    ];
    res.set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.set("Content-Disposition", `attachment; filename="interesados-stock.xlsx"`);
    res.send(
      sheetsToXlsx([
        { name: "Por producto", rows: productRows, widths: [46, 16, 12, 12, 10, 8, 18], freezeRow: 4 },
        { name: "Interesados", rows: alertRows, widths: [16, 44, 14, 14, 16, 16, 30, 18, 12, 16, 12], freezeRow: 1 },
      ]),
    );
  });

  return router;
}
