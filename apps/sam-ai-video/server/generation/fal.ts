import { videoGenerationApproved } from "./approval";

const QUEUE_BASE = "https://queue.fal.run";
const ENDPOINT = process.env.FAL_VIDEO_ENDPOINT || "minimax/h3-max/text-to-video";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_OUTPUT_HOSTS = ["fal.media","fal.ai","storage.googleapis.com"];
function key(){const value=process.env.FAL_KEY;if(!value)throw new Error("VIDEO_PROVIDER_NOT_CONFIGURED");return value;}
function safeFalUrl(value:string,hosts:string[]=["queue.fal.run"]):string{
 let u:URL;try{u=new URL(value);}catch{throw new Error("provider_url_invalid");}
 if(u.protocol!=="https:"||!hosts.some(h=>u.hostname===h||u.hostname.endsWith("."+h))||u.username||u.password)throw new Error("provider_url_not_allowed");
 return u.toString();
}
export interface FalTaskRef {requestId:string;statusUrl:string;responseUrl:string}
export interface FalTask {status:"queued"|"running"|"succeeded"|"failed";progress:number|null;videoUrl?:string;error?:string}
export async function submitFalVideo(input:{prompt:string;duration:number;aspectRatio:string;audioUrl?:string}):Promise<FalTaskRef>{
 if(!videoGenerationApproved())throw new Error("VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL");
 if(input.duration<2||input.duration>15)throw new Error("duration_not_supported");
 const response=await fetch(QUEUE_BASE+"/"+ENDPOINT,{method:"POST",headers:{Authorization:"Key "+key(),"Content-Type":"application/json"},body:JSON.stringify({prompt:input.prompt,prompt_expansion_mode:"balanced",duration:input.duration,resolution:"768P",aspect_ratio:input.aspectRatio,enable_safety_checker:true,...(input.audioUrl?{target_audio_url:safeFalUrl(input.audioUrl,ALLOWED_OUTPUT_HOSTS)}:{})}),signal:AbortSignal.timeout(30_000)});
 if(!response.ok){if(response.status===401||response.status===403)throw new Error("provider_auth_failed");if(response.status===429)throw new Error("provider_rate_limited");if(response.status===402)throw new Error("provider_billing_blocked");throw new Error("provider_submit_failed");}
 const body=await response.json() as Record<string,unknown>;
 const requestId=typeof body.request_id==="string"?body.request_id:"";
 const statusUrl=typeof body.status_url==="string"?safeFalUrl(body.status_url):"";
 const responseUrl=typeof body.response_url==="string"?safeFalUrl(body.response_url):"";
 if(!requestId||!statusUrl||!responseUrl)throw new Error("provider_invalid_response");
 return {requestId,statusUrl,responseUrl};
}
export async function pollFalVideo(taskRef:FalTaskRef):Promise<FalTask>{
 const statusResponse=await fetch(safeFalUrl(taskRef.statusUrl),{headers:{Authorization:"Key "+key()},signal:AbortSignal.timeout(20_000)});
 if(!statusResponse.ok){if(statusResponse.status===429)throw new Error("provider_rate_limited");throw new Error("provider_poll_failed");}
 const statusBody=await statusResponse.json() as Record<string,unknown>;
 const raw=String(statusBody.status||"").toUpperCase();
 if(raw==="IN_QUEUE"||raw==="IN_PROGRESS")return {status:raw==="IN_QUEUE"?"queued":"running",progress:null};
 if(raw==="FAILED"||raw==="CANCELLED")return {status:"failed",progress:null,error:"provider_generation_failed"};
 if(raw!=="COMPLETED")return {status:"running",progress:null};
 const resultResponse=await fetch(safeFalUrl(taskRef.responseUrl),{headers:{Authorization:"Key "+key()},signal:AbortSignal.timeout(30_000)});
 if(!resultResponse.ok)throw new Error("provider_result_failed");
 const result=await resultResponse.json() as Record<string,unknown>;
 const video=result.video&&typeof result.video==="object"?result.video as Record<string,unknown>:{};
 const url=typeof video.url==="string"?video.url:"";
 if(!url)return {status:"failed",progress:null,error:"provider_output_missing"};
 return {status:"succeeded",progress:100,videoUrl:safeFalUrl(url,ALLOWED_OUTPUT_HOSTS)};
}
export async function downloadFalVideo(url:string):Promise<{bytes:Buffer;mime:string}>{
 const safe=safeFalUrl(url,ALLOWED_OUTPUT_HOSTS);
 const response=await fetch(safe,{signal:AbortSignal.timeout(90_000),redirect:"error"});
 if(!response.ok)throw new Error("provider_video_download_failed");
 const mime=(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(!mime.startsWith("video/"))throw new Error("provider_output_not_video");
 const length=Number(response.headers.get("content-length")||0);
 if(length>MAX_VIDEO_BYTES)throw new Error("provider_video_too_large");
 const bytes=Buffer.from(await response.arrayBuffer());
 if(!bytes.length||bytes.length>MAX_VIDEO_BYTES)throw new Error("provider_video_too_large");
 return {bytes,mime};
}
export const FAL_VIDEO_MODEL=ENDPOINT;
