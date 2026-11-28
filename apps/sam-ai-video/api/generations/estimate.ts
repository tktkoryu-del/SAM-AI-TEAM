import type { VercelRequest,VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { MAX_GENERATION_PROMPT_LENGTH,parseGenerationRequest } from "../../server/generation/request";
import { videoGenerationApproved } from "../../server/generation/approval";
import { generationReservationForProvider } from "../../server/billing/rate-card";
import { AGNES_MODEL } from "../../server/generation/agnes";
import { KIE_VIDEO_MODEL,kieVideoReadiness } from "../../server/generation/kie";
import { GOOGLE_VIDEO_MODEL,googleVideoReadiness } from "../../server/generation/google";

export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  const parsed=parseGenerationRequest(req.body);
  if(!parsed.ok)return res.status(400).json({error:parsed.error,...(parsed.error==="invalid_prompt"?{maxLength:MAX_GENERATION_PROMPT_LENGTH}:{})});
  const provider=process.env.VIDEO_PROVIDER||"agnes";

  if(provider==="kie"){
   const readiness=kieVideoReadiness();
   if(!readiness.configured||!readiness.enabled||!readiness.freeTrialOnly){
    return res.status(503).json({error:"generation_provider_not_configured",message:"تجربة Seedance المجانية غير مهيأة. لم يتم إرسال طلب أو حجز نقاط."});
   }
   if(parsed.value.duration!==5)return res.status(422).json({error:"free_trial_duration_limited",message:"التجربة المجانية تسمح بمقطع مدته 5 ثوانٍ فقط."});
   if(!["16:9","9:16","1:1"].includes(parsed.value.aspectRatio))return res.status(422).json({error:"aspect_ratio_not_supported"});
   return res.status(200).json({
    provider:"kie",model:KIE_VIDEO_MODEL,enabled:true,requiresFinalApproval:false,
    freeTrialOnly:true,estimatedCostMinor:0,currency:"USD",
    estimatedCredits:"0",creditsCharged:0,rateCardVersion:"kie-seedance-mini-free-trial-v1",
    message:"تجربة Seedance المجانية: لا يتم حجز أو خصم نقاط SAM، ولا يتم تفعيل أي فوترة مدفوعة."
   });
  }

  if(provider==="google"){
   const readiness=googleVideoReadiness();
   if(!readiness.configured||!readiness.enabled||!videoGenerationApproved()||
      Number(process.env.GOOGLE_VIDEO_CREDITS_PER_SECOND)<=0){
    return res.status(503).json({error:"PAID_GENERATION_DISABLED",message:"محرك Google Veo المدفوع متوقف حتى موافقة منفصلة على الفوترة. لم يتم إرسال طلب أو حجز نقاط."});
   }
   if(![4,6,8].includes(parsed.value.duration)||!["16:9","9:16"].includes(parsed.value.aspectRatio))return res.status(422).json({error:"unsupported_generation_options"});
   const estimatedCredits=generationReservationForProvider(provider,parsed.value.duration);
   return res.status(200).json({
    provider:"google",model:GOOGLE_VIDEO_MODEL,enabled:true,requiresFinalApproval:false,
    estimatedCostMinor:null,currency:"USD",estimatedCredits:estimatedCredits.toString(),
    creditsCharged:0,rateCardVersion:"google-veo-v1",
    message:"تم حساب نقاط SAM وفق السعر المعتمد. قد تُحتسب رسوم مزود Google Cloud حسب حسابك."
   });
  }

  if(provider!=="agnes"||!process.env.AGNES_API_KEY)return res.status(503).json({error:"generation_provider_not_configured",message:"محرك الفيديو المجاني غير مهيأ بعد."});
  let estimatedCredits:bigint;
  try{estimatedCredits=generationReservationForProvider(provider,parsed.value.duration);}
  catch{return res.status(503).json({error:"PAID_GENERATION_DISABLED",message:"المحركات المدفوعة متوقفة في هذه النسخة."});}
  if(parsed.value.duration>12)return res.status(422).json({error:"duration_not_supported"});
  return res.status(200).json({
   provider:"agnes",model:AGNES_MODEL,enabled:videoGenerationApproved(),
   requiresFinalApproval:true,estimatedCostMinor:0,currency:"USD",
   estimatedCredits:estimatedCredits.toString(),creditsCharged:0,
   rateCardVersion:"agnes-free-v1",
   message:"المعاينة المجانية لا تخصم نقاط SAM. تظل المحركات المدفوعة والدفع متوقفين."
  });
 }catch(error){const code=error instanceof Error?error.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
