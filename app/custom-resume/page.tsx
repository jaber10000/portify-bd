import {Suspense} from "react";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import PortfolioDetailsForm from "@/components/portfolio/portfolio-details-form";
import {isThemeId} from "@/lib/portfolio";
async function Content({searchParams}:{searchParams:Promise<{id?:string;theme?:string}>}){await connection();const supabase=await createClient();const{data,error}=await supabase.auth.getClaims();if(error||!data?.claims)redirect("/login?next=/custom-resume");const params=await searchParams;if(!params.theme||!isThemeId(params.theme))redirect("/custom-resume/templates");const id=params.id||crypto.randomUUID();return <PortfolioDetailsForm key={`${data.claims.sub}:${id}`} userId={data.claims.sub} portfolioId={id} selectedTheme={params.theme}/>;}
export default function CustomResumePage({searchParams}:{searchParams:Promise<{id?:string;theme?:string}>}){return <Suspense fallback={<div className="p-10 text-center">Loading custom resume form…</div>}><Content searchParams={searchParams}/></Suspense>}
