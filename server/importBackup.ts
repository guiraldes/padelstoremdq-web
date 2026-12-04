import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

/**
 * Primera puesta en marcha: si la base está vacía y existe data/backup.sql
 * (exportado de Manus), lo carga una sola vez. Si ya hay productos, no hace nada.
 */
export async function importBackupIfEmpty() {
  const url = process.env.DATABASE_URL;
  const file = path.resolve(process.cwd(), "data", "backup.sql");
  if (!url || !fs.existsSync(file)) return;

  const conn = await mysql.createConnection({ uri: url, charset: "utf8mb4" });
  try {
    const [tables] = await conn.query("SHOW TABLES LIKE 'products'");
    if ((tables as unknown[]).length) {
      const [rows] = await conn.query("SELECT COUNT(*) AS n FROM products");
      if (Number((rows as { n: number }[])[0].n) > 0) return;
    }

    console.log("[backup] Base vacía: importando data/backup.sql…");
    const lines = fs.readFileSync(file, "utf8").split("\n");
    const statements: string[] = [];
    let statement = "";
    for (const line of lines) {
      if (!statement && (line.startsWith("--") || !line.trim())) continue;
      statement += (statement ? "\n" : "") + line;
      if (line.trimEnd().endsWith(";")) {
        statements.push(statement);
        statement = "";
      }
    }
    const inserts = statements.filter(s => s.startsWith("INSERT"));
    // Primero crea las tablas; después carga los datos en una sola transacción,
    // así un corte a mitad de camino no deja el catálogo incompleto.
    for (const s of statements) if (!s.startsWith("INSERT")) await conn.query(s);
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    await conn.beginTransaction();
    try {
      for (const s of inserts) await conn.query(s);
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    }
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    const count = inserts.length;
    console.log(`[backup] Listo: ${count} registros importados.`);
  } finally {
    await conn.end();
  }
}
