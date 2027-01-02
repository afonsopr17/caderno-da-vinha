(() => {
"use strict";
/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MESES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const MES3 = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const pad = n => String(n).padStart(2, "0");
const isoOf = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const todayISO = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
const dayNum = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const fromDay = n => isoOf(new Date(n * 864e5));
const addDays = (s, n) => fromDay(dayNum(s) + n);
const fmtDate = s => { const [y, m, d] = s.split("-").map(Number); return `${d} ${MES3[m - 1]} ${y}`; };
const fmtShort = s => { const [y, m, d] = s.split("-").map(Number); return `${d} ${MES3[m - 1]}`; };
const nf = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 });
const kg = v => v >= 10000 ? `${nf1.format(v / 1000)} t` : `${nf.format(v)} kg`;
const ago = n => n === 0 ? "hoje" : n === 1 ? "ontem" : n < 0 ? `daqui a ${-n} dias` : n < 60 ? `há ${n} dias` : n < 730 ? `há ${Math.round(n / 30.4)} meses` : `há ${Math.round(n / 365)} anos`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/* geo: "lng,lat lng,lat …" */
const parseGeo = g => typeof g === "string" && g.trim() ? g.trim().split(/\s+/).map(p => p.split(",").map(Number)).filter(p => p.length >= 2 && isFinite(p[0]) && isFinite(p[1])) : [];
const geoStr = pts => pts.map(p => `${+p[0].toFixed(6)},${+p[1].toFixed(6)}`).join(" ");
function areaHa(pts) {
  if (pts.length < 3) return 0; const lat0 = pts[0][1] * Math.PI / 180;
  const P = pts.map(([x, y]) => [x * 111320 * Math.cos(lat0), y * 110540]); let a = 0;
  for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; a += x1 * y2 - x2 * y1; }
  return Math.abs(a) / 2 / 10000;
}
function inPoly([x, y], pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; }
  return inside;
}
function distM([x, y], pts) { // distância aproximada ao contorno, em metros
  const k = Math.cos(y * Math.PI / 180) * 111320, ky = 110540; let best = Infinity;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const ax = (a[0] - x) * k, ay = (a[1] - y) * ky, bx = (b[0] - x) * k, by = (b[1] - y) * ky; const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy)); }
  return best;
}
const byNome = (a, b) => a.nome.localeCompare(b.nome, "pt", { numeric: true });
const castaTxt = t => t.casta || "Casta por definir";
// "Touriga Franca 70%; Aragonez / Tinta Roriz / Tempranillo 30%" -> [{ c: "Touriga Franca", f: .7 }, { c: "Aragonez / Tinta Roriz / Tempranillo", f: .3 }]
// Nomes com "/" são sinónimos da mesma casta (como no registo do IVV) e ficam juntos.
function castaParts(t) {
  const raw = String(t.casta || "").trim();
  if (!raw) return [{ c: "Casta por definir", f: 1 }];
  const parts = raw.split(";").map(x => x.trim()).filter(Boolean).map(x => {
    const m = x.match(/^(.*?)\s*(\d+(?:[.,]\d+)?)\s*%$/);
    return m ? { c: m[1].trim(), p: +m[2].replace(",", ".") } : { c: x, p: null };
  }).filter(x => x.c);
  if (!parts.length) return [{ c: raw, f: 1 }];
  const known = parts.reduce((s, x) => s + (x.p || 0), 0), semP = parts.filter(x => x.p === null).length;
  const resto = semP ? Math.max(0, 100 - known) / semP : 0; // sem % divide o que falta em partes iguais
  parts.forEach(x => { if (x.p === null) x.p = resto; });
  const tot = parts.reduce((s, x) => s + x.p, 0) || 1;
  const m = new Map(); parts.forEach(x => m.set(x.c, (m.get(x.c) || 0) + x.p / tot));
  return [...m].map(([c, f]) => ({ c, f }));
}
// Junta sinónimos: "Tempranillo" e "Aragonez / Tinta Roriz / Tempranillo" contam como a mesma casta.
function castaAlias(talhoes) {
  const m = new Map();
  talhoes.forEach(t => castaParts(t).forEach(({ c }) => { if (c.includes("/")) c.split("/").map(x => x.trim().toLowerCase()).forEach(n => { if (n && !m.has(n)) m.set(n, c); }); }));
  return c => m.get(c.toLowerCase()) || c;
}
const TIPOS = { tinto: "Tinto", branco: "Branco", rose: "Rosé" };
const TIPO_C = { tinto: "var(--t-tinto)", branco: "var(--t-branco)", rose: "var(--t-rose)" };
const ACAO_C = { colheita: "var(--a-colheita)", poda: "var(--a-poda)", herbicida: "var(--a-herbicida)", inseticida: "var(--a-inseticida)", espampa: "var(--a-espampa)", adubacao: "var(--a-adubacao)" };
const ACOES_BASE = Object.keys(ACAO_C);
const acaoCor = a => ACAO_C[a.id] || "var(--a-outro)";
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const DEFAULT_CONFIG = {
  acoes: [
    { id: "colheita", nome: "Colheita", intervalo: 0, peso: true },
    { id: "poda", nome: "Poda", intervalo: 365 },
    { id: "herbicida", nome: "Herbicida", intervalo: 60 },
    { id: "inseticida", nome: "Inseticida", intervalo: 21 },
    { id: "espampa", nome: "Espampa", intervalo: 0 },
    { id: "adubacao", nome: "Adubação", intervalo: 365 },
  ],
  avisoDias: 7,
  versao: 2,
};
// Definições guardadas antes da versão 2: o sulfato passa a herbicida e entram a espampa e a adubação.
function migrarConfig(c) {
  if (!c || !Array.isArray(c.acoes)) return DEFAULT_CONFIG;
  if ((c.versao || 1) >= DEFAULT_CONFIG.versao) return c;
  const acoes = c.acoes.filter(a => a.id !== "sulfato");
  for (const d of DEFAULT_CONFIG.acoes) if (!acoes.some(a => a.id === d.id)) acoes.push({ ...d });
  const ordem = DEFAULT_CONFIG.acoes.map(a => a.id), pos = a => { const i = ordem.indexOf(a.id); return i < 0 ? 99 : i; };
  return { ...c, acoes: acoes.sort((x, y) => pos(x) - pos(y)), versao: DEFAULT_CONFIG.versao };
}

/* ---------- estado ---------- */
const S = {
  backend: null,           // "db" | "local"
  ready: false,
  talhoes: [], registos: [], config: DEFAULT_CONFIG,
  view: "hoje",
  hist: { acao: "", talhao: "" },
  sel: null,            // Set de ids de registos selecionados no histórico (null = fora do modo de seleção)
  selApagar: false,     // true depois do primeiro toque em "Eliminar" (pede confirmação)
  res: { modo: "ano", ancora: todayISO() },
  readOnly: false,
  talhoesModo: lsGet("cv.tmodo") || "mapa",
  mapaCor: "tipo",
  gps: null,            // {lng, lat, acc} | {erro}
  auth: null, user: null, papel: null, membros: [], convites: [], bloqueados: [], conviteErro: "", authErro: "", pendentes: false,
};
// link de convite (?convite=CÓDIGO): guardado até a pessoa entrar, e tirado do endereço
(() => {
  try {
    const u = new URL(location.href), c = u.searchParams.get("convite");
    if (c && /^[A-Za-z0-9]{20,64}$/.test(c)) localStorage.setItem("cv.convite", JSON.stringify(c));
    if (c !== null) { u.searchParams.delete("convite"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
  } catch {}
})();
const conviteCod = () => lsGet("cv.convite");
const novoCodigo = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", b = crypto.getRandomValues(new Uint8Array(24)); return [...b].map(x => a[x % a.length]).join(""); };
const cached = lsGet("cv.cache");
if (cached) { S.talhoes = cached.talhoes || []; S.registos = cached.registos || []; S.config = migrarConfig(cached.config); }
const savedView = lsGet("cv.view"); if (savedView) S.view = savedView;

/* ---------- dados de exemplo (só no ecrã, nunca guardados) ---------- */
function demoData() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t = todayISO(), Y = +t.slice(0, 4);
  const talhoes = [
    { id: "d1", nome: "Talhão da Eira", casta: "Touriga Nacional", tipo: "tinto", area: 1.2 },
    { id: "d2", nome: "Encosta Norte", casta: "Tinta Roriz", tipo: "tinto", area: 0.8 },
    { id: "d3", nome: "Socalco Velho", casta: "Alvarinho", tipo: "branco", area: 0.6 },
    { id: "d4", nome: "Vale do Poço", casta: "Loureiro", tipo: "branco", area: 0.9 },
    { id: "d5", nome: "Leira Nova", casta: "Baga", tipo: "rose", area: 0.5 },
  ];
  const base = { d1: 7800, d2: 6100, d3: 5200, d4: 8900, d5: 4300 };
  const regs = []; const add = (talhaoId, acao, data, extra = {}) => regs.push({ id: "r" + regs.length, talhaoId, acao, data, ...extra });
  const lastHarvestYear = dayNum(t) >= dayNum(`${Y}-09-25`) ? Y : Y - 1;
  for (let y = lastHarvestYear - 3; y <= lastHarvestYear; y++) {
    talhoes.forEach((p, i) => {
      const trend = 1 + (y - lastHarvestYear + 3) * 0.04;
      const total = base[p.id] * trend * (0.85 + rnd() * 0.3) * p.area / p.area;
      const d1 = `${y}-09-${pad(8 + i * 3)}`;
      add(p.id, "colheita", d1, { pesoKg: Math.round(total * 0.6), proxDias: 0 });
      add(p.id, "colheita", addDays(d1, 2), { pesoKg: Math.round(total * 0.4), proxDias: 0 });
    });
  }
  talhoes.forEach((p, i) => {
    add(p.id, "poda", addDays(t, -330 - i * 9), { proxDias: 365 });
    add(p.id, "herbicida", addDays(t, -50 - i * 3), { proxDias: 60 });
    add(p.id, "espampa", `${Y}-05-${pad(10 + i * 2)}`, { proxDias: 0 });
    add(p.id, "adubacao", addDays(t, -350 + i * 5), { proxDias: 365 });
    add(p.id, "inseticida", addDays(t, -8 - i * 4), { proxDias: 21 });
  });
  return { talhoes, registos: regs };
}
const isDemo = () => S.ready && S.talhoes.length === 0 && canAdmin();
const D = () => isDemo() ? DEMO : { talhoes: S.talhoes, registos: S.registos };
let DEMO = demoData();

/* ---------- armazenamento ---------- */
// Com firebase-config.js preenchido, os dados ficam no Firebase (partilhados e com login).
// Sem configuração, a app funciona em modo de demonstração, com os dados só neste aparelho.
const FB_VER = "10.12.2";
let fb = null;
const canAdmin = () => S.backend !== "fb" || S.papel === "admin";
// papel "leitor": entra e vê tudo, mas não regista nem altera nada
const canWrite = () => S.backend !== "fb" || S.papel !== "leitor";
const PAPEIS = { admin: "Responsável", membro: "Membro", leitor: "Só ver" };
const papelTxt = p => PAPEIS[p] || PAPEIS.membro;
const SO_VER = "Tem acesso só para ver. Peça ao responsável se precisar de registar.";
function persistLocal() { if (S.backend !== "fb") lsSet("cv.cache", { talhoes: S.talhoes, registos: S.registos, config: S.config }); }

function write(op, col, id, data) {
  const arr = col === "talhoes" ? S.talhoes : col === "registos" ? S.registos : col === "membros" ? S.membros : col === "convites" ? S.convites : col === "bloqueados" ? S.bloqueados : null;
  if (arr) {
    const i = arr.findIndex(x => x.id === id);
    if (op === "set") { const doc = { ...data, id }; i >= 0 ? (arr[i] = doc) : arr.push(doc); }
    else if (i >= 0) arr.splice(i, 1);
  } else if (col === "config") S.config = data;
  persistLocal(); render();
  if (S.backend !== "fb") return;
  // sem rede, o Firebase guarda no aparelho e envia quando houver ligação
  const ref = fb.fs.doc(fb.db, col, id);
  (op === "set" ? fb.fs.setDoc(ref, clean(data)) : fb.fs.deleteDoc(ref)).catch(e => {
    toast(e && e.code === "permission-denied" ? "Não tem permissão para alterar isto." : "Não foi possível guardar. Tente de novo.");
  });
}
function clean(o) { const r = {}; for (const [k, v] of Object.entries(o)) if (k !== "id" && v !== undefined && v !== "" && !(typeof v === "number" && isNaN(v))) r[k] = v; return r; }
function setSync() {
  const el = $("#sync");
  el.textContent = !S.backend ? "a carregar…" : S.backend === "local" ? "modo de demonstração" : !navigator.onLine ? "sem rede · guardado no aparelho" : S.pendentes ? "a enviar…" : "";
}
window.addEventListener("online", setSync); window.addEventListener("offline", setSync);

function startLocal() {
  S.backend = "local"; S.ready = true; S.auth = "ok";
  const loc = lsGet("cv.cache"); if (loc) { S.talhoes = loc.talhoes || []; S.registos = loc.registos || []; S.config = migrarConfig(loc.config); }
  setSync(); render();
}
const APP_VERSAO = "cv-17"; // igual a VERSAO em sw.js
async function boot() {
  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").then(() => { if (notifLigado()) pedirVerificacao(false); }).catch(() => {});
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey) { startLocal(); return; }
  S.backend = "fb"; S.auth = "a carregar"; render();
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
    const [app, au, fs] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
    const a = app.initializeApp(cfg);
    let db; try { db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }); } catch { db = fs.getFirestore(a); }
    const auth = au.getAuth(a); auth.languageCode = "pt";
    fb = { app: a, db, auth, au, fs };
    au.getRedirectResult(auth).catch(e => { S.authErro = authMsg(e); render(); });
    au.onAuthStateChanged(auth, onUser);
  } catch {
    S.auth = "erro"; S.authErro = "Não foi possível ligar ao servidor. Verifique a ligação à internet e volte a abrir a app."; render();
  }
  setSync();
}
let userUnsub = null, dataUnsubs = null;
function stopData() { (dataUnsubs || []).forEach(f => f()); dataUnsubs = null; S.ready = false; }
function onUser(u) {
  userUnsub && userUnsub(); userUnsub = null; stopData();
  S.user = u; S.papel = null;
  if (!u) { S.auth = "login"; render(); return; }
  if (!u.emailVerified) { S.auth = "verificar"; render(); return; }
  const email = u.email.toLowerCase();
  const dono = (window.DONOS || []).map(x => String(x).toLowerCase()).includes(email);
  const { fs, db } = fb;
  userUnsub = fs.onSnapshot(fs.doc(db, "membros", email), { includeMetadataChanges: true }, snap => {
    S.papel = dono ? "admin" : snap.exists() ? (snap.data().papel || "membro") : null;
    if (S.papel) { if (conviteCod()) localStorage.removeItem("cv.convite"); S.conviteErro = ""; }
    else if (conviteCod() && !snap.metadata.fromCache) entrarComConvite(email); // só com a resposta do servidor
    if (!S.papel && conviteCod()) { S.auth = "sem-acesso"; stopData(); render(); return; }
    if (!S.papel) { S.auth = "sem-acesso"; stopData(); } else { S.auth = "ok"; startData(); }
    render();
  }, () => { S.papel = dono ? "admin" : null; S.auth = S.papel ? "ok" : "sem-acesso"; if (S.papel) startData(); render(); });
}
let conviteAJuntar = false;
function entrarComConvite(email) {
  if (conviteAJuntar) return; conviteAJuntar = true;
  const { fs, db } = fb, convite = conviteCod();
  fs.setDoc(fs.doc(db, "membros", email), { papel: "leitor", convite, criado: Date.now() })
    .catch(e => {
      localStorage.removeItem("cv.convite");
      S.conviteErro = e && e.code === "permission-denied" ? "Este link de convite já não está ativo, ou o acesso desta conta foi retirado." : "Não foi possível usar o link de convite. Volte a abri-lo com rede.";
      render();
    })
    .finally(() => { conviteAJuntar = false; });
}
function startData() {
  if (dataUnsubs) return; dataUnsubs = [];
  const { fs, db } = fb; const loaded = {};
  const done = k => { loaded[k] = 1; if (loaded.t && loaded.r && loaded.c && !S.ready) S.ready = true; };
  const err = () => toast("Não foi possível ler os dados. Confirme que tem acesso.");
  const docs = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
  dataUnsubs.push(fs.onSnapshot(fs.collection(db, "talhoes"), s => { S.talhoes = docs(s); done("t"); render(); }, err));
  dataUnsubs.push(fs.onSnapshot(fs.collection(db, "registos"), { includeMetadataChanges: true }, s => { S.registos = docs(s); S.pendentes = s.metadata.hasPendingWrites; setSync(); done("r"); render(); }, err));
  dataUnsubs.push(fs.onSnapshot(fs.doc(db, "config", "geral"), s => { S.config = s.exists() ? migrarConfig({ ...DEFAULT_CONFIG, versao: 1, ...s.data() }) : DEFAULT_CONFIG; done("c"); render(); }, err));
  if (S.papel === "admin") {
    dataUnsubs.push(fs.onSnapshot(fs.collection(db, "membros"), s => { S.membros = docs(s); render(); }, () => {}));
    dataUnsubs.push(fs.onSnapshot(fs.collection(db, "convites"), s => { S.convites = docs(s); render(); }, () => {}));
    dataUnsubs.push(fs.onSnapshot(fs.collection(db, "bloqueados"), s => { S.bloqueados = docs(s); render(); }, () => {}));
  }
  if (notifLigado() && pushPronto()) ativarPush(false); // renova o registo do telemóvel (ou passa do modo local para o envio diário)
}

