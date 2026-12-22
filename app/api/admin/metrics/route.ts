
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

async function allRows(query: any) { const rows: any[] = []; for (let offset=0; offset<100000; offset+=1000) { const {data,error}=await query.range(offset,offset+999); if(error)return {data:null,error}; rows.push(...(data||[])); if(!data||data.length<1000)break; } return {data:rows,error:null}; }

export async function GET() {
 const auth=await createServerClient(); const {data,error}=await auth.auth.getClaims();
 if(error||!data?.claims)return NextResponse.json({error:"Unauthorized"},{status:401});
 const email=String(data.claims.email||"").toLowerCase();
 const allow=(process.env.PORTIFY_ADMIN_EMAILS||"").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean);
 if(!allow.includes(email))return NextResponse.json({error:"Forbidden"},{status:403});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return NextResponse.json({error:"Set server-only SUPABASE_SERVICE_ROLE_KEY and install the admin analytics migration."},{status:503});
 const db=createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
 const adminEmails=(process.env.PORTIFY_ADMIN_EMAILS||"").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean);
 const authList:any[]=[];
 for(let page=1;page<=20;page++){
  const result=await db.auth.admin.listUsers({page,perPage:1000});
  if(result.error)return NextResponse.json({error:`Could not read Supabase Auth users: ${result.error.message}`},{status:503});
  authList.push(...result.data.users);
  if(result.data.users.length<1000)break;
 }
 // Backfill profiles for existing Auth users before counting. This fixes projects
 // where the profile trigger was installed after the first student registered.
 for(let offset=0;offset<authList.length;offset+=500){
  const usersBatch=authList.slice(offset,offset+500);
  const existingResult=await db.from("profiles").select("id,full_name").in("id",usersBatch.map(user=>user.id));
  if(existingResult.error)return NextResponse.json({error:`Could not read student profiles. Run supabase/INSTALL-ADMIN-PORTAL.sql. ${existingResult.error.message}`},{status:503});
  const existingNames=new Map((existingResult.data||[]).map(profile=>[profile.id,profile.full_name||""]));
  const batch=usersBatch.map(user=>({
   id:user.id,created_at:user.created_at,
   full_name:String(user.user_metadata?.full_name||existingNames.get(user.id)||"").trim().slice(0,160),
   role:adminEmails.includes(String(user.email||"").toLowerCase())?"admin":"user",
  }));
  if(batch.length){const{error:profileSyncError}=await db.from("profiles").upsert(batch,{onConflict:"id"});if(profileSyncError)return NextResponse.json({error:`Could not sync account profiles. Run supabase/INSTALL-ADMIN-PORTAL.sql. ${profileSyncError.message}`},{status:503});}
 }
 const [users,profileRows,portfolios,published,drafts,views,downloads,portfolioRows,viewRows,downloadRows,activityRows,reports,userReports,verifications,themes] = await Promise.all([
  db.from("profiles").select("id",{count:"exact",head:true}),
  allRows(db.from("profiles").select("id,full_name,created_at").order("created_at",{ascending:false})),
  db.from("portfolios").select("id",{count:"exact",head:true}),
  db.from("portfolios").select("id",{count:"exact",head:true}).eq("status","published"),
  db.from("portfolios").select("id",{count:"exact",head:true}).in("status",["draft","unpublished"]),
  db.from("portfolio_views").select("id",{count:"exact",head:true}),
  db.from("portfolio_downloads").select("id",{count:"exact",head:true}),
  allRows(db.from("portfolios").select("id,owner_id,title,theme,status,created_at,published_at,data").order("created_at",{ascending:false})),
  allRows(db.from("portfolio_views").select("portfolio_id,viewed_at").order("viewed_at",{ascending:false})),
  allRows(db.from("portfolio_downloads").select("owner_id,portfolio_id,downloaded_at").order("downloaded_at",{ascending:false})),
  allRows(db.from("user_activity").select("user_id,created_at").order("created_at",{ascending:false})),
  db.from("portfolio_reports").select("id",{count:"exact",head:true}).eq("status","pending"),
  db.from("user_reports").select("id",{count:"exact",head:true}).eq("status","pending"),
  db.from("student_verification_requests").select("id",{count:"exact",head:true}).eq("status","pending"),
  db.from("portify_themes").select("id,name,active"),
 ]);
 const err=[users,profileRows,portfolios,published,drafts,views,downloads,portfolioRows,viewRows,downloadRows,activityRows,reports,userReports,verifications,themes].find(x=>x.error)?.error;
 if(err){const missing=/schema cache|could not find the table|relation .* does not exist/i.test(err.message);try{await db.from("admin_notifications").insert({title:"System analytics alert",body:missing?"Admin analytics database tables are missing.":`Analytics query failed: ${err.message}`,channel:"system",status:"published"});}catch{/* alert logging is best-effort */}return NextResponse.json({error:missing?"Admin analytics tables are missing. Run supabase/INSTALL-ADMIN-PORTAL.sql in Supabase SQL Editor.":err.message},{status:missing?503:500});}
 const now=Date.now(),day=86400000;
 const active=(n:number)=>authList.filter(u=>!adminEmails.includes(String(u.email||"").toLowerCase())&&u.last_sign_in_at&&now-new Date(u.last_sign_in_at).getTime()<=n*day).length;
 const allUserRows=profileRows.data||[],adminIds=new Set(authList.filter(u=>adminEmails.includes(String(u.email||"").toLowerCase())).map(u=>u.id)),userRows=allUserRows.filter(u=>!adminIds.has(u.id)),pRows=portfolioRows.data||[],vRows=viewRows.data||[],dRows=downloadRows.data||[];
 const monthKey=(d:string)=>String(d||"").slice(0,7);
 const baseDate=new Date(); const months=Array.from({length:12},(_,i)=>new Date(Date.UTC(baseDate.getUTCFullYear(),baseDate.getUTCMonth()-(11-i),1)).toISOString().slice(0,7));
 const countByMonth=(rows:any[],field:string)=>Object.fromEntries(months.map(m=>[m,rows.filter(r=>monthKey(r[field])===m).length]));
 const themeCounts:Record<string,number>={}; const viewCounts=new Map<string,number>(); const downloadCounts=new Map<string,number>();
 for(const p of pRows)themeCounts[p.theme||"unknown"]=(themeCounts[p.theme||"unknown"]||0)+1;
 for(const v of vRows)viewCounts.set(v.portfolio_id,(viewCounts.get(v.portfolio_id)||0)+1);
 for(const d of dRows)downloadCounts.set(d.portfolio_id,(downloadCounts.get(d.portfolio_id)||0)+1);
 const topViewed=pRows.map(p=>({id:p.id,title:p.title,theme:p.theme,views:viewCounts.get(p.id)||0,status:p.status})).sort((a,b)=>b.views-a.views).slice(0,6);
 const completed=(p:any)=>{const d=p.data||{};const checks=[!!(d.fullName||d.full_name),!!(d.headline),!!(d.bio),Array.isArray(d.skills)&&d.skills.length>0,Array.isArray(d.education)&&d.education.length>0,Array.isArray(d.projects)&&d.projects.length>0,!!(d.email),Array.isArray(d.socialLinks)&&d.socialLinks.length>0];return checks.filter(Boolean).length/checks.length;};
 const completion=pRows.length?Math.round(pRows.reduce((s,p)=>s+completed(p),0)/pRows.length*100):0;
 const usersWithPortfolio=new Set(pRows.filter(p=>!adminIds.has(p.owner_id)).map(p=>p.owner_id)).size,publishedOwners=new Set(pRows.filter(p=>p.status==="published"&&!adminIds.has(p.owner_id)).map(p=>p.owner_id)).size;
 const thisMonth=months[11],lastMonth=months[10],elapsedDays=new Date().getUTCDate(),thisUsers=userRows.filter(u=>monthKey(u.created_at)===thisMonth).length,lastUsers=userRows.filter(u=>monthKey(u.created_at)===lastMonth&&new Date(u.created_at).getUTCDate()<=elapsedDays).length;
 const growth=lastUsers?Math.round((thisUsers-lastUsers)/lastUsers*100):thisUsers?100:0;
 const activity=activityRows.data||[], cohortStart=new Date();cohortStart.setDate(1);cohortStart.setMonth(cohortStart.getMonth()-1);
 const cohort=userRows.filter(u=>new Date(u.created_at)>=cohortStart);
 const cohortIds=new Set(cohort.map(u=>u.id)); const retained=new Set(activity.filter(a=>new Date(a.created_at)>=new Date(Date.now()-30*day)&&cohortIds.has(a.user_id)).map(a=>a.user_id)).size;
 const retention=cohort.length?Math.round(retained/cohort.length*100):0;
 const userMap=new Map(userRows.map(u=>[u.id,u.full_name]));
 const recentUsers=[...userRows].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,8).map(u=>({id:u.id,full_name:u.full_name,created_at:u.created_at}));
 const recentPortfolios=pRows.slice(0,8).map(p=>({id:p.id,title:p.title,theme:p.theme,status:p.status,created_at:p.created_at,ownerName:userMap.get(p.owner_id)||"Student"}));
 const topTheme=Object.entries(themeCounts).sort((a,b)=>b[1]-a[1])[0]||null;
 return NextResponse.json({source:"supabase",generatedAt:new Date().toISOString(),
 totals:{users:Math.max(0,(users.count??allUserRows.length)-adminIds.size),activeUsers7d:active(7),activeUsers30d:active(30),activeUsers90d:active(90),portfolios:portfolios.count||0,published:published.count||0,drafts:drafts.count||0,views:views.count||0,downloads:downloads.count||0,usersWithPortfolio,publishedOwners},
 userGrowth:countByMonth(userRows,"created_at"),portfolioGrowth:countByMonth(pRows,"created_at"),downloadGrowth:countByMonth(dRows,"downloaded_at"),viewsGrowth:countByMonth(vRows,"viewed_at"),
 themeCounts,topTheme:topTheme?{name:topTheme[0],count:topTheme[1]}:null,topViewed,completionRate:completion,retentionRate:retention,userGrowthRate:growth,
 conversion:{registered:userRows.length,created:usersWithPortfolio,published:publishedOwners,registrationToCreation:userRows.length?Math.round(usersWithPortfolio/userRows.length*100):0,creationToPublish:usersWithPortfolio?Math.round(publishedOwners/usersWithPortfolio*100):0},
 pendingReports:(reports.count||0)+(userReports.count||0),pendingVerifications:verifications.count||0,themeCatalog:themes.data||[],recentUsers,recentPortfolios});
}
