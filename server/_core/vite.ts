import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";
import { productShareHtml } from "../shareMeta";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    // Keep the file-serving limits of vite.config.ts; only the options above differ here.
    server: { ...viteConfig.server, ...serverOptions },
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        url.startsWith("/admin") ? "admin.html" : url.startsWith("/pos") ? "pos.html" : "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  app.use(express.static(distPath));

  // panel de administración: entrada separada del sitio público
  app.get(["/admin", "/admin/*"], (_req, res) => {
    res.sendFile(path.resolve(distPath, "admin.html"));
  });

  // punto de venta del local (app instalable)
  app.get(["/pos", "/pos/*"], (_req, res) => {
    res.sendFile(path.resolve(distPath, "pos.html"));
  });

  // the app's not-found page keeps a real 404 status for crawlers
  app.get("/404", (_req, res) => {
    res.status(404).sendFile(path.resolve(distPath, "index.html"));
  });

  // ficha de producto con vista previa para compartir (WhatsApp, Facebook, X)
  app.get("/producto/:slug", async (req, res) => {
    const file = path.resolve(distPath, "index.html");
    try {
      const template = await fs.promises.readFile(file, "utf-8");
      const proto = String(req.headers["x-forwarded-proto"] ?? req.protocol).split(",")[0].trim();
      const origin = `${proto}://${req.get("host")}`;
      const html = await productShareHtml(template, req.params.slug, origin);
      res.status(200).set({ "Content-Type": "text/html", "Cache-Control": "no-cache" }).end(html);
    } catch (error) {
      console.error("[compartir]", error);
      res.sendFile(file);
    }
  });

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