/* ---------- entrar ---------- */
function authMsg(e) {
  const c = (e && e.code) || "";
  return c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found") ? "Email ou palavra-passe errados."
    : c.includes("email-already-in-use") ? "Já existe uma conta com este email. Use “Entrar”."
    : c.includes("weak-password") ? "A palavra-passe precisa de pelo menos 6 caracteres."
    : c.includes("invalid-email") ? "Esse email não parece válido."
    : c.includes("network") ? "Sem ligação à internet."
    : c.includes("popup-closed") || c.includes("cancelled-popup") ? ""
    : c.includes("too-many-requests") ? "Demasiadas tentativas. Espere um pouco."
    : "Não foi possível entrar. Tente de novo.";
}
function vAuth() {
  const err = S.authErro ? `<p class="err">${esc(S.authErro)}</p>` : "";
  const logo = `<div class="row" style="justify-content:center"><svg width="64" height="64" viewBox="0 0 34 34" aria-hidden="true"><use href="#logo"/></svg></div>`;
  if (S.auth === "a carregar") return `<section class="view auth"><div class="card empty">A abrir o caderno…</div></section>`;
  if (S.auth === "erro") return `<section class="view auth"><div class="card stack">${logo}${err}<button class="btn" data-act="recarregar">Tentar de novo</button></div></section>`;
  if (S.auth === "verificar") return `<section class="view auth"><div class="card stack">${logo}<h2>Confirme o seu email</h2>
    <p style="margin:0">Enviámos uma mensagem para <b>${esc(S.user.email)}</b>. Abra o link que lá está e depois volte aqui.</p>${err}
    <button class="btn primary" data-act="ja-confirmei">Já confirmei</button><div class="row"><button class="btn small ghost" data-act="reenviar">Reenviar email</button><button class="btn small ghost" data-act="sair">Sair</button></div></div></section>`;
  if (S.auth === "sem-acesso" && conviteCod()) return `<section class="view auth"><div class="card empty">A usar o convite…</div></section>`;
  if (S.auth === "sem-acesso") return `<section class="view auth"><div class="card stack">${logo}<h2>Ainda sem acesso</h2>
    ${S.conviteErro ? `<p class="err">${esc(S.conviteErro)}</p>` : ""}
    <p style="margin:0">A conta <b>${esc(S.user.email)}</b> ainda não foi autorizada. Peça ao responsável da quinta para a adicionar em Definições → Pessoas com acesso.</p>
    <button class="btn small ghost" data-act="sair" style="justify-self:start">Entrar com outra conta</button></div></section>`;
  return `<section class="view auth"><div class="card stack">${logo}<div style="text-align:center"><h2>Caderno da Portelada</h2><p class="lede">Quinta da Portelada</p></div>
    ${conviteCod() ? `<p class="note" style="margin:0;text-align:center">Recebeu um convite para ver o caderno da quinta. Entre com a sua conta Google, ou crie uma conta com o seu email.</p>` : ""}
    <button class="btn" data-act="google"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Entrar com Google</button>
    <div class="note" style="text-align:center">ou com email</div>
    <div class="field"><label for="a-email">Email</label><input type="email" id="a-email" autocomplete="email" inputmode="email"></div>
    <div class="field"><label for="a-pass">Palavra-passe</label><input type="password" id="a-pass" autocomplete="current-password"></div>
    ${err}
    <div class="row"><button class="btn primary" data-act="entrar" style="flex:1">Entrar</button><button class="btn" data-act="criar-conta" style="flex:1">Criar conta</button></div>
    <button class="btn small ghost" data-act="esqueci" style="justify-self:center">Esqueci-me da palavra-passe</button><p class="note" style="margin:0;text-align:center;font-size:.75rem">versão ${APP_VERSAO}</p></div></section>`;
}
async function authAction(act) {
  const { au, auth } = fb; S.authErro = "";
  const email = ($("#a-email") || {}).value?.trim(), pass = ($("#a-pass") || {}).value;
  try {
    if (act === "google") {
      const prov = new au.GoogleAuthProvider();
      // Sempre em janela: o login por redirecionamento perde-se nos navegadores que bloqueiam o armazenamento
      // de terceiros (Chrome no Android, Safari), porque o authDomain (firebaseapp.com) é outro domínio.
      try { await au.signInWithPopup(auth, prov); } catch (e) { if (String(e.code).includes("popup-blocked")) await au.signInWithRedirect(auth, prov); else throw e; }
    } else if (act === "entrar" || act === "criar-conta" || act === "esqueci") {
      if (!email) { S.authErro = "Escreva o seu email."; render(); return; }
      if (act === "esqueci") { await au.sendPasswordResetEmail(auth, email); toast("Enviámos um email para repor a palavra-passe."); return; }
      if (!pass) { S.authErro = "Escreva a palavra-passe."; render(); return; }
      if (act === "entrar") await au.signInWithEmailAndPassword(auth, email, pass);
      else { const c = await au.createUserWithEmailAndPassword(auth, email, pass); await au.sendEmailVerification(c.user); }
    } else if (act === "ja-confirmei") { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); onUser(auth.currentUser); if (!auth.currentUser.emailVerified) toast("O email ainda não aparece como confirmado."); }
    else if (act === "reenviar") { await au.sendEmailVerification(auth.currentUser); toast("Email reenviado."); }
    else if (act === "sair") { await au.signOut(auth); }
  } catch (e) { S.authErro = authMsg(e); render(); }
}

/* ---------- lógica de prazos ---------- */
const acoes = () => S.config.acoes || DEFAULT_CONFIG.acoes;
const acaoById = id => acoes().find(a => a.id === id) || { id, nome: id };
const talhaoById = id => D().talhoes.find(t => t.id === id);
function defaultIntervalo(talhao, acao) {
  const o = talhao && talhao.prazos && talhao.prazos[acao.id];
  return (o !== undefined && o !== null && o !== "") ? +o : (+acao.intervalo || 0);
}
function estado(talhao, acao, regs) {
  let last = null;
  for (const r of regs) if (r.talhaoId === talhao.id && r.acao === acao.id && (!last || r.data > last.data || (r.data === last.data && (r.criado || 0) > (last.criado || 0)))) last = r;
  const hoje = dayNum(todayISO());
  if (!last) return { last: null, cls: "none" };
  const inter = (last.proxDias !== undefined && last.proxDias !== null) ? +last.proxDias : defaultIntervalo(talhao, acao);
  const since = hoje - dayNum(last.data);
  if (!inter) return { last, since, cls: "" };
  const due = addDays(last.data, inter); const falta = dayNum(due) - hoje;
  const cls = falta < 0 ? "late" : falta <= (S.config.avisoDias ?? 7) ? "soon" : "ok";
  return { last, since, due, falta, cls };
}
function alertas() {
  const { talhoes, registos } = D(); const out = [];
  for (const t of talhoes) for (const a of acoes()) {
    const e = estado(t, a, registos);
    if (e.cls === "late" || e.cls === "soon") out.push({ t, a, e });
  }
  return out.sort((x, y) => x.e.falta - y.e.falta);
}

