// Ponte CAPI Neida: Wiapy webhook -> Meta Conversions API.
// Dormente por padrão. Só envia com META_CAPI_ENABLED=true (ou test code).
const crypto = require("crypto");
const DATASET_ID = "1205310051935642";
const sha256 = (v) => crypto.createHash("sha256").update(String(v).trim().toLowerCase()).digest("hex");
const digits = (v) => String(v || "").replace(/\D/g, "");
const SITE_URL = "https://www.receitasdaneida.com.br/";
const DINDIN_URL = SITE_URL + "dindinlucrativo/";
const SOBREMESAS_URL = SITE_URL + "upsell-sobremesas/";
const SOBREMESAS_IDS = new Set([
  "SQjnsUd6TXn", "6b32cafd5b076a4865dddcea", "c6hNIyKdV5",
  "6b32dfeb6b84b5c381813f88", "50-sobremesas-que-vendem",
  "sobremesas_4700", "sobremesas_3700"
]);
const DINDIN_IDS = new Set([
  "Miob3H_dfYi", "jA9ratF9oGK", "svitv4adkz_",
  "essencial_1990", "completo_2700", "completo_especial_2190"
]);
const norm = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function eventSourceUrl(payload, products, contentIds) {
  const p = payload || {}, checkout = p.checkout || {}, tr = p.tracking || {};
  const signals = [
    checkout.id, checkout.link, checkout.url, checkout.slug, checkout.name, checkout.title,
    tr.nd_offer, tr.utm_content, tr.utm_campaign,
    ...(contentIds || []),
    ...((products || []).flatMap(x => x ? [x.id, x.name, x.title, x.slug] : []))
  ].filter(Boolean).map(String);
  if (signals.some(v => SOBREMESAS_IDS.has(v) || norm(v).includes("sobremesa"))) return SOBREMESAS_URL;
  if (signals.some(v => DINDIN_IDS.has(v) || norm(v).includes("dindin"))) return DINDIN_URL;
  return SITE_URL;
}
const OFFERS = {
  essencial_1990:{value:19.9,content_id:"dindin-essencial",category:"oferta-principal",trigger:"pacote",url:DINDIN_URL},
  completo_2700:{value:27,content_id:"dindin-completo",category:"oferta-principal",trigger:"pacote",url:DINDIN_URL},
  completo_especial_2190:{value:21.9,content_id:"dindin-completo-especial",category:"oferta-especial",trigger:"oferta_especial",url:DINDIN_URL},
  sobremesas_4700:{value:47,content_id:"50-sobremesas-que-vendem",category:"upsell",trigger:"upsell_pos_compra",url:SOBREMESAS_URL},
  sobremesas_3700:{value:37,content_id:"50-sobremesas-que-vendem",category:"downsell-upsell",trigger:"upsell_exit",url:SOBREMESAS_URL}
};
const CHECKOUT_OFFER = {
  "Miob3H_dfYi":"essencial_1990","6b302701c6d384fb90577164":"essencial_1990",
  "jA9ratF9oGK":"completo_2700","6b30280f6ef9ea1dfe6c92ce":"completo_2700",
  "svitv4adkz_":"completo_especial_2190","6b31c56dc6d384fb90cfa4dd":"completo_especial_2190",
  "SQjnsUd6TXn":"sobremesas_4700","6b32b54fc6d384fb901318f9":"sobremesas_4700",
  "6b32cafd5b076a4865dddcea":"sobremesas_3700","c6hNIyKdV5":"sobremesas_3700",
  "69b9b56a42ab2f2a3f689d34":"sobremesas_3700","69b99ac242ab2f2a3f641e93":"sobremesas_4700"
};
function canonOffer(v){
  const n=norm(v).replace(/[\s-]+/g,"_");
  if(OFFERS[n]) return n;
  if(n==="essencial") return "essencial_1990";
  if(n==="completo") return "completo_2700";
  if(n==="completo_especial"||n==="especial") return "completo_especial_2190";
  return null;
}
function slugOf(v){
  const s=String(v||"").trim();
  const m=s.match(/pay\.wiapy\.com\/(?:checkout\/)?([A-Za-z0-9_-]+)/);
  return m?m[1]:s;
}
function bumpId(product){
  const n=norm([product&&product.name,product&&product.title,product&&product.slug].filter(Boolean).join(" "));
  if(/pudin/.test(n)&&/bolo/.test(n)) return "bump_combo_pudins_bolos";
  if(/combo/.test(n)&&/59|sobremesa/.test(n)) return "bump_combo_59_receitas";
  if(/pudin/.test(n)) return "bump_pudins";
  if(/bolo/.test(n)) return "bump_bolos";
  if(/calculadora/.test(n)) return "bump_calculadora";
  if(/kit/.test(n)) return "bump_kit_divulgar";
  if(/combo/.test(n)) return "bump_combo";
  return null;
}
function priceOf(product){
  if(!product) return null;
  for(const k of ["price","amount","value","unit_price"]){
    const v=Number(product[k]);
    if(Number.isFinite(v)&&v>0) return v>=1000?Math.round(v)/100:v;
  }
  return null;
}
function identifyOffer(p,products,amountReais){
  const tr=p.tracking||{}, checkout=p.checkout||{};
  let offer=canonOffer(tr.nd_offer);
  if(!offer){
    for(const v of [checkout.id,checkout.link,checkout.url,checkout.slug]){
      offer=CHECKOUT_OFFER[slugOf(v)]||canonOffer(v);
      if(offer) break;
    }
  }
  if(!offer){
    for(const x of products){
      if(x&&CHECKOUT_OFFER[String(x.id)]){offer=CHECKOUT_OFFER[String(x.id)];break;}
    }
  }
  if(!offer){
    for(const x of products){
      const n=norm(x&&(x.name||x.title));
      if(/sobremesa/.test(n)) offer=amountReais>=47?"sobremesas_4700":"sobremesas_3700";
      else if(/especial/.test(n)) offer="completo_especial_2190";
      else if(/essencial/.test(n)) offer="essencial_1990";
      else if(/completo|dindin/.test(n)) offer="completo_2700";
      if(offer) break;
    }
  }
  if(!offer){
    for(const [k,spec] of Object.entries(OFFERS)){
      if(Math.abs(amountReais-spec.value)<0.005){offer=k;break;}
    }
  }
  return offer;
}
function buildPurchase(payload, now = Date.now()) {
  const p = payload || {}, pay = p.payment || {}, cust = p.customer || {}, tr = p.tracking || {};
  if (pay.status !== "paid" || !pay.id) return null;
  const amount = Number(pay.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const value = Math.round(amount) / 100;
  const products = Array.isArray(p.products) ? p.products.filter(Boolean) : [];
  const offer = identifyOffer(p, products, value);
  const spec = offer ? OFFERS[offer] : null;
  const bumps = [];
  for (const x of products) {
    const rawId = x.id ? String(x.id) : "";
    const n = norm([x.name,x.title,x.slug].filter(Boolean).join(" "));
    const mainName = offer && ((offer.startsWith("sobremesas") && /sobremesa/.test(n) && !/combo|pudin|bolo/.test(n)) ||
      (!offer.startsWith("sobremesas") && /dindin|essencial|completo/.test(n) && !/pudin|bolo|calculadora|kit|combo/.test(n)));
    const isMain = (rawId && CHECKOUT_OFFER[rawId] === offer) || mainName;
    const bid = bumpId(x);
    if (bid && !isMain && !bumps.some(b => b.id === bid)) {
      bumps.push({ id: bid, quantity: 1, ...(priceOf(x) ? { item_price: priceOf(x) } : {}) });
    } else if (!isMain && products.length > 1 && rawId && !CHECKOUT_OFFER[rawId]) {
      bumps.push({ id: "bump_" + rawId, quantity: 1, ...(priceOf(x) ? { item_price: priceOf(x) } : {}) });
    }
  }
  if (spec && bumps.length === 1 && !bumps[0].item_price && value > spec.value) {
    bumps[0].item_price = Math.round((value - spec.value) * 100) / 100;
  }
  const contents = [];
  if (spec) contents.push({ id: spec.content_id, quantity: 1, item_price: spec.value });
  contents.push(...bumps);
  if (!contents.length) {
    const raw = products.map(x => x.id).filter(Boolean).map(String);
    if (!raw.length && p.checkout && p.checkout.id) raw.push(String(p.checkout.id));
    raw.forEach(id => contents.push({ id, quantity: 1 }));
  }
  const contentIds = [...new Set(contents.map(c => c.id))];
  const user = {};
  if (cust.email) user.em = [sha256(cust.email)];
  const phone = digits(cust.mobile_phone);
  if (phone) user.ph = [sha256(phone.startsWith("55") ? phone : "55" + phone)];
  const names = String(cust.name || "").trim().split(/\s+/).filter(Boolean);
  if (names[0]) user.fn = [sha256(names[0])];
  if (names.length > 1) user.ln = [sha256(names.slice(1).join(" "))];
  if (cust.id) user.external_id = [sha256(cust.id)];
  if (tr.fbc) user.fbc = String(tr.fbc);
  if (tr.fbp) user.fbp = String(tr.fbp);
  if (tr.ip) user.client_ip_address = String(tr.ip);
  if (tr.useragent) user.client_user_agent = String(tr.useragent);
  const trigger = tr.nd_trigger ? String(tr.nd_trigger).slice(0,100) : (spec ? spec.trigger : null);
  return {
    event_name: "Purchase",
    event_time: Math.floor((Date.parse(pay.dt_update || pay.dt_create) || now) / 1000),
    event_id: "wiapy-purchase-" + String(pay.id),
    action_source: "website",
    event_source_url: spec ? spec.url : eventSourceUrl(p, products, contentIds),
    user_data: user,
    custom_data: {
      currency: "BRL",
      value,
      content_ids: contentIds,
      contents,
      content_type: "product",
      num_items: contents.length || 1,
      order_id: String(pay.id),
      ...(offer ? { nd_offer: offer, content_name: spec.content_id, content_category: spec.category } : {}),
      ...(trigger ? { nd_trigger: trigger } : {}),
      nd_has_bump: bumps.length > 0,
      nd_bump_count: bumps.length,
      ...(bumps.length ? { nd_bumps: bumps.map(b => b.id).join(",") } : {}),
      ...(tr.utm_source ? { utm_source: String(tr.utm_source) } : {}),
      ...(tr.utm_medium ? { utm_medium: String(tr.utm_medium) } : {}),
      ...(tr.utm_campaign ? { utm_campaign: String(tr.utm_campaign) } : {}),
      ...(tr.utm_content ? { utm_content: String(tr.utm_content) } : {}),
      ...(tr.utm_term ? { utm_term: String(tr.utm_term) } : {})
    }
  };
}
const VIEW_CONTENT = {
  "/dindinlucrativo/": {content_name:"dindin-gourmet",content_ids:["dindin-gourmet"],content_category:"oferta-principal",value:27},
  "/upsell-sobremesas/": {content_name:"50-sobremesas-que-vendem",content_ids:["50-sobremesas-que-vendem"],content_category:"upsell",value:47}
};
function buildViewContent(input, meta, now = Date.now()) {
  const i = input || {}, m = meta || {};
  if (i.consent !== "accepted") return null;
  const spec = VIEW_CONTENT[i.path];
  if (!spec) return null;
  const eventId = String(i.event_id || "");
  if (!/^nd-[a-z0-9-]{8,80}$/i.test(eventId)) return null;
  const user = {};
  if (/^fb\.\d+\.\d+\..+/.test(String(i.fbc||""))) user.fbc = String(i.fbc).slice(0,500);
  if (/^fb\.\d+\.\d+\..+/.test(String(i.fbp||""))) user.fbp = String(i.fbp).slice(0,500);
  if (m.ip) user.client_ip_address = String(m.ip).split(",")[0].trim();
  if (m.userAgent) user.client_user_agent = String(m.userAgent).slice(0,500);
  const custom = {...spec, content_type:"product", num_items:1, currency:"BRL"};
  for (const k of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term"]) {
    if (i[k]) custom[k] = String(i[k]).slice(0,200);
  }
  return {event_name:"ViewContent",event_time:Math.floor(now/1000),event_id:eventId,
    action_source:"website",event_source_url:"https://www.receitasdaneida.com.br"+i.path,
    user_data:user,custom_data:custom};
}
module.exports = { DATASET_ID, buildPurchase, buildViewContent, eventSourceUrl, sha256, OFFERS, identifyOffer, bumpId };
