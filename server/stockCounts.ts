import { and, desc, eq, inArray } from "drizzle-orm";
import { Router } from "express";
import { products, stockCountItems, stockCounts } from "../drizzle/schema";
import { can, requireAdmin, requirePerm } from "./admin";
import { getDb } from "./db";
import { sheetsToXlsx, type XlsxCell } from "./reports";

/**
 * Conteos de inventario: se escanea cada unidad con el lector y al cerrar se
 * comparan las cantidades contadas con el stock del sistema. Opcionalmente se
 * aplica lo contado como stock real.
 */

const toNum = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

async function loadCount(id: number) {
  const db = await getDb();
  if (!db) return null;
  const [count] = await db.select().from(stockCounts).where(eq(stockCounts.id, id)).limit(1);
  if (!count) return null;
  const items = await db.select().from(stockCountItems).where(eq(stockCountItems.countId, id));
  const ids = items.map((item) => item.productId);
  const prods = ids.length
    ? await db
        .select({
          id: products.id,
          name: products.name,
          brand: products.brand,
          category: products.category,
          stock: products.stock,
          costUsd: products.costUsd,
          priceUsd: products.priceUsd,
          price: products.price,
        })
        .from(products)
        .where(inArray(products.id, ids))
    : [];
  const byId = new Map(prods.map((p) => [p.id, p]));
  return {
    count,
    items: items
      .map((item) => {
        const p = byId.get(item.productId);
        const expected = count.status === "abierto" ? (p?.stock ?? 0) : (item.expected ?? 0);
        return {
          productId: item.productId,
          name: p?.name ?? "(producto borrado)",
          brand: p?.brand ?? "",
          category: p?.category ?? "",
          counted: item.counted,
          expected,
          diff: item.counted - expected,
          costUsd: toNum(p?.costUsd),
          priceUsd: toNum(p?.priceUsd),
          price: p?.price ?? 0,
          updatedAt: item.updatedAt,
        };
      })
      .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)),
  };
}

/** Productos del alcance del conteo que no se escanearon (stock esperado > 0). */
async function missingOf(countId: number, category: string | null) {
  const db = await getDb();
  if (!db) return [];
  const counted = await db.select({ productId: stockCountItems.productId }).from(stockCountItems).where(eq(stockCountItems.countId, countId));
  const seen = new Set(counted.map((c) => c.productId));
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand, category: products.category, stock: products.stock, costUsd: products.costUsd })
    .from(products)
    .where(category ? eq(products.category, category) : undefined);
  return rows.filter((row) => row.stock > 0 && !seen.has(row.id));
}

