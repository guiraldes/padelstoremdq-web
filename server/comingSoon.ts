import type { Express, NextFunction, Request, Response } from "express";
import { isAdminRequest, readLaunch } from "./admin";
import { COMING_SOON_HTML } from "./comingSoonHtml";

/** Rutas que siguen funcionando con el sitio en construcción. */
const OPEN_PREFIXES = ["/api", "/admin", "/pos", "/assets", "/img", "/products", "/uploads"];

/**
 * Modo construcción: a quien no inició sesión como administrador se le muestra la pantalla
 * "Nos estamos renovando" en lugar de cualquier página del sitio. El panel (/admin), la caja (/pos)
 * y la API siguen funcionando con su propio login.
 */
export function installComingSoon(app: Express) {
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const path = req.path;
    if (OPEN_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return next();
    // archivos estáticos (íconos, manifest, robots, etc.), salvo las páginas HTML
    if (/\.[a-z0-9]{2,5}$/i.test(path) && !/\.html?$/i.test(path)) return next();
    try {
      const launch = await readLaunch();
      if (!launch.enabled || (await isAdminRequest(req))) return next();
      res
        .status(200)
        .set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" })
        .send(COMING_SOON_HTML.replace("__OPEN_AT__", launch.openAt));
    } catch {
      next();
    }
  });
}
