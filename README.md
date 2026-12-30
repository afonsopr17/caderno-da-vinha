# Caderno da Portelada

App para registar colheitas, podas e tratamentos (herbicida, inseticida, espampa, adubação e outros) em cada talhão da Quinta da Portelada. Mostra os prazos das próximas ações, um mapa dos talhões com GPS e resumos de produção por casta, tipo de uva e talhão.

Funciona no telemóvel (pode ser instalada no ecrã inicial e abre sem rede na vinha) e no computador.

## Como funciona

- **Hoje:** ações atrasadas ou para os próximos dias, e a última vez que cada ação foi feita em cada talhão.
- **Talhões:** mapa com os limites reais, botão “Localizar-me” para saber em que talhão está, e lista.
- **Registar (+):** ação, data, um ou vários talhões, peso em kg nas colheitas e daqui a quantos dias se repete.
- **Histórico:** todos os registos, com filtros e exportação para CSV.
- **Resumos:** kg por semana, mês ou ano, comparados com o ano anterior, e evolução anual por casta.
- **Notificações dos prazos:** em Definições, um interruptor por telemóvel. Ligado, a app mostra uma notificação por dia com o que está atrasado ou para breve, mesmo fechada (Chrome no Android, com a app instalada). Continua a haver a opção de pôr os prazos no calendário.
- **Cópia dos dados:** os registos vão sozinhos para o Firebase quando são gravados; sem rede ficam no telemóvel e seguem depois. O CSV é só para Excel.

Sem o Firebase configurado, a app funciona em **modo de demonstração**: os dados ficam guardados só no aparelho.

## Pessoas e permissões

Cada pessoa entra com a sua conta Google ou com email e palavra-passe. Só entra quem estiver na lista **Definições → Pessoas com acesso**.

| Papel | Pode |
| --- | --- |
| Responsável | tudo: talhões, definições, importar mapas, dar e tirar acesso |
| Membro | ver tudo, registar ações e alterar os seus próprios registos |
| Só ver | ver tudo (hoje, talhões, histórico, resumos, exportar CSV), sem registar nem alterar nada |

O papel “Só ver” só fica protegido depois de as regras de `firestore.rules` estarem publicadas no Firebase (passo 6 abaixo). Sempre que `firestore.rules` mudar, volte a colá-las e publique.

## Publicar no GitHub Pages

1. No GitHub: **Settings → General → Danger Zone → Change visibility → Public**.
2. **Settings → Pages → Build and deployment**: *Deploy from a branch*, ramo `main`, pasta `/ (root)`.
3. A app fica em `https://afonsopr17.github.io/caderno-da-vinha/`.

## Configurar o Firebase (dados partilhados e login)

1. Em [console.firebase.google.com](https://console.firebase.google.com), crie um projeto (o Google Analytics não é preciso).
2. **Definições do projeto → As suas apps → Web (`</>`)**: registe a app e copie o objeto `firebaseConfig` para `firebase-config.js` (`window.FIREBASE_CONFIG = { ... }`).
3. Deixe `window.DONOS = []` vazio: o repositório é público e o email do responsável não deve ficar no código (ver passo 7).
4. **Authentication → Sign-in method**: ative **Google** e **Email/palavra-passe**. Em **Settings → Authorized domains**, adicione `afonsopr17.github.io`.
5. **Firestore Database → Criar base de dados**, em modo de produção, localização `eur3 (europe)`.
6. **Firestore → Regras**: cole o conteúdo de `firestore.rules` e publique.
7. **Firestore → Dados → Iniciar coleção** `membros`: documento com o ID igual ao email do responsável (em minúsculas) e um campo `papel` (string) com o valor `admin`.

Os valores de `firebase-config.js` não são secretos. Quem protege os dados são as regras do passo 6.

## Ficheiros

| Ficheiro | Para quê |
| --- | --- |
| `index.html`, `app.css`, `app.js` | a app |
| `firebase-config.js` | ligação ao Firebase e responsáveis |
| `firestore.rules` | quem pode ler e alterar cada coisa |
| `sw.js`, `manifest.webmanifest`, `icons/` | instalação no telemóvel e funcionamento sem rede |

Depois de alterar a app, aumente `VERSAO` em `sw.js` para os telemóveis receberem a versão nova.
