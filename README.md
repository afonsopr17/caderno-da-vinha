# Caderno da Portelada

App para registar colheitas, podas e tratamentos (herbicida, inseticida, espampa, adubação e outros) em cada talhão da Quinta da Portelada. Mostra os prazos das próximas ações, um mapa dos talhões com GPS e resumos de produção por casta, tipo de uva e talhão.

Funciona no telemóvel (pode ser instalada no ecrã inicial e abre sem rede na vinha) e no computador.

## Como funciona

- **Hoje:** ações atrasadas ou para os próximos dias, e a última vez que cada ação foi feita em cada talhão.
- **Talhões:** mapa com os limites reais, botão “Localizar-me” para saber em que talhão está, e lista.
- **Registar (+):** ação, data, um ou vários talhões, peso em kg nas colheitas e daqui a quantos dias se repete.
- **Histórico:** todos os registos, com filtros e exportação para CSV.
- **Resumos:** kg por semana, mês ou ano, comparados com o ano anterior, e evolução anual por casta. Num talhão com várias castas (ex.: “Touriga Franca 70%; Aragonez / Tinta Roriz / Tempranillo 30%”), o peso de cada colheita é dividido pelas percentagens; nomes separados por “/” são sinónimos da mesma casta e contam juntos (também com um talhão que diga só “Tempranillo”).
- **Notificações dos prazos:** em Definições, um interruptor por telemóvel. Com o envio diário configurado (ver abaixo), chega todos os dias por volta das 8h uma notificação com os prazos, já com os registos de todos. Sem ele, é o próprio telemóvel que avisa, uma vez por dia, com os dados da última vez que a app abriu.
- **Cópia dos dados:** os registos vão sozinhos para o Firebase quando são gravados; sem rede ficam no telemóvel e seguem depois. O CSV é só para Excel.

Sem o Firebase configurado, a app funciona em **modo de demonstração**: os dados ficam guardados só no aparelho.

## Pessoas e permissões

Cada pessoa entra com a sua conta Google ou com email e palavra-passe. Só entra quem estiver na lista **Definições → Pessoas com acesso**.

| Papel | Pode |
| --- | --- |
| Responsável | tudo: talhões, definições, importar mapas, dar e tirar acesso |
| Membro | ver tudo, registar ações e alterar os seus próprios registos |
| Só ver | ver tudo (hoje, talhões, histórico, resumos, exportar CSV), sem registar nem alterar nada |

### Link de convite (só ver)

Em **Definições → Link de convite**, um responsável cria um link para mandar a um grupo. Quem o abrir entra com a sua conta e fica logo com “Só ver”; o link nunca dá outro papel. Se o link for reencaminhado, quem o receber também entra, por isso:

- **Desligar link** faz com que já ninguém entre por ele; **Criar link novo** troca-o e o antigo deixa de funcionar.
- **Remover** alguém da lista tira-lhe o acesso logo, e esse email não volta a entrar pelo link (fica em “Removidos”; **Desbloquear** ou dar acesso à mão volta a permitir).
- O código do link fica só no Firebase, nunca no repositório.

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

## Envio diário das notificações

O GitHub Actions (`.github/workflows/avisos.yml`) corre todos os dias às 8h de Portugal, lê os prazos no Firebase e envia a notificação para os telemóveis que a ligaram. É grátis (Firebase Cloud Messaging e GitHub Actions num repositório público).

1. Consola Firebase → **Definições do projeto → Cloud Messaging → Certificados de push Web → Gerar par de chaves**. A chave pública vai para `window.FIREBASE_VAPID` em `firebase-config.js` (não é secreta).
2. Consola Firebase → **Definições do projeto → Contas de serviço → Gerar nova chave privada**. Cole o conteúdo do ficheiro num segredo do repositório chamado `FIREBASE_SERVICE_ACCOUNT` (**Settings → Secrets and variables → Actions**) e apague o ficheiro. Esta chave nunca vai para o repositório.
3. Publique as regras de `firestore.rules` (incluem a coleção `dispositivos`).
4. Para testar: **Actions → Avisos dos prazos → Run workflow**.

O GitHub suspende os horários automáticos de um repositório sem alterações há 60 dias e avisa por email; basta carregar em **Enable workflow** na página da ação.

## Ficheiros

| Ficheiro | Para quê |
| --- | --- |
| `index.html`, `app.css`, `app.js` | a app |
| `firebase-config.js` | ligação ao Firebase e responsáveis |
| `firestore.rules` | quem pode ler e alterar cada coisa |
| `.github/workflows/avisos.yml`, `.github/avisos/` | envio diário das notificações |
| `sw.js`, `manifest.webmanifest`, `icons/` | instalação no telemóvel e funcionamento sem rede |

Depois de alterar a app, aumente `VERSAO` em `sw.js` para os telemóveis receberem a versão nova.
