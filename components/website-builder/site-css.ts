/* One stylesheet for every design. It is scoped to .pw so it can sit next to the editor UI,
   and it is embedded as-is in exported HTML. Layout adapts to the width of .pw-root (container queries),
   so the editor's device preview and a real phone behave the same. */
export const SITE_CSS = String.raw`
.pw-root{container-type:inline-size;container-name:pw;width:100%}
.pw,.pw *{box-sizing:border-box}
.pw{--r:14px;--sp:1;--maxw:1080px;--pad:88px;font-family:var(--pw-body);color:var(--ink);background:var(--bg);line-height:1.65;font-size:16px;-webkit-font-smoothing:antialiased;position:relative;overflow-x:clip}
.pw[data-mode=light]{--bg:#fff;--bg2:#f5f6fa;--ink:#14161f;--ink2:#575d70;--line:#e4e6ee;--card:#fff}
.pw[data-mode=dark]{--bg:#0b0c13;--bg2:#12131d;--ink:#f1f2f8;--ink2:#a3a8bd;--line:#262a3b;--card:#161827}
.pw[data-radius=sharp]{--r:2px}.pw[data-radius=soft]{--r:14px}.pw[data-radius=round]{--r:26px}
.pw[data-density=compact]{--pad:56px}.pw[data-density=cozy]{--pad:88px}.pw[data-density=airy]{--pad:128px}
.pw[data-width=narrow]{--maxw:860px}.pw[data-width=wide]{--maxw:1280px}
.pw :where(h1,h2,h3,p,figure,blockquote,dl,dd,ul){margin:0}
.pw :where(a){color:inherit;text-decoration:none}
.pw :where(h1,h2,h3,strong,b){font-family:var(--pw-head);letter-spacing:-.02em;line-height:1.12;color:inherit;font-weight:700}
.pw .pw-cover{width:100%;height:100%;display:block;object-fit:cover}
.pw-in{max-width:var(--maxw);margin-inline:auto;padding-inline:28px}
.pw-s{background:var(--sbg,transparent);color:var(--sfg,var(--ink));padding-block:calc(var(--pad)*var(--sp));scroll-margin-top:calc(var(--pw-top,0px) + 70px)}
.sp-compact{--sp:.6}.sp-airy{--sp:1.4}
.tone-alt{--sbg:var(--bg2)}
.tone-accent{--sbg:var(--accent);--sfg:var(--on);--ink:var(--on);--ink2:color-mix(in srgb,var(--on) 78%,transparent);--line:color-mix(in srgb,var(--on) 28%,transparent);--card:color-mix(in srgb,var(--on) 10%,transparent)}
.tone-dark{--sbg:#0b0c13;--sfg:#f1f2f8;--ink:#f1f2f8;--ink2:#a3a8bd;--line:#2a2e42;--card:#161827}
.al-center .pw-head,.al-center .pw-lead,.al-center .pw-actions{text-align:center;margin-inline:auto;justify-content:center}.al-right .pw-head{text-align:right;margin-left:auto}
.pw-head{margin-bottom:40px;max-width:760px}
.pw-eyebrow{font-size:13px;font-weight:700;color:var(--accent);margin-bottom:12px;letter-spacing:.02em}
.tone-accent .pw-eyebrow{color:var(--on);opacity:.85}
.pw-h1{font-size:clamp(38px,7cqi,76px);margin-bottom:20px}
.pw-h2{font-size:clamp(28px,4.4cqi,46px)}
.pw-h3{font-size:19px;margin-bottom:4px}
.pw-lead{font-size:clamp(17px,2cqi,20px);color:var(--ink2);max-width:62ch;white-space:pre-line}
.pw-p{color:var(--ink2);font-size:15px;white-space:pre-line;margin-top:8px}
.pw-sub{color:var(--ink2);font-size:13px;font-weight:600}
.pw-head+.pw-lead,.pw-lead+.pw-chips,.pw-lead+.pw-cards,.pw-lead+.pw-tl,.pw-lead+.pw-facts,.pw-lead+.pw-bars{margin-top:-14px;margin-bottom:30px}
.pw-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.pw-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:13px 22px;border-radius:var(--r);background:var(--accent);color:var(--on);font:700 15px var(--pw-body);border:0;cursor:pointer;transition:transform .2s,box-shadow .2s,filter .2s}
.pw-btn:hover{transform:translateY(-2px);box-shadow:0 12px 24px -12px var(--accent)}
.pw-btn.pw-ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line)}.pw-btn.pw-ghost:hover{box-shadow:inset 0 0 0 1.5px var(--ink);}
.tone-accent .pw-btn{background:var(--on);color:var(--accent)}
.pw-card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:24px;transition:transform .25s,border-color .25s,box-shadow .25s}
.pw-card:hover{transform:translateY(-4px);border-color:color-mix(in srgb,var(--accent) 50%,var(--line))}
.pw-cards{display:grid;gap:20px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.pw-chips{display:flex;flex-wrap:wrap;gap:10px}.pw-chips span{padding:8px 16px;border-radius:99px;border:1px solid var(--line);background:var(--card);font-size:14px;font-weight:600}
.pw-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}.pw-tags span{font-size:12px;font-weight:600;color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,transparent);padding:3px 10px;border-radius:99px}
.tone-accent .pw-tags span{color:var(--on);background:color-mix(in srgb,var(--on) 16%,transparent)}
.pw-more{display:inline-flex;gap:6px;margin-top:16px;font-weight:700;font-size:14px;color:var(--accent)}.pw-more b{transition:transform .2s}.pw-card:hover .pw-more b{transform:translateX(4px)}
.pw-num{font:800 13px var(--pw-head);color:var(--accent);letter-spacing:.08em}
.pw-ph{display:grid;place-items:center;width:100%;height:100%;font:800 44px var(--pw-head);color:color-mix(in srgb,var(--accent) 55%,var(--ink));background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 22%,var(--bg2)),color-mix(in srgb,var(--accent) 6%,var(--bg2)))}
/* hero */
.pw-hero{display:grid;gap:56px;align-items:center;grid-template-columns:1.15fr .85fr}
.v-center .pw-hero,.v-left .pw-hero{grid-template-columns:1fr}.v-center .pw-hero{text-align:center}.v-center .pw-actions,.v-center .pw-soc{justify-content:center}.v-center .pw-lead{margin-inline:auto}
.v-left .pw-hero-media,.v-center .pw-hero-media:empty{display:none}.v-center .pw-hero-media{max-width:420px;margin-inline:auto}
.pw-hero-media{aspect-ratio:1/1;border-radius:var(--r);overflow:hidden;background:var(--bg2);display:grid;place-items:center}
.side-none .pw-hero-media:has(.pw-portrait){border-radius:50%;max-width:340px;justify-self:center}
.pw-portrait{display:grid;place-items:center;width:100%;height:100%;object-fit:cover}
.pw-avatar{width:44px;height:44px;border-radius:50%;object-fit:cover;flex:none}
.pw-avatar-ph{display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),color-mix(in srgb,var(--accent) 50%,#000));color:var(--on);font:800 16px var(--pw-head)}
.pw-portrait.pw-avatar-ph{font-size:min(120px,18cqi);border-radius:0}
.pw-soc{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:24px}.pw-soc a{font-size:14px;font-weight:600;color:var(--ink2);border-bottom:1.5px solid transparent;transition:color .2s,border-color .2s}.pw-soc a:hover{color:var(--accent);border-color:var(--accent)}
/* about, media */
.pw-split{display:grid;gap:56px;align-items:center;grid-template-columns:1fr 1fr}.side-left .pw-split,.side-right .pw-split{grid-template-columns:1.1fr .9fr}.side-left .pw-split{grid-template-columns:.9fr 1.1fr}
.pw-media{overflow:hidden;border-radius:var(--r);width:100%}.shape-circle{border-radius:50%;aspect-ratio:1;height:auto!important;max-width:420px;margin-inline:auto}.shape-square{border-radius:0}
.pw-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px;margin-top:28px}.pw-facts div{border-top:2px solid var(--accent);padding-top:10px}.pw-facts dt{font-size:12px;font-weight:700;color:var(--ink2)}.pw-facts dd{font-weight:600;margin-top:2px}
.v-stacked .pw-split{grid-template-columns:1fr}
/* skills */
.pw-bars{display:grid;gap:18px 40px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}.pw-bar p{display:flex;justify-content:space-between;font-weight:600;font-size:14px;margin-bottom:8px}.pw-bar em{font-style:normal;color:var(--ink2)}
.pw-bar>span{display:block;height:8px;border-radius:99px;background:var(--line);overflow:hidden}.pw-bar>span>i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--accent),color-mix(in srgb,var(--accent) 55%,#fff))}
/* projects */
.pw-proj{padding:0;overflow:hidden;display:flex;flex-direction:column}.pw-card-media{position:relative;aspect-ratio:16/10;overflow:hidden;background:var(--bg2)}.pw-card-media .pw-num{position:absolute;left:14px;top:12px;background:var(--bg);padding:4px 10px;border-radius:99px;color:var(--ink)}
.pw-card-body{padding:22px}.pw-proj .pw-sub{margin-bottom:6px}.pw-proj .pw-h3{font-size:21px}
.v-list .pw-cards{grid-template-columns:1fr;gap:0}.v-list .pw-proj{flex-direction:row;align-items:stretch;border-radius:0;border-width:1px 0 0;background:transparent;padding:26px 0;gap:32px}.v-list .pw-proj:last-child{border-bottom-width:1px}.v-list .pw-proj:hover{transform:none;padding-left:12px}
.v-list .pw-card-media{width:260px;flex:none;aspect-ratio:4/3;border-radius:var(--r);order:2}.v-list .pw-card-body{padding:0;flex:1;align-self:center}.v-list .pw-card-media .pw-num{display:none}
.v-featured .pw-cards{grid-template-columns:repeat(2,1fr)}.v-featured .pw-proj:first-child{grid-column:1/-1;flex-direction:row}.v-featured .pw-proj:first-child .pw-card-media{width:58%;aspect-ratio:auto;min-height:320px}.v-featured .pw-proj:first-child .pw-card-body{align-self:center;padding:34px}
/* timeline */
.pw-tl{display:grid;gap:0;position:relative;max-width:820px}.pw-tli{display:grid;grid-template-columns:170px 1fr;gap:24px;position:relative;padding:0 0 34px 28px}
.pw-tli::before{content:"";position:absolute;left:5px;top:12px;bottom:-2px;width:2px;background:var(--line)}.pw-tli:last-child::before{display:none}
.pw-dot{position:absolute;left:0;top:7px;width:12px;height:12px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 22%,transparent)}
.pw-date{font-size:13px;font-weight:700;color:var(--ink2)}
.v-cards.k-experience .pw-tli,.v-cards.k-education .pw-tli{display:block;padding:22px;border:1px solid var(--line);border-radius:var(--r);background:var(--card)}.v-cards .pw-dot,.v-cards .pw-tli::before{display:none}.v-cards .pw-date{margin-bottom:8px;color:var(--accent)}
/* services, quotes, stats */
.pw-svc .pw-num{display:block;margin-bottom:18px}.pw-price{margin-top:16px;font-weight:800;color:var(--accent)}
.v-list.k-services .pw-cards{grid-template-columns:1fr;gap:0}.v-list.k-services .pw-svc{display:grid;grid-template-columns:60px 1fr 2fr auto;gap:20px;align-items:baseline;border-radius:0;border-width:1px 0 0;background:transparent;padding:22px 0}.v-list.k-services .pw-svc:hover{transform:none}.v-list.k-services .pw-svc .pw-num{margin:0}.v-list.k-services .pw-p,.v-list.k-services .pw-price{margin:0}
.pw-q{margin:0}.pw-mark{display:block;font:800 54px/0.7 var(--pw-head);color:var(--accent);margin-bottom:10px}.pw-quote{font-size:17px;font-weight:500;white-space:pre-line}.pw-q figcaption{margin-top:18px;display:grid}.pw-who{font-size:15px}.pw-role{font-size:13px;color:var(--ink2)}
.v-quote .pw-cards{grid-template-columns:1fr;max-width:820px}.v-quote .pw-q{border:0;background:transparent;padding:0}.v-quote .pw-quote{font:600 clamp(22px,3.4cqi,34px)/1.35 var(--pw-head)}
.pw-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:20px}.pw-stat{display:grid;gap:4px;padding:6px 0}.pw-big{font-size:clamp(34px,5cqi,54px);color:var(--accent)}.pw-lab{color:var(--ink2);font-size:14px;font-weight:600}
.v-cards.k-stats .pw-stat{padding:24px;border:1px solid var(--line);border-radius:var(--r);background:var(--card)}
.k-stats{padding-block:calc(var(--pad)*var(--sp)*.55)}
/* gallery */
.pw-shot{position:relative;aspect-ratio:4/3;border-radius:var(--r);overflow:hidden;background:var(--bg2);margin:0}.pw-shot .pw-ph{font-size:0}.pw-shot figcaption{position:absolute;inset:auto 0 0;padding:28px 16px 14px;font-size:13px;font-weight:600;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.65))}
.k-gallery .pw-cards{gap:14px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
.v-masonry.k-gallery .pw-cards{display:block;column-count:3;column-gap:14px}.v-masonry .pw-shot{break-inside:avoid;margin-bottom:14px}.v-masonry .pw-shot:nth-child(3n+1){aspect-ratio:3/4}.v-masonry .pw-shot:nth-child(3n+2){aspect-ratio:1}
/* cta, contact */
.k-cta .pw-in{text-align:center}.k-cta .pw-head{margin-inline:auto}.k-cta .pw-lead{margin-inline:auto}.k-cta .pw-actions{justify-content:center}
.v-banner.k-cta .pw-in{padding:56px 28px}
.pw-contact{display:grid;gap:40px;grid-template-columns:1fr 1fr;align-items:start}.pw-clist{display:grid;gap:12px}
.pw-cline{display:grid;gap:2px;padding:16px 18px;border:1px solid var(--line);border-radius:var(--r);background:var(--card)}.pw-cline span{font-size:12px;font-weight:700;color:var(--ink2)}.pw-cline b{font-size:17px;word-break:break-word}a.pw-cline:hover{border-color:var(--accent)}
.v-simple .pw-contact{grid-template-columns:1fr}
.pw-form{display:grid;gap:14px}.pw-form label{display:grid;gap:6px;font-size:13px;font-weight:700}.pw-form :where(input,textarea){font:500 15px var(--pw-body);padding:12px 14px;border-radius:var(--r);border:1px solid var(--line);background:var(--card);color:var(--ink);width:100%}.pw-form :where(input,textarea):focus{outline:2px solid var(--accent);outline-offset:1px}.pw-form .pw-btn{justify-self:start}
.pw-root:not(#_) .pw-form :is(input,textarea){background:var(--card)!important;color:var(--ink)!important;border:1px solid var(--line)!important;box-shadow:none!important;font:500 15px var(--pw-body)!important;border-radius:var(--r)!important}
.pw-root:not(#_) .pw-form button{font-family:var(--pw-body)}
/* nav, footer */
.pw-nav{position:sticky;top:var(--pw-top,0px);z-index:20;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.pw-nav-in{max-width:var(--maxw);margin-inline:auto;padding:12px 28px;display:flex;align-items:center;gap:28px}
.pw-id{display:flex;align-items:center;gap:12px;margin-right:auto;min-width:0}.pw-id .pw-avatar{display:none}.pw-brand{display:block;font-size:17px}.pw-brand-role{display:none;font-size:13px;color:var(--ink2)}
.pw-links{display:flex;flex-wrap:wrap;gap:4px 22px}.pw-links a{font-size:14px;font-weight:600;color:var(--ink2);transition:color .2s}.pw-links a:hover{color:var(--accent)}
.pw-nav-cta{padding:9px 18px;border-radius:var(--r);background:var(--accent);color:var(--on);font-size:14px;font-weight:700}.pw-side-soc{display:none}
.pw-foot{border-top:1px solid var(--line);padding:30px 0;font-size:13px;color:var(--ink2)}.pw-foot .pw-in{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
.pw-edit{outline:none;border-radius:4px;transition:box-shadow .15s;min-width:2ch}.pw-edit:hover{box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 35%,transparent)}.pw-edit:focus{box-shadow:0 0 0 2px var(--accent);background:color-mix(in srgb,var(--accent) 8%,transparent)}.pw-edit:empty::before{content:attr(data-ph);opacity:.45}
.pw[data-edit=on] .pw-s{cursor:pointer;position:relative}.pw[data-edit=on] .pw-s:hover{outline:2px dashed color-mix(in srgb,var(--accent) 55%,transparent);outline-offset:-6px}.pw[data-edit=on] .pw-s[data-selected]{outline:2px solid var(--accent);outline-offset:-6px}
.pw[data-edit=on] .pw-nav{pointer-events:none;position:relative;top:0}
@keyframes pw-rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
.pw[data-anim=on]:not([data-edit=on]) .pw-s .pw-in>*{animation:pw-rise .7s cubic-bezier(.2,.8,.2,1) backwards}
@media (prefers-reduced-motion:reduce){.pw *{animation:none!important;transition:none!important}}
@container pw (max-width:820px){
.pw-hero,.pw-split,.side-left .pw-split,.side-right .pw-split,.pw-contact,.v-featured .pw-cards{grid-template-columns:1fr!important;gap:32px}
.v-featured .pw-proj:first-child{flex-direction:column}.v-featured .pw-proj:first-child .pw-card-media{width:100%;min-height:0;aspect-ratio:16/10}
.v-list .pw-proj{flex-direction:column}.v-list .pw-card-media{width:100%;order:0}.pw-tli{grid-template-columns:1fr;gap:6px}.v-list.k-services .pw-svc{grid-template-columns:1fr;gap:6px}
.v-masonry.k-gallery .pw-cards{column-count:2}.pw-nav-in{flex-wrap:wrap;gap:10px 18px}.pw-links{order:3;width:100%;overflow-x:auto;flex-wrap:nowrap;white-space:nowrap}.pw-hero-media{max-width:340px}
.pw{--pad:56px}.pw-in{padding-inline:20px}}

/* ───── NOVA · developer ───── */
.t-nova{--pw-grid:color-mix(in srgb,var(--ink) 6%,transparent)}
.t-nova[data-mode=dark]{--bg:#070b14;--bg2:#0c1220;--card:#0e1526;--line:#1c2740;--ink2:#93a0bd}
.t-nova .pw-main{background:radial-gradient(60rem 30rem at 85% -5%,color-mix(in srgb,var(--accent) 16%,transparent),transparent),radial-gradient(color-mix(in srgb,var(--ink) 9%,transparent) 1px,transparent 1px) 0 0/24px 24px}
.t-nova :where(h1,h2,h3){font-weight:700}.t-nova .pw-brand::before{content:"> ";color:var(--accent)}.t-nova .pw-eyebrow{font-family:var(--pw-body);text-transform:lowercase;font-size:13px}.t-nova .pw-eyebrow::before{content:"// "}
.t-nova .pw-h1{letter-spacing:-.04em}.t-nova .pw-card{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 6%,var(--card)),var(--card))}.t-nova .pw-card:hover{box-shadow:0 0 0 1px var(--accent),0 18px 50px -24px var(--accent)}
.t-nova .pw-codewin{width:100%;height:100%;background:#050912;border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;align-self:center;color:#cfe3ff;font:500 14px/1.7 var(--pw-body);text-align:left;box-shadow:0 30px 80px -30px var(--accent)}.t-nova .pw-dots{display:flex;gap:6px;margin-bottom:14px}.t-nova .pw-dots i{width:10px;height:10px;border-radius:50%;background:#334155}.t-nova .pw-dots i:first-child{background:#fb7185}.t-nova .pw-dots i:nth-child(2){background:#fbbf24}.t-nova .pw-dots i:nth-child(3){background:#34d399}
.t-nova .pw-codewin pre{margin:0;white-space:pre-wrap;color:#9fc4ff}.t-nova .pw-hero-media{aspect-ratio:auto;background:transparent;overflow:visible;display:block}
.t-nova .pw-chips span{font-family:var(--pw-body);border-radius:6px}.t-nova .pw-btn{box-shadow:0 0 28px -6px var(--accent)}
/* ───── ATELIER · designer ───── */
.t-atelier{--maxw:1180px}.t-atelier[data-mode=light]{--bg:#fff;--bg2:#f4f4f2;--ink:#0d0d0e;--ink2:#5d5d63;--line:#d9d9dc}
.t-atelier :where(h1,h2,h3){font-weight:600;letter-spacing:-.035em}.t-atelier .pw-h1{font-size:clamp(46px,10.5cqi,128px);line-height:.98;max-width:12ch;letter-spacing:-.05em}.t-atelier .pw-lead{font-size:clamp(18px,2.2cqi,24px);max-width:44ch}
.t-atelier .pw-hero{grid-template-columns:1fr}.t-atelier .pw-nav{background:var(--bg);backdrop-filter:none}.t-atelier .pw-links a{color:var(--ink)}.t-atelier .pw-nav-cta{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--ink);border-radius:99px}
.t-atelier .pw-head{display:grid;grid-template-columns:200px 1fr;gap:24px;max-width:none;margin-bottom:56px;border-top:1.5px solid var(--ink);padding-top:18px;align-items:baseline}.t-atelier .pw-head .pw-eyebrow{grid-column:1;margin:0}.t-atelier .pw-head .pw-h2{grid-column:2;font-size:clamp(34px,5.5cqi,68px)}.t-atelier .pw-head:not(:has(.pw-eyebrow)) .pw-h2{grid-column:1/-1}
.t-atelier .pw-eyebrow{color:var(--ink2);font-weight:600}.t-atelier .pw-btn{border-radius:99px}.t-atelier .pw-proj .pw-h3{font-size:clamp(24px,3.4cqi,40px);font-weight:600}.t-atelier .pw-card{background:transparent;border-color:var(--line)}.t-atelier .pw-chips span{border-radius:0;background:transparent;border-color:var(--ink)}.t-atelier .pw-tags span{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}
.t-atelier .pw-ph{font-family:var(--pw-head);font-weight:600;font-size:64px}
@container pw (max-width:820px){.t-atelier .pw-head{grid-template-columns:1fr}.t-atelier .pw-head .pw-h2{grid-column:1}}
/* ───── PULSE · freelancer ───── */
.t-pulse{--bg:#fafaff}.t-pulse[data-mode=light]{--bg:#fafaff;--bg2:#f0f1ff;--line:#e3e5fa}
.t-pulse .pw-nav{position:sticky;top:calc(var(--pw-top,0px) + 14px);margin:14px auto 0;width:min(calc(100% - 28px),980px);border:1px solid var(--line);border-radius:99px;background:color-mix(in srgb,var(--bg) 82%,transparent);box-shadow:0 14px 40px -24px rgba(40,40,120,.4)}.t-pulse .pw-nav-in{padding:8px 10px 8px 24px}.t-pulse .pw-nav-cta{border-radius:99px}
.t-pulse .pw-main{margin-top:-84px}.t-pulse .k-hero{background:linear-gradient(135deg,var(--accent),color-mix(in srgb,var(--accent) 45%,#22d3ee));color:#fff;--ink:#fff;--ink2:rgba(255,255,255,.82);--line:rgba(255,255,255,.3);padding-top:calc(var(--pad)*1.5);padding-bottom:calc(var(--pad)*1.4);border-radius:0 0 48px 48px}
.t-pulse .k-hero .pw-eyebrow{color:#fff;opacity:.85}.t-pulse .k-hero .pw-btn{background:#fff;color:var(--accent)}.t-pulse .k-hero .pw-ghost{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.6)}.t-pulse .k-hero .pw-hero-media{border-radius:var(--r);box-shadow:0 40px 80px -30px rgba(0,0,0,.45);background:rgba(255,255,255,.18)}
.t-pulse .k-stats{margin-top:-56px;padding-block:0;position:relative;z-index:2}.t-pulse .k-stats .pw-stats{background:var(--bg);border:1px solid var(--line);border-radius:var(--r);box-shadow:0 30px 60px -36px rgba(60,60,160,.4);padding:28px}.t-pulse .k-stats .pw-stat{border:0;background:none;padding:0;text-align:center}
.t-pulse .pw-card{box-shadow:0 16px 40px -30px rgba(50,50,150,.5);border-color:transparent}.t-pulse .pw-svc{border-top:4px solid var(--accent)}.t-pulse .pw-h2{font-weight:800}.t-pulse .pw-h2{max-width:20ch}
/* ───── FOLIO · photographer ───── */
.t-folio[data-mode=dark]{--bg:#09090a;--bg2:#111113;--card:#111113;--line:#25252a;--ink2:#a1a1a8}.t-folio :where(h1,h2,h3){font-weight:700;letter-spacing:-.03em}
.t-folio .pw-nav{background:transparent;border:0;position:absolute;inset:0 0 auto 0;backdrop-filter:none}.t-folio .pw-nav-in{justify-content:space-between}.t-folio .pw-links a{text-transform:uppercase;letter-spacing:.14em;font-size:11px;color:#e9e9ee}.t-folio .pw-brand{color:#fff;letter-spacing:.1em;text-transform:uppercase;font-size:14px}.t-folio .pw-nav-cta{background:transparent;box-shadow:inset 0 0 0 1px #fff;color:#fff;border-radius:0}.t-folio .pw-id{margin-right:0}
.t-folio .k-hero{min-height:min(92vh,780px);display:grid;align-items:end;--ink:#fff;--ink2:rgba(255,255,255,.8);background:linear-gradient(180deg,rgba(0,0,0,.2),rgba(0,0,0,.78)),radial-gradient(80rem 40rem at 20% 10%,color-mix(in srgb,var(--accent) 45%,#111),#0a0a0b)}
.t-folio .k-hero .pw-hero-media{display:none}.t-folio .pw-h1{font-size:clamp(44px,9cqi,112px);text-transform:uppercase;letter-spacing:-.04em;line-height:.95}.t-folio .pw-btn{border-radius:0;text-transform:uppercase;letter-spacing:.1em;font-size:12px}.t-folio .pw-eyebrow{text-transform:uppercase;letter-spacing:.2em;font-size:11px}
.t-folio .pw-head{margin-bottom:34px}.t-folio .pw-h2{text-transform:uppercase;letter-spacing:-.02em}.t-folio .pw-card{border-radius:0;border:0;background:#111113}.t-folio .pw-shot{border-radius:0}.t-folio .pw-chips span{border-radius:0;background:transparent;text-transform:uppercase;font-size:11px;letter-spacing:.12em}.t-folio .pw-media{border-radius:0}
.t-folio .k-hero[style]{background:var(--sbg)}
/* ───── SCHOLAR · academic ───── */
.t-scholar{--bg:#fff;--bg2:#f6f7f6;--maxw:760px}.t-scholar[data-mode=light]{--ink:#1b1f1e;--ink2:#58605e;--line:#e2e6e4;--bg2:#f4f7f6}.t-scholar :where(h1,h2,h3){font-weight:700}
.t-scholar{display:grid;grid-template-columns:300px 1fr;align-items:start}.t-scholar .pw-nav{grid-column:1;grid-row:1/span 3;position:sticky;top:var(--pw-top,0px);height:calc(100vh - var(--pw-top,0px));border:0;border-right:1px solid var(--line);background:var(--bg2);backdrop-filter:none;overflow:auto}
.t-scholar .pw-nav-in{flex-direction:column;align-items:flex-start;padding:40px 28px;gap:24px;max-width:none}.t-scholar .pw-id{flex-direction:column;align-items:flex-start;margin:0;gap:16px}.t-scholar .pw-id .pw-avatar{display:grid;width:104px;height:104px;font-size:34px}.t-scholar .pw-brand{font-size:24px;line-height:1.15}.t-scholar .pw-brand-role{display:block;margin-top:6px;line-height:1.4}
.t-scholar .pw-links{flex-direction:column;gap:10px;width:100%}.t-scholar .pw-links a{font-size:15px;padding-left:12px;border-left:2px solid var(--line)}.t-scholar .pw-links a:hover{border-color:var(--accent)}.t-scholar .pw-nav-cta{display:none}.t-scholar .pw-side-soc{display:flex;flex-direction:column;gap:8px;margin-top:0}
.t-scholar .pw-main{grid-column:2}.t-scholar .pw-foot{grid-column:2}.t-scholar .pw-in{padding-inline:48px;margin-inline:0}.t-scholar .pw-s{padding-block:calc(64px*var(--sp))}.t-scholar .pw-s+.pw-s{border-top:1px solid var(--line)}
.t-scholar .k-hero .pw-hero-media{display:none}.t-scholar .pw-h1{font-size:clamp(34px,5cqi,54px)}.t-scholar .pw-h2{font-size:26px;font-family:var(--pw-head)}.t-scholar .pw-hero-soc{display:none}.t-scholar .pw-card{border-radius:var(--r)}
.t-scholar .v-list .pw-card-media{display:none}.t-scholar .v-list .pw-proj{padding:18px 0}.t-scholar .pw-btn{border-radius:6px}
@container pw (max-width:820px){.t-scholar{display:block}.t-scholar .pw-nav{position:relative;height:auto;border-right:0;border-bottom:1px solid var(--line)}.t-scholar .pw-nav-in{padding:22px 20px}.t-scholar .pw-links{flex-direction:row;flex-wrap:wrap}.t-scholar .pw-in{padding-inline:20px}.t-scholar .pw-side-soc{flex-direction:row;flex-wrap:wrap}}
/* ───── BENTO · product maker ───── */
.t-bento[data-mode=light]{--bg:#eceef4;--bg2:#e4e7f0;--card:#fff;--line:#e0e3ee}.t-bento[data-mode=dark]{--bg:#07080d;--card:#141622;--line:#222638}
.t-bento .pw-nav{background:transparent;border:0;backdrop-filter:none}.t-bento .pw-nav-in{padding-top:22px}.t-bento .pw-nav-cta{border-radius:99px}
.t-bento .pw-main{max-width:1180px;margin:0 auto;padding:12px 20px 48px;display:grid;grid-template-columns:repeat(12,1fr);gap:16px}
.t-bento .pw-s{grid-column:span 12;background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:34px;scroll-margin-top:90px;min-width:0}.t-bento .pw-s.tone-accent{background:var(--accent);border-color:transparent}.t-bento .pw-s.tone-dark{border-color:transparent}
.t-bento .pw-in{padding:0;max-width:none}.t-bento .k-hero{grid-column:span 12;padding:56px 44px}.t-bento .k-about,.t-bento .k-skills{grid-column:span 6}.t-bento .k-experience,.t-bento .k-education{grid-column:span 6}.t-bento .k-contact,.t-bento .k-cta{grid-column:span 6}.t-bento .k-stats{grid-column:span 12;padding:24px 34px}
.t-bento .k-projects,.t-bento .k-services,.t-bento .k-gallery,.t-bento .k-testimonials{grid-column:span 12}
.t-bento .pw-head{margin-bottom:22px}.t-bento .pw-h2{font-size:26px}.t-bento .pw-card{background:var(--bg2);border-color:transparent;padding:20px}.t-bento .pw-proj{padding:0}.t-bento .pw-tli{padding:0 0 22px 24px}.t-bento .pw-tli{grid-template-columns:1fr;gap:4px}
.t-bento .pw-split{grid-template-columns:1fr}.t-bento .pw-media{height:240px!important}.t-bento .pw-hero{gap:40px}.t-bento .pw-hero-media{border-radius:calc(var(--r) - 6px)}
@container pw (max-width:820px){.t-bento .pw-main{padding-inline:12px}.t-bento .pw-s{grid-column:span 12!important;padding:24px}.t-bento .k-hero{padding:32px 24px}}
/* ───── BRUTAL · creative ───── */
.t-brutal{--bd:3px solid #111;--sh:6px 6px 0 #111}.t-brutal[data-mode=light]{--bg:#fff;--bg2:#fff6d6;--ink:#111;--ink2:#333;--line:#111;--card:#fff}.t-brutal[data-mode=dark]{--bg:#111;--bg2:#1b1b1b;--ink:#fff;--ink2:#ccc;--line:#fff;--card:#1b1b1b;--bd:3px solid #fff;--sh:6px 6px 0 var(--accent)}
.t-brutal :where(h1,h2,h3){font-weight:800;letter-spacing:-.03em;text-transform:none}.t-brutal .pw-nav{background:var(--bg);border-bottom:var(--bd);backdrop-filter:none}.t-brutal .pw-brand{font-size:20px;font-weight:800}.t-brutal .pw-links a{color:var(--ink);font-weight:700}.t-brutal .pw-links a:hover{background:var(--accent);color:var(--on);padding:0 4px}.t-brutal .pw-nav-cta{border:var(--bd);box-shadow:3px 3px 0 #111;border-radius:0}
.t-brutal .pw-btn{border:var(--bd);box-shadow:var(--sh);border-radius:0;color:var(--on);text-transform:uppercase;letter-spacing:.04em}.t-brutal .pw-btn:hover{transform:translate(3px,3px);box-shadow:3px 3px 0 #111}.t-brutal .pw-btn.pw-ghost{background:var(--bg);color:var(--ink);box-shadow:var(--sh)}
.t-brutal .pw-s{border-bottom:var(--bd)}.t-brutal .pw-h1{font-size:clamp(44px,9cqi,104px);line-height:.95;text-transform:uppercase}.t-brutal .pw-h2{display:inline-block;background:var(--accent);color:var(--on);padding:2px 14px;border:var(--bd);box-shadow:4px 4px 0 #111;transform:rotate(-1.2deg)}.t-brutal .tone-accent .pw-h2{background:var(--bg);color:var(--ink)}
.t-brutal .pw-card{border:var(--bd);box-shadow:var(--sh);border-radius:0;background:var(--card)}.t-brutal .pw-card:hover{transform:translate(-3px,-3px);box-shadow:9px 9px 0 #111}.t-brutal .pw-card-media{border-bottom:var(--bd)}.t-brutal .pw-chips span{border:var(--bd);border-radius:0;background:var(--bg);font-weight:800;box-shadow:3px 3px 0 #111}.t-brutal .pw-chips span:nth-child(3n+1){background:var(--accent);color:var(--on)}.t-brutal .pw-chips span:nth-child(3n+2){background:#a3e635;color:#111}
.t-brutal .pw-tags span{background:#111;color:#fff;border-radius:0}.t-brutal .pw-hero-media{border:var(--bd);box-shadow:var(--sh);border-radius:0;background:var(--bg2)}.t-brutal .pw-media{border:var(--bd);border-radius:0;box-shadow:var(--sh)}.t-brutal .pw-cline,.t-brutal .pw-form :where(input,textarea){border:var(--bd);border-radius:0}.t-brutal .pw-cline{box-shadow:4px 4px 0 #111}
.t-brutal .pw-dot{border-radius:0;background:#111;box-shadow:none}.t-brutal .pw-tli::before{background:#111;width:3px}.t-brutal .k-hero{background:var(--bg2)}.t-brutal .pw-ph{border:0;background:repeating-linear-gradient(45deg,var(--accent),var(--accent) 12px,color-mix(in srgb,var(--accent) 70%,#fff) 12px,color-mix(in srgb,var(--accent) 70%,#fff) 24px);color:var(--on)}.t-brutal .pw-big{-webkit-text-stroke:0}
/* ───── CLASSIC ───── */
.t-classic[data-mode=light]{--bg:#f4f6fb;--bg2:#fff}.t-classic .pw-main{max-width:var(--maxw);margin:0 auto;padding:8px 22px 20px}.t-classic .pw-s{border-radius:22px;margin:18px 0;padding-block:calc(48px*var(--sp));background:var(--sbg,var(--bg2));scroll-margin-top:90px}.t-classic .pw-s.tone-default{background:var(--card)}.t-classic .pw-in{padding-inline:36px}
.t-classic .pw-nav{background:transparent;border:0}.t-classic .pw-nav-in{padding-block:22px}.t-classic .pw-h1{font-size:clamp(34px,6cqi,58px)}.t-classic .k-hero:not([style]){background:linear-gradient(135deg,#111827,color-mix(in srgb,var(--accent) 40%,#111827));--ink:#fff;--ink2:rgba(255,255,255,.8);--line:rgba(255,255,255,.2)}.t-classic .k-hero .pw-hero-media{display:none}.t-classic .k-hero .pw-hero{grid-template-columns:1fr}
.t-classic .pw-head{margin-bottom:26px}.t-classic .pw-h2{font-size:clamp(26px,3.6cqi,36px)}
.t-brutal .k-cta :is(.pw-h2,.pw-btn,h2,h3,p){color:#111!important}.t-brutal .k-cta .pw-h2{background:#fff}.t-brutal .k-cta .pw-btn{background:#fff}
.t-bento .k-cta{align-self:start}.t-bento .pw-portrait.pw-avatar-ph{font-size:min(72px,10cqi);overflow:hidden}
.t-bento .pw-foot{padding-left:28px;padding-right:28px}
`;
