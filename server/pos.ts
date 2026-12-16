import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { Router } from "express";
import { products, saleItems, sales } from "../drizzle/schema";
import { requireAdmin, requirePerm } from "./admin";
import { getOfficialUsdRate } from "./bcra";
import { getDb } from "./db";
import { sheetsToXlsx, type XlsxCell } from "./reports";

const METHOD_LABELS: Record<string, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  debito: "Débito",
  credito: "Crédito",
  mercadopago: "Mercado Pago",
  dolares: "Dólares",
};

/**
 * Punto de venta del local. Usa la misma base que la tienda: cada venta descuenta
 * stock al instante y una anulación lo devuelve.
 */

export const PAYMENT_METHODS = ["efectivo", "transferencia", "debito", "credito", "mercadopago", "dolares"] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];

type IncomingItem = { productId: number; qty: number; unitPrice: number; size?: string | null };

const clampInt = (value: unknown, min: number, max: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

const text = (value: unknown, max: number) => {
  const v = String(value ?? "").trim().slice(0, max);
  return v || null;
};

/** Día en horario de Argentina (UTC-3) → rango UTC [desde, hasta). */
function dayRange(dateText: string | undefined, days = 1) {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dateText ?? "")
    ? new Date(`${dateText}T00:00:00-03:00`)
    : new Date(
        `${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())}T00:00:00-03:00`,
      );
  const end = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return { start: base, end };
}