export function createStockCountsRouter() {
  const router = Router();

  router.get("/pos/counts", requirePerm("conteo"), async (_req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const counts = await db.select().from(stockCounts).orderBy(desc(stockCounts.id)).limit(50);
    const items = counts.length
      ? await db.select().from(stockCountItems).where(inArray(stockCountItems.countId, counts.map((c) => c.id)))
      : [];
    res.json({
      counts: counts.map((c) => {
        const mine = items.filter((i) => i.countId === c.id);
        return { ...c, products: mine.length, units: mine.reduce((t, i) => t + i.counted, 0) };
      }),
    });
  });

  router.post("/pos/counts", requirePerm("conteo"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const category = String(req.body?.category ?? "").trim() || null;
    const name =
      String(req.body?.name ?? "").trim().slice(0, 120) ||
      `Conteo ${new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short" }).format(new Date())}`;
    const [result] = await db.insert(stockCounts).values({ name, category });
    res.json({ ok: true, id: (result as { insertId: number }).insertId });
  });

  router.get("/pos/counts/:id", requirePerm("conteo"), async (req, res) => {
    const data = await loadCount(Number(req.params.id));
    if (!data) return void res.status(404).json({ error: "Conteo inexistente" });
    if (!can(req, "costos")) data.items.forEach((item) => (item.costUsd = null));
    const missing = await missingOf(data.count.id, data.count.category);
    res.json({ ...data, missing: missing.map((m) => ({ productId: m.id, name: m.name, brand: m.brand, expected: m.stock })) });
  });

  /** Suma (delta) o fija (set) la cantidad contada de un producto. */
  router.post("/pos/counts/:id/items", requirePerm("conteo"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const countId = Number(req.params.id);
    const productId = Number(req.body?.productId);
    const [count] = await db.select().from(stockCounts).where(eq(stockCounts.id, countId)).limit(1);
    if (!count) return void res.status(404).json({ error: "Conteo inexistente" });
    if (count.status !== "abierto") return void res.status(409).json({ error: "El conteo ya está cerrado" });
    if (!Number.isInteger(productId) || productId <= 0) return void res.status(400).json({ error: "Producto inválido" });
    const [existing] = await db
      .select()
      .from(stockCountItems)
      .where(and(eq(stockCountItems.countId, countId), eq(stockCountItems.productId, productId)))
      .limit(1);
    const set = toNum(req.body?.set);
    const delta = toNum(req.body?.delta) ?? 1;
    const counted = Math.max(0, Math.min(100000, Math.round(set !== null ? set : (existing?.counted ?? 0) + delta)));
    if (existing) {
      if (set !== null && counted === 0 && req.body?.remove) {
        await db.delete(stockCountItems).where(eq(stockCountItems.id, existing.id));
      } else {
        await db.update(stockCountItems).set({ counted }).where(eq(stockCountItems.id, existing.id));
      }
    } else {
      await db.insert(stockCountItems).values({ countId, productId, counted });
    }
    res.json({ ok: true, counted });
  });

  /**
   * Cierra el conteo. apply=true fija el stock de lo contado; zeroMissing=true además
   * pone en 0 los productos del alcance que no se escanearon.
   */
  router.post("/pos/counts/:id/close", requirePerm("conteo"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const id = Number(req.params.id);
    const data = await loadCount(id);
    if (!data) return void res.status(404).json({ error: "Conteo inexistente" });
    if (data.count.status !== "abierto") return void res.status(409).json({ error: "El conteo ya está cerrado" });
    const apply = Boolean(req.body?.apply);
    const zeroMissing = Boolean(req.body?.zeroMissing);
    const missing = zeroMissing ? await missingOf(id, data.count.category) : [];
    for (const item of data.items) {
      await db
        .update(stockCountItems)
        .set({ expected: item.expected })
        .where(and(eq(stockCountItems.countId, id), eq(stockCountItems.productId, item.productId)));
      if (apply) await db.update(products).set({ stock: item.counted }).where(eq(products.id, item.productId));
    }
    for (const m of missing) {
      await db.insert(stockCountItems).values({ countId: id, productId: m.id, counted: 0, expected: m.stock });
      if (apply) await db.update(products).set({ stock: 0 }).where(eq(products.id, m.id));
    }
    await db.update(stockCounts).set({ status: "cerrado", applied: apply, closedAt: new Date() }).where(eq(stockCounts.id, id));
    res.json({ ok: true, products: data.items.length + missing.length });
  });

  router.delete("/pos/counts/:id", requirePerm("conteo"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const id = Number(req.params.id);
    await db.delete(stockCountItems).where(eq(stockCountItems.countId, id));
    await db.delete(stockCounts).where(eq(stockCounts.id, id));
    res.json({ ok: true });
  });

  router.get("/pos/counts/:id/export.xlsx", requirePerm("conteo"), async (req, res) => {
    const data = await loadCount(Number(req.params.id));
    if (!data) return void res.status(404).json({ error: "Conteo inexistente" });
    const showCost = can(req, "costos");
    if (!showCost) data.items.forEach((item) => (item.costUsd = null));
    const missing = data.count.status === "abierto" ? await missingOf(data.count.id, data.count.category) : [];
    const rows = [
      ...data.items,
      ...missing.map((m) => ({
        productId: m.id,
        name: m.name,
        brand: m.brand,
        category: m.category,
        counted: 0,
        expected: m.stock,
        diff: -m.stock,
        costUsd: showCost ? toNum(m.costUsd) : null,
      })),
    ].sort((a, b) => a.diff - b.diff || a.name.localeCompare(b.name, "es"));
    const h = (v: string): XlsxCell => ({ v, s: 1 });
    const usd = (v: number | null): XlsxCell => ({ v, s: 3 });
    const totalCost = rows.reduce((t, r) => t + (r.costUsd ?? 0) * r.counted, 0);
    const diffCost = rows.reduce((t, r) => t + (r.costUsd ?? 0) * r.diff, 0);
    const sheet: XlsxCell[][] = [
      [{ v: `Padel Store MDQ · ${data.count.name}`, s: 5 }],
      [`Estado: ${data.count.status}${data.count.applied ? " (stock actualizado)" : ""} · Productos: ${rows.length} · Unidades contadas: ${rows.reduce((t, r) => t + r.counted, 0)}`],
      [`Inventario contado a costo: US$ ${totalCost.toFixed(2)} · Diferencia a costo: US$ ${diffCost.toFixed(2)}`],
      [],
      [h("ID"), h("Producto"), h("Marca"), h("Categoría"), h("Sistema"), h("Contado"), h("Diferencia"), h("Costo USD"), h("Contado a costo"), h("Dif. a costo")],
      ...rows.map((r) => [
        r.productId,
        r.name,
        r.brand,
        r.category,
        r.expected,
        r.counted,
        r.diff,
        usd(r.costUsd),
        usd(r.costUsd !== null ? Number((r.costUsd * r.counted).toFixed(2)) : null),
        usd(r.costUsd !== null ? Number((r.costUsd * r.diff).toFixed(2)) : null),
      ]),
    ];
    res.set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.set("Content-Disposition", `attachment; filename="conteo-${data.count.id}.xlsx"`);
    res.send(sheetsToXlsx([{ name: "Conteo", rows: sheet, widths: [7, 50, 16, 14, 9, 9, 11, 12, 15, 13], freezeRow: 5 }]));
  });

  return router;
}
