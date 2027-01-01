// "Esqueci minha senha" do Método Primeira Produção: e-mail organizado
// da Receitas da Neida (Gmail), nunca o noreply feio do Firebase.
// Só envia para e-mail com compra Completo ativa; resposta sempre genérica
// (não revela quem comprou).
const { serviceAccountToken, firestoreGet, generateCreatePasswordLink } = require("../lib/firebase-admin.js");
const { sendResetEmail, emailConfigured, APP_URL } = require("../lib/welcome-email.js");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });
  const email = String((req.body || {}).email || "").trim().toLowerCase();
  const generic = { ok: true };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(200).json(generic);
  const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!saJson || !emailConfigured(process.env)) return res.status(503).json({ error: "nao_configurado" });
  try {
    const token = await serviceAccountToken(JSON.parse(saJson));
    const doc = await firestoreGet(token, "entitlements", email);
    const active = doc && doc.fields && doc.fields.active && doc.fields.active.booleanValue === true;
    if (active) {
      const link = await generateCreatePasswordLink(token, email, APP_URL);
      const sent = await sendResetEmail(process.env, email, link);
      console.log("reset_senha_enviado", sent && sent.channel ? sent.channel : "sem_canal", sent && sent.id ? sent.id : "sem_id");
    }
    return res.status(200).json(generic);
  } catch (error) {
    console.error("reset_senha_falhou", error.message);
    return res.status(500).json({ error: "processamento_falhou" });
  }
};
