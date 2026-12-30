// Guarda a app no telemóvel para abrir mesmo sem rede na vinha.
// Mude VERSAO sempre que publicar alterações aos ficheiros abaixo.
const VERSAO = "cv-12";
const AVISOS = "cv-avisos"; // prazos guardados pela app para as notificações (não é apagado nas atualizações)
const BASE = ["./", "index.html", "app.css", "app.js", "firebase-config.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== AVISOS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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

// Notificações dos prazos: uma por dia, entre as 8h e as 21h, com os dados que a app deixou guardados.
const pad = n => String(n).padStart(2, "0");
const hojeISO = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
const dia = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
async function verificarAvisos(forcar) {
  const c = await caches.open(AVISOS); const r = await c.match("estado"); if (!r) return;
  const est = await r.json(); const hoje = hojeISO(); const hora = new Date().getHours();
  if (!est.ligado || !self.Notification || Notification.permission !== "granted") return;
  if (!forcar && (est.ultimo === hoje || hora < 8 || hora >= 21)) return;
  const n = dia(hoje); const lim = est.avisoDias ?? 7;
  const itens = (est.itens || []).map(i => ({ ...i, falta: dia(i.due) - n })).filter(i => i.falta <= lim).sort((a, b) => a.falta - b.falta);
  await c.put("estado", new Response(JSON.stringify({ ...est, ultimo: hoje }), { headers: { "Content-Type": "application/json" } }));
  const opts = { tag: "prazos", icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { url: "./" } };
  if (!itens.length) {
    if (forcar) await self.registration.showNotification("Notificações ligadas", { ...opts, body: `Não há nada atrasado nem para os próximos ${lim} dias. Avisamos quando houver.` });
    return;
  }
  const atras = itens.filter(i => i.falta < 0).length;
  const quando = f => f < 0 ? `atrasado ${-f} dia${f < -1 ? "s" : ""}` : f === 0 ? "hoje" : f === 1 ? "amanhã" : `daqui a ${f} dias`;
  const titulo = atras ? `${atras} ${atras > 1 ? "ações atrasadas" : "ação atrasada"} na vinha` : `${itens.length} ${itens.length > 1 ? "ações" : "ação"} para os próximos dias`;
  const corpo = itens.slice(0, 5).map(i => `${i.nome}: ${quando(i.falta)}`).join("\n") + (itens.length > 5 ? `\n+ ${itens.length - 5} mais` : "");
  await self.registration.showNotification(titulo, { ...opts, body: corpo });
}
// Notificação enviada pelo servidor (envio diário, ver .github/avisos): mensagem só com dados {titulo, corpo}
self.addEventListener("push", e => {
  let j = {}; try { j = e.data ? e.data.json() : {}; } catch {}
  const d = j.data || {}, n = j.notification || {};
  const titulo = d.titulo || n.title || "Prazos da vinha", corpo = d.corpo || n.body || "";
  e.waitUntil(self.registration.showNotification(titulo, { tag: "prazos", body: corpo, icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { url: "./" } }));
});
self.addEventListener("periodicsync", e => { if (e.tag === "prazos") e.waitUntil(verificarAvisos(false)); });
self.addEventListener("message", e => { if (e.data && e.data.tipo === "verificar-avisos") e.waitUntil(verificarAvisos(!!e.data.forcar)); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => "focus" in x); return w ? w.focus() : clients.openWindow("./");
  }));
});
