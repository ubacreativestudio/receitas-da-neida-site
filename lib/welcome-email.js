// E-mail de boas-vindas do pacote Completo (webapp Método Primeira Produção).
// Remetente: receitasdaneida@gmail.com (Gmail API, sem custo).
// O link de criar senha é gerado pelo Firebase (returnOobLink) SEM o Firebase
// enviar o e-mail dele — quem envia é a Neida, em português, passo a passo.
const SENDER = "Receitas da Neida <receitasdaneida@gmail.com>";
const APP_URL = "https://www.receitasdaneida.com.br/metodoprimeiraproducao/";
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

function buildWelcomeEmail({ email, resetLink }) {
  resetLink = ownDomainLink(resetLink);
  const subject = "Bem-vinda! Crie sua senha do Método Primeira Produção";
  const text = [
    "Olá, aluna!",
    "",
    "Seu acesso ao Método Primeira Produção foi liberado para o e-mail " + email + ".",
    "Ele é exclusivo do pacote Completo: suas 40 receitas de dindin gourmet clicáveis, a calculadora de preço e os bônus, tudo no seu celular, num lugar só.",
    "",
    "Para entrar, siga estes passos com calma:",
    "1) Toque neste link para criar sua senha: " + resetLink,
    "2) Escolha uma senha sua, fácil de lembrar, e confirme.",
    "3) Depois abra sua área da aluna: " + APP_URL,
    "4) Entre com este e-mail (" + email + ") e a senha que você acabou de criar.",
    "",
    "Guarde sua senha e não compartilhe com ninguém: o acesso é só seu, intransferível.",
    "Se o link expirar, abra sua área da aluna, toque em \"Esqueci minha senha\" e você recebe um novo.",
    "Precisou de ajuda? Responda este e-mail ou escreva para receitasdaneida@gmail.com.",
    "",
    "Com carinho,",
    "Equipe Receitas da Neida"
  ].join("\n");
  const html = "<div style=\"font-family:Arial,sans-serif;background:#FAF3E7;color:#3B2314;padding:24px\">" +
    "<div style=\"max-width:560px;margin:auto;background:#fff;border-radius:16px;padding:28px\">" +
    "<h1 style=\"color:#3B2314;font-size:24px\">Bem-vinda ao Método Primeira Produção!</h1>" +
    "<p>Olá, aluna! Seu acesso foi liberado para <strong>" + email + "</strong>.</p>" +
    "<p>Suas 40 receitas clicáveis, a calculadora de preço e os bônus, tudo no seu celular, num lugar só.</p>" +
    "<h2 style=\"font-size:18px\">Crie sua senha em 4 passos</h2><ol>" +
    "<li>Toque no botão abaixo.</li><li>Escolha uma senha sua e confirme.</li>" +
    "<li>Abra sua área da aluna.</li><li>Entre com este e-mail e sua senha.</li></ol>" +
    "<p><a href=\"" + resetLink + "\" style=\"display:inline-block;background:#4F7A54;color:#fff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold\">Criar minha senha</a></p>" +
    "<p><a href=\"" + CALC_URL + "\">Abrir minha área da aluna</a></p>" +
    "<p>Guarde sua senha e não compartilhe: o acesso é só seu, intransferível. Se o link expirar, toque em “Esqueci minha senha” na área da aluna.</p>" +
    "<p>Ajuda: receitasdaneida@gmail.com</p><p>Com carinho,<br>Equipe Receitas da Neida</p></div></div>";
  return { from: SENDER, to: email, subject, text, html };
}

function cleanEnv(value) {
  // Colagem na Vercel pode trazer espaço/aspas/quebra: limpa sem expor valor.
  return String(value || "").replace(/\s+/g, "").replace(/^["']|["']$/g, "");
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
  // Corpo em base64 com quebra de 76 colunas: acentos e link longo do
  // Firebase não quebram o MIME nem viram sinal de spam.
  return Buffer.from(value, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n");
}

function rawMessage({ from, to, subject, text, html }) {
  const boundary = "neida-" + Date.now();
  const mime = [
    "From: " + from, "To: " + to,
    "Reply-To: receitasdaneida@gmail.com",
    "Subject: =?UTF-8?B?" + Buffer.from(subject).toString("base64") + "?=",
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

async function sendEmail(env, message) {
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
  return res.json();
}

async function sendWelcomeEmail(env, email, resetLink) {
  return sendEmail(env, buildWelcomeEmail({ email, resetLink }));
}

function buildResetEmail({ email, resetLink }) {
  resetLink = ownDomainLink(resetLink);
  const subject = "Crie uma nova senha — Método Primeira Produção";
  const text = [
    "Olá, aluna!", "",
    "Você pediu para criar uma nova senha do Método Primeira Produção para o e-mail " + email + ".",
    "", "Toque neste link e escolha sua nova senha: " + resetLink,
    "", "Depois abra sua área da aluna: " + APP_URL,
    "Entre com este e-mail e a nova senha.",
    "", "Se você não pediu, ignore este e-mail: sua senha continua a mesma.",
    "Precisou de ajuda? Responda este e-mail ou escreva para receitasdaneida@gmail.com.",
    "", "Com carinho,", "Equipe Receitas da Neida"
  ].join("\n");
  const html = "<div style=\"font-family:Arial,sans-serif;background:#FAF3E7;color:#3B2314;padding:24px\">" +
    "<div style=\"max-width:560px;margin:auto;background:#fff;border-radius:16px;padding:28px\">" +
    "<h1 style=\"color:#3B2314;font-size:24px\">Nova senha do Método Primeira Produção</h1>" +
    "<p>Olá, aluna! Toque no botão, escolha sua nova senha e entre na sua área da aluna com <strong>" + email + "</strong>.</p>" +
    "<p><a href=\"" + resetLink + "\" style=\"display:inline-block;background:#4F7A54;color:#fff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold\">Criar nova senha</a></p>" +
    "<p><a href=\"" + APP_URL + "\">Abrir minha área da aluna</a></p>" +
    "<p>Se você não pediu, ignore este e-mail. Ajuda: receitasdaneida@gmail.com</p>" +
    "<p>Com carinho,<br>Equipe Receitas da Neida</p></div></div>";
  return { from: SENDER, to: email, subject, text, html };
}

async function sendResetEmail(env, email, resetLink) {
  return sendEmail(env, buildResetEmail({ email, resetLink }));
}

function gmailConfigured(env) {
  return Boolean(env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN);
}

module.exports = { SENDER, APP_URL, CALC_URL, buildWelcomeEmail, buildResetEmail, sendWelcomeEmail, sendResetEmail, gmailConfigured, rawMessage, ownDomainLink };
