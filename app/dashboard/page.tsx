import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardHome from "@/components/dashboard/dashboard-home";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
async function DashboardContent(){await connection();const supabase=await createClient();const {data,error}=await supabase.auth.getClaims();if(error||!data?.claims)redirect("/login?next=/dashboard");if(isConfiguredAdminEmail(String(data.claims.email||"")))redirect("/admin");return <DashboardHome userId={data.claims.sub} email={String(data.claims.email||"")}/>;}
export default function DashboardPage(){return <Suspense fallback={<div className="p-10 text-center">Loading dashboard…</div>}><DashboardContent/></Suspense>}
