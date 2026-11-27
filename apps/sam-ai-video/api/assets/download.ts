import type { VercelRequest,VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","private, no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"method_not_allowed"});}
 try{
  const user=await requireUser(req,res);if(!user)return;
  const id=typeof req.query.id==="string"?req.query.id:"";
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.status(400).json({error:"invalid_asset_id"});
  const result=await getPool().query("SELECT mime_type,content_bytes,sha256 FROM assets WHERE id=$1 AND user_id=$2 AND visibility='private' AND upload_status='ready'",[id,user.id]);
  const asset=result.rows[0];
  if(!asset||!asset.content_bytes)return res.status(404).json({error:"asset_not_found"});
  res.setHeader("Content-Type",asset.mime_type);
  res.setHeader("Content-Length",asset.content_bytes.length);
  res.setHeader("Content-Disposition","inline; filename=\"sam-asset\"");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("ETag",'"'+asset.sha256+'"');
  return res.status(200).send(asset.content_bytes);
 }catch(error){const code=error instanceof Error?error.message:"internal_error";return res.status(code==="DATABASE_NOT_CONFIGURED"?503:500).json({error:code==="DATABASE_NOT_CONFIGURED"?"database_not_configured":"internal_error"});}
}
