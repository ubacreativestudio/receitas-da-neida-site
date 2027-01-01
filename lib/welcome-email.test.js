const assert = require("assert");
const {
  buildWelcomeEmail, buildResetEmail, sendWelcomeEmail,
  emailConfigured, rawMessage
} = require("./welcome-email.js");

const link = "https://neida-calculadora.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=abc123";
const welcome = buildWelcomeEmail({ email: "aluna@example.com", resetLink: link });
assert.strictEqual(welcome.subject, "Seu acesso ao Método Primeira Produção");
assert.ok(welcome.text.includes("https://www.receitasdaneida.com.br/metodoprimeiraproducao/criar-senha/?oobCode=abc123"));
assert.ok(!welcome.text.includes("firebaseapp"));
assert.ok(welcome.html.startsWith("<!doctype html>"));
assert.ok(welcome.html.includes("https://www.receitasdaneida.com.br/img/logo-email.png"));
assert.strictEqual((welcome.html.match(/href=/g) || []).length, 1);

const reset = buildResetEmail({ email: "aluna@example.com", resetLink: link });
assert.strictEqual(reset.subject, "Método Primeira Produção: nova senha");
assert.ok(!reset.html.includes("calculadora"));
assert.ok(reset.html.includes("https://www.receitasdaneida.com.br/img/logo-email.png"));
assert.strictEqual((reset.html.match(/href=/g) || []).length, 1);

const raw = Buffer.from(rawMessage(reset), "base64").toString("utf8");
assert.ok(raw.includes("Reply-To: receitasdaneida@gmail.com"));
assert.ok(raw.includes("Auto-Submitted: auto-generated"));
assert.ok(raw.includes("Date: "));

assert.strictEqual(emailConfigured({}), false);
assert.strictEqual(emailConfigured({ RESEND_API_KEY: "re_teste" }), true);

(async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return { ok: true, json: async () => ({ id: "email_teste" }) };
  };
  try {
    const sent = await sendWelcomeEmail({ RESEND_API_KEY: "re_teste" }, "aluna@example.com", link);
    assert.strictEqual(sent.channel, "resend_dominio_neida");
    assert.strictEqual(request.url, "https://api.resend.com/emails");
    assert.strictEqual(request.body.from, "Receitas da Neida <acesso@receitasdaneida.com.br>");
    assert.strictEqual(request.body.reply_to, "receitasdaneida@gmail.com");
    assert.deepStrictEqual(request.body.to, ["aluna@example.com"]);
  } finally {
    global.fetch = originalFetch;
  }
  console.log("welcome-email.test.js: ok");
})().catch((error) => { console.error(error); process.exit(1); });
