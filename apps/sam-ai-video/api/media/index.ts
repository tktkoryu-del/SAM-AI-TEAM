import type {VercelRequest,VercelResponse} from "@vercel/node";
import {randomUUID} from "node:crypto";
import {requireUser} from "../../server/auth/require-user";
import {getPool} from "../../server/db";
import {submitFalMedia,pollFalMedia,type MediaKind,MEDIA_MODELS} from "../../server/generation/fal-media";
import { falMediaApproved } from "../../server/generation/approval";
const kinds=Object.keys(MEDIA_MODELS) as MediaKind[];
let schemaReady:Promise<void>|null=null;
async function ensureTable(){if(!schemaReady)schemaReady=getPool().query(`CREATE TABLE IF NOT EXISTS media_jobs(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES app_users(id),kind text NOT NULL CHECK(kind IN ('tts','lipsync','music','subtitles')),provider_task jsonb NOT NULL,status text NOT NULL DEFAULT 'queued',result jsonb,failure_code text,created_at timestamptz NOT NULL DEFAULT now(),completed_at timestamptz)`).then(()=>{}).catch(e=>{schemaReady=null;throw e});await schemaReady;}
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="POST"&&req.method!=="GET"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;await ensureTable();const pool=getPool();
  if(req.method==="POST"){
   if(!falMediaApproved())return res.status(503).json({error:"MEDIA_GENERATION_REQUIRES_FINAL_APPROVAL",creditsCharged:0});
   const kind=String(req.body?.kind||"") as MediaKind;if(!kinds.includes(kind))return res.status(400).json({error:"invalid_media_kind",supported:kinds});
   const input=req.body?.input&&typeof req.body.input==="object"?req.body.input as Record<string,unknown>:{};
   const rate=await pool.query("SELECT count(*)::int AS count FROM media_jobs WHERE user_id=$1 AND created_at>now()-interval '1 minute'",[user.id]);
   if(Number(rate.rows[0]?.count||0)>=12)return res.status(429).json({error:"provider_rate_limited"});
   const id=randomUUID();
   try{
    const task=await submitFalMedia(kind,input);
    await pool.query("INSERT INTO media_jobs(id,user_id,kind,provider_task,status) VALUES($1,$2,$3,$4,'running')",[id,user.id,kind,JSON.stringify(task)]);
    return res.status(202).json({job:{id,kind,status:"running",model:task.endpoint},creditsCharged:0});
   }catch(e){const code=e instanceof Error?e.message:"provider_submit_failed";return res.status(code==="VIDEO_PROVIDER_NOT_CONFIGURED"||code==="provider_auth_failed"||code==="provider_billing_blocked"?503:code==="provider_rate_limited"?429:400).json({error:code,creditsCharged:0});}
  }
  const id=typeof req.query.id==="string"?req.query.id:"";
  if(!/^[0-9a-f-]{36}$/i.test(id))return res.status(400).json({error:"invalid_job_id"});
  const found=await pool.query("SELECT id,kind,provider_task,status,result,failure_code,created_at,completed_at FROM media_jobs WHERE id=$1 AND user_id=$2",[id,user.id]);
  const job=found.rows[0];if(!job)return res.status(404).json({error:"job_not_found"});
  if(job.status==="running"){
   try{
    const task=JSON.parse(String(job.provider_task)) as {endpoint:string;requestId:string;statusUrl:string;responseUrl:string};
    const state=await pollFalMedia(task);
    if(state.status==="succeeded")await pool.query("UPDATE media_jobs SET status='succeeded',result=$1,completed_at=now() WHERE id=$2 AND user_id=$3 AND status='running'",[JSON.stringify(state),id,user.id]);
    else if(state.status==="failed")await pool.query("UPDATE media_jobs SET status='failed',failure_code=$1,completed_at=now() WHERE id=$2 AND user_id=$3 AND status='running'",[state.error||"provider_generation_failed",id,user.id]);
   }catch(e){const code=e instanceof Error?e.message:"provider_poll_failed";if(code!=="provider_poll_failed"&&code!=="provider_rate_limited")await pool.query("UPDATE media_jobs SET status='failed',failure_code=$1,completed_at=now() WHERE id=$2 AND user_id=$3 AND status='running'",[code,id,user.id]);}
  }
  const latest=await pool.query("SELECT id,kind,status,result,failure_code,created_at,completed_at FROM media_jobs WHERE id=$1 AND user_id=$2",[id,user.id]);
  return res.status(200).json({job:latest.rows[0],creditsCharged:0});
 }catch(e){const code=e instanceof Error?e.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
