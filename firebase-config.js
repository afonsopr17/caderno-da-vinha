// Configuração do Firebase (Consola Firebase → Definições do projeto → As suas apps → App Web).
// Enquanto ficar a null, a app funciona em modo de demonstração, com os dados só no aparelho.
// Estes valores não são secretos: o acesso aos dados é controlado pelas regras em firestore.rules.
window.FIREBASE_CONFIG = null;

// Emails dos responsáveis da quinta. Têm acesso total e podem dar acesso a outras pessoas.
// Têm de ser os mesmos que estão em firestore.rules.
window.DONOS = [];
