// Autenticação de servidor compartilhada (Firebase Auth + Firestore REST).
// Usado por app-content, progresso e uso. Segredos só em variável da Vercel.
const crypto = require("crypto");
const PROJECT_ID = "neida-calculadora";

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
    iat: now, exp: now + 3600
  }));
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(header + "." + claims);
  const signature = signer.sign(sa.private_key).toString("base64")
    .replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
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

async function verifyIdToken(apiKey, idToken) {
  const res = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey),
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }) }
  );
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const user = data.users && data.users[0];
  if (!user || !user.localId || !user.email) return null;
  return { uid: user.localId, email: String(user.email).trim().toLowerCase() };
}

function docUrl(colecao, id) {
  return "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/(default)/documents/" + colecao + "/" + encodeURIComponent(id);
}

async function getDoc(token, colecao, id) {
  const res = await fetch(docUrl(colecao, id), { headers: { Authorization: "Bearer " + token } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("firestore_get_" + res.status);
  return res.json();
}

async function patchDoc(token, colecao, id, fields) {
  const res = await fetch(docUrl(colecao, id), {
    method: "PATCH",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ fields })
  });
  if (!res.ok) throw new Error("firestore_patch_" + res.status);
  return res.json();
}

async function entitlementActive(token, user) {
  for (const id of [user.uid, user.email]) {
    const doc = await getDoc(token, "entitlements", id);
    if (doc && doc.fields && doc.fields.active && doc.fields.active.booleanValue === true) return true;
  }
  return false;
}

// Valida login + acesso Completo. Devolve {user, token} ou {erro, status}.
async function autenticar(req) {
  const apiKey = process.env.FIREBASE_API_KEY;
  const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!apiKey || !saJson) return { erro: "acesso_nao_configurado", status: 503 };
  const idToken = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!idToken) return { erro: "unauthorized", status: 401 };
  const user = await verifyIdToken(apiKey, idToken);
  if (!user) return { erro: "unauthorized", status: 401 };
  const token = await serviceAccountToken(JSON.parse(saJson));
  if (!(await entitlementActive(token, user))) return { erro: "sem_acesso_completo", status: 403 };
  return { user, token };
}

module.exports = { autenticar, getDoc, patchDoc, PROJECT_ID };
