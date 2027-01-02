// Webhook da Wiapy -> acesso ao pacote Completo (webapp Método Primeira
// Produção + calculadora, mesmo entitlement).
// Roda como função na Vercel (plano atual, sem custo novo). NÃO usa Cloud
// Functions do Firebase, que exige plano Blaze com cartão.
// Variáveis de ambiente (configurar na Vercel, nunca no código/chat):
//   WIAPY_WEBHOOK_TOKEN            token configurado no webhook da Wiapy
//   WIAPY_COMPLETO_CHECKOUT_IDS    IDs reais dos checkouts Completo e especial
//                                  R$ 21,90, separados por vírgula
//   FIREBASE_SERVICE_ACCOUNT_JSON  JSON da conta de serviço (segredo)
//   GMAIL_CLIENT_ID/SECRET/REFRESH_TOKEN  OAuth da conta receitasdaneida@gmail.com
//                                  (e-mail de boas-vindas da Neida, sem custo;
//                                  sem isso o webhook responde erro e a
//                                  Wiapy tenta de novo — nunca noreply)
// Sem essas variáveis o endpoint responde 503 e não libera ninguém.
const crypto = require("crypto");
const { decideEntitlement } = require("../lib/entitlement.js");
const { sendWelcomeEmail, emailConfigured, APP_URL } = require("../lib/welcome-email.js");

const PROJECT_ID = "neida-calculadora";

function timingSafeEqualStr(a, b) {
  const ba = Buffer.from(String(a || ""));
  const bb = Buffer.from(String(b || ""));
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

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

async function firestorePatch(token, collection, id, fields) {
  const mask = Object.keys(fields).map((k) => "updateMask.fieldPaths=" + encodeURIComponent(k)).join("&");
  const res = await fetch(firestoreDocUrl(collection, id) + "?" + mask, {
    method: "PATCH",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ fields })
  });
  if (!res.ok) throw new Error("firestore_patch_" + res.status);
  return res.json();
}

// Cria a usuária no Firebase Auth sem senha (ela cria a própria pelo link).
// Retorna true se criou agora, false se já existia.
async function ensureAuthUser(token, email) {
  const res = await fetch("https://identitytoolkit.googleapis.com/v1/projects/" + PROJECT_ID + "/accounts", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ email, emailVerified: false, disabled: false })
  });
  if (res.ok) return true;
  const body = await res.text();
  if (body.indexOf("EMAIL_EXISTS") >= 0) return false;
  throw new Error("auth_create_" + res.status);
}

// Gera o link de criar senha SEM o Firebase enviar o e-mail dele.
async function generateCreatePasswordLink(token, email) {
  const res = await fetch("https://identitytoolkit.googleapis.com/v1/projects/" + PROJECT_ID + "/accounts:sendOobCode", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ requestType: "PASSWORD_RESET", email, returnOobLink: true })
  });
  if (!res.ok) throw new Error("auth_link_" + res.status);
  return (await res.json()).oobLink;
}


