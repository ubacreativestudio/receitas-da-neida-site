// Progresso da aluna sincronizado na conta (favoritos, trilho, pedidos).
// Só com login válido + acesso Completo ativo. Documento: progresso/{uid}.
const { autenticar, getDoc, patchDoc } = require("../lib/servidor");
const { validarEstado, validarFavoritos } = require("../lib/progresso-validacao");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store, private");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  try {
    const auth = await autenticar(req);
    if (auth.erro) return res.status(auth.status).json({ error: auth.erro });
    if (req.method === "GET") {
      const doc = await getDoc(auth.token, "progresso", auth.user.uid);
      const bruto = doc && doc.fields && doc.fields.dados && doc.fields.dados.stringValue;
      if (!bruto) return res.status(200).json({ estado: null, favoritos: [] });
      const dados = JSON.parse(bruto);
      return res.status(200).json({
        estado: validarEstado(dados.estado),
        favoritos: validarFavoritos(dados.favoritos)
      });
    }
    if (req.method === "POST") {
      const corpo = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const dados = {
        estado: validarEstado(corpo.estado),
        favoritos: validarFavoritos(corpo.favoritos)
      };
      await patchDoc(auth.token, "progresso", auth.user.uid, {
        dados: { stringValue: JSON.stringify(dados) },
        atualizadoEm: { timestampValue: new Date().toISOString() }
      });
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (error) {
    return res.status(500).json({ error: "processamento_falhou" });
  }
};
