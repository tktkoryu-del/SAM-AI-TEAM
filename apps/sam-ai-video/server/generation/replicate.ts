import { videoGenerationApproved } from "./approval";

const API = "https://api.replicate.com/v1";
const MODEL = process.env.REPLICATE_VIDEO_MODEL || "minimax/h3-highspeed";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
function token(){const value=process.env.REPLICATE_API_TOKEN;if(!value)throw new Error("REPLICATE_NOT_CONFIGURED");return value;}
function headers(){return {Authorization:"Bearer "+token(),"Content-Type":"application/json"};}
export function replicateVideoReadiness(){
 const configured=Boolean(process.env.REPLICATE_API_TOKEN);
 const enabled=process.env.REPLICATE_VIDEO_ENABLED==="true"&&videoGenerationApproved();
 return {configured,enabled,model:MODEL};
}
export interface ReplicateTask {id:string;status:"queued"|"running"|"succeeded"|"failed";progress:number|null;videoUrl?:string;error?:string;}
export async function submitReplicateVideo(input:{prompt:string;duration:number;aspectRatio:string}):Promise<string>{
 const ready=replicateVideoReadiness();
 if(!ready.configured)throw new Error("REPLICATE_NOT_CONFIGURED");
 if(!ready.enabled)throw new Error("REPLICATE_VIDEO_REQUIRES_FINAL_APPROVAL");
 if(MODEL!=="minimax/h3-highspeed")throw new Error("REPLICATE_MODEL_NOT_APPROVED");
 const response=await fetch(API+"/models/"+MODEL+"/predictions",{method:"POST",headers:headers(),body:JSON.stringify({input:{prompt:input.prompt,duration:input.duration,ratio:input.aspectRatio,reference_image_urls:[],reference_video_urls:[],reference_audio_urls:[]}}),signal:AbortSignal.timeout(30000)});
 if(!response.ok){
  if(response.status===401||response.status===403)throw new Error("REPLICATE_AUTH_FAILED");
  if(response.status===402)throw new Error("REPLICATE_BILLING_REQUIRED");
  if(response.status===429)throw new Error("REPLICATE_RATE_LIMITED");
  throw new Error("REPLICATE_SUBMIT_FAILED");
 }
 const body=await response.json() as Record<string,unknown>;
 const id=typeof body.id==="string"?body.id:"";
 if(!id||id.length>256)throw new Error("REPLICATE_INVALID_RESPONSE");
 return id;
}
export async function pollReplicateVideo(id:string):Promise<ReplicateTask>{
 const response=await fetch(API+"/predictions/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+token()},signal:AbortSignal.timeout(20000)});
 if(!response.ok){if(response.status===429)throw new Error("REPLICATE_RATE_LIMITED");throw new Error("REPLICATE_POLL_FAILED");}
 const body=await response.json() as Record<string,unknown>;
 const raw=String(body.status||"").toLowerCase();
 const status:ReplicateTask["status"]=raw==="succeeded"?"succeeded":raw==="failed"||raw==="canceled"?"failed":raw==="starting"?"queued":"running";
 const output=body.output;
 const videoUrl=typeof output==="string"?output:Array.isArray(output)&&typeof output[0]==="string"?output[0]:undefined;
 const error=typeof body.error==="string"?body.error:undefined;
 return {id,status,progress:null,...(videoUrl?{videoUrl}:{}),...(error?{error}:{})};
}
export async function downloadReplicateVideo(url:string):Promise<{bytes:Buffer;mime:string}>{
 let parsed:URL;try{parsed=new URL(url);}catch{throw new Error("REPLICATE_VIDEO_URL_INVALID");}
 if(parsed.protocol!=="https:"||!(parsed.hostname==="replicate.delivery"||parsed.hostname.endsWith(".replicate.delivery"))||parsed.username||parsed.password)throw new Error("REPLICATE_VIDEO_HOST_NOT_ALLOWED");
 const response=await fetch(parsed,{signal:AbortSignal.timeout(90000),redirect:"error"});
 if(!response.ok)throw new Error("REPLICATE_VIDEO_DOWNLOAD_FAILED");
 const mime=(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(!mime.startsWith("video/"))throw new Error("REPLICATE_OUTPUT_NOT_VIDEO");
 const length=Number(response.headers.get("content-length")||0);if(length>MAX_VIDEO_BYTES)throw new Error("REPLICATE_VIDEO_TOO_LARGE");
 const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length||bytes.length>MAX_VIDEO_BYTES)throw new Error("REPLICATE_VIDEO_TOO_LARGE");
 return {bytes,mime};
}
export const REPLICATE_VIDEO_MODEL=MODEL;
