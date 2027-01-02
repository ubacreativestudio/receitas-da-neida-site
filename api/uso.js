// Dados de uso agregados e sem dados pessoais: só o nome do evento e o dia.
// Documento: uso/{AAAA-MM-DD} com contadores por evento. Exige login válido.
const { autenticar, getDoc, patchDoc } = require("../lib/servidor");
const { EVENTOS_USO } = require("../lib/progresso-validacao");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store, private");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });
  try {
    const auth = await autenticar(req);
    if (auth.erro) return res.status(auth.status).json({ error: auth.erro });
    const corpo = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const evento = String(corpo.evento || "");
    if (!EVENTOS_USO.has(evento)) return res.status(400).json({ error: "evento_desconhecido" });
    const dia = new Date().toISOString().slice(0, 10);
    const doc = await getDoc(auth.token, "uso", dia);
    const campos = (doc && doc.fields) || {};
    const atual = campos[evento] && campos[evento].integerValue
      ? Number(campos[evento].integerValue) : 0;
    campos[evento] = { integerValue: String(atual + 1) };
    await patchDoc(auth.token, "uso", dia, campos);
    // Funil de ativacao pseudonimizado: hash do uid (sem e-mail/nome),
    // primeira vez de cada marco. Permite medir ativacao/retorno sem dado pessoal.
    const MARCOS = ["abriu_app","escolheu3","calculou","copiouMensagem","vitoria_48h","registrouPedido","produziu","vendeu"];
    if (MARCOS.includes(evento)) {
      const crypto = require("crypto");
      const hash = crypto.createHash("sha256").update("neida-ativacao:" + auth.user.uid).digest("hex").slice(0, 32);
      const docA = await getDoc(auth.token, "ativacao", hash);
      const camposA = (docA && docA.fields) || {};
      if (!camposA[evento]) {
        camposA[evento] = { timestampValue: new Date().toISOString() };
        camposA.ultimoDia = { stringValue: dia };
        await patchDoc(auth.token, "ativacao", hash, camposA);
      }
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: "processamento_falhou" });
  }
};