/* ---------- vistas ---------- */
const VIEWS = { hoje: vHoje, talhoes: vTalhoes, historico: vHistorico, resumos: vResumos };
function go(v) {
  if (v === "registar") { openRegisto(); return; }
  if (v !== S.view) sairSel();
  S.view = v; lsSet("cv.view", v); render(); window.scrollTo({ top: 0 });
}
function render() {
  document.querySelectorAll("nav.bottom button[data-go]").forEach(b => { if (b.dataset.go === S.view) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  const gate = S.backend === "fb" && S.auth !== "ok";
  document.body.classList.toggle("gate", gate);
  document.body.classList.toggle("leitor", !canWrite());
  $("#main").innerHTML = gate ? vAuth() : (VIEWS[S.view] || vHoje)();
  if ($("#map svg")) mapLabels();
  guardarAvisos();
}
function demoBanner() {
  if (!isDemo()) return "";
  return `<div class="banner"><p><b>Estes são dados de exemplo</b> para ver como a app funciona. Desaparecem assim que criar o seu primeiro talhão.</p><button class="btn primary" data-act="novo-talhao">Criar o primeiro talhão</button></div>`;
}
function tipoTag(t) { return `<span class="tipo ${t.tipo}" style="--tc:${TIPO_C[t.tipo] || "var(--a-outro)"}">${esc(TIPOS[t.tipo] || "")}</span>`; }

function vHoje() {
  const { talhoes, registos } = D();
  const al = alertas();
  const hoje = todayISO();
  const late = al.filter(x => x.e.cls === "late").length;
  const intro = !S.ready && !talhoes.length ? `<div class="card empty">A abrir o caderno…</div>` : "";
  return `<section class="view">
    ${demoBanner()}
    <div class="view-head"><div><div class="eyebrow">${esc(fmtDate(hoje))}</div><h2>Por fazer</h2>
    <p class="lede">${al.length ? `${late ? `${late} atrasada${late > 1 ? "s" : ""}, ` : ""}${al.length - late} nos próximos ${S.config.avisoDias ?? 7} dias` : "Nada em atraso nem para os próximos dias."}</p></div>
    ${al.length ? `<button class="btn small" data-act="calendario">Avisos no calendário</button>` : ""}</div>
    ${intro}
    ${al.length ? `<div class="alerts">${al.map(({ t, a, e }) => `
      <div class="alert ${e.cls}">
        <div class="badge num">${e.falta < 0 ? `${-e.falta} dia${e.falta < -1 ? "s" : ""}<br>atrasado` : e.falta === 0 ? "hoje" : `em ${e.falta} dia${e.falta > 1 ? "s" : ""}`}</div>
        <div class="what"><b><span class="dot" style="--c:${acaoCor(a)};display:inline-block;margin-right:6px"></span>${esc(a.nome)} · ${esc(t.nome)}</b><span>${esc(castaTxt(t))} · último ${esc(fmtShort(e.last.data))} · prazo ${esc(fmtShort(e.due))}</span></div>
        ${canWrite() ? `<div class="acts"><button class="btn small primary" data-act="feito" data-t="${t.id}" data-a="${a.id}">Feito hoje</button><button class="btn small ghost" data-act="dispensar" data-r="${e.last.id}" title="Não repetir esta ação">Dispensar</button></div>` : ""}
      </div>`).join("")}</div>` : ""}
    <div class="view-head"><h2 style="font-size:1.25rem">Última vez em cada talhão</h2></div>
    ${talhoes.length ? `<div class="plots">${[...talhoes].sort(byNome).map(t => plotCard(t, registos)).join("")}</div>` : (S.ready ? "" : "")}
  </section>`;
}
function plotCard(t, registos) {
  return `<article class="plot">
    <div class="plot-head" data-act="ver-talhao" data-t="${t.id}"><div><h3>${esc(t.nome)}</h3><div class="sub">${esc(castaTxt(t))}${t.area ? ` · ${nf1.format(t.area)} ha` : ""}</div></div>${tipoTag(t)}</div>
    <div class="lastgrid">${acoes().map(a => { const e = estado(t, a, registos); return `
      <button class="last ${e.cls}" data-act="feito" data-t="${t.id}" data-a="${a.id}" aria-label="Registar ${esc(a.nome)} em ${esc(t.nome)}">
        <span class="lab"><span class="dot" style="--c:${acaoCor(a)}"></span>${esc(a.nome)}</span>
        <span class="val">${e.last ? esc(ago(e.since)) : "sem registo"}</span>
        <span class="due">${e.due ? (e.falta < 0 ? `atrasado ${-e.falta} d` : e.falta === 0 ? "é hoje" : `próximo em ${e.falta} d`) : e.last ? esc(fmtDate(e.last.data)) : canWrite() ? "toque para registar" : "—"}</span>
      </button>`; }).join("")}</div>
  </article>`;
}

function vTalhoes() {
  const { talhoes, registos } = D();
  const alias = castaAlias(talhoes);
  const castas = [...new Set(talhoes.filter(t => t.casta).flatMap(t => castaParts(t).map(x => alias(x.c))))];
  const area = talhoes.reduce((s, t) => s + (+t.area || 0), 0);
  return `<section class="view">
    ${demoBanner()}
    <div class="view-head"><div><h2>Talhões</h2><p class="lede">${talhoes.length} talhões · ${castas.length} castas${area ? ` · ${nf1.format(area)} ha` : ""}</p></div>
    <div class="row"><div class="tabs" role="group" aria-label="Vista">${[["mapa", "Mapa"], ["lista", "Lista"]].map(([k, l]) => `<button data-act="tmodo" data-m="${k}" aria-pressed="${S.talhoesModo === k}">${l}</button>`).join("")}</div>
    ${canAdmin() ? `<button class="btn primary" data-act="novo-talhao">Novo talhão</button>` : ""}</div></div>
    ${S.talhoesModo === "mapa" ? vMapa(talhoes, registos) : talhoes.length ? `<div class="list">${[...talhoes].sort(byNome).map(t => {
      const n = registos.filter(r => r.talhaoId === t.id).length;
      return `<button class="item" data-act="ver-talhao" data-t="${t.id}"><span class="dot" style="--c:${TIPO_C[t.tipo]};width:14px;height:14px"></span><span class="t"><b>${esc(t.nome)}</b><span>${esc(castaTxt(t))} · ${esc(TIPOS[t.tipo] || "")}${t.area ? ` · ${nf1.format(t.area)} ha` : ""}</span></span><span class="r note">${n} registos</span></button>`;
    }).join("")}</div>` : `<div class="card empty">Ainda não há talhões. Crie o primeiro para começar a registar.</div>`}
  </section>`;
}

function regLine(r, showTalhao = true) {
  const a = acaoById(r.acao), t = talhaoById(r.talhaoId);
  const sub = [showTalhao && t ? t.nome : null, r.produto, r.notas, r.autorNome].filter(Boolean).map(esc).join(" · ");
  const sel = S.sel && S.sel.has(r.id);
  return `<button class="item" data-act="editar-registo" data-r="${r.id}"${S.sel ? ` aria-pressed="${!!sel}"` : ""}>${S.sel ? `<span class="chk" aria-hidden="true">${sel ? "✓" : ""}</span>` : `<span class="dot" style="--c:${acaoCor(a)};width:12px;height:12px"></span>`}
    <span class="t"><b>${esc(a.nome)}</b><span>${esc(fmtDate(r.data))}${sub ? " · " + sub : ""}</span></span>
    <span class="r num">${r.pesoKg ? kg(r.pesoKg) : ""}</span></button>`;
}
function vHistorico() {
  const { talhoes, registos } = D();
  const f = S.hist;
  const list = registos.filter(r => (!f.acao || r.acao === f.acao) && (!f.talhao || r.talhaoId === f.talhao))
    .sort((a, b) => b.data.localeCompare(a.data) || (b.criado || 0) - (a.criado || 0));
  if (S.sel) for (const id of [...S.sel]) if (!list.some(r => r.id === id)) S.sel.delete(id); // tira os que sumiram ou ficaram fora do filtro
  let html = "", cur = "";
  for (const r of list.slice(0, 400)) {
    const m = r.data.slice(0, 7);
    if (m !== cur) { cur = m; html += `<div class="month">${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}</div>`; }
    html += regLine(r);
  }
  return `<section class="view">
    ${demoBanner()}
    <div class="view-head"><div><h2>Histórico</h2><p class="lede">${list.length} registos${list.length > 400 ? " (a mostrar os 400 mais recentes)" : ""}</p></div>
    <button class="btn small" data-act="exportar">Exportar CSV</button></div>
    <div class="inline">
      <select id="f-acao" aria-label="Filtrar por ação"><option value="">Todas as ações</option>${acoes().map(a => `<option value="${a.id}" ${f.acao === a.id ? "selected" : ""}>${esc(a.nome)}</option>`).join("")}</select>
      <select id="f-talhao" aria-label="Filtrar por talhão"><option value="">Todos os talhões</option>${talhoes.map(t => `<option value="${t.id}" ${f.talhao === t.id ? "selected" : ""}>${esc(t.nome)}</option>`).join("")}</select>
    </div>
    ${list.length ? `<div class="list${S.sel ? " selecting" : ""}" id="hist-list">${html}</div>` : `<div class="card empty">Sem registos${f.acao || f.talhao ? " com estes filtros" : ". Use o botão + para registar a primeira ação"}.</div>`}
    ${S.sel ? selBar() : list.length && canWrite() && !isDemo() ? `<p class="note" style="margin:0">Mantenha um registo pressionado para selecionar vários.</p>` : ""}
  </section>`;
}
function selBar() {
  const n = S.sel.size;
  return `<div class="selbar" role="toolbar" aria-label="Registos selecionados">
    <button class="iconbtn" data-act="sel-sair" aria-label="Cancelar seleção">✕</button>
    <b class="num" aria-label="${n} selecionado${n === 1 ? "" : "s"}"><span class="sel-n">${n}</span><span class="sel-l"> selecionado${n === 1 ? "" : "s"}</span></b>
    <button class="btn small ghost" data-act="sel-todos">Todos</button>
    <button class="btn small" data-act="sel-mais" ${n ? "" : "disabled"}>Mais</button>
    <button class="btn small danger" data-act="sel-apagar" ${n ? "" : "disabled"}>${S.selApagar ? `Eliminar ${n}?` : "Eliminar"}</button>
  </div>`;
}
function openSelMais() {
  const regs = [...S.sel].map(id => S.registos.find(x => x.id === id)).filter(Boolean);
  if (!regs.length) return;
  const n = regs.length, de = n === 1 ? "o registo" : `os ${n} registos`;
  const comPeso = regs.every(r => acaoById(r.acao).peso);
  sheet(`<div class="row" style="justify-content:space-between"><h2>${n === 1 ? "1 registo selecionado" : `${n} registos selecionados`}</h2><button class="iconbtn" data-act="fechar" aria-label="Fechar">✕</button></div>
    <button class="btn" data-act="sel-csv" style="justify-self:start">Exportar só estes para CSV</button>
    <h3 style="margin:6px 0 0">Alterar ${esc(de)}</h3>
    <p class="note" style="margin:0">Só muda o que preencher. O que ficar vazio fica como está em cada registo.</p>
    <div class="field"><label for="m-data">Nova data</label><input type="date" id="m-data" max="${addDays(todayISO(), 1)}"></div>
    ${comPeso ? "" : `<div class="field"><label for="m-prod">Produto e dose</label><input type="text" id="m-prod" placeholder="substitui o produto de todos"></div>`}
    <div class="field"><label for="m-nota">Acrescentar nota</label><textarea id="m-nota" placeholder="junta-se às notas que já existam"></textarea></div>
    <div class="field"><label for="m-prox">Repetir daqui a quantos dias?</label><input type="number" id="m-prox" inputmode="numeric" min="1" placeholder="ex.: 14"><span class="hint">Conta a partir da data de cada registo.</span></div>
    <p class="err" id="m-err" hidden></p>
    <div class="formbar">${canAdmin() ? `<button class="btn ghost" data-act="sel-dispensar" title="Não repetir estas ações">Dispensar avisos</button>` : ""}<button class="btn primary" data-act="sel-guardar">Guardar alterações</button></div>`, sh => {
    sh.addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "sel-csv") { e.stopPropagation(); exportCSV(regs); return; }
      if (b.dataset.act === "sel-dispensar") {
        e.stopPropagation();
        if (!canAdmin()) { toast("Peça ao responsável para dispensar estes avisos."); return; }
        for (const r of regs) if (S.registos.some(x => x.id === r.id)) write("set", "registos", r.id, { ...r, proxDias: 0 });
        closeSheet(); sairSel(); render();
        toast(n === 1 ? "Aviso dispensado até ao próximo registo" : `Avisos de ${n} registos dispensados até ao próximo registo`);
        return;
      }
      if (b.dataset.act !== "sel-guardar") return;
      e.stopPropagation();
      const err = m => { const el = $("#m-err", sh); el.textContent = m; el.hidden = false; };
      const data = $("#m-data", sh).value, prod = $("#m-prod", sh)?.value.trim() || "", nota = $("#m-nota", sh).value.trim(), proxTxt = $("#m-prox", sh).value.trim();
      const prox = proxTxt === "" ? null : Math.round(+proxTxt);
      if (data && data > addDays(todayISO(), 1)) return err("A data não pode ser no futuro.");
      if (prox !== null && !(prox >= 1)) return err("Indique um número de dias a partir de 1.");
      if (!data && !prod && !nota && prox === null) return err("Preencha pelo menos um campo para alterar.");
      for (const r of regs) {
        if (!S.registos.some(x => x.id === r.id) || !podeApagar(r)) continue;
        const doc = { ...r };
        if (data) doc.data = data;
        if (prod && !acaoById(r.acao).peso) doc.produto = prod;
        if (nota) doc.notas = r.notas ? `${r.notas} · ${nota}` : nota;
        if (prox !== null) doc.proxDias = prox;
        write("set", "registos", r.id, doc);
      }
      closeSheet(); sairSel(); render();
      toast(n === 1 ? "Registo atualizado" : `${n} registos atualizados`);
    });
  });
}
function sairSel() { S.sel = null; S.selApagar = false; }
function podeApagar(r) { return canAdmin() || r.autor === S.user?.email?.toLowerCase(); }
function histVisiveis() {
  const f = S.hist;
  return D().registos.filter(r => (!f.acao || r.acao === f.acao) && (!f.talhao || r.talhaoId === f.talhao))
    .sort((a, b) => b.data.localeCompare(a.data) || (b.criado || 0) - (a.criado || 0)).slice(0, 400);
}
function selToggle(id) {
  const r = S.registos.find(x => x.id === id); if (!r) return;
  if (!S.sel.has(id) && !podeApagar(r)) { toast("Só pode selecionar os registos que fez."); return; }
  S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id);
  S.selApagar = false;
  if (!S.sel.size) sairSel();
  render();
}
function selEntrar(id) {
  if (!canWrite()) { toast(SO_VER); return; }
  if (blockDemo()) return;
  const r = S.registos.find(x => x.id === id); if (!r) return;
  if (!podeApagar(r)) { toast("Só pode selecionar os registos que fez."); return; }
  S.sel = new Set([id]); S.selApagar = false;
  if (navigator.vibrate) navigator.vibrate(30);
  render();
}

