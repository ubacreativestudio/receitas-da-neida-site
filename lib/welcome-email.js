// E-mails transacionais do Método Primeira Produção.
// Preferência: provedor transacional autenticado no domínio da Neida
// (Resend + SPF/DKIM/DMARC), com resposta para o Gmail oficial.
// Enquanto o domínio não estiver verificado, mantém o Gmail oficial —
// nunca o noreply do Firebase. O Firebase só gera o link de senha.
const SENDER = "Receitas da Neida <receitasdaneida@gmail.com>";
const DOMAIN_SENDER = "Receitas da Neida <acesso@receitasdaneida.com.br>";
const REPLY_TO = "receitasdaneida@gmail.com";
const APP_URL = "https://www.receitasdaneida.com.br/metodoprimeiraproducao/";
// Logo oficial exata (horizontal, fundo creme p/ ler também no modo escuro).
const LOGO_URL = "https://www.receitasdaneida.com.br/img/logo-email.png";
const CALC_URL = APP_URL; // compat: webhook usa como continueUrl

function ownDomainLink(resetLink) {
  // Link no domínio da Neida, nunca neida-calculadora.firebaseapp.com:
  // a aluna vê só o produto (Método Primeira Produção).
  try {
    const code = new URL(resetLink).searchParams.get("oobCode");
    if (code) return APP_URL + "criar-senha/?oobCode=" + encodeURIComponent(code);
  } catch (e) { /* mantém o link original */ }
  return resetLink;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function htmlShell(title, bodyHtml) {
  return "<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<title>" + escapeHtml(title) + "</title></head>" +
    "<body style=\"margin:0;background:#FAF3E7;color:#3B2314;font-family:Arial,sans-serif\">" +
    "<div style=\"max-width:560px;margin:0 auto;padding:24px 16px\">" +
    "<div style=\"text-align:center;margin:0 0 16px\">" +
    "<img src=\"" + LOGO_URL + "\" width=\"300\" height=\"100\" alt=\"Receitas da Neida — Receitas fáceis que viram renda\" " +
    "style=\"display:block;margin:0 auto;width:300px;max-width:100%;height:auto;border:0;border-radius:12px\"></div>" +
    "<div style=\"background:#ffffff;border-radius:16px;padding:28px\">" + bodyHtml +
    "<hr style=\"border:0;border-top:1px solid #eadfce;margin:24px 0\">" +
    "<p style=\"font-size:13px;line-height:1.5;color:#6b5747;margin:0\">Receitas da Neida<br>" +
    "Método Primeira Produção<br>Ajuda: " + REPLY_TO + "</p>" +
    "</div></div></body></html>";
}

function buildWelcomeEmail({ email, resetLink }) {
  resetLink = ownDomainLink(resetLink);
  const subject = "Seu acesso ao Método Primeira Produção";
  const text = [
    "Olá, aluna!",
    "",
    "Sua compra do pacote Completo foi confirmada e seu acesso ao Método Primeira Produção está liberado para " + email + ".",
    "",
    "Crie sua senha neste endereço:",
    resetLink,
    "",
    "Depois, entre na área da aluna com o mesmo e-mail da compra e a senha criada:",
    APP_URL,
    "",
    "No Método você encontra as 40 receitas, a calculadora de preço e os bônus do pacote Completo.",
    "Se precisar de ajuda, responda este e-mail.",
    "",
    "Com carinho,",
    "Equipe Receitas da Neida"
  ].join("\n");
  const html = htmlShell(subject,
    "<h1 style=\"font-size:24px;line-height:1.25;margin:0 0 16px\">Bem-vinda ao Método Primeira Produção</h1>" +
    "<p style=\"line-height:1.6\">Sua compra do pacote Completo foi confirmada. Seu acesso está liberado para <strong>" + escapeHtml(email) + "</strong>.</p>" +
    "<p style=\"line-height:1.6\">Crie sua senha e depois entre na área da aluna com o mesmo e-mail da compra.</p>" +
    "<p style=\"margin:24px 0\"><a href=\"" + escapeHtml(resetLink) + "\" style=\"display:inline-block;background:#4F7A54;color:#ffffff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold\">Criar minha senha</a></p>" +
    "<p style=\"line-height:1.6\">No Método você encontra as 40 receitas, a calculadora de preço e os bônus do pacote Completo.</p>" +
    "<p style=\"line-height:1.6\">Se precisar de ajuda, responda este e-mail.</p>" +
    "<p style=\"line-height:1.6\">Com carinho,<br>Equipe Receitas da Neida</p>");
  return { from: SENDER, replyTo: REPLY_TO, to: email, subject, text, html, category: "boas_vindas" };
}

function buildResetEmail({ email, resetLink }) {
  resetLink = ownDomainLink(resetLink);
  const subject = "Método Primeira Produção: nova senha";
  const text = [
    "Olá, aluna!",
    "",
    "Recebemos um pedido para criar uma nova senha do Método Primeira Produção para " + email + ".",
    "",
    "Crie a nova senha neste endereço:",
    resetLink,
    "",
    "Depois, entre na área da aluna com o mesmo e-mail e a nova senha.",
    "Se você não fez esse pedido, nenhuma alteração será feita.",
    "Se precisar de ajuda, responda este e-mail.",
    "",
    "Com carinho,",
    "Equipe Receitas da Neida"
  ].join("\n");
  const html = htmlShell(subject,
    "<h1 style=\"font-size:24px;line-height:1.25;margin:0 0 16px\">Nova senha do Método Primeira Produção</h1>" +
    "<p style=\"line-height:1.6\">Recebemos um pedido para criar uma nova senha para <strong>" + escapeHtml(email) + "</strong>.</p>" +
    "<p style=\"margin:24px 0\"><a href=\"" + escapeHtml(resetLink) + "\" style=\"display:inline-block;background:#4F7A54;color:#ffffff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold\">Criar nova senha</a></p>" +
    "<p style=\"line-height:1.6\">Depois, entre na área da aluna com o mesmo e-mail e a nova senha.</p>" +
    "<p style=\"line-height:1.6\">Se você não fez esse pedido, nenhuma alteração será feita. Se precisar de ajuda, responda este e-mail.</p>" +
    "<p style=\"line-height:1.6\">Com carinho,<br>Equipe Receitas da Neida</p>");
  return { from: SENDER, replyTo: REPLY_TO, to: email, subject, text, html, category: "nova_senha" };
}

function cleanEnv(value) {
  // Colagem na Vercel pode trazer espaço/aspas/quebra: limpa sem expor valor.
  return String(value || "").replace(/\s+/g, "").replace(/^["']|["']$/g, "");
}

function resendConfigured(env) {
  return Boolean(cleanEnv(env.RESEND_API_KEY));
}

function gmailConfigured(env) {
  return Boolean(env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN);
}

function emailConfigured(env) {
  return resendConfigured(env) || gmailConfigured(env);
}

async function sendWithResend(env, message) {
  const from = String(env.EMAIL_FROM || DOMAIN_SENDER).trim();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + cleanEnv(env.RESEND_API_KEY),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      reply_to: message.replyTo || REPLY_TO,
      subject: message.subject,
      text: message.text,
      html: message.html,
      tags: [{ name: "categoria", value: message.category || "transacional" }]
    })
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = body && (body.name || body.message) ? String(body.name || body.message).slice(0, 80) : "";
    throw new Error("resend_send_" + res.status + (detail ? "_" + detail : ""));
  }
  return { id: body.id || null, channel: "resend_dominio_neida" };
}

