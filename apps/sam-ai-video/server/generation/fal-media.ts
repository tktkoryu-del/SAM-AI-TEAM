import { falMediaApproved } from "./approval";

const BASE="https://queue.fal.run";
const ALLOWED_OUTPUT=["fal.media","fal.ai","storage.googleapis.com"];
function apiKey(){const v=process.env.FAL_KEY;if(!v)throw new Error("VIDEO_PROVIDER_NOT_CONFIGURED");return v;}
function safeUrl(value:string,hosts:string[]=["queue.fal.run"]){let u:URL;try{u=new URL(value)}catch{throw new Error("provider_url_invalid")}if(u.protocol!=="https:"||!hosts.some(h=>u.hostname===h||u.hostname.endsWith("."+h))||u.username||u.password)throw new Error("provider_url_not_allowed");return u.toString();}
export const MEDIA_MODELS={
 tts:"fal-ai/minimax/speech-2.8-hd",
 lipsync:"fal-ai/sync-lipsync/v2",
 music:"sonilo/v1.1/text-to-music",
 subtitles:"fal-ai/workflow-utilities/auto-subtitle"
} as const;
export type MediaKind=keyof typeof MEDIA_MODELS;
export function mediaInput(kind:MediaKind,input:Record<string,unknown>){
 if(kind==="tts"){
  const text=typeof input.text==="string"?input.text.trim():"";
  if(!text||text.length>10000)throw new Error("invalid_text");
  return {prompt:text,language_boost:"Arabic",output_format:"url",voice_setting:{voice_id:typeof input.voiceId==="string"?input.voiceId:"Deep_Voice_Man",speed:1,vol:1,pitch:0},audio_setting:{format:"mp3",sample_rate:44100,bitrate:128000,channel:1},normalization_setting:{enabled:true,target_loudness:-18,target_peak:-0.5,target_range:8}};
 }
 if(kind==="lipsync"){
  const videoUrl=typeof input.videoUrl==="string"?input.videoUrl:"",audioUrl=typeof input.audioUrl==="string"?input.audioUrl:"";
  safeUrl(videoUrl,ALLOWED_OUTPUT);safeUrl(audioUrl,ALLOWED_OUTPUT);
  return {video_url:videoUrl,audio_url:audioUrl,model:"lipsync-2-pro",sync_mode:"cut_off",enable_safety_checker:true};
 }
 if(kind==="music"){
  const prompt=typeof input.prompt==="string"?input.prompt.trim():"";
  const duration=Number(input.duration||30);
  if(!prompt||prompt.length>1000||!Number.isInteger(duration)||duration<10||duration>180)throw new Error("invalid_music_request");
  return {prompt,duration,num_samples:1};
 }
 const videoUrl=typeof input.videoUrl==="string"?input.videoUrl:"";
 safeUrl(videoUrl,ALLOWED_OUTPUT);
 return {video_url:videoUrl,language:"ara",font_name:"Noto Sans Arabic",font_size:64,font_weight:"bold",font_color:"white",stroke_color:"black",stroke_width:3,position:"bottom",words_per_subtitle:5,enable_animation:true,highlight_color:"yellow"};
}
export async function submitFalMedia(kind:MediaKind,input:Record<string,unknown>){
 if(!falMediaApproved())throw new Error("MEDIA_GENERATION_REQUIRES_FINAL_APPROVAL");
 const endpoint=MEDIA_MODELS[kind],response=await fetch(BASE+"/"+endpoint,{method:"POST",headers:{Authorization:"Key "+apiKey(),"Content-Type":"application/json"},body:JSON.stringify(mediaInput(kind,input)),signal:AbortSignal.timeout(30000)});
 if(!response.ok){if(response.status===401||response.status===403)throw new Error("provider_auth_failed");if(response.status===402)throw new Error("provider_billing_blocked");if(response.status===429)throw new Error("provider_rate_limited");throw new Error("provider_submit_failed");}
 const body=await response.json() as Record<string,unknown>;
 const requestId=typeof body.request_id==="string"?body.request_id:"",statusUrl=typeof body.status_url==="string"?safeUrl(body.status_url):"",responseUrl=typeof body.response_url==="string"?safeUrl(body.response_url):"";
 if(!requestId||!statusUrl||!responseUrl)throw new Error("provider_invalid_response");
 return {endpoint,requestId,statusUrl,responseUrl};
}
export async function pollFalMedia(task:{endpoint:string;requestId:string;statusUrl:string;responseUrl:string}){
 const status=await fetch(safeUrl(task.statusUrl),{headers:{Authorization:"Key "+apiKey()},signal:AbortSignal.timeout(20000)});
 if(!status.ok)throw new Error("provider_poll_failed");
 const state=await status.json() as Record<string,unknown>,raw=String(state.status||"").toUpperCase();
 if(raw==="IN_QUEUE"||raw==="IN_PROGRESS")return {status:raw==="IN_QUEUE"?"queued":"running"};
 if(raw!=="COMPLETED")return {status:"failed",error:"provider_generation_failed"};
 const response=await fetch(safeUrl(task.responseUrl),{headers:{Authorization:"Key "+apiKey()},signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error("provider_result_failed");
 const result=await response.json() as Record<string,unknown>;
 const candidates=[result.audio,result.video,...(Array.isArray(result.audios)?result.audios:[])];
 const output=candidates.find(x=>x&&typeof x==="object"&&typeof (x as Record<string,unknown>).url==="string") as Record<string,unknown>|undefined;
 if(!output)return {status:"failed",error:"provider_output_missing"};
 const url=safeUrl(String(output.url),ALLOWED_OUTPUT);
 return {status:"succeeded",url,contentType:typeof output.content_type==="string"?output.content_type:null,metadata:kindMetadata(result)};
}
function kindMetadata(result:Record<string,unknown>){return {duration_ms:result.duration_ms??null,transcription:typeof result.transcription==="string"?result.transcription:null,subtitle_count:result.subtitle_count??null};}
