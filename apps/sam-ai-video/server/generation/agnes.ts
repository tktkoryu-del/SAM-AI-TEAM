import { videoGenerationApproved } from "./approval";

const BASE = (process.env.AGNES_API_BASE || "https://apihub.agnes-ai.com").replace(/\/$/, "");
const MODEL = process.env.AGNES_VIDEO_MODEL || "agnes-video-2.5-flash";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_VIDEO_HOSTS = ["apihub.agnes-ai.com","cdn.agnes-ai.com","media.agnes-ai.com","platform-outputs.agnes-ai.space","agnes-ai.space"];
export interface AgnesTask { id:string; status:"queued"|"running"|"succeeded"|"failed"; progress:number|null; videoUrl?:string; error?:string; }
function apiKey(){const key=process.env.AGNES_API_KEY;if(!key)throw new Error("VIDEO_PROVIDER_NOT_CONFIGURED");return key;}
function headers(){return {Authorization:"Bearer "+apiKey(),"Content-Type":"application/json"};}
export async function submitAgnesVideo(input:{prompt:string;duration:number;aspectRatio:string;firstFrameDataUrl?:string}):Promise<string>{
 if(!videoGenerationApproved())throw new Error("VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL");
 if(input.duration<4||input.duration>12)throw new Error("duration_not_supported");
 let response:Response|undefined;
 const payload=JSON.stringify({model:MODEL,prompt:input.prompt,mode:input.firstFrameDataUrl?"keyframe":"text",...(input.firstFrameDataUrl?{first_frame:input.firstFrameDataUrl}:{}),seconds:String(input.duration),size:"720P",aspect_ratio:input.aspectRatio});
 // Agnes may temporarily return 503 while its generation queue is saturated.
 // Retry only explicit 503 responses (which indicate no task was accepted); never
 // retry network timeouts because acceptance would be ambiguous and could duplicate a job.
 for(let attempt=0;attempt<3;attempt++){
  try{
   response=await fetch(BASE+"/v1/videos",{method:"POST",headers:headers(),body:payload,signal:AbortSignal.timeout(30_000)});
  }catch{
   // The provider may have accepted the request before the connection timed out.
   // The caller must preserve the reservation and reconcile instead of refunding.
   throw new Error("provider_submission_outcome_unknown");
  }
  if(response.status!==503)break;
  if(attempt<2)await new Promise(resolve=>setTimeout(resolve,[4000,10000][attempt]));
 }
 if(!response)throw new Error("provider_submit_failed");
 if(!response.ok){if(response.status===429)throw new Error("provider_rate_limited");if(response.status===503)throw new Error("provider_queue_full");throw new Error("provider_submit_failed");}
 const body=await response.json() as Record<string,unknown>;
 const id=typeof body.video_id==="string"?body.video_id:typeof body.task_id==="string"?body.task_id:typeof body.id==="string"?body.id:"";
 if(!id||id.length>256)throw new Error("provider_invalid_response");
 return id;
}
export async function pollAgnesVideo(id:string):Promise<AgnesTask>{
 const response=await fetch(BASE+"/agnesapi?video_id="+encodeURIComponent(id)+"&model_name="+encodeURIComponent(MODEL),{headers:{Authorization:"Bearer "+apiKey()},signal:AbortSignal.timeout(20_000)});
 if(!response.ok){if(response.status===429)throw new Error("provider_rate_limited");throw new Error("provider_poll_failed");}
 const body=await response.json() as Record<string,unknown>;
 const raw=String(body.status||"").toLowerCase();
 const status:AgnesTask["status"]=raw==="completed"||raw==="succeeded"?"succeeded":raw==="failed"||raw==="error"?"failed":raw==="pending"?"queued":"running";
 const progress=typeof body.progress==="number"?Math.max(0,Math.min(100,body.progress)):null;
 const metadata=body.metadata&&typeof body.metadata==="object"?body.metadata as Record<string,unknown>:{};
 const videoUrl=typeof body.video_url==="string"?body.video_url:typeof body.url==="string"?body.url:typeof metadata.url==="string"?metadata.url:undefined;
 return {id,status,progress,videoUrl,error:typeof body.error==="string"?body.error:undefined};
}
export async function downloadAgnesVideo(url:string):Promise<{bytes:Buffer;mime:string}>{
 let parsed:URL;
 try{parsed=new URL(url);}catch{throw new Error("provider_video_url_invalid");}
 const host=parsed.hostname.toLowerCase();
 const allowed=ALLOWED_VIDEO_HOSTS.some(domain=>host===domain||host.endsWith("."+domain));
 if(parsed.protocol!=="https:"||!allowed||parsed.username||parsed.password)throw new Error("provider_video_host_not_allowed");
 const response=await fetch(parsed,{signal:AbortSignal.timeout(90_000),redirect:"error"});
 if(!response.ok)throw new Error("provider_video_download_failed");
 const mime=(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(!mime.startsWith("video/"))throw new Error("provider_output_not_video");
 const length=Number(response.headers.get("content-length")||0);
 if(length>MAX_VIDEO_BYTES)throw new Error("provider_video_too_large");
 const bytes=Buffer.from(await response.arrayBuffer());
 if(!bytes.length||bytes.length>MAX_VIDEO_BYTES)throw new Error("provider_video_too_large");
 return {bytes,mime};
}
export const AGNES_MODEL=MODEL;
