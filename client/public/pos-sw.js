// Service worker mínimo: permite instalar la caja como app. No guarda datos en caché
// para que precios y stock siempre sean los del momento.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
