const assert = require("assert");
const { validarEstado, validarFavoritos, EVENTOS_USO } = require("./progresso-validacao");

const e = validarEstado({
  escolhidos: [2, 11, 26, 99, 2],
  feitos: { escolheu3: "2027-01-01", invasor: "x" },
  pedidos: [{ nome: "Maria", sabor: "Morango", qtd: 10, preco: 6, sinal: 20, entrega: "sábado", obs: "", status: "Pronto", extra: 1 }],
  checks: { "2-3": true, "hack": true },
  produziu: 2, vendeu: 1, inicio: "2027-01-01", segredo: "nao"
});
assert.deepStrictEqual(e.escolhidos, [2, 11, 26]);
assert.deepStrictEqual(Object.keys(e.feitos), ["escolheu3"]);
assert.strictEqual(e.pedidos[0].status, "Pronto");
assert.strictEqual(e.pedidos[0].extra, undefined);
assert.deepStrictEqual(e.checks, { "2-3": true });
assert.strictEqual(e.segredo, undefined);
assert.deepStrictEqual(validarFavoritos([1, 1, 40, 41, "x"]), [1, 40]);
assert.ok(EVENTOS_USO.has("pedido_registrado"));
assert.ok(!EVENTOS_USO.has("email_da_aluna"));
console.log("progresso.test.js OK");