module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });

  const expectedToken = process.env.WIAPY_WEBHOOK_TOKEN;
  const allowedIds = (process.env.WIAPY_COMPLETO_CHECKOUT_IDS || "").split(",");
  const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!expectedToken || !saJson || allowedIds.filter(Boolean).length === 0) {
    return res.status(503).json({ error: "webhook_nao_configurado" });
  }

  const authHeader = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqualStr(authHeader, expectedToken)) {
    return res.status(401).json({ error: "unauthorized" });
  }

  const decision = decideEntitlement(req.body || {}, allowedIds);
  if (decision.action === "ignore") {
    // Reconhecer produto Wiapy fora do Completo (Essencial, bump, sobremesas):
    // registra a compra para a Plataforma reconhecer, SEM liberar acesso.
    const pagos = ["paid", "approved", "completed", "pago"];
    if (decision.reason === "checkout_sem_acesso" && pagos.includes(decision.status) && decision.email) {
      try {
        const sa0 = JSON.parse(saJson);
        const token0 = await serviceAccountToken(sa0);
        const anterior = await firestoreGet(token0, "produtosWiapy", decision.email);
        const campos0 = (anterior && anterior.fields) || {};
        const chave = "checkout_" + String(decision.checkoutId || "sem_id").replace(/[^A-Za-z0-9_]/g, "_").slice(0, 60);
        campos0[chave] = { stringValue: decision.paymentId || "pago" };
        campos0.updatedAt = { timestampValue: new Date().toISOString() };
        await firestorePatch(token0, "produtosWiapy", decision.email, campos0);
        return res.status(200).json({ recorded: true, product: "fora_do_completo" });
      } catch (e) {
        console.error("registrar_produto_wiapy_falhou", e.message);
        return res.status(500).json({ error: "processamento_falhou" });
      }
    }
    return res.status(200).json({ ignored: true, reason: decision.reason });
  }

  try {
    const sa = JSON.parse(saJson);
    const token = await serviceAccountToken(sa);

    const active = decision.action === "grant";
    // Estado anterior: saber se o boas-vindas DESTE pagamento já saiu.
    // Sem isso, falha de e-mail na 1ª tentativa era engolida na retentativa
    // da Wiapy (usuária já existia -> nenhum e-mail, para sempre).
    const previous = await firestoreGet(token, "entitlements", decision.email);
    const prevFields = (previous && previous.fields) || {};
    const welcomeSentFor = prevFields.welcomeEmailPaymentId &&
      prevFields.welcomeEmailPaymentId.stringValue;
    const welcomeKey = decision.paymentId || decision.idempotencyKey;

    // Idempotência: mesmo pagamento+ação não processa duas vezes — exceto
    // grant cujo boas-vindas nunca saiu (replay conserta o e-mail).
    const seen = await firestoreGet(token, "webhookEvents", decision.idempotencyKey);
    if (seen && !(active && welcomeSentFor !== welcomeKey)) {
      return res.status(200).json({ duplicate: true });
    }

    const entitlementFields = {
      active: { booleanValue: active },
      product: { stringValue: "dindin-completo" },
      checkoutId: { stringValue: decision.checkoutId },
      paymentId: { stringValue: decision.paymentId },
      status: { stringValue: decision.status },
      updatedAt: { timestampValue: new Date().toISOString() }
    };
    if (!active) {
      // Reembolso limpa a marca: recompra futura recebe boas-vindas de novo.
      entitlementFields.welcomeEmailPaymentId = { stringValue: "" };
    }
    await firestorePatch(token, "entitlements", decision.email, entitlementFields);

    let emailResult = "nao_aplicavel";
    if (active) {
      await ensureAuthUser(token, decision.email);
      if (welcomeSentFor === welcomeKey) {
        emailResult = "ja_enviado";
      } else {
        // Envia sempre que este pagamento ainda não recebeu o e-mail,
        // mesmo se a conta já existia (teste anterior, calculadora etc.).
        let channel = null;
        if (emailConfigured(process.env)) {
          // E-mail organizado da Neida é o padrão: se o Gmail falhar,
          // NUNCA cai no e-mail feio do Firebase (noreply/calculadora).
          // Registra o motivo e responde erro: a Wiapy tenta de novo e,
          // sem marca de enviado, o boas-vindas é reenviado.
          let lastError = null;
          for (let attempt = 0; attempt < 2 && !channel; attempt++) {
            try {
              const link = await generateCreatePasswordLink(token, decision.email);
              const sent = await sendWelcomeEmail(process.env, decision.email, link);
              channel = sent.channel || "email_neida";
            } catch (gmailError) {
              lastError = gmailError;
              console.error("boas_vindas_email_falhou", gmailError.message);
            }
          }
          if (!channel) {
            await firestorePatch(token, "entitlements", decision.email, {
              welcomeEmailError: { stringValue: String(lastError && lastError.message || "gmail_falhou").slice(0, 200) },
              welcomeEmailErrorAt: { timestampValue: new Date().toISOString() }
            }).catch(() => {});
            throw lastError || new Error("gmail_falhou");
          }
        }
        if (!channel) {
          // Sem Gmail da Neida configurado NÃO cai no noreply do Firebase:
          // erro faz a Wiapy tentar de novo até o e-mail organizado sair.
          throw new Error("email_nao_configurado");
        }
        await firestorePatch(token, "entitlements", decision.email, {
          welcomeEmailPaymentId: { stringValue: welcomeKey },
          welcomeEmailChannel: { stringValue: channel },
          welcomeEmailSentAt: { timestampValue: new Date().toISOString() }
        });
        emailResult = channel;
      }
    }

    await firestorePatch(token, "webhookEvents", decision.idempotencyKey, {
      action: { stringValue: decision.action },
      email: { stringValue: decision.email },
      processedAt: { timestampValue: new Date().toISOString() }
    });

    return res.status(200).json({ ok: true, action: decision.action, email: emailResult });
  } catch (error) {
    console.error("webhook_wiapy_falhou", error.message);
    // 500 faz a Wiapy tentar de novo; nunca fingir sucesso sem liberar.
    return res.status(500).json({ error: "processamento_falhou" });
  }
};
