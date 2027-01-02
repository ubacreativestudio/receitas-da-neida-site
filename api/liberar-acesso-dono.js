// Temporario: liberar acesso dono/teste. Remover apos uso.
const crypto=require("crypto");
const {serviceAccountToken,firestoreGet,generateCreatePasswordLink,firestoreDocUrl,PROJECT_ID}=require("../lib/firebase-admin.js");
const {sendResetEmail,emailConfigured,APP_URL}=require("../lib/welcome-email.js");
const EMAIL="receitasdaneida@gmail.com";
const HASH="fe29d92df50818529e0acf97920a367992f18db8abb86ff59002b8d94e7827d9";
async function patch(token,fields){
 const mask=Object.keys(fields).map(k=>"updateMask.fieldPaths="+encodeURIComponent(k)).join("&");
 const res=await fetch(firestoreDocUrl("entitlements",EMAIL)+"?"+mask,{method:"PATCH",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({fields})});
 if(!res.ok) throw new Error("firestore_patch_"+res.status);
}
async function ensureUser(token){
 const res=await fetch("https://identitytoolkit.googleapis.com/v1/projects/"+PROJECT_ID+"/accounts",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({email:EMAIL,emailVerified:true,disabled:false})});
 if(res.ok) return "criado";
 const body=await res.text();
 if(body.indexOf("EMAIL_EXISTS")>=0) return "existia";
 throw new Error("auth_create_"+res.status);
}
module.exports=async(req,res)=>{
 if(req.method!=="POST") return res.status(405).json({error:"method_not_allowed"});
 const given=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 const gh=crypto.createHash("sha256").update(given).digest("hex");
 if(!crypto.timingSafeEqual(Buffer.from(gh),Buffer.from(HASH))) return res.status(401).json({error:"unauthorized"});
 if(!process.env.FIREBASE_SERVICE_ACCOUNT_JSON||!emailConfigured(process.env)) return res.status(503).json({error:"nao_configurado"});
 try{
  const token=await serviceAccountToken(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  const now=new Date().toISOString();
  await patch(token,{
   active:{booleanValue:true},
   product:{stringValue:"dindin-completo"},
   accessType:{stringValue:"dono_teste"},
   lifetime:{booleanValue:true},
   status:{stringValue:"owner_granted"},
   checkoutId:{stringValue:""},
   paymentId:{stringValue:""},
   grantedAt:{timestampValue:now},
   updatedAt:{timestampValue:now}
  });
  const user=await ensureUser(token);
  const link=await generateCreatePasswordLink(token,EMAIL,APP_URL);
  const sent=await sendResetEmail(process.env,EMAIL,link);
  const doc=await firestoreGet(token,"entitlements",EMAIL);
  const f=(doc&&doc.fields)||{};
  await patch(token,{welcomeEmailChannel:{stringValue:sent.channel||"email_neida"},welcomeEmailSentAt:{timestampValue:new Date().toISOString()}});
  return res.status(200).json({ok:true,email:EMAIL,active:f.active&&f.active.booleanValue===true,product:f.product&&f.product.stringValue,accessType:f.accessType&&f.accessType.stringValue,lifetime:f.lifetime&&f.lifetime.booleanValue===true,user,emailChannel:sent.channel});
 }catch(e){console.error("liberar_dono_falhou",e.message);return res.status(500).json({error:"processamento_falhou",detail:e.message});}
};
