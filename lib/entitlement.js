// Decisão de acesso da Calculadora da Neida a partir do webhook da Wiapy.
// Lógica pura, sem rede, testável: ver entitlement.test.js.
// Regra aprovada: libera só compra PAGA do Completo (R$ 27 ou especial R$ 21,90).
// Essencial, não pago e checkout desconhecido nunca liberam.
// Reembolso/chargeback do Completo revoga. Essencial nunca revoga um Completo.

function normalizeEmail(value) {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
}

function pick(obj, paths) {
  for (const path of paths) {
    let cur = obj;
    for (const key of path.split(".")) {
      if (cur == null || typeof cur !== "object") { cur = undefined; break; }
      cur = cur[key];
    }
    if (cur !== undefined && cur !== null && cur !== "") return cur;
  }
  return undefined;
}

// Normaliza os formatos conhecidos/defensivos do payload da Wiapy.
// Fonte da referência oficial: https://help.wiapy.com/pt-br/article/webhook-jtggmu/
// Campos esperados: status, checkout.id, customer email, payment id.
function normalizeWiapyPayload(payload) {
  const p = payload && typeof payload === "object" ? payload : {};
  const statusRaw = pick(p, ["status", "payment.status", "data.status", "event.status"]);
  const email = normalizeEmail(pick(p, [
    "customer.email", "buyer.email", "client.email", "email",
    "data.customer.email", "payment.customer.email"
  ]));
  const checkoutId = pick(p, ["checkout.id", "checkout_id", "data.checkout.id", "payment.checkout.id"]);
  const paymentId = pick(p, ["payment.id", "id", "transaction.id", "data.payment.id", "data.id"]);
  return {
    status: typeof statusRaw === "string" ? statusRaw.trim().toLowerCase() : "",
    email,
    checkoutId: checkoutId == null ? "" : String(checkoutId),
    paymentId: paymentId == null ? "" : String(paymentId)
  };
}

const GRANT_STATUSES = new Set(["paid", "approved", "completed", "pago"]);
const REVOKE_STATUSES = new Set(["refunded", "chargedback", "chargeback", "reembolsado", "estornado"]);

// allowedCheckoutIds: IDs reais dos checkouts Completo + especial, vindos de
// variável de ambiente (conferidos na Wiapy). Lista vazia = falhar fechado.
function decideEntitlement(payload, allowedCheckoutIds) {
  const n = normalizeWiapyPayload(payload);
  const allowed = new Set((allowedCheckoutIds || []).map((v) => String(v).trim()).filter(Boolean));
  const base = { email: n.email, checkoutId: n.checkoutId, paymentId: n.paymentId, status: n.status };

  if (!n.email || !n.email.includes("@")) return { action: "ignore", reason: "sem_email_valido", ...base };
  if (allowed.size === 0) return { action: "ignore", reason: "checkouts_nao_configurados", ...base };
  if (!allowed.has(n.checkoutId)) return { action: "ignore", reason: "checkout_sem_calculadora", ...base };
  if (GRANT_STATUSES.has(n.status)) {
    return { action: "grant", reason: "completo_pago", idempotencyKey: `${n.paymentId || n.email}:grant`, ...base };
  }
  if (REVOKE_STATUSES.has(n.status)) {
    return { action: "revoke", reason: "completo_revertido", idempotencyKey: `${n.paymentId || n.email}:revoke`, ...base };
  }
  return { action: "ignore", reason: "status_sem_liberacao", ...base };
}

module.exports = { normalizeEmail, normalizeWiapyPayload, decideEntitlement };
