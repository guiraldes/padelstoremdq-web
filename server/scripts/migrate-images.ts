import "dotenv/config";
import { migrateImagesToBucket } from "../migrateImagesToBucket";

// Copia única de las fotos de la base al bucket. Termina sola al acabar.
migrateImagesToBucket()
  .then((result) => {
    console.log("[fotos→bucket] Fin del proceso", JSON.stringify(result ?? {}));
    process.exit(result && result.ok && result.failed === 0 ? 0 : 1);
  })
  .catch((error) => {
    console.error("[fotos→bucket] Error:", error);
    process.exit(1);
  });
