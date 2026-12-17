import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createAdminRouter } from "../admin";
import { createPosRouter } from "../pos";
import { createStockAlertsRouter } from "../stockAlerts";
import { createStockCountsRouter } from "../stockCounts";
import { createCustomersRouter } from "../customers";
import { createSiteImagesRouter, siteImagesFromEnv } from "../siteImages";
import { importFromEnv } from "../shopifyImport";
import { importBackupIfEmpty } from "../importBackup";
import { ensureSchema } from "../migrations";
import { downloadExternalImages } from "../downloadImages";
import { ensureImageFilesTable } from "../imageStore";
import { migrateImagesToBucket } from "../migrateImagesToBucket";
import { serveStatic, setupVite } from "./vite";
import { installComingSoon } from "../comingSoon";
import { createStaffRouter } from "../staffRouter";
import { brandVideos, createBrandVideosRouter } from "../brandVideos";

// Un error suelto en una consulta no debe tirar abajo toda la tienda.
process.on("unhandledRejection", (error) => {
  console.error("[servidor] Error no controlado:", error);
});

async function startServer() {
  await importBackupIfEmpty().catch(error => console.error("[backup] Falló la importación:", error));
  await ensureSchema().catch(error => console.error("[esquema] No se pudo actualizar:", error));
  await ensureImageFilesTable().catch(error => console.error("[esquema] product_image_files:", error));

  const app = express();
  const server = createServer(app);
  // Body parser con límite amplio para la subida de fotos desde el admin
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  installComingSoon(app);
  app.use("/api", createAdminRouter());
  app.use("/api", createStaffRouter());
  app.use("/api", createBrandVideosRouter());
  setTimeout(() => void brandVideos().catch(() => undefined), 5000);
  app.use("/api", createPosRouter());
  app.use("/api", createStockAlertsRouter());
  app.use("/api", createStockCountsRouter());
  app.use("/api", createSiteImagesRouter());
  app.use("/api", createCustomersRouter());

  // En desarrollo usa Vite; en producción sirve los archivos compilados
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on port ${port}`);
    // En segundo plano: el sitio ya responde mientras se bajan las fotos
    void downloadExternalImages().catch(error => console.error("[fotos] Error:", error));
    void importFromEnv();
    void siteImagesFromEnv();
    if (process.env.MIGRATE_IMAGES_TO_BUCKET === "1") {
      void migrateImagesToBucket()?.catch(error => console.error("[fotos→bucket] Error:", error));
    }
  });
}

startServer().catch(error => { console.error(error); process.exit(1); });
