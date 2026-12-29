const assert=require("assert");const {buildPurchase}=require("./capi.js");
const e=buildPurchase({payment:{id:"pay1",status:"paid",amount:2700,dt_update:"2026-12-28T22:00:00Z"},customer:{id:"c1",name:"Ana Silva",email:"ANA@EX.COM",mobile_phone:"(92) 99999-0000"},checkout:{id:"chk1"},products:[{id:"prod1"}],tracking:{fbc:"fb.1.x",fbp:"fb.1.y",ip:"1.2.3.4",useragent:"UA",utm_source:"facebook"}});
assert.equal(e.custom_data.currency,"BRL");assert.equal(e.custom_data.value,27);
assert.deepEqual(e.custom_data.content_ids,["prod1"]);assert.equal(e.user_data.fbc,"fb.1.x");
assert.ok(e.user_data.em[0].length===64);assert.ok(e.user_data.external_id[0].length===64);
assert.equal(buildPurchase({payment:{id:"x",status:"unpaid",amount:2700}}),null);
console.log("capi.test ok");
