import type { VercelRequest,VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { MAX_GENERATION_PROMPT_LENGTH,parseGenerationRequest } from "../../server/generation/request";
import { googleVideoReadiness,GOOGLE_VIDEO_MODEL } from "../../server/generation/google";
import { replicateVideoReadiness,REPLICATE_VIDEO_MODEL } from "../../server/generation/replicate";
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  const parsed=parseGenerationRequest(req.body);
  if(!parsed.ok)return res.status(400).json({error:parsed.error,...(parsed.error==="invalid_prompt"?{maxLength:MAX_GENERATION_PROMPT_LENGTH}:{})});
  if(process.env.VIDEO_PROVIDER==="replicate"){
   const ready=replicateVideoReadiness();
   if(!ready.configured)return res.status(503).json({error:"REPLICATE_NOT_CONFIGURED",message:"مفتاح Replicate غير موجود في إعدادات Render (REPLICATE_API_TOKEN).",creditsCharged:0});
   const estimatedCostMinor=parsed.value.duration*3;
   return res.status(200).json({provider:"replicate",model:REPLICATE_VIDEO_MODEL,enabled:ready.enabled,requiresFinalApproval:true,estimatedCostMinor,currency:"USD",creditsCharged:0,rateCardVersion:"replicate-minimax-h3-highspeed-2026-12",message:"التكلفة التقديرية 0.03 دولار لكل ثانية. لن يُرسل طلب قبل الموافقة الصريحة."});
  }
  if(process.env.VIDEO_PROVIDER==="google"){
   const ready=googleVideoReadiness();
   return res.status(200).json({provider:"google",model:GOOGLE_VIDEO_MODEL,enabled:ready.enabled,requiresFinalApproval:true,estimatedCostMinor:null,currency:"USD",creditsCharged:0,message:"Google video generation is billable. No generation will run before final approval."});
  }
  if(process.env.VIDEO_PROVIDER!=="agnes"||!process.env.AGNES_API_KEY)return res.status(503).json({error:"generation_provider_not_configured",message:"محرك الفيديو غير مهيأ بعد."});
  if(parsed.value.duration>12)return res.status(422).json({error:"duration_not_supported"});
  return res.status(200).json({provider:"agnes",model:process.env.AGNES_VIDEO_MODEL||"agnes-video-2.5-flash",estimatedCostMinor:0,currency:"USD",creditsCharged:0,rateCardVersion:"agnes-free"});
 }catch(error){const code=error instanceof Error?error.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
