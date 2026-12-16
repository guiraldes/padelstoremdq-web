import type { Express, NextFunction, Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { readLaunch, sessionUser } from "./admin";
import { COMING_SOON_HTML } from "./comingSoonHtml";
import { isVisitor } from "./staffUsers";

/** Rutas que siguen funcionando con el sitio en construcción. */
const OPEN_PREFIXES = ["/api", "/admin", "/pos", "/assets", "/img", "/products", "/uploads"];

let indexCache: string | null = null;
function visitorIndex() {
  if (indexCache) return indexCache;
  const file = path.resolve(import.meta.dirname, "public", "index.html");
  if (!fs.existsSync(file)) return null;
  indexCache = fs
    .readFileSync(file, "utf-8")
    .replace("<head>", '<head><script>window.__PSM_VISITOR__=true</script><meta name="robots" content="noindex">');
  return indexCache;
}

/**
 * Modo construcción: a quien no inició sesión se le muestra la pantalla "Nos estamos renovando"
 * en lugar de cualquier página del sitio. El panel (/admin), la caja (/pos) y la API siguen
 * funcionando con su propio login. Los visitantes ven el sitio, marcado para ocultar precios.
 */
export function installComingSoon(app: Express) {
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const route = req.path;
    if (OPEN_PREFIXES.some((p) => route === p || route.startsWith(`${p}/`))) return next();
    // archivos estáticos (íconos, manifest, robots, etc.), salvo las páginas HTML
    if (/\.[a-z0-9]{2,5}$/i.test(route) && !/\.html?$/i.test(route)) return next();
    try {
      const [launch, user] = await Promise.all([readLaunch(), sessionUser(req)]);
      if (user && isVisitor(user) && process.env.NODE_ENV !== "development") {
        const html = visitorIndex();
        if (html) {
          res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).send(html);
          return;
        }
      }
      if (!launch.enabled || user) return next();
      res
        .status(200)
        .set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" })
        .send(COMING_SOON_HTML.replace("__OPEN_AT__", launch.openAt));
    } catch {
      next();
    }
  });
}
