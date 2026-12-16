import { eq } from "drizzle-orm";
import crypto from "node:crypto";
import { staffUsers } from "../drizzle/schema";
import { getDb } from "./db";

/** Permisos por tarea. El dueño (usuario de ADMIN_USER) tiene todos. */
export const PERMISSIONS = [
  "productos_editar",
  "costos",
  "caja",
  "ventas",
  "conteo",
  "clientes",
  "interesados",
  "sitio",
  "usuarios",
  "visitante",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export type SessionUser = {
  id: number; // 0 = dueño
  username: string;
  name: string;
  owner: boolean;
  permissions: Permission[];
};

export const cleanPermissions = (value: unknown): Permission[] =>
  Array.isArray(value) ? PERMISSIONS.filter((p) => value.includes(p)) : [];

/* ---------------- contraseñas (scrypt) ---------------- */

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = crypto.scryptSync(password, Buffer.from(salt, "base64url"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

/* ---------------- caché de usuarios (para validar sesiones rápido) ---------------- */

type StaffRow = typeof staffUsers.$inferSelect;
let cache: { at: number; byId: Map<number, StaffRow> } | null = null;

export function invalidateStaffCache() {
  cache = null;
}

export async function getStaffById(id: number): Promise<StaffRow | null> {
  if (!cache || Date.now() - cache.at > 10000) {
    const db = await getDb();
    const rows = db ? await db.select().from(staffUsers).catch(() => [] as StaffRow[]) : [];
    cache = { at: Date.now(), byId: new Map(rows.map((r) => [r.id, r])) };
  }
  return cache.byId.get(id) ?? null;
}

export async function getStaffByUsername(username: string): Promise<StaffRow | null> {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db.select().from(staffUsers).where(eq(staffUsers.username, username.toLowerCase())).limit(1);
  return row ?? null;
}

/** Sello que cambia si se cambia la contraseña: invalida las sesiones abiertas de ese usuario. */
export const passwordStamp = (row: StaffRow) => row.passwordHash.slice(-12);

export function toSessionUser(row: StaffRow): SessionUser {
  const permissions = cleanPermissions(row.permissions);
  // Un visitante solo mira la tienda: ningún otro permiso se aplica.
  return { id: row.id, username: row.username, name: row.name, owner: false, permissions: permissions.includes("visitante") ? ["visitante"] : permissions };
}

export const isVisitor = (user: SessionUser | null) => Boolean(user?.permissions.includes("visitante"));
