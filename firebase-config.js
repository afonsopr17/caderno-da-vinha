// Configuração do Firebase (Consola Firebase → Definições do projeto → As suas apps → App Web).
// Enquanto ficar a null, a app funciona em modo de demonstração, com os dados só no aparelho.
// Estes valores não são secretos: o acesso aos dados é controlado pelas regras em firestore.rules.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyB8Tqf73td6f9gvCxEBFL3UauVqjY0w9l8",
  authDomain: "caderno-da-vinha.firebaseapp.com",
  projectId: "caderno-da-vinha",
  storageBucket: "caderno-da-vinha.firebasestorage.app",
  messagingSenderId: "613659607261",
  appId: "1:613659607261:web:29047662ad7dbc129f1b34"
};

// Chave pública para as notificações enviadas pelo servidor (Consola Firebase → Definições do projeto →
// Cloud Messaging → Certificados de push Web → Par de chaves). Não é secreta. Vazia = avisos feitos só no telemóvel.
window.FIREBASE_VAPID = "BGNQjL79Zl21arulSFBwCEZXJ2j08adGFzOWtMSm3slz7T9QrcrQ6kNoZKz8HB2vdn2UzM27xx7zFG_VYuPWY7g";

// Emails dos responsáveis da quinta. Têm acesso total e podem dar acesso a outras pessoas.
// Fica vazio de propósito: o repositório é público. O primeiro responsável é criado
// à mão na consola do Firebase (Firestore → coleção "membros", documento com o email, papel = "admin").
window.DONOS = [];
