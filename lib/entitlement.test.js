// Testes da decisão de acesso (webapp + calculadora) a partir do webhook Wiapy.
// Rodar: node --test lib/entitlement.test.js
const test = require("node:test");
const assert = require("node:assert");
const { decideEntitlement } = require("./entitlement.js");

// IDs reais conferidos na ponte CAPI (lib/capi.js).
const COMPLETO = ["jA9ratF9oGK", "6b30280f6ef9ea1dfe6c92ce", "svitv4adkz_", "6b31c56dc6d384fb90cfa4dd"];

function payload({ status = "paid", checkout = "jA9ratF9oGK", email = "Aluna@Exemplo.com", offer } = {}) {
  return {
    payment: { id: "pay_123", status, amount: 2700 },
    customer: { email, name: "Aluna Teste" },
    checkout: { id: checkout },
    tracking: offer ? { nd_offer: offer } : {},
    products: [{ id: checkout, name: "Dindin Completo" }]
  };
}

test("Completo pago libera pelo e-mail da compra", () => {
  const d = decideEntitlement(payload(), COMPLETO);
  assert.equal(d.action, "grant");
  assert.equal(d.email, "aluna@exemplo.com");
  assert.equal(d.idempotencyKey, "pay_123:grant");
});

test("Especial R$ 21,90 pago libera", () => {
  assert.equal(decideEntitlement(payload({ checkout: "svitv4adkz_" }), COMPLETO).action, "grant");
});

test("checkout pelo link pay.wiapy.com libera", () => {
  const p = payload();
  p.checkout = { link: "https://pay.wiapy.com/jA9ratF9oGK" };
  p.products = [];
  assert.equal(decideEntitlement(p, COMPLETO).action, "grant");
});

test("Essencial pago nunca libera, mesmo com nd_offer adulterado", () => {
  const d = decideEntitlement(payload({ checkout: "Miob3H_dfYi", offer: "completo_2700" }), COMPLETO);
  assert.equal(d.action, "ignore");
});

test("não pago não libera", () => {
  for (const status of ["pending", "waiting_payment", "canceled", ""]) {
    assert.equal(decideEntitlement(payload({ status }), COMPLETO).action, "ignore", status);
  }
});

test("reembolso e chargeback do Completo revogam", () => {
  for (const status of ["refunded", "chargedback"]) {
    assert.equal(decideEntitlement(payload({ status }), COMPLETO).action, "revoke", status);
  }
});

test("reembolso do Essencial não revoga um Completo", () => {
  const d = decideEntitlement(payload({ status: "refunded", checkout: "Miob3H_dfYi" }), COMPLETO);
  assert.equal(d.action, "ignore");
});

test("sem e-mail válido ou sem checkouts configurados: falha fechado", () => {
  assert.equal(decideEntitlement(payload({ email: "" }), COMPLETO).action, "ignore");
  assert.equal(decideEntitlement(payload(), []).action, "ignore");
  assert.equal(decideEntitlement(null, COMPLETO).action, "ignore");
});
