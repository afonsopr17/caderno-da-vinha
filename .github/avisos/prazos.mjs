// Cálculo dos prazos, igual ao da app (app.js: estado, alertas). Sem dependências, para se poder testar sozinho.
export const DEFAULT_ACOES = [
  { id: "colheita", nome: "Colheita", intervalo: 0, peso: true },
  { id: "poda", nome: "Poda", intervalo: 365 },
  { id: "herbicida", nome: "Herbicida", intervalo: 60 },
  { id: "inseticida", nome: "Inseticida", intervalo: 21 },
  { id: "espampa", nome: "Espampa", intervalo: 0 },
  { id: "adubacao", nome: "Adubação", intervalo: 365 },
];
const dia = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const isoDe = n => new Date(n * 864e5).toISOString().slice(0, 10);

export function acoesDe(config) {
  if (!config || !Array.isArray(config.acoes)) return DEFAULT_ACOES;
  if ((config.versao || 1) >= 2) return config.acoes;
  const acoes = config.acoes.filter(a => a.id !== "sulfato");
  for (const d of DEFAULT_ACOES) if (!acoes.some(a => a.id === d.id)) acoes.push({ ...d });
  return acoes;
}

export function prazos({ talhoes, registos, config, hoje }) {
  const acoes = acoesDe(config); const lim = config?.avisoDias ?? 7; const h = dia(hoje); const out = [];
  for (const t of talhoes) for (const a of acoes) {
    let last = null;
    for (const r of registos) if (r.talhaoId === t.id && r.acao === a.id && (!last || r.data > last.data || (r.data === last.data && (r.criado || 0) > (last.criado || 0)))) last = r;
    if (!last) continue;
    const o = t.prazos && t.prazos[a.id];
    const geral = (o !== undefined && o !== null && o !== "") ? +o : (+a.intervalo || 0);
    const inter = (last.proxDias !== undefined && last.proxDias !== null) ? +last.proxDias : geral;
    if (!inter) continue;
    const falta = dia(last.data) + inter - h;
    if (falta <= lim) out.push({ nome: `${a.nome} – ${t.nome}`, falta, due: isoDe(dia(last.data) + inter) });
  }
  return out.sort((x, y) => x.falta - y.falta);
}

export function mensagem(itens, lim) {
  if (!itens.length) return { titulo: "Prazos da vinha", corpo: `Não há nada atrasado nem para os próximos ${lim} dias.` };
  const atras = itens.filter(i => i.falta < 0).length;
  const quando = f => f < 0 ? `atrasado ${-f} dia${f < -1 ? "s" : ""}` : f === 0 ? "hoje" : f === 1 ? "amanhã" : `daqui a ${f} dias`;
  const titulo = atras ? `${atras} ${atras > 1 ? "ações atrasadas" : "ação atrasada"} na vinha` : `${itens.length} ${itens.length > 1 ? "ações" : "ação"} para os próximos dias`;
  const corpo = itens.slice(0, 5).map(i => `${i.nome}: ${quando(i.falta)}`).join("\n") + (itens.length > 5 ? `\n+ ${itens.length - 5} mais` : "");
  return { titulo, corpo };
}