/* ---------- mapa ---------- */
const MAP = { vb: null, full: null };
function hereTalhao() {
  if (!S.gps || S.gps.erro) return null;
  const p = [S.gps.lng, S.gps.lat];
  for (const t of D().talhoes) { const g = parseGeo(t.geo); if (g.length > 2 && inPoly(p, g)) return { t, dentro: true }; }
  let best = null; for (const t of D().talhoes) { const g = parseGeo(t.geo); if (g.length > 2) { const d = distM(p, g); if (!best || d < best.d) best = { t, d }; } }
  return best && best.d < 40 ? { t: best.t, dentro: false, d: best.d } : null;
}
function gpsBox() {
  const g = S.gps;
  if (!g) return `<div class="card gpsbox"><p><b>Em que talhão estou?</b><br><span class="note">Use o GPS do telemóvel para assinalar a sua posição no mapa.</span></p><button class="btn" data-act="gps">Localizar-me</button></div>`;
  if (g.erro) return `<div class="card gpsbox"><p><b>GPS indisponível.</b> <span class="note">${esc(g.erro)} Toque no talhão no mapa para o escolher.</span></p></div>`;
  if (g.aguarda) return `<div class="card gpsbox"><p>A procurar sinal de GPS…</p></div>`;
  const h = hereTalhao();
  return `<div class="card gpsbox"><p>${h ? `<b>${h.dentro ? "Está no" : "Está junto ao"} ${esc(h.t.nome)}</b><br><span class="note">${esc(castaTxt(h.t))} · ${esc(TIPOS[h.t.tipo] || "")} · precisão ±${Math.round(g.acc)} m</span>` : `<b>Não está dentro de nenhum talhão.</b><br><span class="note">Precisão ±${Math.round(g.acc)} m</span>`}</p>
    ${h && canWrite() ? `<button class="btn primary" data-act="feito" data-t="${h.t.id}">Registar aqui</button>` : ""}<button class="btn ghost small" data-act="gps-off">Parar</button></div>`;
}
function vMapa(talhoes, registos) {
  const geo = talhoes.map(t => ({ t, g: parseGeo(t.geo) })).filter(x => x.g.length > 2);
  if (!geo.length) return `<div class="card empty">Ainda não há talhões com coordenadas. Em Definições pode importar um ficheiro KML ou GeoJSON com os limites dos talhões.</div>`;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  geo.forEach(({ g }) => g.forEach(([x, y]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }));
  const lat0 = (minY + maxY) / 2, kx = Math.cos(lat0 * Math.PI / 180) * 111320, ky = 110540; // metros
  const X = x => (x - minX) * kx, Y = y => (maxY - y) * ky;
  const W = X(maxX), H = Y(minY), m = Math.max(W, H) * 0.06;
  MAP.full = [-m, -m, W + 2 * m, H + 2 * m]; MAP.proj = { X, Y };
  if (!MAP.vb || MAP.key !== geo.length) { MAP.vb = MAP.full.slice(); MAP.key = geo.length; MAP.abrir = true; }
  const here = hereTalhao();
  const polys = geo.map(({ t, g }) => {
    let cls = ""; if (S.mapaCor === "prazos") { const st = acoes().map(a => estado(t, a, registos).cls); cls = st.includes("late") ? "late" : st.includes("soon") ? "soon" : ""; }
    if (here && here.t.id === t.id) cls += " here";
    const fill = S.mapaCor === "prazos" ? (cls.includes("late") ? "var(--late)" : cls.includes("soon") ? "var(--warn)" : "var(--ok)") : (TIPO_C[t.tipo] || "var(--a-outro)");
    const d = "M" + g.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join("L") + "Z";
    const P = g.map(([x, y]) => [X(x), Y(y)]);
    const [cx, cy] = labelPt(P);
    const bw = Math.max(...P.map(q => q[0])) - Math.min(...P.map(q => q[0])), bh = Math.max(...P.map(q => q[1])) - Math.min(...P.map(q => q[1]));
    return { t, d, cls, fill, cx, cy, bw, bh };
  });
  MAP.zonas = zonas(polys);
  if (MAP.abrir) { MAP.abrir = false; if (MAP.zonas.length > 1) MAP.vb = [...MAP.zonas].sort((x, y) => y.n - x.n)[0].vb.slice(); } // abre na zona com mais talhões
  let me = "";
  if (S.gps && !S.gps.erro && !S.gps.aguarda) { const px = X(S.gps.lng), py = Y(S.gps.lat); me = `<circle cx="${px}" cy="${py}" r="${Math.max(S.gps.acc, 2)}" fill="var(--a-gps)" fill-opacity=".18" stroke="var(--a-gps)" stroke-width="1" vector-effect="non-scaling-stroke"/><circle id="gps-dot" cx="${px}" cy="${py}" r="${(MAP.vb[2] / 60).toFixed(2)}" fill="var(--a-gps)" stroke="var(--surface)" stroke-width="2" vector-effect="non-scaling-stroke"/>`; }
  const scaleM = [10, 20, 50, 100, 200, 500].find(v => v >= MAP.vb[2] / 6) || 500;
  return `<div class="mapbar"><div class="tabs" role="group" aria-label="Cor do mapa"><button data-act="mcor" data-m="tipo" aria-pressed="${S.mapaCor === "tipo"}">Tipo de uva</button><button data-act="mcor" data-m="prazos" aria-pressed="${S.mapaCor === "prazos"}">Prazos</button></div>
    <div class="legend">${S.mapaCor === "tipo" ? Object.keys(TIPOS).map(k => `<span><span class="dot" style="--c:${TIPO_C[k]}"></span>${TIPOS[k]}</span>`).join("") : `<span><span class="dot" style="--c:var(--late)"></span>Atrasado</span><span><span class="dot" style="--c:var(--warn)"></span>Em breve</span><span><span class="dot" style="--c:var(--ok)"></span>Em dia</span>`}</div></div>
    ${gpsBox()}
    <div class="map" id="map"><svg viewBox="${MAP.vb.join(" ")}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa dos talhões">
      ${polys.map(p => `<path class="plotpoly ${p.cls}" d="${p.d}" fill="${p.fill}" data-act="ver-talhao" data-t="${p.t.id}"><title>${esc(p.t.nome)} · ${esc(castaTxt(p.t))}</title></path>`).join("")}
      ${[...polys].sort((a, b) => b.bw * b.bh - a.bw * a.bh).map(p => `<text x="${p.cx.toFixed(1)}" y="${p.cy.toFixed(1)}" data-bw="${p.bw.toFixed(1)}" data-bh="${p.bh.toFixed(1)}" visibility="hidden">${esc(p.t.nome.replace(/^Talh[aã]o\s*/i, ""))}</text>`).join("")}
      ${me}
    </svg><span class="north">N ↑</span><span class="scale" id="map-scale">quadro ≈ ${nf.format(MAP.vb[2])} m de largura</span>
    ${MAP.zonas.length > 1 ? `<div class="zonas">${MAP.zonas.map((z, i) => `<button class="btn small" data-act="zona" data-i="${i}">${esc(z.nome)}</button>`).join("")}</div>` : ""}
    <div class="zoom"><button data-act="zoom" data-z="0.6" aria-label="Aproximar">+</button><button data-act="zoom" data-z="1.6" aria-label="Afastar">−</button><button data-act="zoom" data-z="0" aria-label="Ver tudo" style="font-size:.8rem">⤢</button></div></div>
    <p class="note" style="margin:0">Toque num talhão para ver o histórico e registar. Arraste para mover o mapa.</p>`;
}
function labelPt(P) { // centroide; se cair fora, meio do troço horizontal mais largo
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; const c = x1 * y2 - x2 * y1; A += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c; }
  if (!A) return P[0]; cx /= 3 * A; cy /= 3 * A;
  const xs = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > cy) !== (yj > cy)) xs.push((xj - xi) * (cy - yi) / (yj - yi) + xi); }
  xs.sort((m, n) => m - n); let best = null;
  for (let i = 0; i + 1 < xs.length; i += 2) if (!best || xs[i + 1] - xs[i] > best[1] - best[0]) best = [xs[i], xs[i + 1]];
  return best && !(cx > best[0] && cx < best[1] && inPoly([cx, cy], P)) ? [(best[0] + best[1]) / 2, cy] : [cx, cy];
}
function zonas(polys) { // agrupa talhões a menos de 2 km uns dos outros; nome = local mais frequente
  const grupos = [];
  polys.forEach(p => {
    const perto = grupos.filter(g => g.some(q => Math.hypot(q.cx - p.cx, q.cy - p.cy) < 2000));
    const novo = [p, ...perto.flat()];
    perto.forEach(g => grupos.splice(grupos.indexOf(g), 1)); grupos.push(novo);
  });
  return grupos.map(g => {
    const conta = new Map();
    g.forEach(p => { const n = p.t.nome.replace(/^Talh[aã]o\s*/i, "").replace(/^\d+\s*/, "").split("/")[0].trim() || p.t.nome; conta.set(n, (conta.get(n) || 0) + 1); });
    const nome = [...conta].sort((a, b) => b[1] - a[1])[0][0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    g.forEach(p => { x0 = Math.min(x0, p.cx - p.bw / 2); x1 = Math.max(x1, p.cx + p.bw / 2); y0 = Math.min(y0, p.cy - p.bh / 2); y1 = Math.max(y1, p.cy + p.bh / 2); });
    const m = Math.max(x1 - x0, y1 - y0) * 0.08 + 20;
    return { nome, n: g.length, vb: [x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m], cx: (x0 + x1) / 2 };
  }).sort((a, b) => a.cx - b.cx);
}
function mapLabels() { // nomes sempre com o mesmo tamanho no ecrã; só aparecem se couberem sem se sobreporem
  const svg = $("#map svg"); if (!svg) return;
  const r = svg.getBoundingClientRect(); if (!r.width) return;
  const [vx, vy, vw, vh] = MAP.vb, s = Math.max(vw / r.width, vh / r.height); // unidades do mapa por píxel
  const dot = $("#gps-dot"); if (dot) dot.setAttribute("r", (7 * s).toFixed(2)); // ponto do GPS sempre com ~14 px no ecrã
  const px = 12, usados = [];
  svg.querySelectorAll("text").forEach(t => {
    t.setAttribute("font-size", (px * s).toFixed(2));
    const x = +t.getAttribute("x"), y = +t.getAttribute("y"), w = t.textContent.length * px * 0.62 * s, h = px * 1.3 * s;
    const caixa = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    const dentro = caixa[2] > vx && caixa[0] < vx + vw && caixa[3] > vy && caixa[1] < vy + vh;
    const grande = +t.dataset.bw / s >= 28 && +t.dataset.bh / s >= 14;
    const livre = !usados.some(u => caixa[0] < u[2] && caixa[2] > u[0] && caixa[1] < u[3] && caixa[3] > u[1]);
    const ver = dentro && grande && livre; if (ver) usados.push(caixa);
    t.setAttribute("visibility", ver ? "visible" : "hidden");
  });
}
function setVB(vb) { MAP.vb = vb; const svg = $("#map svg"); if (svg) svg.setAttribute("viewBox", vb.join(" ")); mapLabels(); const sc = $("#map-scale"); if (sc) sc.textContent = `quadro ≈ ${nf.format(vb[2])} m de largura`; }
function zoom(f, cx, cy) {
  if (!f) return setVB(MAP.full.slice());
  const [x, y, w, h] = MAP.vb; cx = cx ?? x + w / 2; cy = cy ?? y + h / 2;
  const nw = Math.max(20, Math.min(MAP.full[2] * 2, w * f)), nh = nw * h / w;
  setVB([cx - (cx - x) * nw / w, cy - (cy - y) * nh / h, nw, nh]);
}
(() => { // arrastar e beliscar
  const pts = new Map(); let start = null, moved = false;
  const svgPt = (svg, cx, cy) => { const r = svg.getBoundingClientRect(); const [x, y, w, h] = MAP.vb; const s = Math.max(w / r.width, h / r.height); return [x + w / 2 + (cx - r.left - r.width / 2) * s, y + h / 2 + (cy - r.top - r.height / 2) * s, s]; };
  document.addEventListener("pointerdown", e => { const svg = e.target.closest && e.target.closest("#map svg"); if (!svg) return; pts.set(e.pointerId, [e.clientX, e.clientY]); start = { vb: MAP.vb.slice(), pts: new Map(pts) }; moved = false; });
  document.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return; const svg = $("#map svg"); if (!svg) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    const r = svg.getBoundingClientRect(); const [x, y, w, h] = start.vb; const s = Math.max(w / r.width, h / r.height);
    const now = [...pts.values()], was = [...start.pts.values()];
    if (now.length === 1 && was.length === 1) { const dx = now[0][0] - was[0][0], dy = now[0][1] - was[0][1]; if (Math.hypot(dx, dy) > 6) moved = true; if (moved) { svg.classList.add("drag"); setVB([x - dx * s, y - dy * s, w, h]); } }
    else if (now.length >= 2 && was.length >= 2) { moved = true; const d0 = Math.hypot(was[0][0] - was[1][0], was[0][1] - was[1][1]), d1 = Math.hypot(now[0][0] - now[1][0], now[0][1] - now[1][1]); MAP.vb = start.vb.slice(); const [cx, cy] = svgPt(svg, (was[0][0] + was[1][0]) / 2, (was[0][1] + was[1][1]) / 2); zoom(d0 / Math.max(d1, 1), cx, cy); }
  });
  const end = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); const svg = $("#map svg"); svg && svg.classList.remove("drag"); if (pts.size) start = { vb: MAP.vb.slice(), pts: new Map(pts) }; };
  document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
  document.addEventListener("click", e => { if (moved && e.target.closest && e.target.closest("#map")) { e.stopPropagation(); moved = false; } }, true);
  document.addEventListener("wheel", e => { const svg = e.target.closest && e.target.closest("#map svg"); if (!svg) return; e.preventDefault(); const [cx, cy] = svgPt(svg, e.clientX, e.clientY); zoom(e.deltaY > 0 ? 1.2 : 0.83, cx, cy); }, { passive: false });
})();
let gpsWatch = null;
function startGps() {
  if (!navigator.geolocation) { S.gps = { erro: "Este aparelho não dá acesso à localização." }; render(); return; }
  S.gps = { aguarda: true }; render();
  try {
    gpsWatch = navigator.geolocation.watchPosition(p => { S.gps = { lng: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy }; render(); },
      err => { S.gps = { erro: err.code === 1 ? "O acesso à localização foi recusado nesta vista." : "Não foi possível obter a posição." }; stopGps(true); render(); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  } catch { S.gps = { erro: "O acesso à localização não é permitido nesta vista." }; render(); }
}
function stopGps(keep) { if (gpsWatch !== null) { try { navigator.geolocation.clearWatch(gpsWatch); } catch {} gpsWatch = null; } if (!keep) { S.gps = null; render(); } }

/* ---------- importar talhões (KML / GeoJSON) ---------- */
function parseTalhoesFile(text) {
  const out = []; const tipoOf = s => { s = String(s || "").toLowerCase(); return s.startsWith("bran") ? "branco" : s.startsWith("ros") ? "rose" : s.startsWith("tint") ? "tinto" : ""; };
  const t = text.trim();
  if (t.startsWith("{")) {
    const j = JSON.parse(t); const feats = j.type === "FeatureCollection" ? j.features : [j];
    for (const f of feats) {
      const g = f.geometry; if (!g) continue; const pr = f.properties || {};
      const ring = g.type === "Polygon" ? g.coordinates[0] : g.type === "MultiPolygon" ? g.coordinates[0][0] : null; if (!ring) continue;
      const pick = (...ks) => { for (const k of Object.keys(pr)) if (ks.includes(k.toLowerCase())) return pr[k]; return ""; };
      out.push({ nome: String(pick("nome", "name") || `Talhão ${out.length + 1}`).trim(), tipo: tipoOf(pick("tipo", "type")), casta: String(pick("casta", "variety") || "").trim(), pts: ring.map(c => [c[0], c[1]]) });
    }
  } else {
    const doc = new DOMParser().parseFromString(t, "application/xml");
    for (const pm of doc.getElementsByTagName("Placemark")) {
      const c = pm.getElementsByTagName("coordinates")[0]; if (!c || !pm.getElementsByTagName("Polygon")[0]) continue;
      const raw = (pm.getElementsByTagName("name")[0]?.textContent || "").trim();
      const m = raw.match(/^(.*?)\s*\(\s*([^-–)]+?)\s*[-–]\s*([^)]*?)\s*\)\s*$/);
      const data = {}; for (const d of pm.getElementsByTagName("Data")) data[(d.getAttribute("name") || "").toLowerCase()] = d.getElementsByTagName("value")[0]?.textContent || "";
      for (const d of pm.getElementsByTagName("SimpleData")) data[(d.getAttribute("name") || "").toLowerCase()] = d.textContent || "";
      out.push({ nome: (m ? m[1] : raw) || `Talhão ${out.length + 1}`, tipo: tipoOf(data.tipo || (m && m[2])), casta: String(data.casta || (m && m[3]) || "").trim(), pts: c.textContent.trim().split(/\s+/).map(p => p.split(",").slice(0, 2).map(Number)) });
    }
  }
  return out.filter(x => x.pts.length > 2 && x.pts.every(p => isFinite(p[0]) && isFinite(p[1])));
}
function openImport(text, fname) {
  let list; try { list = parseTalhoesFile(text); } catch { list = []; }
  if (!list.length) { toast("Não encontrei talhões (polígonos) neste ficheiro."); return; }
  const existing = new Map(S.talhoes.map(t => [t.nome.toLowerCase(), t]));
  const novos = list.filter(x => !existing.has(x.nome.toLowerCase())).length;
  sheet(`<div class="row" style="justify-content:space-between"><h2>Importar talhões</h2><button class="iconbtn" data-act="fechar" aria-label="Fechar">✕</button></div>
    <p style="margin:0">${esc(fname)}: <b>${list.length} talhões</b>. ${novos} novos, ${list.length - novos} já existentes (pelo nome) que ficam com os limites, o tipo e a casta do ficheiro. Os registos de cada talhão mantêm-se.</p>
    <div class="list" style="max-height:40vh;overflow:auto">${list.map(x => `<div class="item" style="cursor:default"><span class="dot" style="--c:${TIPO_C[x.tipo] || "var(--a-outro)"}"></span><span class="t"><b>${esc(x.nome)}</b><span>${esc(x.casta || "Casta por definir")} · ${esc(TIPOS[x.tipo] || "tipo por definir")} · ${nf1.format(areaHa(x.pts))} ha</span></span><span class="r note">${existing.has(x.nome.toLowerCase()) ? "atualizar" : "novo"}</span></div>`).join("")}</div>
    <div class="formbar"><button class="btn primary" data-act="confirmar-import">Importar ${list.length} talhões</button></div>`, s => {
    s.addEventListener("click", e => {
      if (!e.target.closest("[data-act='confirmar-import']")) return; e.stopPropagation();
      if (S.readOnly) return blockDemo();
      for (const x of list) {
        const old = existing.get(x.nome.toLowerCase()); const area = Math.round(areaHa(x.pts) * 100) / 100;
        const doc = { ...(old || { prazos: {}, criado: Date.now() }), nome: x.nome, geo: geoStr(x.pts), area, tipo: x.tipo || old?.tipo || "tinto", casta: x.casta || old?.casta || "" };
        delete doc.id; write("set", "talhoes", old ? old.id : uid(), doc);
      }
      closeSheet(); MAP.vb = null; S.talhoesModo = "mapa"; go("talhoes"); toast(`${list.length} talhões importados`);
    });
  });
}

