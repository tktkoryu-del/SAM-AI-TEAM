import type { VercelRequest,VercelResponse } from "@vercel/node";
import { createHash,randomUUID } from "node:crypto";
import { requireUser } from "../../server/auth/require-user";
import { getPool,withTransaction } from "../../server/db";
import { downloadAgnesVideo,pollAgnesVideo } from "../../server/generation/agnes";
import { downloadFalVideo,pollFalVideo,type FalTaskRef } from "../../server/generation/fal";
import { downloadGoogleVideo,pollGoogleVideo } from "../../server/generation/google";
import { downloadKieVideo, pollKieVideo } from "../../server/generation/kie";
import { downloadHeygenVideo, pollHeygenVideo } from "../../server/generation/heygen";
import { downloadReplicateVideo,pollReplicateVideo } from "../../server/generation/replicate";
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  const routeId=(req as VercelRequest&{params?:Record<string,string>}).params?.id;
  const id=typeof req.query.id==="string"?req.query.id:typeof routeId==="string"?routeId:"";
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.status(400).json({error:"invalid_job_id"});
  const pool=getPool();
  const result=await pool.query("SELECT id,status,provider,provider_task_id,output_asset_id,failure_code FROM generation_jobs WHERE id=$1 AND user_id=$2",[id,user.id]);
  const job=result.rows[0];if(!job)return res.status(404).json({error:"job_not_found"});
  let providerProgress:number|null=null;
  if(job.status==="running"&&job.provider_task_id){
   try{
    let task:{status:"queued"|"running"|"succeeded"|"failed";progress:number|null;videoUrl?:string;inlineData?:string;error?:string};
    if(job.provider==="agnes")task=await pollAgnesVideo(String(job.provider_task_id));
    else if(job.provider==="fal"){
     if(!process.env.FAL_KEY)throw new Error("VIDEO_PROVIDER_NOT_CONFIGURED");
     const ref=JSON.parse(String(job.provider_task_id)) as FalTaskRef;
     task=await pollFalVideo(ref);
    } else if(job.provider==="google")task=await pollGoogleVideo(String(job.provider_task_id));
    else if(job.provider==="kie")task=await pollKieVideo(String(job.provider_task_id));
    else if(job.provider==="heygen")task=await pollHeygenVideo(String(job.provider_task_id));
    else if(job.provider==="replicate")task=await pollReplicateVideo(String(job.provider_task_id));
    else throw new Error("unknown_video_provider");
    providerProgress=task.progress;
    console.info("[GENERATION] provider poll result",{jobId:id,provider:job.provider,status:task.status,progress:task.progress});
    if(task.status==="failed")await pool.query("UPDATE generation_jobs SET status='failed',failure_code=$1,completed_at=now() WHERE id=$2 AND user_id=$3 AND status='running'",[task.error||"provider_generation_failed",id,user.id]);
    else if(task.status==="succeeded"&&!task.videoUrl&&!task.inlineData)await pool.query("UPDATE generation_jobs SET status='failed',failure_code='provider_output_missing',completed_at=now() WHERE id=$1 AND user_id=$2 AND status='running'",[id,user.id]);
    else if(task.status==="succeeded"&&(task.videoUrl||task.inlineData)){
     const output=job.provider==="google"?await downloadGoogleVideo(String(task.inlineData)):job.provider==="fal"?await downloadFalVideo(String(task.videoUrl)):job.provider==="kie"?await downloadKieVideo(String(task.videoUrl)):job.provider==="heygen"?await downloadHeygenVideo(String(task.videoUrl)):job.provider==="replicate"?await downloadReplicateVideo(String(task.videoUrl)):await downloadAgnesVideo(String(task.videoUrl));
     const assetId=randomUUID(),sha=createHash("sha256").update(output.bytes).digest("hex");
     await withTransaction(async client=>{
      // Serialize finalization per job: parallel poll requests must not create duplicate assets.
      const locked=await client.query(
       "SELECT status FROM generation_jobs WHERE id=$1 AND user_id=$2 FOR UPDATE",
       [id,user.id],
      );
      if(locked.rows[0]?.status!=="running")return;
      await client.query("INSERT INTO assets(id,user_id,storage_key,mime_type,byte_size,sha256,visibility,upload_status,content_bytes) VALUES($1,$2,$3,$4,$5,$6,'private','ready',$7)",[assetId,user.id,"db/"+user.id+"/"+assetId,output.mime,output.bytes.length,sha,output.bytes]);
      await client.query("UPDATE generation_jobs SET status='succeeded',output_asset_id=$1,completed_at=now() WHERE id=$2 AND user_id=$3 AND status='running'",[assetId,id,user.id]);
     });
    }
   }catch(error){
    const code=error instanceof Error?error.message:"provider_poll_failed";
    console.error("[GENERATION] provider poll failed",{jobId:id,provider:job.provider,code});
    if(!["provider_rate_limited","provider_poll_failed","provider_temporary_unavailable","KIE_RATE_LIMITED","KIE_TIMEOUT","KIE_TEMPORARY_UNAVAILABLE","REPLICATE_RATE_LIMITED","REPLICATE_POLL_FAILED"].includes(code))await pool.query("UPDATE generation_jobs SET status='failed',failure_code=$1,completed_at=now() WHERE id=$2 AND user_id=$3 AND status='running'",[code,id,user.id]);
   }
  }
  const latest=await pool.query("SELECT id,prompt,duration_seconds,aspect_ratio,status,failure_code,output_asset_id,created_at,completed_at FROM generation_jobs WHERE id=$1 AND user_id=$2",[id,user.id]);
  const current=latest.rows[0];
  return res.status(200).json({job:current,progress:current.status==="succeeded"?100:providerProgress,downloadUrl:current.output_asset_id?"/api/assets/download?id="+encodeURIComponent(current.output_asset_id):null,creditsCharged:0});
 }catch(error){const code=error instanceof Error?error.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
