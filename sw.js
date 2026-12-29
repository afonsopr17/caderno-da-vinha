// Guarda a app no telemóvel para abrir mesmo sem rede na vinha.
// Mude VERSAO sempre que publicar alterações aos ficheiros abaixo.
const VERSAO = "cv-7";
const BASE = ["./", "index.html", "app.css", "app.js", "firebase-config.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const comTempo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("tempo")), ms))]);

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // ficheiros da própria app: rede primeiro (para receber atualizações), cópia guardada se não houver rede
  if (url.origin === location.origin) {
    e.respondWith(comTempo(fetch(req, { cache: "no-cache" }), 4000).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
    return;
  }
  // tipos de letra e biblioteca do Firebase (versões fixas): cópia guardada primeiro
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com" || url.pathname.startsWith("/firebasejs/")) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok || res.type === "opaque") { const copia = res.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); }
      return res;
    })));
  }
});
