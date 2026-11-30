import type { VercelRequest,VercelResponse } from "@vercel/node";
import { randomUUID } from "node:crypto";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";
import { MAX_GENERATION_PROMPT_LENGTH,parseGenerationRequest } from "../../server/generation/request";
import { AGNES_MODEL,submitAgnesVideo } from "../../server/generation/agnes";
import { FAL_VIDEO_MODEL,submitFalVideo } from "../../server/generation/fal";
import { GOOGLE_VIDEO_MODEL,googleVideoReadiness,submitGoogleVideo } from "../../server/generation/google";
import { KIE_VIDEO_MODEL, kieVideoReadiness, submitKieVideo } from "../../server/generation/kie";
import { heygenVideoReadiness, submitHeygenVideo } from "../../server/generation/heygen";
import { videoGenerationApproved } from "../../server/generation/approval";
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="GET"&&req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  if(req.method==="GET"){
   const rows=await getPool().query("SELECT id,prompt,duration_seconds,aspect_ratio,status,failure_code,output_asset_id,provider,model,provider_task_id,created_at,completed_at FROM generation_jobs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",[user.id]);
   return res.status(200).json({jobs:rows.rows});
  }
  const parsed=parseGenerationRequest(req.body);
  if(!parsed.ok)return res.status(400).json({error:parsed.error,...(parsed.error==="invalid_prompt"?{maxLength:MAX_GENERATION_PROMPT_LENGTH}:{})});
  const provider=process.env.VIDEO_PROVIDER||"agnes";
  const useFal=provider==="fal"&&Boolean(process.env.FAL_KEY);
  const useAgnes=provider==="agnes"&&Boolean(process.env.AGNES_API_KEY);
  const useGoogle=provider==="google";
  const useKie=provider==="kie";
  const useHeygen=provider==="heygen";
  const heygen=heygenVideoReadiness();
  if(useHeygen){
   if(!heygen.configured)return res.status(503).json({error:"HEYGEN_NOT_CONFIGURED",message:"مفتاح HeyGen API غير مهيأ على الخادم.",creditsCharged:0});
   if(!heygen.enabled)return res.status(503).json({error:"VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL",message:"توليد الفيديو متوقف حتى اعتماد تشغيل المحرك وتكلفته.",creditsCharged:0});
  }
  if(useKie){
   const readiness=kieVideoReadiness();
   if(!readiness.configured)return res.status(503).json({error:"KIE_NOT_CONFIGURED",message:"مفتاح KIE غير مهيأ على الخادم.",creditsCharged:0});
   if(!readiness.enabled)return res.status(503).json({error:"KIE_VIDEO_DISABLED",message:"تشغيل KIE متوقف حتى تفعيل المحرك بعد مراجعة التكلفة.",creditsCharged:0});
  }
  if(useGoogle){
   const readiness=googleVideoReadiness();
   if(!readiness.configured)return res.status(503).json({error:"GOOGLE_VIDEO_NOT_CONFIGURED",message:"يلزم إعداد مشروع Google Cloud وبيانات الاعتماد على الخادم قبل التفعيل.",creditsCharged:0});
   if(!readiness.enabled)return res.status(503).json({error:"GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL",message:"توليد الفيديو عبر Google متوقف حتى موافقة صاحب المشروع على التكلفة.",creditsCharged:0});
  }
  if(!useFal&&!useAgnes&&!useGoogle&&!useKie&&!useHeygen)return res.status(503).json({error:"generation_provider_not_configured",message:"محرك الفيديو غير مهيأ على الخادم."});
  if((useFal||useAgnes)&&!videoGenerationApproved())return res.status(503).json({error:"VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL",message:"تشغيل التوليد الخارجي متوقف حتى اعتماد التكلفة والموافقة الصريحة.",creditsCharged:0});
  if(parsed.value.duration>12&&useAgnes)return res.status(422).json({error:"duration_not_supported",message:"محرك Agnes يدعم حتى 12 ثانية للمقطع الواحد."});
  const rate=await getPool().query("SELECT count(*)::int AS count FROM generation_jobs WHERE user_id=$1 AND status IN ('queued','running') AND created_at > now() - interval '1 minute'",[user.id]);
  if(Number(rate.rows[0]?.count||0)>=10)return res.status(429).json({error:"provider_rate_limited",message:"تم الوصول إلى حد الطلبات المؤقت. انتظر دقيقة ثم حاول مجدداً."});
  let firstFrameDataUrl:string|undefined;
  if(parsed.value.imageAssetId){
   const image=await getPool().query("SELECT mime_type,content_bytes FROM assets WHERE id=$1 AND user_id=$2 AND visibility='private' AND upload_status='ready'",[parsed.value.imageAssetId,user.id]);
   const asset=image.rows[0];
   if(!asset||!asset.content_bytes||!["image/jpeg","image/png","image/webp"].includes(String(asset.mime_type)))return res.status(400).json({error:"reference_image_not_found"});
   if(asset.content_bytes.length>8*1024*1024)return res.status(413).json({error:"reference_image_too_large"});
   firstFrameDataUrl="data:"+String(asset.mime_type)+";base64,"+Buffer.from(asset.content_bytes).toString("base64");
  }
  if(useFal&&firstFrameDataUrl)return res.status(422).json({error:"fal_reference_image_not_enabled",message:"مسار صورة إلى فيديو يحتاج رفعاً آمناً إلى مخزن مزوّد الفيديو؛ استخدم نصاً إلى فيديو حالياً."});
  if(useGoogle&&firstFrameDataUrl)return res.status(422).json({error:"google_reference_image_not_enabled",message:"مسار الصورة المرجعية إلى Google يحتاج تهيئة منفصلة؛ استخدم نصاً إلى فيديو حالياً."});
  if(useKie&&firstFrameDataUrl)return res.status(422).json({error:"kie_reference_image_not_enabled",message:"مسار KIE الحالي يدعم نصاً إلى فيديو؛ دعم الصورة المرجعية يحتاج مسار رفع مستقل."});
  if(useHeygen&&firstFrameDataUrl)return res.status(422).json({error:"heygen_reference_image_not_enabled",message:"تم تجهيز مسار النص إلى فيديو. ربط الصور المرجعية يحتاج رفعاً آمناً إلى HeyGen أولاً."});
  const id=randomUUID(),selectedProvider=useHeygen?"heygen":useFal?"fal":useGoogle?"google":useKie?"kie":"agnes",model=useHeygen?"heygen-video-1":useFal?FAL_VIDEO_MODEL:useGoogle?GOOGLE_VIDEO_MODEL:useKie?KIE_VIDEO_MODEL:AGNES_MODEL;
  await getPool().query("INSERT INTO generation_jobs(id,user_id,provider,model,prompt,duration_seconds,aspect_ratio,status) VALUES($1,$2,$3,$4,$5,$6,$7,'queued')",[id,user.id,selectedProvider,model,parsed.value.prompt,parsed.value.duration,parsed.value.aspectRatio]);
  try{
   let providerTask:string;
   if(useFal){const task=await submitFalVideo(parsed.value);providerTask=JSON.stringify(task);}
   else if(useGoogle)providerTask=await submitGoogleVideo(parsed.value);
   else if(useKie)providerTask=await submitKieVideo(parsed.value);
   else if(useHeygen)providerTask=await submitHeygenVideo(parsed.value,id);
   else providerTask=await submitAgnesVideo({...parsed.value,firstFrameDataUrl});
   await getPool().query("UPDATE generation_jobs SET provider_task_id=$1,status='running' WHERE id=$2 AND user_id=$3",[providerTask,id,user.id]);
   return res.status(202).json({job:{id,status:"running"},creditsCharged:0});
  }catch(error){
   const code=error instanceof Error?error.message:"provider_submit_failed";
   console.error("[GENERATION] provider submit failed",{jobId:id,provider:selectedProvider,code});
   await getPool().query("UPDATE generation_jobs SET status='failed',failure_code=$1,completed_at=now() WHERE id=$2 AND user_id=$3",[code,id,user.id]);
   const status=code==="provider_auth_failed"||code==="provider_billing_blocked"||code==="GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL"||code==="GOOGLE_AUTH_OR_PERMISSION_FAILED"?503:code==="duration_not_supported"||code==="aspect_ratio_not_supported"?422:["provider_rate_limited","KIE_RATE_LIMITED"].includes(code)?429:code==="KIE_INSUFFICIENT_CREDITS"?402:502;
   return res.status(status).json({error:code,creditsCharged:0});
  }
 }catch(error){const code=error instanceof Error?error.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
