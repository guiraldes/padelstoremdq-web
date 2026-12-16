import {
  boolean,
  decimal,
  int,
  json,
  longtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export type ProductColorVariant = {
  name: string;
  hex: string;
  imageIndex: number;
};

export type ProductSizeGuide = {
  title: string;
  subtitle?: string;
  note?: string;
  diagramUrl?: string;
  columns: string[];
  rows: { label: string; values: string[] }[];
};

/**
 * Catálogo de Padel Store MDQ. El panel de administración escribe estas filas
 * y el sitio público las lee desde /api/public/catalog.
 */
export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  shortName: varchar("shortName", { length: 120 }).notNull(),
  category: varchar("category", { length: 40 }).notNull(),
  brand: varchar("brand", { length: 80 }).notNull(),
  price: int("price").notNull(),
  priceUsd: decimal("priceUsd", { precision: 10, scale: 4 }),
  priceUpdatedRate: decimal("priceUpdatedRate", { precision: 10, scale: 4 }),
  /** Costo del producto en USD. Privado: solo lo ve el administrador. */
  costUsd: decimal("costUsd", { precision: 10, scale: 4 }),
  /** Descuento extra por promoción, en % (0 = sin promo). */
  promoPct: int("promoPct").default(0).notNull(),
  /** Subcategorías del producto, p. ej. ["genero:hombre", "suela:clay", "economicas"]. */
  tags: json("tags").$type<string[]>(),
  /** Códigos de barras (EAN/UPC) o QR propios asignados al producto. */
  barcodes: json("barcodes").$type<string[]>(),
  priceOnRequest: boolean("priceOnRequest").default(false).notNull(),
  stock: int("stock").notNull().default(0),
  badge: varchar("badge", { length: 40 }),
  summary: text("summary").notNull(),
  description: text("description"),
  shape: varchar("shape", { length: 120 }),
  balance: varchar("balance", { length: 120 }),
  core: varchar("core", { length: 120 }),
  material: varchar("material", { length: 120 }),
  levels: json("levels").$type<string[]>(),
  sizes: json("sizes").$type<Array<number | string>>(),
  colors: json("colors").$type<ProductColorVariant[]>(),
  sizeGuide: json("sizeGuide").$type<ProductSizeGuide | null>(),
  specs: json("specs").$type<{ label: string; value: string }[]>(),
  featured: boolean("featured").default(false).notNull(),
  active: boolean("active").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProductRow = typeof products.$inferSelect;
export type InsertProductRow = typeof products.$inferInsert;

/**
 * Imágenes propias guardadas en base64 y referencias a fotos externas autorizadas.
 * El contenedor es efímero, por eso no se guardan archivos en disco local.
 */
export const productImages = mysqlTable("product_images", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull(),
  mime: varchar("mime", { length: 40 }).notNull(),
  data: longtext("data").notNull(),
  sourceUrl: varchar("sourceUrl", { length: 2048 }),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProductImageRow = typeof productImages.$inferSelect;

/** Ajustes editables del sitio (cinta superior, etc.). */
export const siteSettings = mysqlTable("site_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: json("value"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Ventas del punto de venta (local). Los importes se guardan en pesos. */
export const sales = mysqlTable("sales", {
  id: int("id").autoincrement().primaryKey(),
  paymentMethod: varchar("paymentMethod", { length: 30 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("ARS").notNull(),
  rate: decimal("rate", { precision: 10, scale: 4 }),
  subtotal: int("subtotal").notNull(),
  discountPct: int("discountPct").default(0).notNull(),
  total: int("total").notNull(),
  totalUsd: decimal("totalUsd", { precision: 12, scale: 2 }),
  itemsCount: int("itemsCount").default(0).notNull(),
  customerName: varchar("customerName", { length: 120 }),
  customerPhone: varchar("customerPhone", { length: 40 }),
  note: text("note"),
  status: varchar("status", { length: 12 }).default("ok").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const saleItems = mysqlTable("sale_items", {
  id: int("id").autoincrement().primaryKey(),
  saleId: int("saleId").notNull(),
  productId: int("productId").notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  brand: varchar("brand", { length: 80 }),
  size: varchar("size", { length: 40 }),
  qty: int("qty").notNull(),
  unitPrice: int("unitPrice").notNull(),
});

export type SaleRow = typeof sales.$inferSelect;
export type SaleItemRow = typeof saleItems.$inferSelect;

/** Clientes que pidieron aviso cuando vuelva a entrar stock de un producto. */
export const stockAlerts = mysqlTable("stock_alerts", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull(),
  productName: varchar("productName", { length: 200 }).notNull(),
  brand: varchar("brand", { length: 80 }),
  variant: varchar("variant", { length: 80 }),
  firstName: varchar("firstName", { length: 80 }).notNull(),
  lastName: varchar("lastName", { length: 80 }).notNull(),
  email: varchar("email", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  status: varchar("status", { length: 12 }).default("pendiente").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  notifiedAt: timestamp("notifiedAt"),
});

/** Conteos de inventario hechos con el lector (balances). */
export const stockCounts = mysqlTable("stock_counts", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  category: varchar("category", { length: 40 }),
  status: varchar("status", { length: 12 }).default("abierto").notNull(),
  applied: boolean("applied").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  closedAt: timestamp("closedAt"),
});

export const stockCountItems = mysqlTable("stock_count_items", {
  id: int("id").autoincrement().primaryKey(),
  countId: int("countId").notNull(),
  productId: int("productId").notNull(),
  counted: int("counted").default(0).notNull(),
  expected: int("expected"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Clientes registrados en la tienda web. La contraseña se guarda con scrypt (nunca en texto). */
export const customers = mysqlTable("customers", {
  id: int("id").autoincrement().primaryKey(),
  firstName: varchar("firstName", { length: 80 }).notNull(),
  lastName: varchar("lastName", { length: 80 }).notNull(),
  email: varchar("email", { length: 160 }).notNull().unique(),
  phone: varchar("phone", { length: 40 }).notNull(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  address: varchar("address", { length: 200 }),
  city: varchar("city", { length: 80 }),
  province: varchar("province", { length: 80 }),
  postalCode: varchar("postalCode", { length: 12 }),
  /** Aceptó recibir promociones (casilla sin marcar por defecto). */
  marketingOptIn: boolean("marketingOptIn").default(false).notNull(),
  marketingOptInAt: timestamp("marketingOptInAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastLoginAt: timestamp("lastLoginAt"),
});

export type CustomerRow = typeof customers.$inferSelect;

/** Sesiones abiertas de clientes. Solo se guarda el hash del token de la cookie. */
export const customerSessions = mysqlTable("customer_sessions", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Pedidos finalizados en la tienda web (con cuenta o como invitado). Importes en pesos. */
export const webOrders = mysqlTable("web_orders", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId"),
  guest: boolean("guest").default(false).notNull(),
  firstName: varchar("firstName", { length: 80 }).notNull(),
  lastName: varchar("lastName", { length: 80 }).notNull(),
  email: varchar("email", { length: 160 }),
  phone: varchar("phone", { length: 40 }).notNull(),
  delivery: varchar("delivery", { length: 12 }).notNull(),
  address: varchar("address", { length: 200 }),
  city: varchar("city", { length: 80 }),
  province: varchar("province", { length: 80 }),
  postalCode: varchar("postalCode", { length: 12 }),
  note: text("note"),
  /** Total de lista (precio con cuotas). */
  subtotal: int("subtotal").notNull(),
  /** Total con 20% OFF por transferencia. */
  total: int("total").notNull(),
  itemsCount: int("itemsCount").default(0).notNull(),
  currencyView: varchar("currencyView", { length: 3 }).default("ARS").notNull(),
  rate: varchar("rate", { length: 20 }),
  status: varchar("status", { length: 16 }).default("nuevo").notNull(),
  trackingCode: varchar("trackingCode", { length: 80 }),
  /** Nota interna: el cliente no la ve. */
  adminNote: text("adminNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type WebOrderRow = typeof webOrders.$inferSelect;

export const webOrderItems = mysqlTable("web_order_items", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  productSlug: varchar("productSlug", { length: 160 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  brand: varchar("brand", { length: 80 }),
  size: varchar("size", { length: 40 }),
  color: varchar("color", { length: 60 }),
  qty: int("qty").notNull(),
  unitPrice: int("unitPrice").notNull(),
});

/** Usuarios del panel y la caja, con permisos por tarea. El dueño (ADMIN_USER) no está acá. */
export const staffUsers = mysqlTable("staff_users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 60 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  passwordHash: varchar("passwordHash", { length: 200 }).notNull(),
  permissions: json("permissions").$type<string[]>(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  lastLoginAt: timestamp("lastLoginAt"),
});