/* ---------- resumos ---------- */
function isoWeek(s) {
  const d = new Date(dayNum(s) * 864e5); const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3); const y = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(y, 0, 4)); const w = 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return { y, w };
}
function periodo(modo, anc) {
  const [y, m] = anc.split("-").map(Number);
  if (modo === "ano") return { a: `${y}-01-01`, b: `${y}-12-31`, label: String(y) };
  if (modo === "mes") { const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return { a: `${y}-${pad(m)}-01`, b: `${y}-${pad(m)}-${last}`, label: `${MESES[m - 1]} ${y}` }; }
  const dn = dayNum(anc); const wd = (new Date(dn * 864e5).getUTCDay() + 6) % 7; const a = fromDay(dn - wd), b = fromDay(dn - wd + 6);
  const { w } = isoWeek(anc); return { a, b, label: `Semana ${w} · ${fmtShort(a)} – ${fmtShort(b)}` };
}
function shift(modo, anc, n) {
  if (modo === "semana") return addDays(anc, 7 * n);
  const [y, m] = anc.split("-").map(Number);
  if (modo === "mes") { const d = new Date(Date.UTC(y, m - 1 + n, 1)); return isoOf(d); }
  return `${y + n}-${anc.slice(5, 7)}-01`;
}
function prevYear(p, modo) {
  if (modo === "semana") return { a: addDays(p.a, -364), b: addDays(p.b, -364) };
  const f = s => `${+s.slice(0, 4) - 1}${s.slice(4)}`.replace(/-02-29$/, "-02-28"); return { a: f(p.a), b: f(p.b) };
}
function deltaTxt(cur, prev) {
  if (!prev) return `<span class="d">sem dados no ano anterior</span>`;
  const p = Math.round((cur - prev) / prev * 100);
  return `<span class="d"><span class="delta ${p >= 0 ? "up" : "down"}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}%</span> vs. ano anterior</span>`;
}
function bars(rows, total) {
  const max = Math.max(...rows.map(r => r.v), 1);
  return `<div class="bars">${rows.map(r => `<div class="bar"><div class="top"><span>${r.label}</span><span class="num">${kg(r.v)}${total ? ` · ${Math.round(r.v / total * 100)}%` : ""}</span></div><div class="track"><div class="fill" style="width:${(r.v / max * 100).toFixed(1)}%;--c:${r.c}"></div></div></div>`).join("")}</div>`;
}
function vResumos() {
  const { talhoes, registos } = D();
  const pesoIds = new Set(acoes().filter(a => a.peso).map(a => a.id));
  const colh = registos.filter(r => pesoIds.has(r.acao) && +r.pesoKg > 0);
  const { modo, ancora } = S.res;
  const p = periodo(modo, ancora), pp = prevYear(p, modo);
  const inP = (r, q) => r.data >= q.a && r.data <= q.b;
  const cur = colh.filter(r => inP(r, p)), prev = colh.filter(r => inP(r, pp));
  const sum = a => a.reduce((s, r) => s + +r.pesoKg, 0);
  const total = sum(cur), totalPrev = sum(prev);
  const tOf = r => talhaoById(r.talhaoId) || { casta: "(talhão apagado)", tipo: "", nome: "(talhão apagado)" };
  const group = (arr, key) => { const m = new Map(); for (const r of arr) { const k = key(tOf(r)); m.set(k, (m.get(k) || 0) + +r.pesoKg); } return m; };
  const byTipo = group(cur, t => t.tipo), byTipoPrev = group(prev, t => t.tipo);
  const alias = castaAlias(talhoes);
  const partsOf = t => castaParts(t).map(x => ({ ...x, c: alias(x.c) }));
  const porCasta = arr => { const m = new Map(); for (const r of arr) for (const { c, f } of partsOf(tOf(r))) m.set(c, (m.get(c) || 0) + +r.pesoKg * f); return m; };
  const byCasta = [...porCasta(cur)].sort((a, b) => b[1] - a[1]);
  const castaTipo = {}; talhoes.forEach(t => partsOf(t).forEach(({ c }) => { if (!castaTipo[c]) castaTipo[c] = t.tipo; }));
  const byTalhao = [...group(cur, t => t.nome)].sort((a, b) => b[1] - a[1]);
  const areaColhida = [...new Set(cur.map(r => r.talhaoId))].reduce((s, id) => s + (+(talhaoById(id) || {}).area || 0), 0);
  const trat = acoes().filter(a => !a.peso).map(a => ({ a, n: registos.filter(r => r.acao === a.id && inP(r, p)).length }));

  // evolução anual
  const anos = [...new Set(colh.map(r => +r.data.slice(0, 4)))].sort();
  const porAno = anos.map(y => { const o = { y, tinto: 0, branco: 0, rose: 0 }; colh.filter(r => +r.data.slice(0, 4) === y).forEach(r => { const tp = tOf(r).tipo; if (o[tp] !== undefined) o[tp] += +r.pesoKg; }); return o; });
  const anosT = anos.slice(-5);
  const castaAnoM = anosT.map(y => porCasta(colh.filter(r => +r.data.slice(0, 4) === y)));
  const castaAno = [...new Set(castaAnoM.flatMap(m => [...m.keys()]))].map(c => ({ c, vals: castaAnoM.map(m => m.get(c) || 0) })).sort((a, b) => b.vals.reduce((s, v) => s + v, 0) - a.vals.reduce((s, v) => s + v, 0));

  return `<section class="view">
    ${demoBanner()}
    <div class="view-head"><div><h2>Resumos</h2><p class="lede">Peso colhido por casta, tipo de uva e talhão.</p></div>
      <div class="tabs" role="group" aria-label="Período">${[["semana", "Semana"], ["mes", "Mês"], ["ano", "Ano"]].map(([k, l]) => `<button data-act="modo" data-m="${k}" aria-pressed="${modo === k}">${l}</button>`).join("")}</div></div>
    <div class="pager"><button class="iconbtn" data-act="per" data-n="-1" aria-label="Período anterior">‹</button><b>${esc(p.label)}</b><button class="iconbtn" data-act="per" data-n="1" aria-label="Período seguinte">›</button></div>
    <div class="kpis">
      <div class="kpi"><div class="k">Total colhido</div><div class="v num">${kg(total)}</div>${deltaTxt(total, totalPrev)}</div>
      ${["tinto", "branco", "rose"].map(k => `<div class="kpi"><div class="k"><span class="dot" style="--c:${TIPO_C[k]};display:inline-block;margin-right:6px"></span>${TIPOS[k]}</div><div class="v num">${kg(byTipo.get(k) || 0)}</div>${deltaTxt(byTipo.get(k) || 0, byTipoPrev.get(k) || 0)}</div>`).join("")}
      ${areaColhida ? `<div class="kpi"><div class="k">Rendimento</div><div class="v num">${nf.format(total / areaColhida)}</div><span class="d">kg por hectare colhido</span></div>` : ""}
    </div>
    ${total ? `<div class="grid2">
      <div class="card stack"><h3>Por casta</h3>${talhoes.some(t => castaParts(t).length > 1) ? `<p class="note" style="margin:0">Nos talhões com várias castas, o peso é dividido pelas percentagens de cada casta.</p>` : ""}${bars(byCasta.map(([c, v]) => ({ label: esc(c), v, c: TIPO_C[castaTipo[c]] || "var(--a-outro)" })), total)}</div>
      <div class="card stack"><h3>Por talhão</h3>${bars(byTalhao.map(([n, v]) => ({ label: esc(n), v, c: "var(--leaf)" })), total)}</div>
    </div>` : `<div class="card empty">Sem colheitas registadas neste período.</div>`}
    <div class="card stack"><h3>Tratamentos neste período</h3><div class="row">${trat.map(({ a, n }) => `<span class="chip"><span class="dot" style="--c:${acaoCor(a)}"></span>${esc(a.nome)}: <span class="num">${n}</span></span>`).join("")}</div></div>
    ${porAno.length ? `<div class="card stack"><h3>Evolução anual da colheita</h3>
      <div class="legend">${["tinto", "branco", "rose"].map(k => `<span><span class="dot" style="--c:${TIPO_C[k]}"></span>${TIPOS[k]}</span>`).join("")}</div>
      ${yearChart(porAno)}
      ${castaAno.length && anosT.length ? `<div class="tablewrap"><table><thead><tr><th>Casta</th>${anosT.map(y => `<th>${y}</th>`).join("")}</tr></thead><tbody>
        ${castaAno.map(r => `<tr><td>${esc(r.c)}</td>${r.vals.map((v, i) => { const pv = i ? r.vals[i - 1] : 0; const d = pv && v ? Math.round((v - pv) / pv * 100) : null; return `<td class="num">${v ? kg(v) : "–"}${d !== null ? ` <span class="delta ${d >= 0 ? "up" : "down"}" style="font-size:.78em">${d >= 0 ? "+" : ""}${d}%</span>` : ""}</td>`; }).join("")}</tr>`).join("")}
        <tr><td><b>Total</b></td>${anosT.map(y => { const o = porAno.find(x => x.y === y); return `<td class="num"><b>${kg(o.tinto + o.branco + o.rose)}</b></td>`; }).join("")}</tr>
      </tbody></table></div>` : ""}
    </div>` : ""}
  </section>`;
}
function yearChart(rows) {
  const W = 640, H = 240, L = 52, R = 12, T = 12, B = 28;
  const tot = rows.map(r => r.tinto + r.branco + r.rose);
  const maxV = Math.max(...tot, 1);
  const step = [1, 2, 5].map(m => m * 10 ** Math.floor(Math.log10(maxV / 4))).concat([10 * 10 ** Math.floor(Math.log10(maxV / 4))]).find(s => maxV / s <= 5);
  const top = Math.ceil(maxV / step) * step;
  const y = v => T + (H - T - B) * (1 - v / top);
  const bw = Math.min(56, (W - L - R) / rows.length * 0.6);
  const x = i => L + (W - L - R) * (i + 0.5) / rows.length;
  let g = "";
  for (let v = 0; v <= top + 1e-9; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v >= 10000 ? nf1.format(v / 1000) + " t" : nf.format(v)}</text>`;
  rows.forEach((r, i) => {
    let acc = 0; const segs = ["tinto", "branco", "rose"].filter(k => r[k] > 0);
    segs.forEach((k, j) => {
      const y0 = y(acc), y1 = y(acc + r[k]); acc += r[k];
      const h = Math.max(0, y0 - y1 - (j < segs.length - 1 ? 2 : 0));
      const isTop = j === segs.length - 1;
      const xx = x(i) - bw / 2;
      g += isTop
        ? `<path d="M${xx},${y0} V${y1 + 4} Q${xx},${y1} ${xx + 4},${y1} H${xx + bw - 4} Q${xx + bw},${y1} ${xx + bw},${y1 + 4} V${y0} Z" fill="${TIPO_C[k]}"/>`
        : `<rect x="${xx}" y="${y1 + 2}" width="${bw}" height="${h}" fill="${TIPO_C[k]}"/>`;
    });
    g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${r.y}</text>`;
    g += `<rect x="${x(i) - (W - L - R) / rows.length / 2}" y="${T}" width="${(W - L - R) / rows.length}" height="${H - T - B}" fill="transparent" data-tip="${i}"/>`;
  });
  return `<div class="chartwrap" id="yc"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Colheita total por ano e tipo de uva">${g}<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="var(--muted)" stroke-width="1"/></svg><div class="tip" hidden></div></div>`;
}

