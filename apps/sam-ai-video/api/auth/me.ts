import type { VercelRequest,VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"method_not_allowed"});}
 try{const user=await requireUser(req,res);if(!user)return;return res.status(200).json({user:{id:user.id,email:user.email,role:user.role},emailVerified:process.env.AUTH_MODE==="supabase"});}
 catch{return res.status(500).json({error:"internal_error"});}
}
