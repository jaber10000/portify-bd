import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {isConfiguredAdminEmail} from "@/lib/auth/portal";
import AdminLoginForm from "@/components/auth/admin-login-form";
export default async function AdminLoginPage(){const supabase=await createClient();const{data}=await supabase.auth.getUser();if(data.user&&isConfiguredAdminEmail(data.user.email))redirect("/admin");if(data.user)redirect("/dashboard");return <AdminLoginForm/>}