/* ---------- folhas (formulários) ---------- */
function sheet(html, onMount) {
  $("#layer").innerHTML = `<div class="sheet-bg" data-act="fechar-fundo"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  const s = $(".sheet"); onMount && onMount(s);
  const f = s.querySelector("input:not([type=checkbox]), select, textarea"); if (f && window.innerWidth > 700) f.focus();
}
function closeSheet() { $("#layer").innerHTML = ""; }
let toastT;
function toast(msg) {
  clearTimeout(toastT); let el = $(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = msg; toastT = setTimeout(() => el.remove(), 3200);
}
function blockDemo() {
  if (isDemo()) { toast("Crie primeiro um talhão. Os dados de exemplo não se podem alterar."); return true; }
  if (S.readOnly) { toast("Só tem acesso de leitura."); return true; }
  return false;
}

function openRegisto(pre = {}, editing = null) {
  if (!canWrite()) { toast(SO_VER); return; }
  if (blockDemo()) return;
  const r = editing || {};
  let acaoId = r.acao || pre.acao || acoes()[0].id;
  const sel = new Set(editing ? [r.talhaoId] : pre.talhao ? [pre.talhao] : []);
  const talhoes = [...S.talhoes].sort(byNome);
  const draw = s => {
    const a = acaoById(acaoId);
    const def = sel.size === 1 ? defaultIntervalo(talhaoById([...sel][0]), a) : (+a.intervalo || 0);
    const prox = editing ? (r.proxDias ?? def) : def;
    s.innerHTML = `
      <div class="row" style="justify-content:space-between"><h2>${editing ? "Editar registo" : "Registar"}</h2><button class="iconbtn" data-act="fechar" aria-label="Fechar">✕</button></div>
      <div class="field"><span class="lbl">O que foi feito?</span><div class="seg">${acoes().map(x => `<button type="button" data-act="r-acao" data-a="${x.id}" aria-pressed="${x.id === acaoId}"><span class="dot" style="--c:${acaoCor(x)}"></span>${esc(x.nome)}</button>`).join("")}</div></div>
      <div class="field"><label for="r-data">Data</label><input type="date" id="r-data" value="${esc(r.data || todayISO())}" max="${addDays(todayISO(), 1)}"></div>
      <div class="field"><span class="lbl">${editing ? "Talhão" : "Em que talhões?"}</span>${!editing && talhoes.length > 1 ? `<span class="hint">Pode escolher vários. Fica um registo por talhão.</span>` : ""}
        <div class="pick">${talhoes.map(t => `<label><input type="${editing ? "radio" : "checkbox"}" name="r-t" value="${t.id}" ${sel.has(t.id) ? "checked" : ""}><span><b>${esc(t.nome)}</b><small>${esc(castaTxt(t))} · ${esc(TIPOS[t.tipo] || "")}</small></span>
          ${a.peso ? `<input class="kg num" type="number" inputmode="decimal" min="0" step="any" placeholder="kg" data-kg="${t.id}" aria-label="Peso em kg para ${esc(t.nome)}" value="${editing && r.talhaoId === t.id && r.pesoKg ? r.pesoKg : ""}" ${sel.has(t.id) ? "" : "hidden"}>` : "<span></span>"}</label>`).join("")}</div></div>
      ${a.peso ? "" : `<div class="field"><label for="r-prod">Produto e dose <span class="note">(opcional)</span></label><input type="text" id="r-prod" value="${esc(r.produto || "")}" placeholder="ex.: nome do produto e dose"></div>`}
      <div class="field"><label for="r-prox">Repetir daqui a quantos dias?</label><input type="number" id="r-prox" inputmode="numeric" min="0" value="${prox || ""}" placeholder="0 = não avisar"><span class="hint">Deixe vazio ou 0 se não for para repetir (por exemplo, o último tratamento do ano).</span></div>
      <div class="field"><label for="r-notas">Notas <span class="note">(opcional)</span></label><textarea id="r-notas" placeholder="tempo, praga observada, quem fez…">${esc(r.notas || "")}</textarea></div>
      <p class="err" id="r-err" hidden></p>
      <div class="formbar">${editing ? `<button class="btn danger" data-act="apagar-registo" data-r="${r.id}">Apagar</button>` : ""}<button class="btn primary" data-act="guardar-registo">Guardar</button></div>`;
  };
  sheet("", s => {
    draw(s);
    s.addEventListener("change", e => {
      if (e.target.name === "r-t") {
        if (editing) sel.clear();
        e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value);
        s.querySelectorAll("[data-kg]").forEach(k => k.hidden = !sel.has(k.dataset.kg));
        if (!editing) { const a = acaoById(acaoId); const def = sel.size === 1 ? defaultIntervalo(talhaoById([...sel][0]), a) : (+a.intervalo || 0); $("#r-prox", s).value = def || ""; }
      }
    });
    s.addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "r-acao") { const keep = { data: $("#r-data", s).value, notas: $("#r-notas", s).value }; acaoId = b.dataset.a; draw(s); $("#r-data", s).value = keep.data; $("#r-notas", s).value = keep.notas; e.stopPropagation(); }
      if (b.dataset.act === "guardar-registo") {
        e.stopPropagation();
        const a = acaoById(acaoId); const data = $("#r-data", s).value; const err = $("#r-err", s);
        const ids = [...sel];
        if (!data) { err.textContent = "Escolha a data."; err.hidden = false; return; }
        if (!ids.length) { err.textContent = "Escolha pelo menos um talhão."; err.hidden = false; return; }
        const proxV = $("#r-prox", s).value; const proxDias = proxV === "" ? 0 : Math.max(0, Math.round(+proxV));
        const base = { acao: a.id, data, proxDias, notas: $("#r-notas", s).value.trim(), produto: a.peso ? undefined : ($("#r-prod", s)?.value.trim() || undefined) };
        for (const id of ids) {
          const kgEl = s.querySelector(`[data-kg="${id}"]`); const peso = a.peso && kgEl && kgEl.value ? +String(kgEl.value).replace(",", ".") : undefined;
          const doc = { ...base, talhaoId: id, pesoKg: peso, criado: editing ? (r.criado || Date.now()) : Date.now(),
            autor: editing ? r.autor : (S.user ? S.user.email.toLowerCase() : undefined), autorNome: editing ? r.autorNome : (S.user ? (S.user.displayName || S.user.email.split("@")[0]) : undefined) };
          write("set", "registos", editing ? r.id : uid(), doc);
        }
        closeSheet(); toast(editing ? "Registo atualizado" : ids.length > 1 ? `${ids.length} registos guardados` : "Registo guardado");
      }
      if (b.dataset.act === "apagar-registo") {
        e.stopPropagation();
        if (b.dataset.confirm) { write("delete", "registos", r.id); closeSheet(); toast("Registo apagado"); }
        else { b.dataset.confirm = "1"; b.textContent = "Confirmar: apagar"; }
      }
    });
  });
}

function openTalhao(t = null) {
  if (!canAdmin()) { toast("Só o responsável da quinta pode criar ou alterar talhões."); return; }
  if (!t && S.readOnly) return blockDemo();
  if (t && blockDemo()) return;
  const castas = [...new Set(S.talhoes.map(x => x.casta))];
  const sugest = ["Touriga Nacional", "Touriga Franca", "Tinta Roriz", "Tinto Cão", "Baga", "Castelão", "Trincadeira", "Alvarinho", "Loureiro", "Arinto", "Avesso", "Encruzado", "Fernão Pires", "Malvasia Fina", "Síria", "Moscatel Galego"];
  sheet(`
    <div class="row" style="justify-content:space-between"><h2>${t ? "Editar talhão" : "Novo talhão"}</h2><button class="iconbtn" data-act="fechar" aria-label="Fechar">✕</button></div>
    <div class="field"><label for="t-nome">Nome do talhão</label><input type="text" id="t-nome" value="${esc(t?.nome || "")}" placeholder="ex.: Talhão da Eira" autocomplete="off"></div>
    <div class="field"><label for="t-casta">Casta <span class="note">(pode ficar por definir)</span></label><input type="text" id="t-casta" list="castas" value="${esc(t?.casta || "")}" placeholder="ex.: Touriga Nacional" autocomplete="off"><datalist id="castas">${[...new Set([...castas, ...sugest])].map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
    <div class="field"><span class="lbl">Tipo de vinho</span><div class="seg" id="t-tipo">${Object.entries(TIPOS).map(([k, l]) => `<button type="button" data-tipo="${k}" aria-pressed="${(t?.tipo || "tinto") === k}"><span class="dot" style="--c:${TIPO_C[k]}"></span>${l}</button>`).join("")}</div></div>
    <div class="field"><label for="t-area">Área em hectares <span class="note">(opcional, para calcular kg/ha)</span></label><input type="number" id="t-area" inputmode="decimal" min="0" step="any" value="${t?.area ?? ""}" placeholder="ex.: 1,2"></div>
    <details><summary class="lbl" style="cursor:pointer;font-weight:700">Prazos próprios deste talhão</summary>
      <p class="note">Deixe vazio para usar o prazo geral de cada ação (em Definições).</p>
      <div class="stack">${acoes().map(a => `<div class="inline" style="align-items:center"><label for="tp-${a.id}"><span class="dot" style="--c:${acaoCor(a)};display:inline-block;margin-right:6px"></span>${esc(a.nome)}</label><input type="number" id="tp-${a.id}" min="0" inputmode="numeric" value="${t?.prazos?.[a.id] ?? ""}" placeholder="geral: ${+a.intervalo || "sem aviso"}${+a.intervalo ? " dias" : ""}"></div>`).join("")}</div>
    </details>
    <p class="err" id="t-err" hidden></p>
    <div class="formbar">${t ? `<button class="btn danger" data-act="apagar-talhao">Apagar talhão</button>` : ""}<button class="btn primary" data-act="guardar-talhao">Guardar</button></div>
  `, s => {
    s.addEventListener("click", e => {
      const tb = e.target.closest("[data-tipo]");
      if (tb) { s.querySelectorAll("[data-tipo]").forEach(x => x.setAttribute("aria-pressed", x === tb)); return; }
      const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "guardar-talhao") {
        e.stopPropagation();
        const nome = $("#t-nome", s).value.trim(), casta = $("#t-casta", s).value.trim();
        const err = $("#t-err", s);
        if (!nome) { err.textContent = "Escreva o nome do talhão."; err.hidden = false; return; }
        const prazos = {}; acoes().forEach(a => { const v = $(`#tp-${a.id}`, s).value; if (v !== "") prazos[a.id] = Math.max(0, Math.round(+v)); });
        const areaV = $("#t-area", s).value;
        const doc = { ...(t ? { geo: t.geo } : {}), nome, casta, tipo: s.querySelector('[data-tipo][aria-pressed="true"]').dataset.tipo, area: areaV ? +areaV : undefined, prazos, criado: t?.criado || Date.now() };
        const wasDemo = isDemo();
        write("set", "talhoes", t ? t.id : uid(), doc); closeSheet(); toast(t ? "Talhão atualizado" : "Talhão criado");
        if (wasDemo) go("talhoes");
      }
      if (b.dataset.act === "apagar-talhao") {
        e.stopPropagation();
        const n = S.registos.filter(r => r.talhaoId === t.id).length;
        if (b.dataset.confirm) { write("delete", "talhoes", t.id); S.registos.filter(r => r.talhaoId === t.id).forEach(r => write("delete", "registos", r.id)); closeSheet(); toast("Talhão apagado"); }
        else { b.dataset.confirm = "1"; b.textContent = n ? `Confirmar: apagar com ${n} registos` : "Confirmar: apagar"; }
      }
    });
  });
}

