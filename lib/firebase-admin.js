// Acesso servidor ao Firebase (projeto interno neida-calculadora) via
// conta de serviço. Nome interno nunca aparece para a aluna.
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
    scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit",
    aud: "https://oauth2.googleapis.com/token",
    iat: now, exp: now + 3600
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

function firestoreDocUrl(collection, id) {
  return "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/(default)/documents/" + collection + "/" + encodeURIComponent(id);
}

async function firestoreGet(token, collection, id) {
  const res = await fetch(firestoreDocUrl(collection, id), {
    headers: { Authorization: "Bearer " + token }
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("firestore_get_" + res.status);
  return res.json();
}

async function generateCreatePasswordLink(token, email, continueUrl) {
  const res = await fetch("https://identitytoolkit.googleapis.com/v1/projects/" + PROJECT_ID + "/accounts:sendOobCode", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    // Sem continueUrl: dominio nao autorizado no Firebase gera 400.
    // O link e reescrito para o dominio da Neida no e-mail.
    body: JSON.stringify({ requestType: "PASSWORD_RESET", email, returnOobLink: true })
  });
  if (!res.ok) throw new Error("auth_link_" + res.status);
  return (await res.json()).oobLink;
}

module.exports = { PROJECT_ID, serviceAccountToken, firestoreDocUrl, firestoreGet, generateCreatePasswordLink };
