// Endpoint dormente: sem META_CAPI_ENABLED=true não envia produção.
// Env Vercel: WIAPY_WEBHOOK_TOKEN, META_CAPI_TOKEN, META_CAPI_ENABLED,
// opcional META_CAPI_TEST_EVENT_CODE. Token nunca logado/retornado.
const crypto = require("crypto");
const { DATASET_ID, buildPurchase } = require("../lib/capi.js");
function eq(a,b){const x=Buffer.from(String(a||"")),y=Buffer.from(String(b||""));return x.length>0&&x.length===y.length&&crypto.timingSafeEqual(x,y);}
module.exports = async (req,res) => {
  if(req.method!=="POST") return res.status(405).json({error:"method_not_allowed"});
  const expected=process.env.WIAPY_WEBHOOK_TOKEN, token=process.env.META_CAPI_TOKEN;
  const testCode=process.env.META_CAPI_TEST_EVENT_CODE || "";
  const enabled=process.env.META_CAPI_ENABLED==="true" || Boolean(testCode);
  if(!expected||!token||!enabled) return res.status(503).json({error:"capi_dormente"});
  const auth=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  if(!eq(auth,expected)) return res.status(401).json({error:"unauthorized"});
  const event=buildPurchase(req.body||{});
  if(!event) return res.status(200).json({ignored:true});
  try{
    const body={data:[event]}; if(testCode) body.test_event_code=testCode;
    const r=await fetch(`https://graph.facebook.com/v21.0/${DATASET_ID}/events?access_token=${encodeURIComponent(token)}`,{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const out=await r.json().catch(()=>({}));
    if(!r.ok) return res.status(502).json({error:"meta_rejeitou",status:r.status});
    return res.status(200).json({ok:true,events_received:out.events_received||0,event_id:event.event_id,test:Boolean(testCode)});
  }catch(e){return res.status(502).json({error:"meta_indisponivel"});}
};
