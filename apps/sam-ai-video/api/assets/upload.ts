import type { VercelRequest,VercelResponse } from "@vercel/node";
import { createHash,randomUUID } from "node:crypto";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";
const MIME=new Set(["image/jpeg","image/png","image/webp","video/mp4"]);
const MAX_IMAGE=8*1024*1024;
const MAX_VIDEO=20*1024*1024;
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  if(process.env.OBJECT_STORAGE_MODE!=="database")return res.status(503).json({error:"private_storage_not_configured"});
  const mime=typeof req.body?.contentType==="string"?req.body.contentType:"";
  const encoded=typeof req.body?.data==="string"?req.body.data:"";
  const max=mime==="video/mp4"?MAX_VIDEO:MAX_IMAGE;
  if(!MIME.has(mime)||!encoded||encoded.length>Math.ceil(max*4/3)+8||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))return res.status(400).json({error:"invalid_upload"});
  const bytes=Buffer.from(encoded,"base64");
  if(bytes.toString("base64")!==encoded)return res.status(400).json({error:"invalid_upload"});
  if(!bytes.length||bytes.length>max)return res.status(413).json({error:"file_too_large",maxBytes:max});
  const id=randomUUID(), key="db/"+user.id+"/"+id;
  const sha=createHash("sha256").update(bytes).digest("hex");
  await getPool().query(
   "INSERT INTO assets(id,user_id,storage_key,mime_type,byte_size,sha256,visibility,upload_status,content_bytes) VALUES($1,$2,$3,$4,$5,$6,'private','ready',$7)",
   [id,user.id,key,mime,bytes.length,sha,bytes],
  );
  return res.status(201).json({assetId:id,status:"ready",contentType:mime,size:bytes.length,sha256:sha});
 }catch(error){const code=error instanceof Error?error.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
