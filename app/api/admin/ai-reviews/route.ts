import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

export async function GET() {
  const auth = await createClient();
  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user || !isConfiguredAdminEmail(user.email)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Configure SUPABASE_SERVICE_ROLE_KEY on the server." }, { status: 503 });
  const db = createAdminClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const [resumeCount, portfolioCount, resumeRows, portfolioRows] = await Promise.all([
    db.from("ai_resume_analyses").select("id", { count: "exact", head: true }),
    db.from("ai_portfolio_reviews").select("id", { count: "exact", head: true }),
    db.from("ai_resume_analyses").select("id,user_id,file_name,ats_score,created_at").order("created_at", { ascending: false }).limit(100),
    db.from("ai_portfolio_reviews").select("id,user_id,portfolio_url,portfolio_score,created_at").order("created_at", { ascending: false }).limit(100)
  ]);
  const issue = [resumeCount.error, portfolioCount.error, resumeRows.error, portfolioRows.error].find(Boolean);
  if (issue) return NextResponse.json({ error: `Could not load AI review data. Run supabase/ai-career-review.sql. ${issue.message}` }, { status: 503 });
  const ids = [...new Set([...(resumeRows.data||[]).map(x=>x.user_id),...(portfolioRows.data||[]).map(x=>x.user_id)])];
  const { data: profiles } = ids.length ? await db.from("profiles").select("id,full_name").in("id", ids) : { data: [] as any[] };
  const names = new Map((profiles||[]).map(p=>[p.id,p.full_name||"Student"]));
  return NextResponse.json({
    totals: { resumes: resumeCount.count || 0, portfolios: portfolioCount.count || 0, total: (resumeCount.count||0)+(portfolioCount.count||0) },
    resumes: (resumeRows.data||[]).map(x=>({...x,student_name:names.get(x.user_id)||"Student"})),
    portfolios: (portfolioRows.data||[]).map(x=>({...x,student_name:names.get(x.user_id)||"Student"}))
  }, { headers: { "Cache-Control": "no-store" } });
}
