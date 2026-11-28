import type { VercelRequest,VercelResponse } from "@vercel/node";
import { randomUUID } from "node:crypto";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";
import { MAX_GENERATION_PROMPT_LENGTH,parseGenerationRequest } from "../../server/generation/request";
import { AGNES_MODEL,submitAgnesVideo } from "../../server/generation/agnes";
import { KIE_VIDEO_MODEL,kieVideoReadiness,submitKieVideo } from "../../server/generation/kie";
import { GOOGLE_VIDEO_MODEL,googleVideoReadiness,submitGoogleVideo } from "../../server/generation/google";
import { videoGenerationApproved } from "../../server/generation/approval";
import { reserveGeneration,settleGeneration } from "../../server/billing/service";
import { generationReservationForProvider } from "../../server/billing/rate-card";

export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="GET"&&req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  if(req.method==="GET"){
   const rows=await getPool().query("SELECT id,prompt,duration_seconds,aspect_ratio,status,failure_code,output_asset_id,provider,model,provider_task_id,reserved_credits,actual_credits,created_at,completed_at FROM generation_jobs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",[user.id]);
   return res.status(200).json({jobs:rows.rows});
  }
  const parsed=parseGenerationRequest(req.body);
  if(!parsed.ok)return res.status(400).json({error:parsed.error,...(parsed.error==="invalid_prompt"?{maxLength:MAX_GENERATION_PROMPT_LENGTH}:{})});

  const idempotencyKey=typeof req.body?.idempotencyKey==="string"?req.body.idempotencyKey.trim():"";
  if(!idempotencyKey||idempotencyKey.length>128)return res.status(400).json({error:"invalid_idempotency_key"});

  const provider=process.env.VIDEO_PROVIDER||"agnes";
  const useAgnes=provider==="agnes"&&Boolean(process.env.AGNES_API_KEY);
  const kieReadiness=kieVideoReadiness();
  const useKie=provider==="kie"&&kieReadiness.enabled;
  const googleReadiness=googleVideoReadiness();
  const useGoogle=provider==="google"&&googleReadiness.enabled;
  if(provider==="kie"&&(!useKie||(!kieReadiness.freeTrialOnly&&!videoGenerationApproved())))return res.status(503).json({error:"VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL",message:"خدمة الفيديو غير مفعّلة بعد. لم يتم إرسال طلب أو حجز نقاط."});
  if(provider==="google"&&(!useGoogle||!videoGenerationApproved()))return res.status(503).json({error:"VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL",message:"توليد الفيديو السحابي غير مفعّل بعد. لم يتم إرسال طلب أو حجز نقاط."});
  if(provider==="kie"&&kieReadiness.freeTrialOnly&&parsed.value.duration!==5)return res.status(422).json({error:"free_trial_duration_limited",message:"التجربة المجانية تسمح بمقاطع مدتها 5 ثوانٍ فقط."});
  if(provider==="kie"&&kieReadiness.freeTrialOnly){
   const trialCount=await getPool().query("SELECT count(*)::int AS count FROM generation_jobs WHERE provider='kie' AND status IN ('queued','running','succeeded')");
   if(Number(trialCount.rows[0]?.count||0)>=4)return res.status(429).json({error:"free_trial_quota_exhausted",message:"انتهى رصيد التجربة المجانية المتاح حالياً."});
  }
  if(provider==="google"&&(![4,6,8].includes(parsed.value.duration)||!["16:9","9:16"].includes(parsed.value.aspectRatio)))return res.status(422).json({error:"unsupported_generation_options",message:"محرك الفيديو يدعم 4 أو 6 أو 8 ثوانٍ ونسبة 16:9 أو 9:16."});
  if(!useAgnes&&!useGoogle&&!useKie)return res.status(503).json({error:"generation_provider_not_configured",message:"محرك الفيديو غير مهيأ على الخادم."});
  let reservedCredits:bigint;
  try{reservedCredits=generationReservationForProvider(provider,parsed.value.duration);}
  catch{return res.status(503).json({error:"PAID_GENERATION_DISABLED",message:"التوليد المدفوع غير معتمد. لم يتم إرسال طلب أو حجز نقاط."});}
  if(!videoGenerationApproved()&&!(provider==="kie"&&kieReadiness.freeTrialOnly))return res.status(503).json({error:"VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL",message:"التوليد متوقف حتى اعتماد إعدادات التشغيل؛ لم يتم إرسال طلب أو حجز نقاط."});
  if(provider==="agnes"&&parsed.value.duration>12)return res.status(422).json({error:"duration_not_supported",message:"محرك Agnes يدعم حتى 12 ثانية للمقطع الواحد."});

  let firstFrameDataUrl:string|undefined;
  if(parsed.value.imageAssetId){
   const image=await getPool().query("SELECT mime_type,content_bytes FROM assets WHERE id=$1 AND user_id=$2 AND visibility='private' AND upload_status='ready'",[parsed.value.imageAssetId,user.id]);
   const asset=image.rows[0];
   if(!asset||!asset.content_bytes||!["image/jpeg","image/png","image/webp"].includes(String(asset.mime_type)))return res.status(400).json({error:"reference_image_not_found"});
   if(asset.content_bytes.length>8*1024*1024)return res.status(413).json({error:"reference_image_too_large"});
   firstFrameDataUrl="data:"+String(asset.mime_type)+";base64,"+Buffer.from(asset.content_bytes).toString("base64");
  }

  const reservation=await reserveGeneration({
   userId:user.id,prompt:parsed.value.prompt,durationSeconds:parsed.value.duration,
   aspectRatio:parsed.value.aspectRatio,reservedCredits,idempotencyKey,
  });
  const job=reservation.job;
  if(reservation.replayed){
   if(job.status==="queued")return res.status(409).json({error:"generation_submission_pending",job:{id:job.id,status:job.status}});
   const status=job.status==="running"?202:job.status==="succeeded"?200:409;
   return res.status(status).json({job:{id:job.id,status:job.status},creditsCharged:0,replayed:true});
  }

  const id=String(job.id);
  let acceptedProviderTaskId:string|undefined;
  try{
   await getPool().query("UPDATE generation_jobs SET provider=$1,model=$2 WHERE id=$3 AND user_id=$4",[provider,useGoogle?GOOGLE_VIDEO_MODEL:useKie?KIE_VIDEO_MODEL:AGNES_MODEL,id,user.id]);
   const rate=await getPool().query("SELECT count(*)::int AS count FROM generation_jobs WHERE user_id=$1 AND created_at > now() - interval '1 minute'",[user.id]);
   if(Number(rate.rows[0]?.count||0)>10){
    await settleGeneration({jobId:id,userId:user.id,outcome:"failed",idempotencyKey:"rate-limit:"+id,failureCode:"provider_rate_limited"});
    return res.status(429).json({error:"provider_rate_limited",message:"تم الوصول إلى حد الطلبات المؤقت. انتظر دقيقة ثم حاول مجدداً.",creditsCharged:0});
   }
   const task=useGoogle?await submitGoogleVideo(parsed.value):useKie?await submitKieVideo(parsed.value):await submitAgnesVideo({...parsed.value,firstFrameDataUrl});
   acceptedProviderTaskId=task;
   const persisted=await getPool().query("UPDATE generation_jobs SET provider_task_id=$1,status='running' WHERE id=$2 AND user_id=$3 AND status='queued'",[task,id,user.id]);
   if(persisted.rowCount!==1)throw new Error("provider_task_persistence_conflict");
   return res.status(202).json({job:{id,status:"running"},creditsCharged:0,reservedCredits:reservedCredits.toString(),rateCardVersion:provider==="kie"?(kieReadiness.freeTrialOnly?"kie-seedance-mini-free-trial-v1":"kie-seedance-mini-v1"):"agnes-free-v1"});
  }catch(error){
   const code=error instanceof Error?error.message:"provider_submit_failed";
   // Once the provider has accepted a task, never refund it as a failed
   // submission merely because persisting the task ID failed. Retry persistence
   // once; if the database is still unavailable, leave the reservation intact
   // for reconciliation rather than risk a free running generation.
   if(code==="provider_submission_outcome_unknown"){
    return res.status(503).json({error:"provider_submission_outcome_unknown",job:{id,status:"queued"},creditsCharged:0,message:"انقطع الاتصال أثناء إرسال الطلب، وقد يكون مزود الفيديو قبله. تم إبقاء حجز النقاط كما هو لمنع الخصم المزدوج أو التوليد المجاني؛ يجب التحقق من حالة الطلب قبل إعادة المحاولة."});
   }
   if(acceptedProviderTaskId){
    try{
     const persisted=await getPool().query("UPDATE generation_jobs SET provider_task_id=$1,status='running' WHERE id=$2 AND user_id=$3 AND status='queued'",[acceptedProviderTaskId,id,user.id]);
     if(persisted.rowCount===1)return res.status(202).json({job:{id,status:"running"},creditsCharged:0,reservedCredits:reservedCredits.toString(),submissionRecovered:true});
    }catch{/* keep reservation for operator reconciliation */}
    return res.status(503).json({error:"provider_submission_persistence_pending",job:{id,status:"queued"},creditsCharged:0,message:"قَبِل مزود الفيديو الطلب، لكن تعذر تأكيد حفظ رقم المهمة. لم يتم رد النقاط تلقائياً لتجنب تشغيل مجاني؛ يلزم استرداد حالة المهمة قبل إعادة المحاولة."});
   }
   await settleGeneration({jobId:id,userId:user.id,outcome:"failed",idempotencyKey:"submission-failed:"+id,failureCode:code});
   const status=code==="provider_auth_failed"||code==="provider_billing_blocked"||code==="VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL"?503:code==="duration_not_supported"||code==="aspect_ratio_not_supported"?422:code==="provider_rate_limited"?429:502;
   return res.status(status).json({error:code,creditsCharged:0});
  }
 }catch(error){
  const code=error instanceof Error?error.message:"internal_error";
  const status=code==="DATABASE_NOT_CONFIGURED"?503:code==="INSUFFICIENT_CREDITS"?402:code==="IDEMPOTENCY_CONFLICT"?409:500;
  return res.status(status).json({error:status===503?"database_not_configured":code==="INSUFFICIENT_CREDITS"?"insufficient_credits":code==="IDEMPOTENCY_CONFLICT"?"idempotency_conflict":"internal_error"});
 }
}
