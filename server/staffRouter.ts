import { desc, eq } from "drizzle-orm";
import { Router } from "express";
import { staffUsers } from "../drizzle/schema";
import { requirePerm } from "./admin";
import { getDb } from "./db";
import { cleanPermissions, hashPassword, invalidateStaffCache, PERMISSIONS } from "./staffUsers";

const cleanUsername = (v: unknown) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 60);

const checkPassword = (v: unknown) => {
  const p = String(v ?? "");
  if (p.length < 8) throw new Error("La contraseña tiene que tener al menos 8 caracteres");
  return p;
};

export function createStaffRouter() {
  const router = Router();

  router.get("/admin/users", requirePerm("usuarios"), async (_req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const rows = await db.select().from(staffUsers).orderBy(desc(staffUsers.active), staffUsers.name);
    res.json({
      owner: process.env.ADMIN_USER?.trim() || "admin",
      permissions: PERMISSIONS,
      users: rows.map(({ passwordHash: _hidden, ...row }) => ({ ...row, permissions: cleanPermissions(row.permissions) })),
    });
  });

  router.post("/admin/users", requirePerm("usuarios"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    try {
      const username = cleanUsername(req.body?.username);
      const name = String(req.body?.name ?? "").trim().slice(0, 120);
      if (username.length < 3) throw new Error("El usuario tiene que tener al menos 3 letras o números");
      if (!name) throw new Error("Falta el nombre");
      if (username === (process.env.ADMIN_USER?.trim() || "admin").toLowerCase()) throw new Error("Ese usuario está reservado");
      const passwordHash = hashPassword(checkPassword(req.body?.password));
      await db.insert(staffUsers).values({ username, name, passwordHash, permissions: cleanPermissions(req.body?.permissions), active: true });
      invalidateStaffCache();
      res.json({ ok: true });
    } catch (error) {
      const msg = (error as { code?: string }).code === "ER_DUP_ENTRY" ? "Ya existe un usuario con ese nombre" : (error as Error).message;
      res.status(400).json({ error: msg });
    }
  });

  router.put("/admin/users/:id", requirePerm("usuarios"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    const id = Number(req.params.id);
    try {
      const patch: Partial<typeof staffUsers.$inferInsert> = {};
      if (req.body?.name !== undefined) patch.name = String(req.body.name).trim().slice(0, 120) || "Sin nombre";
      if (req.body?.permissions !== undefined) patch.permissions = cleanPermissions(req.body.permissions);
      if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
      if (req.body?.password) patch.passwordHash = hashPassword(checkPassword(req.body.password));
      if (!Object.keys(patch).length) throw new Error("No hay cambios");
      await db.update(staffUsers).set(patch).where(eq(staffUsers.id, id));
      invalidateStaffCache();
      res.json({ ok: true });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  router.delete("/admin/users/:id", requirePerm("usuarios"), async (req, res) => {
    const db = await getDb();
    if (!db) return void res.status(503).json({ error: "Base de datos no disponible" });
    await db.delete(staffUsers).where(eq(staffUsers.id, Number(req.params.id)));
    invalidateStaffCache();
    res.json({ ok: true });
  });

  return router;
}
