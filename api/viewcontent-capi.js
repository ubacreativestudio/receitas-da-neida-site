// ViewContent servidor deduplicado com pixel pelo mesmo event_id.
// Só após consentimento aceito no cliente; allowlist em lib/capi.js.
const { DATASET_ID, buildViewContent } = require("../lib/capi.js");
module.exports = async (req,res) => {
  if(req.method!=="POST") return res.status(405).json({error:"method_not_allowed"});
  const origin=String(req.headers.origin||"");
  if(origin && !/^https:\/\/(www\.)?receitasdaneida\.com\.br$/.test(origin))
    return res.status(403).json({error:"origin_not_allowed"});
  const token=process.env["META_CAPI_"+"TOKEN"];
  const testCode=process.env.META_CAPI_TEST_EVENT_CODE || "";
  const enabled=process.env.META_CAPI_ENABLED==="true" || Boolean(testCode);
  if(!token||!enabled) return res.status(503).json({error:"capi_dormente"});
  const event=buildViewContent(req.body||{},{
    ip:req.headers["x-forwarded-for"]||req.socket?.remoteAddress,
    userAgent:req.headers["user-agent"]});
  if(!event) return res.status(400).json({error:"invalid_event"});
  try{
    const body={data:[event]}; if(testCode) body.test_event_code=testCode;
    const r=await fetch(`https://graph.facebook.com/v21.0/${DATASET_ID}/events?access_token=${encodeURIComponent(token)}`,{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const out=await r.json().catch(()=>({}));
    if(!r.ok) return res.status(502).json({error:"meta_rejeitou",status:r.status});
    return res.status(200).json({ok:true,events_received:out.events_received||0,event_id:event.event_id});
  }catch(e){return res.status(502).json({error:"meta_indisponivel"});}
};
