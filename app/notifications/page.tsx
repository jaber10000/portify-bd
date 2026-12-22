import {Suspense} from "react";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {isConfiguredAdminEmail} from "@/lib/auth/portal";
import NotificationsPage from "@/components/dashboard/notifications-page";
async function Content(){await connection();const s=await createClient();const{data,error}=await s.auth.getUser();if(error||!data.user)redirect("/login?next=/notifications");return <NotificationsPage isAdmin={isConfiguredAdminEmail(data.user.email)}/>}
export default function Page(){return <Suspense fallback={<div className="p-10 text-center">Loading notifications…</div>}><Content/></Suspense>}
