import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CareerToolkit from "@/components/tools/career-toolkit";
async function ToolsContent(){await connection();const supabase=await createClient();const {data,error}=await supabase.auth.getClaims();if(error||!data?.claims)redirect("/login?next=/tools");return <CareerToolkit userId={data.claims.sub}/>;}
export default function ToolsPage(){return <Suspense fallback={<div className="p-10 text-center">Loading career toolkit…</div>}><ToolsContent/></Suspense>}
