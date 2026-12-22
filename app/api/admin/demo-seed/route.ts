import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Demo admin seeding is disabled in production." }, { status: 404 });
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key) return NextResponse.json({error:"Add SUPABASE_SERVICE_ROLE_KEY to .env.local to create the local demo admin."},{status:503});
  const allowed=(process.env.PORTIFY_ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!allowed.includes("admin@portify.com")) return NextResponse.json({error:"Add admin@portify.com to PORTIFY_ADMIN_EMAILS in .env.local, then restart the dev server."},{status:503});
  const supabase=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:listed,error:listError}=await supabase.auth.admin.listUsers({page:1,perPage:1000});
  if(listError) return NextResponse.json({error:listError.message},{status:400});
  const existing=listed.users.find(u=>u.email?.toLowerCase()==="admin@portify.com");
  if(existing) return NextResponse.json({message:"Demo admin already exists. If its password is different, reset it from Supabase Auth."});
  const {error}=await supabase.auth.admin.createUser({email:"admin@portify.com",password:"admin1234",email_confirm:true,user_metadata:{full_name:"Portify BD Admin"}});
  if(error) return NextResponse.json({error:error.message},{status:400});
  return NextResponse.json({message:"Development demo admin created. Sign in with the displayed demo credentials."});
}
