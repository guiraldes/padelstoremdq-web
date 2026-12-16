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
    const [tagsCol] = await conn.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'tags'",
    );
    if (!(tagsCol as unknown[]).length) {
      await conn.query("ALTER TABLE `products` ADD COLUMN `tags` json DEFAULT NULL");
      console.log("[esquema] Columna tags agregada a products");
    }
    const [barcodeCol] = await conn.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'barcodes'",
    );
    if (!(barcodeCol as unknown[]).length) {
      await conn.query("ALTER TABLE `products` ADD COLUMN `barcodes` json DEFAULT NULL");
      console.log("[esquema] Columna barcodes agregada a products");
    }
    // Índice por producto en las fotos: acelera la tienda y evita bloqueos al borrar.
    const [imgIdx] = await conn.query(
      "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_images' AND COLUMN_NAME = 'productId' LIMIT 1",
    );
    if (!(imgIdx as unknown[]).length) {
      await conn.query("ALTER TABLE `product_images` ADD INDEX `product_images_productId` (`productId`)");
      console.log("[esquema] Índice agregado a product_images.productId");
    }
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `site_settings` (`key` varchar(64) NOT NULL, `value` json DEFAULT NULL, `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (`key`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `sales` (`id` int NOT NULL AUTO_INCREMENT, `paymentMethod` varchar(30) NOT NULL, `currency` varchar(3) NOT NULL DEFAULT 'ARS', `rate` decimal(10,4) DEFAULT NULL, `subtotal` int NOT NULL, `discountPct` int NOT NULL DEFAULT 0, `total` int NOT NULL, `totalUsd` decimal(12,2) DEFAULT NULL, `itemsCount` int NOT NULL DEFAULT 0, `customerName` varchar(120) DEFAULT NULL, `customerPhone` varchar(40) DEFAULT NULL, `note` text, `status` varchar(12) NOT NULL DEFAULT 'ok', `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (`id`), KEY `sales_createdAt` (`createdAt`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `sale_items` (`id` int NOT NULL AUTO_INCREMENT, `saleId` int NOT NULL, `productId` int NOT NULL, `name` varchar(200) NOT NULL, `brand` varchar(80) DEFAULT NULL, `size` varchar(40) DEFAULT NULL, `qty` int NOT NULL, `unitPrice` int NOT NULL, PRIMARY KEY (`id`), KEY `sale_items_saleId` (`saleId`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `stock_alerts` (`id` int NOT NULL AUTO_INCREMENT, `productId` int NOT NULL, `productName` varchar(200) NOT NULL, `brand` varchar(80) DEFAULT NULL, `variant` varchar(80) DEFAULT NULL, `firstName` varchar(80) NOT NULL, `lastName` varchar(80) NOT NULL, `email` varchar(160) NOT NULL, `phone` varchar(40) NOT NULL, `status` varchar(12) NOT NULL DEFAULT 'pendiente', `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, `notifiedAt` timestamp NULL DEFAULT NULL, PRIMARY KEY (`id`), KEY `stock_alerts_productId` (`productId`), KEY `stock_alerts_status` (`status`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `staff_users` (`id` int NOT NULL AUTO_INCREMENT, `username` varchar(60) NOT NULL, `name` varchar(120) NOT NULL, `passwordHash` varchar(200) NOT NULL, `permissions` json DEFAULT NULL, `active` tinyint(1) NOT NULL DEFAULT 1, `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, `lastLoginAt` timestamp NULL DEFAULT NULL, PRIMARY KEY (`id`), UNIQUE KEY `staff_users_username` (`username`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `stock_counts` (`id` int NOT NULL AUTO_INCREMENT, `name` varchar(120) NOT NULL, `category` varchar(40) DEFAULT NULL, `status` varchar(12) NOT NULL DEFAULT 'abierto', `applied` tinyint(1) NOT NULL DEFAULT 0, `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, `closedAt` timestamp NULL DEFAULT NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `stock_count_items` (`id` int NOT NULL AUTO_INCREMENT, `countId` int NOT NULL, `productId` int NOT NULL, `counted` int NOT NULL DEFAULT 0, `expected` int DEFAULT NULL, `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (`id`), UNIQUE KEY `stock_count_item` (`countId`,`productId`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `customers` (`id` int NOT NULL AUTO_INCREMENT, `firstName` varchar(80) NOT NULL, `lastName` varchar(80) NOT NULL, `email` varchar(160) NOT NULL, `phone` varchar(40) NOT NULL, `passwordHash` varchar(255) NOT NULL, `address` varchar(200) DEFAULT NULL, `city` varchar(80) DEFAULT NULL, `province` varchar(80) DEFAULT NULL, `postalCode` varchar(12) DEFAULT NULL, `marketingOptIn` tinyint(1) NOT NULL DEFAULT 0, `marketingOptInAt` timestamp NULL DEFAULT NULL, `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, `lastLoginAt` timestamp NULL DEFAULT NULL, PRIMARY KEY (`id`), UNIQUE KEY `customers_email` (`email`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `customer_sessions` (`id` int NOT NULL AUTO_INCREMENT, `customerId` int NOT NULL, `tokenHash` varchar(64) NOT NULL, `expiresAt` timestamp NOT NULL, `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (`id`), UNIQUE KEY `customer_sessions_token` (`tokenHash`), KEY `customer_sessions_customer` (`customerId`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `web_orders` (`id` int NOT NULL AUTO_INCREMENT, `customerId` int DEFAULT NULL, `guest` tinyint(1) NOT NULL DEFAULT 0, `firstName` varchar(80) NOT NULL, `lastName` varchar(80) NOT NULL, `email` varchar(160) DEFAULT NULL, `phone` varchar(40) NOT NULL, `delivery` varchar(12) NOT NULL, `address` varchar(200) DEFAULT NULL, `city` varchar(80) DEFAULT NULL, `province` varchar(80) DEFAULT NULL, `postalCode` varchar(12) DEFAULT NULL, `note` text, `subtotal` int NOT NULL, `total` int NOT NULL, `itemsCount` int NOT NULL DEFAULT 0, `currencyView` varchar(3) NOT NULL DEFAULT 'ARS', `rate` varchar(20) DEFAULT NULL, `status` varchar(16) NOT NULL DEFAULT 'nuevo', `trackingCode` varchar(80) DEFAULT NULL, `adminNote` text, `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (`id`), KEY `web_orders_customer` (`customerId`), KEY `web_orders_createdAt` (`createdAt`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
    await conn.query(
      "CREATE TABLE IF NOT EXISTS `web_order_items` (`id` int NOT NULL AUTO_INCREMENT, `orderId` int NOT NULL, `productSlug` varchar(160) NOT NULL, `name` varchar(200) NOT NULL, `brand` varchar(80) DEFAULT NULL, `size` varchar(40) DEFAULT NULL, `color` varchar(60) DEFAULT NULL, `qty` int NOT NULL, `unitPrice` int NOT NULL, PRIMARY KEY (`id`), KEY `web_order_items_order` (`orderId`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    );
  } finally {
    await conn.end();
  }
}
