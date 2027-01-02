// Offline privado: guarda só a tela de login e imagens públicas.
// Conteúdo pago e APIs NUNCA entram no cache (celular compartilhado).
const CACHE = "neida-plataforma-v3";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "manifest.webmanifest", "../img/logo-horizontal-480.webp", "../img/favicon-neida-branco.png", "../img/apple-touch-icon-neida-branco.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/img/")) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
      return r;
    })));
    return;
  }
  if (url.pathname.startsWith("/metodoprimeiraproducao")) {
    e.respondWith(fetch(e.request).catch(() => caches.match("./")));
  }
});
