import mysql from "mysql2/promise";

/**
 * Ajustes de esquema que se aplican solos al arrancar (idempotentes).
 * Si algo falla, se informa en el log y el sitio sigue funcionando.
 */
export async function ensureSchema() {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  const conn = await mysql.createConnection({ uri: url, charset: "utf8mb4" });
  try {
    const [cols] = await conn.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'costUsd'",
    );
    if (!(cols as unknown[]).length) {
      await conn.query("ALTER TABLE `products` ADD COLUMN `costUsd` decimal(10,4) DEFAULT NULL");
      console.log("[esquema] Columna costUsd agregada a products");
    }
    const [promo] = await conn.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'promoPct'",
    );
    if (!(promo as unknown[]).length) {
      await conn.query("ALTER TABLE `products` ADD COLUMN `promoPct` int NOT NULL DEFAULT 0");
      console.log("[esquema] Columna promoPct agregada a products");
    }
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `site_settings` (`key` varchar(64) NOT NULL, `value` json DEFAULT NULL, `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (`key`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
  } finally {
    await conn.end();
  }
}
