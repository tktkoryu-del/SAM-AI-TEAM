import type { VercelRequest,VercelResponse } from "@vercel/node";
import { createHash,randomUUID } from "node:crypto";
import { requireUser } from "../../server/auth/require-user";
import { getPool,withTransaction } from "../../server/db";
import { MAX_GENERATION_PROMPT_LENGTH,parseGenerationRequest } from "../../server/generation/request";
import { AGNES_MODEL,downloadAgnesVideo,pollAgnesVideo,submitAgnesVideo } from "../../server/generation/agnes";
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
  if(process.env.VIDEO_PROVIDER!=="agnes"||!process.env.AGNES_API_KEY)return res.status(503).json({error:"generation_provider_not_configured",message:"محرك الفيديو المجاني لم يتم تفعيل مفتاحه بعد. لم يتم خصم أي رصيد."});
  if(parsed.value.duration>12)return res.status(422).json({error:"duration_not_supported",message:"المحرك المجاني يدعم حتى 12 ثانية للمقطع الواحد. اختر 5 أو 8 أو 10 ثوانٍ."});
  const rate=await getPool().query("SELECT count(*)::int AS count FROM generation_jobs WHERE provider='agnes' AND created_at > now() - interval '1 minute'");
  if(Number(rate.rows[0]?.count||0)>=10)return res.status(429).json({error:"provider_rate_limited",message:"تم الوصول إلى حد الطلبات المؤقت. انتظر دقيقة ثم حاول مجدداً."});
  const id=randomUUID();
  await getPool().query(
   "INSERT INTO generation_jobs(id,user_id,provider,model,prompt,duration_seconds,aspect_ratio,status) VALUES($1,$2,'agnes',$3,$4,$5,$6,'queued')",
   [id,user.id,AGNES_MODEL,parsed.value.prompt,parsed.value.duration,parsed.value.aspectRatio],
  );
  try{
   let firstFrameDataUrl: string | undefined;
   if (parsed.value.imageAssetId) {
    const image = await getPool().query("SELECT mime_type,content_bytes FROM assets WHERE id=$1 AND user_id=$2 AND visibility='private' AND upload_status='ready'",[parsed.value.imageAssetId,user.id]);
    const asset = image.rows[0];
    if (!asset || !asset.content_bytes || !["image/jpeg","image/png","image/webp"].includes(String(asset.mime_type))) return res.status(400).json({error:"reference_image_not_found"});
    if (asset.content_bytes.length > 8 * 1024 * 1024) return res.status(413).json({error:"reference_image_too_large"});
    firstFrameDataUrl = "data:" + String(asset.mime_type) + ";base64," + Buffer.from(asset.content_bytes).toString("base64");
   }
   const providerTask=await submitAgnesVideo({...parsed.value,firstFrameDataUrl});
   await getPool().query("UPDATE generation_jobs SET provider_task_id=$1,status='running' WHERE id=$2 AND user_id=$3",[providerTask,id,user.id]);
   return res.status(202).json({job:{id,status:"running",provider:"agnes",model:AGNES_MODEL},creditsCharged:0});
  }catch(error){
   const code=error instanceof Error?error.message:"provider_submit_failed";
   await getPool().query("UPDATE generation_jobs SET status='failed',failure_code=$1,completed_at=now() WHERE id=$2 AND user_id=$3",[code,id,user.id]);
   if(code==="duration_not_supported")return res.status(422).json({error:code});
   return res.status(code==="VIDEO_PROVIDER_NOT_CONFIGURED"||code==="provider_queue_full"||code==="provider_rate_limited"?503:502).json({error:code==="provider_rate_limited"?"provider_rate_limited":code==="provider_queue_full"?"provider_queue_full":"provider_submit_failed",creditsCharged:0});
  }
 }catch(error){const code=error instanceof Error?error.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