function openVerTalhao(id) {
  const t = talhaoById(id); if (!t) return;
  const { registos } = D();
  const regs = registos.filter(r => r.talhaoId === id).sort((a, b) => b.data.localeCompare(a.data));
  const colh = regs.filter(r => +r.pesoKg > 0); const porAno = {}; colh.forEach(r => { const y = r.data.slice(0, 4); porAno[y] = (porAno[y] || 0) + +r.pesoKg; });
  const anos = Object.keys(porAno).sort().slice(-4);
  sheet(`
    <div class="row" style="justify-content:space-between;align-items:start"><div><h2>${esc(t.nome)}</h2><p class="lede" style="margin:2px 0 0">${esc(castaTxt(t))}${t.area ? ` · ${nf1.format(t.area)} ha` : ""}</p></div><div class="row">${tipoTag(t)}<button class="iconbtn" data-act="fechar" aria-label="Fechar">✕</button></div></div>
    ${anos.length ? `<div class="kpis">${anos.map(y => `<div class="kpi"><div class="k">Colheita ${y}</div><div class="v num" style="font-size:1.3rem">${kg(porAno[y])}</div>${t.area ? `<span class="d">${nf.format(porAno[y] / t.area)} kg/ha</span>` : ""}</div>`).join("")}</div>` : ""}
    <div class="lastgrid card" style="padding:0">${acoes().map(a => { const e = estado(t, a, registos); return `<button class="last ${e.cls}" data-act="feito" data-t="${t.id}" data-a="${a.id}"><span class="lab"><span class="dot" style="--c:${acaoCor(a)}"></span>${esc(a.nome)}</span><span class="val">${e.last ? esc(fmtDate(e.last.data)) : "sem registo"}</span><span class="due">${e.due ? (e.falta < 0 ? `atrasado ${-e.falta} d` : `próximo ${fmtShort(e.due)}`) : canWrite() ? "+ registar" : "—"}</span></button>`; }).join("")}</div>
    <h3 style="font-size:1.05rem">Registos (${regs.length})</h3>
    ${regs.length ? `<div class="list">${regs.slice(0, 60).map(r => regLine(r, false)).join("")}</div>` : `<div class="card empty">Ainda sem registos neste talhão.</div>`}
    <div class="formbar">${canAdmin() ? `<button class="btn" data-act="editar-talhao" data-t="${t.id}">Editar talhão</button>` : ""}${canWrite() ? `<button class="btn primary" data-act="feito" data-t="${t.id}">Registar aqui</button>` : ""}</div>
  `);
}

const linkConvite = c => location.origin + location.pathname + "?convite=" + c;
function cardConvite() {
  const c = S.convites.find(x => x.ativo);
  const bloq = [...S.bloqueados].sort((x, y) => x.id.localeCompare(y.id));
  return `<div class="card stack"><h3>Link de convite (só ver)</h3>
    <p class="note" style="margin:0">Mande o link a um grupo: cada pessoa entra com a sua conta e fica logo com “Só ver”. Quem receber o link reencaminhado também entra, por isso desligue-o quando já não precisar. Quem remover da lista acima não volta a entrar pelo link.</p>
    ${c ? `<input type="text" readonly value="${esc(linkConvite(c.id))}" aria-label="Link de convite">
      <div class="row"><button class="btn small primary" data-act="partilhar-convite" data-url="${esc(linkConvite(c.id))}">Partilhar link</button><button class="btn small ghost" data-act="desligar-convite">Desligar link</button><button class="btn small ghost" data-act="criar-convite">Criar link novo</button></div>`
      : `<p class="note" style="margin:0">Sem link ativo.</p><button class="btn small" data-act="criar-convite" style="justify-self:start">Criar link de convite</button>`}
    ${bloq.length ? `<details><summary class="note">Removidos, que o link não deixa entrar (${bloq.length})</summary><div class="list">${bloq.map(x => `<div class="item" style="cursor:default"><span class="t"><b>${esc(x.id)}</b></span><button class="btn small ghost" data-act="desbloquear" data-e="${esc(x.id)}">Desbloquear</button></div>`).join("")}</div></details>` : ""}
  </div>`;
}
async function partilharConvite(url) {
  const texto = "Convite para ver o Caderno da Portelada (Quinta da Portelada):";
  if (navigator.share) { try { await navigator.share({ title: "Caderno da Portelada", text: texto, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); toast("Link copiado"); } catch { toast("Copie o link acima"); }
}
function openSettings() {
  const cfg = JSON.parse(JSON.stringify(S.config));
  const quem = S.user ? `<div class="card stack"><h3>Sessão</h3><p class="note" style="margin:0">${esc(S.user.email)} · ${papelTxt(S.papel).toLowerCase()}</p><button class="btn small" data-act="sair" style="justify-self:start">Sair</button></div>` : "";
  const draw = s => {
    s.innerHTML = `
    <div class="row" style="justify-content:space-between"><h2>Definições</h2><button class="iconbtn" data-act="fechar" aria-label="Fechar">✕</button></div>
    ${canAdmin() ? `
    <div class="field"><span class="lbl">Ações e prazo geral para repetir</span><span class="hint">Em dias. 0 = não avisar. Cada talhão pode ter o seu prazo próprio.</span>
      <div class="stack">${cfg.acoes.map((a, i) => `<div class="inline" style="grid-template-columns:1fr 110px auto;align-items:center">
        <input type="text" data-i="${i}" data-f="nome" value="${esc(a.nome)}" aria-label="Nome da ação">
        <input type="number" data-i="${i}" data-f="intervalo" min="0" inputmode="numeric" value="${+a.intervalo || ""}" placeholder="0" aria-label="Dias para repetir ${esc(a.nome)}">
        ${ACOES_BASE.includes(a.id) ? `<span class="dot" style="--c:${acaoCor(a)};margin:0 8px"></span>` : `<button class="iconbtn" data-act="rm-acao" data-i="${i}" aria-label="Remover ${esc(a.nome)}" style="width:36px;height:36px">✕</button>`}</div>`).join("")}</div>
      <button class="btn small ghost" data-act="add-acao" style="justify-self:start">+ Outra ação (ex.: enxofre, herbicida, adubo)</button></div>
    <div class="field"><label for="cfg-aviso">Avisar com quantos dias de antecedência</label><input type="number" id="cfg-aviso" min="0" value="${cfg.avisoDias ?? 7}"></div>
    <div class="formbar"><button class="btn primary" data-act="guardar-cfg">Guardar</button></div>
    ${S.backend === "fb" ? `<div class="card stack"><h3>Pessoas com acesso</h3><p class="note" style="margin:0">Quem estiver nesta lista entra com esse email (conta Google ou email e palavra-passe). Membros registam ações; quem tem “Só ver” vê tudo mas não altera nada; responsáveis também gerem talhões e definições. Para mudar o papel de alguém, dê acesso outra vez ao mesmo email com o papel novo.</p>
      <div class="list">${[...S.membros].sort((x, y) => x.id.localeCompare(y.id)).map(m => `<div class="item" style="cursor:default"><span class="dot" style="--c:${m.papel === "admin" ? "var(--accent)" : m.papel === "leitor" ? "var(--muted)" : "var(--leaf)"}"></span><span class="t"><b>${esc(m.id)}</b><span>${esc(papelTxt(m.papel))}${m.convite ? " · entrou pelo link" : ""}</span></span><button class="btn small ghost" data-act="rm-membro" data-e="${esc(m.id)}">Remover</button></div>`).join("") || `<div class="empty">Ainda ninguém. Adicione o primeiro email abaixo.</div>`}</div>
      <div class="inline" style="grid-template-columns:1fr auto"><input type="email" id="m-email" placeholder="email@exemplo.com" aria-label="Email a adicionar" inputmode="email"><select id="m-papel" aria-label="Papel"><option value="membro">Membro</option><option value="leitor">Só ver</option><option value="admin">Responsável</option></select></div>
      <button class="btn small" data-act="add-membro" style="justify-self:start">Dar acesso</button></div>
    ${cardConvite()}` : ""}
    <div class="card stack"><h3>Importar talhões do mapa</h3><p class="note" style="margin:0">Ficheiro KML (Google Earth/My Maps) ou GeoJSON com os limites dos talhões. Talhões com o mesmo nome são atualizados, sem perder registos.</p><label class="btn small" style="justify-self:start">Escolher ficheiro<input type="file" id="imp-file" accept=".kml,.geojson,.json,application/vnd.google-earth.kml+xml,application/geo+json,application/json" hidden></label></div>` : ""}
    <div class="card stack"><div class="row" style="justify-content:space-between;align-items:center;gap:12px"><h3><label for="cfg-notif">Notificações dos prazos</label></h3>
      <input type="checkbox" class="switch" id="cfg-notif" ${notifLigado() ? "checked" : ""} ${notifSuportado() ? "" : "disabled"} aria-describedby="notif-txt"></div>
      <p class="note" id="notif-txt" style="margin:0">${notifTexto()}</p>
      <details><summary class="note">Prefere os avisos no calendário do telemóvel?</summary><p class="note">Descarrega um ficheiro com os próximos prazos que o calendário importa e avisa no próprio dia às 9h (e na véspera). Tem de voltar a importar depois de novos registos.</p><button class="btn small ghost" data-act="calendario">Avisos no calendário</button></details></div>
    <div class="card stack"><h3>Cópia dos dados</h3><p class="note" style="margin:0">${S.backend === "fb" ? `Não precisa de carregar em nada: cada registo é enviado sozinho para o servidor da quinta assim que o grava, e aparece logo a todas as pessoas com acesso. Sem rede, fica guardado no telemóvel e segue sozinho quando houver ligação.</p><p class="sync-state ${!navigator.onLine || S.pendentes ? "pend" : "ok"}">${!navigator.onLine ? "Sem rede agora: o que registar fica no telemóvel e segue depois." : S.pendentes ? "A enviar registos para o servidor…" : "✓ Tudo guardado no servidor."}` : "Modo de demonstração: os dados ficam só neste aparelho."}</p>
      <p class="note" style="margin:0">O ficheiro CSV é só para abrir no Excel ou guardar à parte; não é preciso para os dados ficarem guardados.</p><button class="btn small ghost" data-act="exportar" style="justify-self:start">Descarregar registos em CSV</button></div>
    ${quem}`;
  };
  sheet("", s => {
    draw(s);
    s.addEventListener("change", async e => {
      if (e.target.id !== "cfg-notif") return;
      const ok = await ligarNotif(e.target.checked);
      e.target.checked = notifLigado(); const t = $("#notif-txt", s); if (t) t.textContent = notifTexto();
      if (ok) toast(e.target.checked ? "Notificações ligadas neste telemóvel" : "Notificações desligadas");
    });
    s.addEventListener("input", e => { const i = e.target.dataset.i; if (i !== undefined) cfg.acoes[+i][e.target.dataset.f] = e.target.dataset.f === "intervalo" ? (+e.target.value || 0) : e.target.value; });
    s.addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "add-acao") { e.stopPropagation(); cfg.acoes.push({ id: "a" + uid(), nome: "Nova ação", intervalo: 0 }); draw(s); }
      if (b.dataset.act === "rm-acao") { e.stopPropagation(); cfg.acoes.splice(+b.dataset.i, 1); draw(s); }
      if (b.dataset.act === "add-membro") {
        const em = $("#m-email", s).value.trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { toast("Escreva um email válido."); return; }
        write("set", "membros", em, { papel: $("#m-papel", s).value, adicionadoPor: S.user?.email || "", criado: Date.now() });
        if (S.bloqueados.some(x => x.id === em)) write("delete", "bloqueados", em);
        draw(s); toast("Acesso dado a " + em);
      }
      if (b.dataset.act === "rm-membro") {
        // quem é removido fica bloqueado: o link de convite não lhe volta a dar acesso
        if (b.dataset.confirm) { write("delete", "membros", b.dataset.e); write("set", "bloqueados", b.dataset.e, { removido: Date.now(), por: S.user?.email || "" }); draw(s); toast("Acesso removido"); }
        else { b.dataset.confirm = "1"; b.textContent = "Confirmar"; }
      }
      if (b.dataset.act === "desbloquear") { write("delete", "bloqueados", b.dataset.e); draw(s); toast("Pode voltar a entrar pelo link"); }
      if (b.dataset.act === "criar-convite") {
        if (S.convites.length && !b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = "Confirmar: o link antigo deixa de funcionar"; return; }
        [...S.convites].forEach(c => write("delete", "convites", c.id));
        write("set", "convites", novoCodigo(), { ativo: true, criado: Date.now(), criadoPor: S.user?.email || "" }); draw(s); toast("Link de convite criado");
      }
      if (b.dataset.act === "desligar-convite") { [...S.convites].forEach(c => write("delete", "convites", c.id)); draw(s); toast("Link desligado: já ninguém entra por ele"); }
      if (b.dataset.act === "partilhar-convite") partilharConvite(b.dataset.url);
      if (b.dataset.act === "guardar-cfg") {
        e.stopPropagation(); if (blockDemo()) return;
        cfg.avisoDias = Math.max(0, +$("#cfg-aviso", s).value || 0);
        cfg.acoes = cfg.acoes.filter(a => a.nome.trim()).map(a => ({ ...a, nome: a.nome.trim() }));
        write("set", "config", "geral", cfg); closeSheet(); toast("Definições guardadas");
      }
    });
  });
}

