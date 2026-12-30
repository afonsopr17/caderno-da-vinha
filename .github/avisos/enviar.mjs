// Envio diário das notificações dos prazos para os telemóveis que as ligaram na app.
// Corre no GitHub Actions (.github/workflows/avisos.yml) com a conta de serviço do Firebase,
// guardada no segredo FIREBASE_SERVICE_ACCOUNT. Nunca ponha essa chave no repositório.
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { prazos, mensagem } from "./prazos.mjs";

const conta = process.env.FIREBASE_SERVICE_ACCOUNT;
const teste = process.env.TESTE === "true";
// enquanto o segredo não existir, o envio automático não faz nada (e não falha todos os dias); o teste manual avisa
if (!conta) { console.log("Falta o segredo FIREBASE_SERVICE_ACCOUNT nas definições do repositório."); process.exit(teste ? 1 : 0); }
initializeApp({ credential: cert(JSON.parse(conta)) });
const db = getFirestore(), fcm = getMessaging();

// hora de Portugal: os dois horários do workflow cobrem a hora de inverno e a de verão; envia-se uma vez por dia, a partir das 8h
const agora = new Date();
const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(agora);
const hora = +new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", hourCycle: "h23" }).format(agora);
const marca = db.doc("config/avisos");
if (!teste) {
  const ultimo = (await marca.get()).data()?.ultimoEnvio;
  if (hora < 8 || ultimo === hoje) { console.log(`Nada a fazer agora (${hoje} ${hora}h, último envio ${ultimo || "nunca"}).`); process.exit(0); }
}

const docs = async c => (await db.collection(c).get()).docs.map(d => ({ ...d.data(), id: d.id }));
const [talhoes, registos, membros, dispositivos, cfg] = await Promise.all([docs("talhoes"), docs("registos"), docs("membros"), docs("dispositivos"), db.doc("config/geral").get()]);
const config = cfg.exists ? cfg.data() : null;
const lim = config?.avisoDias ?? 7;
const itens = prazos({ talhoes, registos, config, hoje });

// só para quem ainda tem acesso
const comAcesso = new Set(membros.map(m => m.id.toLowerCase()));
const alvos = dispositivos.filter(d => comAcesso.has(String(d.email || "").toLowerCase()));
console.log(`${hoje}: ${itens.length} prazo(s) a avisar, ${alvos.length} telemóvel(is).`);

if ((itens.length || teste) && alvos.length) {
  const { titulo, corpo } = mensagem(itens, lim);
  const r = await fcm.sendEachForMulticast({
    tokens: alvos.map(d => d.id),
    data: { titulo: teste ? `Teste · ${titulo}` : titulo, corpo },
    webpush: { headers: { Urgency: "high", TTL: String(12 * 3600) } },
  });
  console.log(`Enviadas: ${r.successCount}, falharam: ${r.failureCount}.`);
  // telemóveis que desinstalaram a app ou desligaram as notificações: sai da lista
  const mortos = ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"];
  await Promise.all(r.responses.map((x, i) => !x.success && mortos.includes(x.error?.code) ? db.doc(`dispositivos/${alvos[i].id}`).delete() : null));
  r.responses.forEach((x, i) => { if (!x.success && !mortos.includes(x.error?.code)) console.log(`Erro num telemóvel: ${x.error?.code} ${x.error?.message}`); });
}
// telemóveis de pessoas que já não têm acesso
await Promise.all(dispositivos.filter(d => !alvos.includes(d)).map(d => db.doc(`dispositivos/${d.id}`).delete()));
if (!teste) await marca.set({ ultimoEnvio: hoje }, { merge: true });
