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

function slugOf(value) {
  const s = String(value == null ? "" : value).trim();
  const m = s.match(/pay\.wiapy\.com\/(?:checkout\/)?([A-Za-z0-9_-]+)/);
  return m ? m[1] : s;
}

// Normaliza os formatos conhecidos/defensivos do payload da Wiapy.
// Fonte da referência oficial: https://help.wiapy.com/pt-br/article/webhook-jtggmu/
// Formato real conferido na ponte CAPI: payment.status/payment.id,
// customer.email, checkout.id|link|url, tracking.nd_offer, products[].id.
function normalizeWiapyPayload(payload) {
  const p = payload && typeof payload === "object" ? payload : {};
  const statusRaw = pick(p, ["status", "payment.status", "data.status", "event.status"]);
  const email = normalizeEmail(pick(p, [
    "customer.email", "buyer.email", "client.email", "email",
    "data.customer.email", "payment.customer.email"
  ]));
  const checkoutRaw = pick(p, [
    "checkout.id", "checkout.link", "checkout.url", "checkout.slug",
    "checkout_id", "data.checkout.id", "payment.checkout.id"
  ]);
  const paymentId = pick(p, ["payment.id", "id", "transaction.id", "data.payment.id", "data.id"]);
  const offerRaw = pick(p, ["tracking.nd_offer", "data.tracking.nd_offer"]);
  const productIds = (Array.isArray(p.products) ? p.products : [])
    .map((x) => (x && x.id != null ? String(x.id) : "")).filter(Boolean);
  return {
    status: typeof statusRaw === "string" ? statusRaw.trim().toLowerCase() : "",
    email,
    checkoutId: checkoutRaw == null ? "" : slugOf(checkoutRaw),
    paymentId: paymentId == null ? "" : String(paymentId),
    offer: typeof offerRaw === "string" ? offerRaw.trim().toLowerCase() : "",
    productIds
  };
}

const COMPLETO_OFFERS = new Set(["completo_2700", "completo_especial_2190"]);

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
  // Completo identificado pelo checkout ou pelo produto, sempre contra a
  // lista permitida. O nd_offer do tracking NÃO libera sozinho: é parâmetro
  // de URL que a compradora poderia adulterar num checkout Essencial.
  const isCompleto = allowed.has(n.checkoutId) ||
    n.productIds.some((id) => allowed.has(id));
  if (!isCompleto) return { action: "ignore", reason: "checkout_sem_acesso", ...base };
  if (GRANT_STATUSES.has(n.status)) {
    return { action: "grant", reason: "completo_pago", idempotencyKey: `${n.paymentId || n.email}:grant`, ...base };
  }
  if (REVOKE_STATUSES.has(n.status)) {
    return { action: "revoke", reason: "completo_revertido", idempotencyKey: `${n.paymentId || n.email}:revoke`, ...base };
  }
  return { action: "ignore", reason: "status_sem_liberacao", ...base };
}

module.exports = { normalizeEmail, normalizeWiapyPayload, decideEntitlement };