async function gmailAccessToken(env) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cleanEnv(env.GMAIL_CLIENT_ID),
      client_secret: cleanEnv(env.GMAIL_CLIENT_SECRET),
      refresh_token: cleanEnv(env.GMAIL_REFRESH_TOKEN),
      grant_type: "refresh_token"
    })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    let detail = "";
    try { detail = JSON.parse(body).error || ""; } catch (e) { /* sem detalhe */ }
    throw new Error("gmail_oauth_" + res.status + (detail ? "_" + detail : ""));
  }
  return (await res.json()).access_token;
}

function base64Part(value) {
  return Buffer.from(value, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n");
}

function rawMessage({ from, replyTo, to, subject, text, html }) {
  const boundary = "neida-" + Date.now();
  const mime = [
    "From: " + from,
    "To: " + to,
    "Reply-To: " + (replyTo || REPLY_TO),
    "Date: " + new Date().toUTCString(),
    "Subject: =?UTF-8?B?" + Buffer.from(subject).toString("base64") + "?=",
    "Auto-Submitted: auto-generated",
    "X-Auto-Response-Suppress: All",
    "MIME-Version: 1.0",
    "Content-Type: multipart/alternative; boundary=\"" + boundary + "\"", "",
    "--" + boundary, "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64", "", base64Part(text), "",
    "--" + boundary, "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64", "", base64Part(html), "",
    "--" + boundary + "--"
  ].join("\r\n");
  return Buffer.from(mime).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sendWithGmail(env, message) {
  const token = await gmailAccessToken(env);
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: rawMessage(message) })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    let detail = "";
    try { const j = JSON.parse(body); detail = (j.error && (j.error.status || j.error.message)) || ""; } catch (e) { /* sem detalhe */ }
    throw new Error("gmail_send_" + res.status + (detail ? "_" + String(detail).slice(0, 80) : ""));
  }
  const body = await res.json();
  return { id: body.id || null, channel: "gmail_neida" };
}

async function sendEmail(env, message) {
  // Com domínio autenticado configurado, ele é o canal principal.
  // Não faz fallback silencioso para o Gmail: se o provedor falhar, o
  // webhook/reset registra e tenta de novo, sem entregar e-mail ruim.
  if (resendConfigured(env)) return sendWithResend(env, message);
  if (gmailConfigured(env)) return sendWithGmail(env, message);
  throw new Error("email_nao_configurado");
}

async function sendWelcomeEmail(env, email, resetLink) {
  return sendEmail(env, buildWelcomeEmail({ email, resetLink }));
}

async function sendResetEmail(env, email, resetLink) {
  return sendEmail(env, buildResetEmail({ email, resetLink }));
}

module.exports = {
  SENDER, DOMAIN_SENDER, REPLY_TO, APP_URL, CALC_URL,
  buildWelcomeEmail, buildResetEmail, sendWelcomeEmail, sendResetEmail,
  emailConfigured, gmailConfigured, resendConfigured, rawMessage, ownDomainLink
};
