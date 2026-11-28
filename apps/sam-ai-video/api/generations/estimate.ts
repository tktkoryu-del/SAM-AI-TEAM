import type { VercelRequest,VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { MAX_GENERATION_PROMPT_LENGTH,parseGenerationRequest } from "../../server/generation/request";
import { videoGenerationApproved } from "../../server/generation/approval";
import { generationReservationForProvider } from "../../server/billing/rate-card";
import { AGNES_MODEL } from "../../server/generation/agnes";

export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  const parsed=parseGenerationRequest(req.body);
  if(!parsed.ok)return res.status(400).json({error:parsed.error,...(parsed.error==="invalid_prompt"?{maxLength:MAX_GENERATION_PROMPT_LENGTH}:{})});
  const provider=process.env.VIDEO_PROVIDER||"agnes";
  let estimatedCredits:bigint;
  try{estimatedCredits=generationReservationForProvider(provider);}
  catch{return res.status(503).json({error:"PAID_GENERATION_DISABLED",message:"المحركات المدفوعة متوقفة في هذه النسخة."});}
  if(provider!=="agnes"||!process.env.AGNES_API_KEY)return res.status(503).json({error:"generation_provider_not_configured",message:"محرك المعاينة المجاني غير مهيأ بعد."});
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