export function createPosRouter() {
  const router = Router();

  router.post("/pos/sales", requirePerm("caja"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const method = String(body.paymentMethod ?? "") as PaymentMethod;
    if (!PAYMENT_METHODS.includes(method)) {
      res.status(400).json({ error: "Elegí un medio de pago" });
      return;
    }
    const rawItems = Array.isArray(body.items) ? (body.items as IncomingItem[]) : [];
    const items = rawItems
      .map((item) => ({
        productId: clampInt(item.productId, 0, 2_000_000_000),
        qty: clampInt(item.qty, 0, 999),
        unitPrice: clampInt(item.unitPrice, 0, 2_000_000_000),
        size: text(item.size, 40),
      }))
      .filter((item) => item.productId > 0 && item.qty > 0);
    if (!items.length) {
      res.status(400).json({ error: "La venta no tiene productos" });
      return;
    }
    const discountPct = clampInt(body.discountPct, 0, 90);
    const allowNoStock = Boolean(body.allowNoStock);
    const exchange = await getOfficialUsdRate();

    try {
      const result = await db.transaction(async (tx) => {
        const ids = [...new Set(items.map((item) => item.productId))];
        const rows = await tx
          .select({ id: products.id, name: products.name, brand: products.brand, stock: products.stock })
          .from(products)
          .where(inArray(products.id, ids))
          .for("update");
        const byId = new Map(rows.map((row) => [row.id, row]));

        const needed = new Map<number, number>();
        for (const item of items) needed.set(item.productId, (needed.get(item.productId) ?? 0) + item.qty);
        const missing = items.find((item) => !byId.has(item.productId));
        if (missing) return { error: "Un producto de la venta ya no existe" } as const;
        if (!allowNoStock) {
          const short = [...needed.entries()].filter(([id, qty]) => (byId.get(id)?.stock ?? 0) < qty);
          if (short.length) {
            return {
              error: `Sin stock suficiente: ${short
                .map(([id]) => `${byId.get(id)!.name} (hay ${byId.get(id)!.stock})`)
                .join(", ")}`,
              noStock: true,
            } as const;
          }
        }

        const subtotal = items.reduce((total, item) => total + item.unitPrice * item.qty, 0);
        const total = Math.round(subtotal * (1 - discountPct / 100));
        const totalUsd = exchange.rate > 0 ? (total / exchange.rate).toFixed(2) : null;

        const [inserted] = await tx.insert(sales).values({
          paymentMethod: method,
          currency: method === "dolares" ? "USD" : "ARS",
          rate: exchange.rate > 0 ? exchange.rate.toFixed(4) : null,
          subtotal,
          discountPct,
          total,
          totalUsd,
          itemsCount: items.reduce((t, item) => t + item.qty, 0),
          customerName: text(body.customerName, 120),
          customerPhone: text(body.customerPhone, 40),
          note: text(body.note, 1000),
        });
        const saleId = Number(inserted.insertId);
        await tx.insert(saleItems).values(
          items.map((item) => ({
            saleId,
            productId: item.productId,
            name: byId.get(item.productId)!.name,
            brand: byId.get(item.productId)!.brand,
            size: item.size,
            qty: item.qty,
            unitPrice: item.unitPrice,
          })),
        );
        for (const [id, qty] of needed) {
          await tx
            .update(products)
            .set({ stock: sql`GREATEST(0, ${products.stock} - ${qty})` })
            .where(eq(products.id, id));
        }
        return { ok: true, saleId, total, totalUsd } as const;
      });
      if ("error" in result) {
        res.status(result.noStock ? 409 : 400).json(result);
        return;
      }
      res.json(result);
    } catch (error) {
      console.error("[pos] No se pudo registrar la venta:", error);
      res.status(500).json({ error: "No se pudo registrar la venta" });
    }
  });

  async function loadSales(start: Date, end: Date) {
    const db = await getDb();
    if (!db) return null;
    const list = await db
      .select()
      .from(sales)
      .where(and(gte(sales.createdAt, start), lt(sales.createdAt, end)))
      .orderBy(desc(sales.id));
    const ids = list.map((sale) => sale.id);
    const items = ids.length ? await db.select().from(saleItems).where(inArray(saleItems.saleId, ids)) : [];
    const bySale = new Map<number, typeof items>();
    for (const item of items) {
      const group = bySale.get(item.saleId) ?? [];
      group.push(item);
      bySale.set(item.saleId, group);
    }
    const valid = list.filter((sale) => sale.status === "ok");
    const byMethod: Record<string, { count: number; total: number }> = {};
    for (const sale of valid) {
      const entry = byMethod[sale.paymentMethod] ?? { count: 0, total: 0 };
      entry.count += 1;
      entry.total += sale.total;
      byMethod[sale.paymentMethod] = entry;
    }
    // Productos más vendidos (solo ventas no anuladas)
    const validIds = new Set(valid.map((sale) => sale.id));
    const top = new Map<string, { name: string; brand: string | null; qty: number; total: number }>();
    for (const item of items) {
      if (!validIds.has(item.saleId)) continue;
      const key = `${item.productId}`;
      const entry = top.get(key) ?? { name: item.name, brand: item.brand, qty: 0, total: 0 };
      entry.qty += item.qty;
      entry.total += item.qty * item.unitPrice;
      top.set(key, entry);
    }
    return {
      from: start.toISOString(),
      to: end.toISOString(),
      summary: {
        count: valid.length,
        cancelled: list.length - valid.length,
        total: valid.reduce((t, sale) => t + sale.total, 0),
        units: valid.reduce((t, sale) => t + sale.itemsCount, 0),
        byMethod,
      },
      topProducts: [...top.values()].sort((a, b) => b.qty - a.qty || b.total - a.total).slice(0, 15),
      sales: list.map((sale) => ({ ...sale, items: bySale.get(sale.id) ?? [] })),
    };
  }

  router.get("/pos/sales", requirePerm("ventas"), async (req, res) => {
    const days = clampInt(req.query.dias ?? 1, 1, 366);
    const { start, end } = dayRange(String(req.query.fecha ?? ""), days);
    const data = await loadSales(start, end);
    if (!data) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    res.json(data);
  });

  router.get("/pos/sales/export.xlsx", requirePerm("ventas"), async (req, res) => {
    const days = clampInt(req.query.dias ?? 1, 1, 366);
    const fecha = String(req.query.fecha ?? "");
    const { start, end } = dayRange(fecha, days);
    const data = await loadSales(start, end);
    if (!data) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const h = (v: string): XlsxCell => ({ v, s: 1 });
    const ars = (v: number): XlsxCell => ({ v, s: 2 });
    const when = (d: Date) =>
      new Intl.DateTimeFormat("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(d));
    const salesRows: XlsxCell[][] = [
      [h("N°"), h("Fecha"), h("Medio de pago"), h("Productos"), h("Unidades"), h("Subtotal"), h("Desc. %"), h("Total"), h("Cliente"), h("Teléfono"), h("Estado"), h("Nota")],
      ...data.sales.map((sale) => [
        sale.id,
        when(sale.createdAt),
        METHOD_LABELS[sale.paymentMethod] ?? sale.paymentMethod,
        sale.items.map((item) => `${item.qty} x ${item.name}${item.size ? ` (talle ${item.size})` : ""}`).join(" · "),
        sale.itemsCount,
        ars(sale.subtotal),
        sale.discountPct,
        ars(sale.total),
        sale.customerName ?? "",
        sale.customerPhone ?? "",
        sale.status === "ok" ? "OK" : "Anulada",
        sale.note ?? "",
      ]),
    ];
    const itemRows: XlsxCell[][] = [
      [h("N° venta"), h("Fecha"), h("Producto"), h("Marca"), h("Talle"), h("Cant."), h("Precio unit."), h("Importe"), h("Estado")],
      ...data.sales.flatMap((sale) =>
        sale.items.map((item) => [
          sale.id,
          when(sale.createdAt),
          item.name,
          item.brand ?? "",
          item.size ?? "",
          item.qty,
          ars(item.unitPrice),
          ars(item.unitPrice * item.qty),
          sale.status === "ok" ? "OK" : "Anulada",
        ]),
      ),
    ];
    const summaryRows: XlsxCell[][] = [
      [{ v: "Padel Store MDQ · Ventas del local", s: 5 }],
      [`Período: ${when(start)} a ${when(new Date(end.getTime() - 60000))}`],
      [],
      [h("Medio de pago"), h("Ventas"), h("Total")],
      ...Object.entries(data.summary.byMethod).map(([key, value]) => [METHOD_LABELS[key] ?? key, value.count, ars(value.total)]),
      [{ v: "Total", s: 8 }, { v: data.summary.count, s: 8 }, { v: data.summary.total, s: 6 }],
      [],
      [`Unidades vendidas: ${data.summary.units} · Ventas anuladas: ${data.summary.cancelled}`],
    ];
    const name = `ventas-${fecha || "hoy"}-${days}d.xlsx`;
    res.set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.set("Content-Disposition", `attachment; filename="${name}"`);
    res.send(
      sheetsToXlsx([
        { name: "Resumen", rows: summaryRows, widths: [22, 12, 18] },
        { name: "Ventas", rows: salesRows, widths: [7, 16, 15, 60, 9, 14, 8, 14, 20, 16, 10, 30], freezeRow: 1 },
        { name: "Detalle", rows: itemRows, widths: [9, 16, 50, 16, 8, 7, 14, 14, 10], freezeRow: 1 },
      ]),
    );
  });

  router.post("/pos/sales/:id/anular", requirePerm("ventas"), async (req, res) => {
    const db = await getDb();
    if (!db) {
      res.status(503).json({ error: "Base de datos no disponible" });
      return;
    }
    const id = Number(req.params.id);
    try {
      const result = await db.transaction(async (tx) => {
        const [sale] = await tx.select().from(sales).where(eq(sales.id, id)).for("update");
        if (!sale) return "missing";
        if (sale.status !== "ok") return "done";
        const list = await tx.select().from(saleItems).where(eq(saleItems.saleId, id));
        for (const item of list) {
          await tx
            .update(products)
            .set({ stock: sql`${products.stock} + ${item.qty}` })
            .where(eq(products.id, item.productId));
        }
        await tx.update(sales).set({ status: "anulada" }).where(eq(sales.id, id));
        return "ok";
      });
      if (result === "missing") {
        res.status(404).json({ error: "Venta inexistente" });
        return;
      }
      res.json({ ok: true, alreadyCancelled: result === "done" });
    } catch (error) {
      console.error("[pos] No se pudo anular:", error);
      res.status(500).json({ error: "No se pudo anular la venta" });
    }
  });

  return router;
}
