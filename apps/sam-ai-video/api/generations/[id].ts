import type { VercelRequest,VercelResponse } from "@vercel/node";
import { createHash,randomUUID } from "node:crypto";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";
import { settleGeneration } from "../../server/billing/service";
import { downloadAgnesVideo,pollAgnesVideo } from "../../server/generation/agnes";
import { downloadFalVideo,pollFalVideo,type FalTaskRef } from "../../server/generation/fal";
import { downloadGoogleVideo,pollGoogleVideo } from "../../server/generation/google";
import { downloadKieVideo,pollKieVideo } from "../../server/generation/kie";

export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  const routeId=(req as VercelRequest&{params?:Record<string,string>}).params?.id;
  const id=typeof req.query.id==="string"?req.query.id:typeof routeId==="string"?routeId:"";
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.status(400).json({error:"invalid_job_id"});
  const pool=getPool();
  const result=await pool.query("SELECT id,status,provider,provider_task_id,output_asset_id,failure_code,reserved_credits,actual_credits FROM generation_jobs WHERE id=$1 AND user_id=$2",[id,user.id]);
  const job=result.rows[0];if(!job)return res.status(404).json({error:"job_not_found"});

  // Existing in-flight provider tasks may be polled to completion. New paid
  // Fal/Google jobs are blocked at submission; polling never starts a new job.
  if(job.status==="running"&&job.provider_task_id){
   try{
    let task:{status:"queued"|"running"|"succeeded"|"failed";progress:number|null;videoUrl?:string;inlineData?:string;error?:string};
    if(job.provider==="agnes")task=await pollAgnesVideo(String(job.provider_task_id));
    else if(job.provider==="fal"){
     if(!process.env.FAL_KEY)throw new Error("VIDEO_PROVIDER_NOT_CONFIGURED");
     const ref=JSON.parse(String(job.provider_task_id)) as FalTaskRef;
     task=await pollFalVideo(ref);
    }else if(job.provider==="google")task=await pollGoogleVideo(String(job.provider_task_id));
    else if(job.provider==="kie")task=await pollKieVideo(String(job.provider_task_id));
    else throw new Error("unknown_video_provider");

    if(task.status==="failed"){
     await settleGeneration({jobId:id,userId:user.id,outcome:"failed",idempotencyKey:"provider-failed:"+id,failureCode:task.error||"provider_generation_failed"});
    }else if(task.status==="succeeded"&&!task.videoUrl&&!task.inlineData){
     // A terminal provider status without a retrievable output is a delivery
     // problem, not proof that generation failed. Keep the reservation so the
     // output can be recovered or reconciled without charging/refunding early.
     console.warn("Provider completed without a retrievable output", {jobId:id,provider:job.provider});
    }else if(task.status==="succeeded"&&(task.videoUrl||task.inlineData)){
     const output=job.provider==="google"
      ?await downloadGoogleVideo(String(task.inlineData))
      :job.provider==="fal"
       ?await downloadFalVideo(String(task.videoUrl))
       :job.provider==="kie"
        ?await downloadKieVideo(String(task.videoUrl))
        :await downloadAgnesVideo(String(task.videoUrl));
     const assetId=randomUUID(),sha=createHash("sha256").update(output.bytes).digest("hex");
     await settleGeneration({
      jobId:id,userId:user.id,outcome:"succeeded",actualCredits:BigInt(job.reserved_credits??"0"),
      idempotencyKey:"provider-succeeded:"+id,
      outputAsset:{id:assetId,storageKey:"db/"+user.id+"/"+assetId,mimeType:output.mime,byteSize:output.bytes.length,sha256:sha,contentBytes:output.bytes},
     });
    }
   }catch(error){
    // Polling, output download, and persistence failures are not proof that the
    // provider task failed. Keep the reservation and running state so a later
    // status request can safely retry; refund only on an explicit provider
    // terminal failure reported above.
    const code=error instanceof Error?error.message:"provider_poll_failed";
    console.warn("Generation status processing deferred", {jobId:id,provider:job.provider,code});
   }
  }
  const latest=await pool.query("SELECT id,prompt,duration_seconds,aspect_ratio,status,failure_code,output_asset_id,reserved_credits,actual_credits,created_at,completed_at FROM generation_jobs WHERE id=$1 AND user_id=$2",[id,user.id]);
  const current=latest.rows[0];
  return res.status(200).json({
   job:current,progress:current.status==="succeeded"?100:null,
   downloadUrl:current.output_asset_id?"/api/assets/download?id="+encodeURIComponent(current.output_asset_id):null,
   creditsCharged:String(current.actual_credits??"0"),
  });
 }catch(error){
  const code=error instanceof Error?error.message:"internal_error";
  return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});
 }
}
