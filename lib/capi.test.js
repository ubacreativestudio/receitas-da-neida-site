const assert=require("assert");const {buildPurchase}=require("./capi.js");
const base={customer:{id:"c1",name:"Ana Silva",email:"ANA@EX.COM",mobile_phone:"(92) 99999-0000"},tracking:{fbc:"fb.1.x",fbp:"fb.1.y",ip:"1.2.3.4",useragent:"UA",utm_source:"facebook"}};
const e=buildPurchase({...base,payment:{id:"pay1",status:"paid",amount:2700,dt_update:"2026-12-28T22:00:00Z"},checkout:{id:"jA9ratF9oGK"},products:[{id:"prod1",name:"Dindin Gourmet que Vende"}]});
assert.equal(e.custom_data.currency,"BRL");assert.equal(e.custom_data.value,27);
assert.deepEqual(e.custom_data.content_ids,["dindin-completo"]);assert.equal(e.user_data.fbc,"fb.1.x");
assert.ok(e.user_data.em[0].length===64);assert.ok(e.user_data.external_id[0].length===64);
assert.equal(e.event_source_url,"https://www.receitasdaneida.com.br/dindinlucrativo/");
const upsell=buildPurchase({...base,payment:{id:"pay2",status:"paid",amount:4700},checkout:{id:"SQjnsUd6TXn"},products:[{id:"6b32dfeb6b84b5c381813f88"}]});
assert.equal(upsell.event_source_url,"https://www.receitasdaneida.com.br/upsell-sobremesas/");
const downsell=buildPurchase({...base,payment:{id:"pay3",status:"paid",amount:3700},checkout:{id:"6b32cafd5b076a4865dddcea"},products:[{id:"prod-x",name:"50 Receitas de Sobremesas que Vendem"}]});
assert.equal(downsell.event_source_url,"https://www.receitasdaneida.com.br/upsell-sobremesas/");
const fallback=buildPurchase({...base,payment:{id:"pay4",status:"paid",amount:1000},checkout:{id:"desconhecido"},products:[{id:"outro",name:"Produto futuro"}]});
assert.equal(fallback.event_source_url,"https://www.receitasdaneida.com.br/");
assert.equal(buildPurchase({payment:{id:"x",status:"unpaid",amount:2700}}),null);
console.log("capi.test ok");
const {buildViewContent}=require("./capi.js");
const vc=buildViewContent({consent:"accepted",path:"/dindinlucrativo/",event_id:"nd-teste123456",fbp:"fb.1.123.abc",utm_source:"facebook"},{ip:"1.2.3.4, 5.6.7.8",userAgent:"UA"},1700000000000);
assert.equal(vc.event_name,"ViewContent");assert.equal(vc.event_id,"nd-teste123456");
assert.equal(vc.custom_data.value,27);assert.equal(vc.custom_data.currency,"BRL");
assert.deepEqual(vc.custom_data.content_ids,["dindin-gourmet"]);
assert.equal(vc.user_data.client_ip_address,"1.2.3.4");assert.equal(vc.user_data.fbp,"fb.1.123.abc");
assert.equal(buildViewContent({consent:"rejected",path:"/dindinlucrativo/",event_id:"nd-teste123456"},{}),null);
assert.equal(buildViewContent({consent:"accepted",path:"/blog/",event_id:"nd-teste123456"},{}),null);
assert.equal(buildViewContent({consent:"accepted",path:"/upsell-sobremesas/",event_id:"x"},{}),null);
const vc2=buildViewContent({consent:"accepted",path:"/upsell-sobremesas/",event_id:"nd-teste789012"},{});
assert.equal(vc2.custom_data.value,47);
console.log("viewcontent.test ok");
// --- nd_offer canonico por etapa + bumps (29/12/2026) ---
function buy(id,amount,checkout,products,tracking){return buildPurchase({...base,tracking:{...base.tracking,...(tracking||{})},payment:{id,status:"paid",amount},checkout,products});}
let t=buy("a1",1990,{id:"Miob3H_dfYi"},[{id:"6b302701c6d384fb90577164",name:"Dindin Gourmet que Vende — Essencial"}]);
assert.equal(t.custom_data.nd_offer,"essencial_1990");assert.equal(t.custom_data.nd_has_bump,false);
t=buy("a2",2700,{id:"jA9ratF9oGK"},[{id:"x",name:"Dindin Completo"}]);
assert.equal(t.custom_data.nd_offer,"completo_2700");assert.deepEqual(t.custom_data.content_ids,["dindin-completo"]);
assert.equal(t.event_id,"wiapy-purchase-a2");
t=buy("a3",2190,{link:"https://pay.wiapy.com/svitv4adkz_"},[],{nd_trigger:"exit_intent"});
assert.equal(t.custom_data.nd_offer,"completo_especial_2190");assert.equal(t.custom_data.nd_trigger,"exit_intent");
t=buy("a4",4700,{id:"SQjnsUd6TXn"},[{id:"6b32b54fc6d384fb901318f9",name:"50 Sobremesas Lucrativas"}]);
assert.equal(t.custom_data.nd_offer,"sobremesas_4700");assert.equal(t.custom_data.nd_trigger,"upsell_pos_compra");
t=buy("a5",3700,{id:"6b32cafd5b076a4865dddcea"},[{id:"y",name:"50 Sobremesas"}]);
assert.equal(t.custom_data.nd_offer,"sobremesas_3700");assert.equal(t.custom_data.nd_trigger,"upsell_exit");
// completo + bump pudins: valor agregado nao quebra a etapa
t=buy("a6",3690,{id:"jA9ratF9oGK"},[{id:"6b30280f6ef9ea1dfe6c92ce",name:"Dindin Completo"},{id:"b1",name:"12 Receitas Lucrativas de Pudins",price:9.9}]);
assert.equal(t.custom_data.nd_offer,"completo_2700");assert.equal(t.custom_data.value,36.9);
assert.ok(t.custom_data.content_ids.includes("bump_pudins"));assert.equal(t.custom_data.nd_bump_count,1);
assert.equal(t.custom_data.contents.find(c=>c.id==="bump_pudins").item_price,9.9);
// essencial + calculadora/kit (config divergente auditada) tambem identificados
t=buy("a7",4570,{id:"Miob3H_dfYi"},[{id:"6b302701c6d384fb90577164",name:"Essencial"},{id:"b2",name:"Calculadora Digital",price:12.9},{id:"b3",name:"Kit Pronto para Divulgar",price:12.9}]);
assert.equal(t.custom_data.nd_offer,"essencial_1990");assert.equal(t.custom_data.nd_bump_count,2);
assert.ok(t.custom_data.nd_bumps.includes("bump_calculadora"));
// downsell 37 + bump combo 59 sem preco no payload: residual vira item_price
t=buy("a8",5190,{id:"6b32cafd5b076a4865dddcea"},[{id:"y",name:"50 Sobremesas"},{id:"b4",name:"Combo 59 Receitas"}]);
assert.equal(t.custom_data.nd_offer,"sobremesas_3700");assert.ok(t.custom_data.content_ids.includes("bump_combo_59_receitas"));
assert.equal(t.custom_data.contents.find(c=>c.id==="bump_combo_59_receitas").item_price,14.9);
// tracking nd_offer tem prioridade e normaliza
t=buy("a9",2700,{id:"desconhecido"},[],{nd_offer:"completo",nd_trigger:"pacote"});
assert.equal(t.custom_data.nd_offer,"completo_2700");
console.log("nd_offer/bumps.test ok");
