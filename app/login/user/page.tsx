import {Suspense} from "react";
import {redirect} from "next/navigation";
import AuthForm from "@/components/auth/auth-form";
import {createClient} from "@/lib/supabase/server";
import {isConfiguredAdminEmail} from "@/lib/auth/portal";
export default async function UserLoginPage(){const supabase=await createClient();const{data}=await supabase.auth.getUser();if(data.user)redirect(isConfiguredAdminEmail(data.user.email)?"/admin":"/dashboard");return <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading user login…</div>}><AuthForm mode="login"/></Suspense>}
