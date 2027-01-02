// Validação pura do progresso da aluna (sem rede; ver progresso.test.js).
const EVENTOS_USO = new Set([
  "abriu_app", "receita_aberta", "calculadora_concluida", "bonus_aberto",
  "pedido_registrado", "escolheu3", "calculou", "copiouMensagem",
  "registrouPedido", "produziu", "vendeu", "login_ok", "login_falhou", "vitoria_48h", "imprimiveis"
]);

function texto(v, max) {
  return typeof v === "string" ? v.slice(0, max) : "";
}
function numero(v, max) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
}

// Só aceita o formato conhecido; qualquer campo estranho é descartado.
function validarEstado(bruto) {
  const e = bruto && typeof bruto === "object" ? bruto : {};
  const escolhidos = Array.isArray(e.escolhidos)
    ? [...new Set(e.escolhidos.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 40))].slice(0, 3)
    : [];
  const feitos = {};
  if (e.feitos && typeof e.feitos === "object") {
    for (const k of ["escolheu3", "calculou", "copiouMensagem", "registrouPedido", "produziu", "vendeu"]) {
      if (e.feitos[k]) feitos[k] = texto(String(e.feitos[k]), 40);
    }
  }
  const pedidos = Array.isArray(e.pedidos) ? e.pedidos.slice(0, 200).map((p) => ({
    nome: texto(p && p.nome, 80),
    sabor: texto(p && p.sabor, 80),
    qtd: numero(p && p.qtd, 10000),
    preco: numero(p && p.preco, 10000),
    sinal: numero(p && p.sinal, 100000),
    entrega: texto(p && p.entrega, 120),
    obs: texto(p && p.obs, 200),
    status: ["Aguardando", "Produzindo", "Congelando", "Pronto", "Entregue"].includes(p && p.status) ? p.status : "Aguardando",
    dataISO: /^\d{4}-\d{2}-\d{2}$/.test((p && p.dataISO) || "") ? p.dataISO : ""
  })).filter((p) => p.nome && p.qtd > 0) : [];
  const checks = {};
  if (e.checks && typeof e.checks === "object") {
    for (const [k, v] of Object.entries(e.checks).slice(0, 2000)) {
      if (/^\d{1,2}-\d{1,2}$/.test(k)) checks[k] = v === true;
    }
  }
  const ofertaBruta = e.oferta && typeof e.oferta === "object" ? e.oferta : {};
  const oferta = {
    preco: texto(ofertaBruta.preco, 20), minimo: texto(ofertaBruta.minimo, 10),
    prazo: texto(ofertaBruta.prazo, 60), sinal: texto(ofertaBruta.sinal, 40)
  };
  return {
    escolhidos, feitos, pedidos, checks, oferta,
    vitoria48: e.vitoria48 ? texto(String(e.vitoria48), 40) : null,
    produziu: Math.floor(numero(e.produziu, 100000)),
    vendeu: Math.floor(numero(e.vendeu, 100000)),
    inicio: /^\d{4}-\d{2}-\d{2}$/.test(e.inicio || "") ? e.inicio : null
  };
}

function validarFavoritos(bruto) {
  return Array.isArray(bruto)
    ? [...new Set(bruto.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 40))]
    : [];
}

module.exports = { EVENTOS_USO, validarEstado, validarFavoritos };