/* ---------- notificações ---------- */
// Ligadas, a app guarda os próximos prazos para o service worker (sw.js), que mostra uma
// notificação por dia, também com a app fechada (verificação periódica do Android/Chrome).
const notifSuportado = () => "Notification" in window && "serviceWorker" in navigator && window.isSecureContext;
const notifLigado = () => lsGet("cv.notif") === true && notifSuportado() && Notification.permission === "granted";
function notifTexto() {
  const dias = S.config.avisoDias ?? 7;
  if (!notifSuportado()) return "Este navegador não permite notificações da app. Instale a app no ecrã inicial (Chrome no Android) ou use os avisos no calendário.";
  if (Notification.permission === "denied") return "As notificações estão bloqueadas para esta app. Autorize-as nas definições do telemóvel (Apps → Portelada → Notificações) e volte a ligar aqui.";
  if (notifLigado() && lsGet("cv.notif.modo") === "push") return `Ligado neste telemóvel: todos os dias por volta das 8h recebe uma notificação com o que está atrasado ou para os próximos ${dias} dias, já com os registos de todas as pessoas, mesmo com a app fechada.`;
  if (notifLigado()) return `Ligado neste telemóvel: recebe uma notificação por dia com o que está atrasado ou para os próximos ${dias} dias, mesmo com a app fechada. O telemóvel escolhe a hora (entre as 8h e as 21h) e usa os registos da última vez que a app abriu.`;
  return `Ligue para receber todos os dias uma notificação com o que está atrasado ou para os próximos ${dias} dias, sem ter de abrir a app nem carregar em botões. Vale para este telemóvel.`;
}
async function estadoAvisos() { try { const r = await (await caches.open("cv-avisos")).match("estado"); return r ? await r.json() : {}; } catch { return {}; } }
async function gravarAvisos(o) { try { await (await caches.open("cv-avisos")).put("estado", new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json" } })); } catch {} }
let avisoTimer = null;
function guardarAvisos(forcar) {
  if (!notifLigado() || !S.ready || lsGet("cv.notif.modo") === "push") return;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(async () => {
    const { talhoes, registos } = D(); const itens = [];
    for (const t of talhoes) for (const a of acoes()) { const e = estado(t, a, registos); if (e.due) itens.push({ nome: `${a.nome} – ${t.nome}`, due: e.due }); }
    const antes = await estadoAvisos();
    await gravarAvisos({ ...antes, ligado: true, itens, avisoDias: S.config.avisoDias ?? 7, ...(forcar ? { ultimo: null } : {}) });
    if (forcar) pedirVerificacao(true);
  }, forcar ? 0 : 1500);
}
async function pedirVerificacao(forcar) {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (reg.periodicSync) await reg.periodicSync.register("prazos", { minInterval: 12 * 3600e3 }).catch(() => {});
    if (forcar && reg.active) reg.active.postMessage({ tipo: "verificar-avisos", forcar: true });
  } catch {}
}
async function pararLocal() {
  await gravarAvisos({ ...(await estadoAvisos()), ligado: false });
  try { const reg = await navigator.serviceWorker.ready; reg.periodicSync && await reg.periodicSync.unregister("prazos"); } catch {}
}
// Envio diário pelo servidor (GitHub Actions + Firebase Cloud Messaging): precisa da chave pública FIREBASE_VAPID.
const pushPronto = () => S.backend === "fb" && !!window.FIREBASE_VAPID && !!S.user && S.auth === "ok";
let fbMsg = null;
async function mensagens() {
  if (!fbMsg) {
    const m = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-messaging.js`);
    if (!(await m.isSupported())) throw new Error("sem suporte");
    fbMsg = { m, msg: m.getMessaging(fb.app) };
  }
  return fbMsg;
}
async function ativarPush(confirmar) {
  try {
    const { m, msg } = await mensagens();
    const reg = await navigator.serviceWorker.ready;
    const token = await m.getToken(msg, { vapidKey: window.FIREBASE_VAPID, serviceWorkerRegistration: reg });
    if (!token) throw new Error("sem token");
    const antigo = lsGet("cv.notif.token");
    if (antigo && antigo !== token) fb.fs.deleteDoc(fb.fs.doc(fb.db, "dispositivos", antigo)).catch(() => {});
    await fb.fs.setDoc(fb.fs.doc(fb.db, "dispositivos", token), { email: S.user.email.toLowerCase(), atualizado: Date.now(), aparelho: navigator.userAgent.slice(0, 200) });
    lsSet("cv.notif.token", token); lsSet("cv.notif.modo", "push"); await pararLocal();
    if (confirmar) reg.showNotification("Notificações ligadas", { tag: "prazos", icon: "icons/icon-192.png", badge: "icons/icon-192.png", body: `Todos os dias por volta das 8h recebe aqui os prazos atrasados ou para os próximos ${S.config.avisoDias ?? 7} dias.` });
    return true;
  } catch { return false; }
}
async function desativarPush() {
  const token = lsGet("cv.notif.token"); lsSet("cv.notif.token", null); lsSet("cv.notif.modo", null);
  if (!token || !fb) return;
  fb.fs.deleteDoc(fb.fs.doc(fb.db, "dispositivos", token)).catch(() => {});
  try { const { m, msg } = await mensagens(); await m.deleteToken(msg); } catch {}
}
async function ligarNotif(on) {
  if (!on) { lsSet("cv.notif", false); await pararLocal(); await desativarPush(); return true; }
  if (!notifSuportado()) { toast("Este aparelho não permite notificações da app."); return false; }
  const p = await Notification.requestPermission();
  if (p !== "granted") { toast("Sem autorização para notificações. Pode dá-la nas definições do telemóvel."); return false; }
  lsSet("cv.notif", true);
  if (pushPronto() && await ativarPush(true)) return true;
  lsSet("cv.notif.modo", null); guardarAvisos(true); return true; // sem envio diário configurado: avisos feitos no próprio telemóvel
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") guardarAvisos(); });

/* ---------- ficheiros ---------- */
function saveFile(filename, data, label) {
  const type = filename.endsWith(".ics") ? "text/calendar" : "text/csv";
  const url = URL.createObjectURL(new Blob([data], { type: type + ";charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); toast(`${label} descarregado`);
}
function exportCSV(lista) {
  const registos = lista || D().registos; const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["Data", "Ação", "Talhão", "Casta", "Tipo", "Peso (kg)", "Produto", "Repetir (dias)", "Notas"]];
  [...registos].sort((a, b) => a.data.localeCompare(b.data)).forEach(r => { const t = talhaoById(r.talhaoId) || {}; rows.push([r.data, acaoById(r.acao).nome, t.nome, t.casta, TIPOS[t.tipo] || "", r.pesoKg ?? "", r.produto ?? "", r.proxDias ?? "", r.notas ?? ""]); });
  saveFile(`registos-portelada-${todayISO()}${lista ? "-selecao" : ""}.csv`, "﻿" + rows.map(r => r.map(q).join(";")).join("\r\n"), "CSV");
}
function exportICS() {
  const { talhoes, registos } = D(); const ev = [];
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const icsEsc = s => String(s).replace(/[\\;,]/g, m => "\\" + m);
  for (const t of talhoes) for (const a of acoes()) {
    const e = estado(t, a, registos); if (!e.due) continue;
    const day = e.falta < 0 ? todayISO() : e.due; const d = day.replace(/-/g, "");
    ev.push(["BEGIN:VEVENT", `UID:vinha-${t.id}-${a.id}@caderno-da-vinha`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(day, 1).replace(/-/g, "")}`,
      `SUMMARY:${icsEsc(`${a.nome} – ${t.nome} (${t.casta})`)}`, `DESCRIPTION:${icsEsc(`Último registo: ${fmtDate(e.last.data)}. Prazo: ${fmtDate(e.due)}.`)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(`${a.nome} – ${t.nome}`)}`, "TRIGGER:PT9H", "END:VALARM",
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(`Amanhã: ${a.nome} – ${t.nome}`)}`, "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT"].join("\r\n"));
  }
  if (!ev.length) { toast("Não há prazos marcados para pôr no calendário."); return; }
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Caderno da Portelada//PT", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Portelada – prazos", ...ev, "END:VCALENDAR"].join("\r\n");
  saveFile(`prazos-portelada-${todayISO()}.ics`, ics, "Calendário");
}

/* ---------- eventos ---------- */
document.addEventListener("click", e => {
  const nav = e.target.closest("nav.bottom [data-go]"); if (nav) { go(nav.dataset.go); return; }
  if (e.target.closest("#btn-settings")) { openSettings(); return; }
  const bg = e.target.closest("[data-act='fechar-fundo']"); if (bg && e.target === bg) { closeSheet(); return; }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const act = b.dataset.act;
  if (["google", "entrar", "criar-conta", "esqueci", "ja-confirmei", "reenviar", "sair"].includes(act)) { closeSheet(); authAction(act); return; }
  if (act === "recarregar") { location.reload(); return; }
  if (act === "add-membro" || act === "rm-membro") return;
  if (act === "fechar") closeSheet();
  else if (act === "novo-talhao") openTalhao();
  else if (act === "ver-talhao") openVerTalhao(b.dataset.t);
  else if (act === "editar-talhao") openTalhao(S.talhoes.find(t => t.id === b.dataset.t));
  else if (act === "feito") openRegisto({ talhao: b.dataset.t, acao: b.dataset.a });
  else if (act === "editar-registo" && S.sel) selToggle(b.dataset.r);
  else if (act === "sel-sair") { sairSel(); render(); }
  else if (act === "sel-todos") {
    const ids = histVisiveis().filter(podeApagar).map(r => r.id);
    S.sel = ids.every(id => S.sel.has(id)) ? new Set() : new Set(ids); S.selApagar = false;
    if (!S.sel.size) sairSel();
    render();
  }
  else if (act === "sel-mais") { if (S.sel && S.sel.size) openSelMais(); }
  else if (act === "sel-apagar") {
    if (!S.sel || !S.sel.size) return;
    if (!S.selApagar) { S.selApagar = true; render(); return; }
    const ids = [...S.sel].filter(id => { const r = S.registos.find(x => x.id === id); return r && podeApagar(r); });
    sairSel();
    ids.forEach(id => write("delete", "registos", id));
    render(); toast(ids.length === 1 ? "1 registo eliminado" : `${ids.length} registos eliminados`);
  }
  else if (act === "editar-registo") {
    if (!canWrite()) { toast(SO_VER); return; }
    if (isDemo()) return blockDemo(); const r = S.registos.find(x => x.id === b.dataset.r); if (!r) return;
    if (!canAdmin() && r.autor !== S.user?.email?.toLowerCase()) { toast("Só pode alterar os registos que fez."); return; }
    openRegisto({}, r);
  }
  else if (act === "dispensar") { if (!canWrite()) { toast(SO_VER); return; } if (blockDemo()) return; if (!canAdmin()) { toast("Peça ao responsável para dispensar este aviso."); return; } const r = S.registos.find(x => x.id === b.dataset.r); if (r) { write("set", "registos", r.id, { ...r, proxDias: 0 }); toast("Aviso dispensado até ao próximo registo"); } }
  else if (act === "tmodo") { S.talhoesModo = b.dataset.m; lsSet("cv.tmodo", b.dataset.m); render(); }
  else if (act === "mcor") { S.mapaCor = b.dataset.m; render(); }
  else if (act === "zoom") zoom(+b.dataset.z);
  else if (act === "zona") setVB(MAP.zonas[+b.dataset.i].vb.slice());
  else if (act === "gps") startGps();
  else if (act === "gps-off") stopGps();
  else if (act === "modo") { S.res.modo = b.dataset.m; S.res.ancora = todayISO(); render(); }
  else if (act === "per") { S.res.ancora = shift(S.res.modo, S.res.ancora, +b.dataset.n); render(); }
  else if (act === "exportar") exportCSV();
  else if (act === "calendario") exportICS();
});
document.addEventListener("change", e => {
  if (e.target.id === "f-acao") { S.hist.acao = e.target.value; S.selApagar = false; render(); }
  if (e.target.id === "f-talhao") { S.hist.talhao = e.target.value; S.selApagar = false; render(); }
  if (e.target.id === "imp-file" && e.target.files[0]) { const f = e.target.files[0]; f.text().then(txt => { closeSheet(); openImport(txt, f.name); }); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && $("#layer").innerHTML) closeSheet();
  else if (e.key === "Escape" && S.sel) { sairSel(); render(); }
  if (e.key === "Enter" && (e.target.id === "a-pass" || e.target.id === "a-email")) authAction("entrar");
});
// histórico: pressão longa num registo entra no modo de seleção
(() => {
  let t = null, x0 = 0, y0 = 0, fired = false;
  const cancel = () => { clearTimeout(t); t = null; };
  document.addEventListener("pointerdown", e => {
    fired = false;
    const it = e.target.closest && e.target.closest("#hist-list [data-act='editar-registo']");
    if (!it || S.sel || (e.pointerType === "mouse" && e.button !== 0)) return;
    x0 = e.clientX; y0 = e.clientY;
    t = setTimeout(() => { t = null; fired = true; selEntrar(it.dataset.r); }, 500);
  });
  document.addEventListener("pointermove", e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancel(); });
  document.addEventListener("pointerup", cancel); document.addEventListener("pointercancel", cancel);
  document.addEventListener("scroll", cancel, { passive: true });
  // o clique que vem a seguir à pressão longa não deve abrir o registo
  document.addEventListener("click", e => { if (fired) { fired = false; if (e.target.closest && e.target.closest("#hist-list")) { e.stopPropagation(); e.preventDefault(); } } }, true);
  // no telemóvel a pressão longa abre o menu do sistema; no computador o botão direito também entra na seleção
  document.addEventListener("contextmenu", e => {
    const it = e.target.closest && e.target.closest("#hist-list [data-act='editar-registo']"); if (!it) return;
    e.preventDefault();
    if (fired || S.sel) return;
    cancel(); fired = e.pointerType !== "mouse"; selEntrar(it.dataset.r);
  });
})();
// dica do gráfico anual
document.addEventListener("pointermove", e => {
  const wrap = $("#yc"); if (!wrap) return; const tip = $(".tip", wrap);
  const hit = e.target.closest && e.target.closest("[data-tip]");
  if (!hit || !wrap.contains(hit)) { tip.hidden = true; return; }
  const { talhoes } = D(); const pesoIds = new Set(acoes().filter(a => a.peso).map(a => a.id));
  const idx = +hit.dataset.tip; const year = [...new Set(D().registos.filter(r => pesoIds.has(r.acao) && +r.pesoKg > 0).map(r => +r.data.slice(0, 4)))].sort()[idx];
  const o = { tinto: 0, branco: 0, rose: 0 }; D().registos.forEach(r => { if (pesoIds.has(r.acao) && +r.data.slice(0, 4) === year) { const t = talhoes.find(x => x.id === r.talhaoId); if (t && o[t.tipo] !== undefined) o[t.tipo] += +r.pesoKg || 0; } });
  tip.innerHTML = `<b>${year}</b> · ${kg(o.tinto + o.branco + o.rose)}<br>${["tinto", "branco", "rose"].map(k => `${TIPOS[k]}: ${kg(o[k])}`).join("<br>")}`;
  const rb = wrap.getBoundingClientRect(), hb = hit.getBoundingClientRect();
  tip.style.left = Math.min(Math.max(hb.left + hb.width / 2 - rb.left, 70), rb.width - 70) + "px"; tip.style.top = "40px"; tip.hidden = false;
});

boot();
})();
