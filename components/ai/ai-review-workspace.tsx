"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Mode = "resume" | "portfolio";
type Row = { id:string; file_name?:string; portfolio_url?:string; ats_score?:number; portfolio_score?:number; analysis:any; created_at:string };
const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
function Score({value,label}:{value:number;label:string}) {
  const score = Math.max(0,Math.min(100,Number(value)||0));
  return <div className="flex items-center gap-4"><div className="relative grid h-28 w-28 shrink-0 place-items-center rounded-full" style={{background:`conic-gradient(#4f46e5 ${score*3.6}deg,#e8edf5 0deg)`}}><div className="grid h-[88px] w-[88px] place-items-center rounded-full bg-white"><div className="text-center"><div className="text-3xl font-bold text-slate-900">{score}</div><div className="text-[10px] uppercase tracking-wide text-slate-500">/ 100</div></div></div></div><div><p className="text-sm font-semibold text-slate-900">{label}</p><p className="mt-1 text-sm text-slate-500">{score>=80?"Strong foundation":score>=60?"Good progress":"Needs improvement"}</p><div className="mt-3 h-2 w-40 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{width:`${score}%`}}/></div></div></div>;
}
function Section({title,children}:{title:string;children:React.ReactNode}) { return <section className={card}><h3 className="mb-4 text-base font-bold text-slate-900">{title}</h3>{children}</section>; }
function Items({items,empty}:{items:any[];empty:string}) { if(!Array.isArray(items)||!items.length)return <p className="text-sm text-slate-500">{empty}</p>; return <div className="space-y-3">{items.map((item:any,i)=><div key={i} className="rounded-xl bg-slate-50 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{item.title||item.skill||item.section||item.project||item.category||item.original||`Finding ${i+1}`}</p>{item.priority&&<span className={`rounded-full px-2 py-1 text-[10px] font-bold ${item.priority==="High"?"bg-rose-100 text-rose-700":item.priority==="Medium"?"bg-amber-100 text-amber-700":"bg-emerald-100 text-emerald-700"}`}>{item.priority}</span>}</div><p className="mt-1 text-sm leading-6 text-slate-600">{item.detail||item.reason||item.whyItMatters||item.recommendation||item.suggestion||item.feedback||item.howToImprove||item.strength||item.gap||""}</p>{item.original&&<p className="mt-2 text-xs text-slate-500">Original: “{item.original}” → “{item.suggestion}”</p>}</div>)}</div>; }
function AnalysisView({mode,data}:{mode:Mode;data:any}) {
 const sections = mode==="resume" ? [
  ["Strengths",data.strengths],["Missing skills",data.missingSkills],["Grammar & wording",data.grammarMistakes],["Improvement suggestions",data.improvementSuggestions],["Keyword coverage",[{title:"Matched keywords",detail:(data.keywordCoverage?.matched||[]).join(", ")},{title:"Potentially missing keywords",detail:(data.keywordCoverage?.missing||[]).join(", ")}]],["Section score breakdown",data.sectionScores]
 ] : [
  ["Missing portfolio sections",data.missingSections],["Projects to highlight",data.projectHighlights],["Project feedback",data.projectFeedback],["Recruiter perspective",data.recruiterFeedback],["Action plan",data.actionPlan],["Positive signals", (data.goodSignals||[]).map((x:string)=>({title:x}))],["Review limitations",(data.limitations||[]).map((x:string)=>({title:x}))]
 ];
 return <div className="space-y-5">
  <div className={`${card} flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between`}><Score value={mode==="resume"?data.atsScore:data.portfolioScore} label={mode==="resume"?"Estimated ATS compatibility":"Portfolio readiness score"}/><div className="max-w-xl"><p className="text-sm font-semibold text-slate-900">{mode==="resume"?"Resume analysis":"Recruiter overview"}</p><p className="mt-1 text-sm leading-6 text-slate-600">{data.summary||data.recruiterSummary||data.firstImpression}</p></div></div>
  {mode==="resume"&&<Section title="Visual section breakdown"><div className="space-y-3">{(data.sectionScores||[]).map((s:any,i:number)=><div key={i}><div className="mb-1 flex justify-between text-xs"><span className="font-medium text-slate-700">{s.section}</span><span className="font-semibold text-slate-600">{s.score}/100</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{width:`${Math.max(0,Math.min(100,Number(s.score)||0))}%`}}/></div></div>)}</div></Section>}
  {mode==="portfolio"&&<Section title="Recruiter perspective scorecard"><div className="space-y-4">{(data.recruiterFeedback||[]).map((item:any,i:number)=><div key={i}><div className="mb-1 flex justify-between gap-3 text-xs"><span className="font-medium text-slate-700">{item.category}</span><span className="font-semibold text-slate-600">{item.rating}/100</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-violet-500" style={{width:`${Math.max(0,Math.min(100,Number(item.rating)||0))}%`}}/></div><p className="mt-1 text-xs leading-5 text-slate-500">{item.feedback}</p></div>)}</div></Section>}
  <div className="grid gap-4 lg:grid-cols-2">{sections.map(([title,items]:any)=><Section key={title} title={title}><Items items={items||[]} empty="No notable findings in this section."/></Section>)}</div>
  <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">{data.disclaimer||"This is an AI-assisted review, not a hiring decision. Recommendations should be checked for accuracy."}</p>
 </div>;
}
export default function AIReviewWorkspace({mode}:{mode:Mode}) {
 const isResume=mode==="resume";
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<any>(null),[history,setHistory]=useState<Row[]>([]),[loading,setLoading]=useState(true);
 const endpoint=isResume?"/api/ai/resume":"/api/ai/portfolio";
 async function loadHistory(){setLoading(true);try{const r=await fetch(endpoint,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load history");setHistory(d.history||[]);}catch(e:any){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{loadHistory()},[endpoint]);
 const count=useMemo(()=>history.length,[history]);
 async function analyze(){
  setBusy(true);setError("");setResult(null);
  try{
   let payload:any;
   if(isResume){
    if(!file)throw new Error("Choose a PDF or TXT resume first.");
    if(file.size>2*1024*1024)throw new Error("Maximum file size is 2 MB for the Gemini Free Tier setup.");
    if(!["application/pdf","text/plain"].includes(file.type))throw new Error("Only PDF or TXT files are supported.");
    const base64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.onerror=()=>reject(new Error("Could not read file"));reader.readAsDataURL(file)});
    payload={fileName:file.name,mimeType:file.type,fileData:base64};
   } else {if(!url.trim())throw new Error("Enter your published portfolio URL.");payload={url:url.trim()};}
   const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Analysis failed.");
   setResult(data.analysis);await loadHistory();
  }catch(e:any){setError(e.message||"Something went wrong.");}finally{setBusy(false);}
 }
 async function openHistory(row:Row){setResult(row.analysis);setError("");}
 return <main className="min-h-screen bg-[#f8fafc] px-4 py-8 text-slate-900 sm:px-6"><div className="mx-auto max-w-6xl">
  <div className="mb-7 flex flex-wrap items-center justify-between gap-3"><div><Link href="/dashboard" className="text-sm font-medium text-indigo-700 hover:underline">← Back to dashboard</Link><p className="mt-4 text-xs font-bold uppercase tracking-[.18em] text-indigo-600">Portify BD · Career intelligence</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{isResume?"AI Resume Analyzer":"AI Portfolio Review"}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{isResume?"Upload your CV to get an estimated ATS score, skill gap review, grammar checks and practical improvements.":"Submit your published portfolio URL for a structured recruiter-perspective review of its content and projects."}</p></div><span className="rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">Gemini powered</span></div>
  <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
   <div className="space-y-5">
    <section className={card}><h2 className="text-lg font-bold">{isResume?"Upload your resume":"Review your portfolio"}</h2><p className="mt-1 text-sm text-slate-500">{isResume?"PDF or TXT · Maximum 2 MB":"Use a public portfolio page URL that can be opened without signing in."}</p>
     {isResume?<label className="mt-5 flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-9 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40"><span className="text-3xl">▤</span><span className="mt-3 text-sm font-semibold text-slate-800">{file?file.name:"Choose your CV file"}</span><span className="mt-1 text-xs text-slate-500">Click to browse PDF or TXT</span><input type="file" accept=".pdf,.txt,application/pdf,text/plain" className="sr-only" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>:<div className="mt-5"><label className="mb-2 block text-xs font-semibold text-slate-700">Public portfolio URL</label><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://yourname.portifybd.com" className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"/></div>}
     {error&&<p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
     <button disabled={busy} onClick={analyze} className="mt-5 w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{busy?"Analyzing with Gemini…":isResume?"Analyze my resume":"Review my portfolio"}</button>
     <p className="mt-3 text-[11px] leading-5 text-slate-500">Free Tier protection: up to 2 AI analyses per account in 24 hours, at least 60 seconds apart. The whole project is capped at 10 analyses per 24 hours to reduce quota exhaustion. Resume files are limited to 2 MB and reports are kept concise. Saved reports are private to your Portify BD account. CV and portfolio content is sent to Google Gemini Free Tier and may be used by Google to improve its products; do not upload sensitive identity documents or confidential information.</p>
    </section>
    {result&&<div><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Your analysis report</h2><button onClick={()=>setResult(null)} className="text-xs font-semibold text-indigo-700">Close report</button></div><AnalysisView mode={mode} data={result}/></div>}
   </div>
   <aside className={`${card} lg:sticky lg:top-6`}><div className="flex items-center justify-between"><h2 className="font-bold">Recent analyses</h2><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold">{count}</span></div>{loading?<p className="mt-4 text-sm text-slate-500">Loading history…</p>:history.length?<div className="mt-4 space-y-2">{history.map(row=><button key={row.id} onClick={()=>openHistory(row)} className="w-full rounded-xl border border-slate-100 p-3 text-left transition hover:border-indigo-200 hover:bg-indigo-50/40"><p className="truncate text-sm font-semibold">{row.file_name||row.portfolio_url||"Analysis"}</p><div className="mt-1 flex justify-between text-xs text-slate-500"><span>{new Date(row.created_at).toLocaleDateString()}</span><span className="font-bold text-indigo-700">{row.ats_score??row.portfolio_score??0}/100</span></div></button>)}</div>:<p className="mt-4 text-sm leading-6 text-slate-500">Your saved reports will appear here after your first analysis.</p>}</aside>
  </div>
 </div></main>;
}
