// Conteúdo pago (webapp + calculadora) servido SÓ após login Firebase
// válido + entitlement ativo do pacote Completo, conferidos no servidor.
// O HTML completo fica em lib/app-*.html (não é servido como arquivo
// estático); a página pública é só a tela de login, sem receitas.
// Variáveis (Vercel, nunca no código): FIREBASE_API_KEY (pública),
// FIREBASE_SERVICE_ACCOUNT_JSON (segredo). Sem elas: 503, ninguém entra.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const PROJECT_ID = "neida-calculadora";
const APPS = {
  metodo: "app-metodoprimeiraproducao.html",
  calculadora: "app-calculadora.html"
};

function base64url(input) {
  return Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function serviceAccountToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  }));
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(header + "." + claims);
  const signature = signer.sign(sa.private_key).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: header + "." + claims + "." + signature
    })
  });
  if (!res.ok) throw new Error("oauth_falhou_" + res.status);
  return (await res.json()).access_token;
}

// Valida o ID token do Firebase e devolve {uid,email} ou null.
async function verifyIdToken(apiKey, idToken) {
  const res = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const user = data.users && data.users[0];
  if (!user || !user.localId || !user.email) return null;
  return { uid: user.localId, email: String(user.email).trim().toLowerCase() };
}

async function entitlementActive(token, id) {
  const url = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/(default)/documents/entitlements/" + encodeURIComponent(id);
  const res = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  if (res.status === 404) return false;
  if (!res.ok) throw new Error("firestore_get_" + res.status);
  const doc = await res.json();
  return Boolean(doc.fields && doc.fields.active && doc.fields.active.booleanValue === true);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store, private");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (req.method !== "GET") return res.status(405).json({ error: "method_not_allowed" });

  const app = String((req.query && req.query.app) || "metodo");
  const file = APPS[app];
  if (!file) return res.status(404).json({ error: "app_desconhecido" });

  const apiKey = process.env.FIREBASE_API_KEY;
  const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!apiKey || !saJson) return res.status(503).json({ error: "acesso_nao_configurado" });

  const idToken = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!idToken) return res.status(401).json({ error: "unauthorized" });

  try {
    const user = await verifyIdToken(apiKey, idToken);
    if (!user) return res.status(401).json({ error: "unauthorized" });

    const token = await serviceAccountToken(JSON.parse(saJson));
    const active = (await entitlementActive(token, user.uid)) ||
      (await entitlementActive(token, user.email));
    if (!active) return res.status(403).json({ error: "sem_acesso_completo" });

    const html = fs.readFileSync(path.join(process.cwd(), "lib", file), "utf8");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(html);
  } catch (error) {
    return res.status(500).json({ error: "processamento_falhou" });
  }
};
