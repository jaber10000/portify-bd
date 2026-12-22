import Link from "next/link";
import { connection } from "next/server";
import {createClient} from "@/lib/supabase/server";
import {isConfiguredAdminEmail} from "@/lib/auth/portal";
export default async function StartJourneyLink({className,children}:{className:string;children:React.ReactNode}){await connection();const supabase=await createClient();const{data}=await supabase.auth.getUser();const user=data.user;const destination=user?(isConfiguredAdminEmail(user.email)?"/admin":"/dashboard"):"/login";return <Link href={destination} className={className}>{children}</Link>}
