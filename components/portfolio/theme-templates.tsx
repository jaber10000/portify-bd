import type { Portfolio, ThemeId } from "@/lib/portfolio";
import DesignerTemplate from "@/components/portfolio/designer-templates";

type Style = {
  page: string;
  hero: string;
  kicker: string;
  heading: string;
  muted: string;
  card: string;
  chip: string;
  link: string;
};

// ATS-style portfolio themes: plain text, clear section headings, no heavy graphics.
const base: Style = {
  page: "bg-white text-slate-900",
  hero: "",
  kicker: "text-slate-500",
  heading: "border-b border-slate-300 pb-1.5 text-sm font-extrabold uppercase tracking-[0.14em] text-[color:var(--portify-accent)]",
  muted: "text-slate-600",
  card: "border-l-2 border-slate-200 py-1 pl-4",
  chip: "rounded border border-slate-300 bg-slate-50 text-slate-800",
  link: "text-[color:var(--portify-accent)] underline",
};

const styles: Record<string, Style> = {
  "ats-classic": base,
  "ats-modern": { ...base, heading: "text-sm font-extrabold uppercase tracking-[0.14em] text-[color:var(--portify-accent)]", card: "border-l-4 border-[color:var(--portify-accent)] bg-slate-50 py-2 pl-4 pr-3" },
  "ats-executive": { ...base, page: "bg-white font-serif text-slate-900", heading: "border-b-2 border-slate-900 pb-1.5 text-base font-bold uppercase tracking-[0.18em] text-slate-900", chip: "rounded-sm border border-slate-400 bg-white text-slate-800" },
  "ats-corporate": { ...base, heading: "border-b-2 border-[color:var(--portify-accent)] pb-1.5 text-sm font-extrabold uppercase tracking-[0.1em] text-slate-900", card: "rounded-lg border border-slate-200 bg-white p-4" },
  "ats-minimal": { ...base, heading: "text-xs font-bold uppercase tracking-[0.28em] text-slate-500", card: "py-1", chip: "rounded-full border border-slate-200 bg-white text-slate-700" },
  "ats-compact": { ...base, heading: "border-b border-slate-300 pb-1 text-xs font-extrabold uppercase tracking-[0.12em] text-[color:var(--portify-accent)]", card: "py-0.5 pl-3 border-l border-slate-200", chip: "rounded border border-slate-300 bg-slate-50 text-xs text-slate-800" },
};
// Right sidebar: name + photo live in a right-hand column.
// Right header: contact details on the left, name + photo aligned to the right.
const layouts: Record<string, "sidebar" | "header"> = {
  "ats-classic": "header", "ats-modern": "sidebar", "ats-executive": "sidebar",
  "ats-corporate": "sidebar", "ats-minimal": "header", "ats-compact": "header",
};
export default function ThemeTemplate({ theme, data }: { theme: ThemeId; data: Portfolio }) {
  if (theme.startsWith("pro-")) return <DesignerTemplate design={theme.slice(4)} data={data} />;
  const themeId = styles[theme] ? theme : "ats-classic";
  const style = styles[themeId];
  const name = data.fullName || "Your Name";
  const headline = data.headline || "Your Professional Title";
  const contacts = [data.email, data.phone, data.location].filter(Boolean);
  const profilePhoto = data.profileImage;

  const about = (
    <section key="about">
      <h2 className={style.heading}>About Me</h2>
      <p className={`mt-4 whitespace-pre-line leading-8 ${style.muted}`}>{data.bio || "No bio added yet."}</p>
    </section>
  );

  const skills = data.skills.length > 0 && (
    <section key="skills">
      <h2 className={style.heading}>Skills</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {data.skills.map((skill, i) => (
          <span key={i} className={`px-4 py-2 text-sm font-semibold ${style.chip}`}>{skill}</span>
        ))}
      </div>
    </section>
  );

  const education = data.education.length > 0 && (
    <section key="education">
      <h2 className={style.heading}>Education</h2>
      <div className="mt-4 space-y-4">
        {data.education.map((item, i) => (
          <div key={i} className={style.card}>
            <h3 className="font-bold">{item.degree}</h3>
            <p className={`mt-1 ${style.muted}`}>{item.institution}</p>
            <p className="mt-1 text-sm opacity-60">{item.year}</p>
          </div>
        ))}
      </div>
    </section>
  );

  const projects = data.projects.length > 0 && (
    <section key="projects">
      <h2 className={style.heading}>Projects</h2>
      <div className={`mt-4 grid gap-4 ${theme === "academic" ? "" : "sm:grid-cols-2"}`}>
        {data.projects.map((item, i) => (
          <div key={i} className={style.card}>
            {item.image && <img src={item.image} alt={item.name} className="mb-4 max-h-56 w-full rounded-xl object-cover" />}
            <h3 className="font-bold">{item.name}</h3>
            <p className={`mt-2 text-sm leading-6 ${style.muted}`}>{item.description}</p>
            {item.problem && <p className="mt-3 text-sm"><b>Challenge:</b> {item.problem}</p>}
            {item.solution && <p className="mt-2 text-sm"><b>Solution:</b> {item.solution}</p>}
            {item.technologyStack && <p className="mt-2 text-sm"><b>Tech:</b> {item.technologyStack}</p>}
            {item.results && <p className="mt-2 text-sm"><b>Result:</b> {item.results}</p>}
            {item.link && /^https?:\/\//i.test(item.link) && (
              <a href={item.link} target="_blank" rel="noopener noreferrer" className={`mt-3 inline-block text-sm font-semibold ${style.link}`}>
                View Project →
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );

  const experience = data.experience?.length > 0 && (
    <section key="experience"><h2 className={style.heading}>Experience</h2><div className="mt-4 space-y-4">{data.experience.map((item,i)=><div key={i} className={style.card}><h3 className="font-bold">{item.role}</h3><p className={`mt-1 ${style.muted}`}>{item.organization}</p><p className="mt-1 text-sm opacity-60">{item.duration}</p>{item.description&&<p className={`mt-2 text-sm leading-6 ${style.muted}`}>{item.description}</p>}</div>)}</div></section>
  );
  const certificates = data.certificates?.length > 0 && (
    <section key="certificates"><h2 className={style.heading}>Certificates</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{data.certificates.map((item,i)=><div key={i} className={style.card}><h3 className="font-bold">{item.name}</h3><p className={`mt-1 ${style.muted}`}>{item.issuer}</p><p className="mt-1 text-sm opacity-60">{item.year}</p>{item.link&&/^https?:\/\//i.test(item.link)&&<a href={item.link} target="_blank" rel="noopener noreferrer" className={`mt-2 inline-block text-sm font-semibold ${style.link}`}>View Certificate →</a>}</div>)}</div></section>
  );
  const achievements = data.achievements?.length > 0 && (
    <section key="achievements"><h2 className={style.heading}>Achievements</h2><div className="mt-4 space-y-4">{data.achievements.map((item,i)=><div key={i} className={style.card}><h3 className="font-bold">{item.title}</h3><p className={`mt-1 ${style.muted}`}>{item.organization} {item.year&&`· ${item.year}`}</p>{item.description&&<p className={`mt-2 text-sm ${style.muted}`}>{item.description}</p>}</div>)}</div></section>
  );
  const languages = data.languages?.length > 0 && (
    <section key="languages"><h2 className={style.heading}>Languages</h2><div className="mt-4 flex flex-wrap gap-2">{data.languages.map((item,i)=><span key={i} className={`px-4 py-2 text-sm font-semibold ${style.chip}`}>{item}</span>)}</div></section>
  );
  const socials = data.socialLinks?.length > 0 && (
    <section key="socials"><h2 className={style.heading}>Find Me Online</h2><div className="mt-4 flex flex-wrap gap-3">{data.socialLinks.map((item,i)=><a key={i} href={item.url} target="_blank" rel="noopener noreferrer" className={`font-semibold ${style.link}`}>{item.platform} ↗</a>)}</div></section>
  );

  const skillLevels = (data.skillLevels?.length ?? 0) > 0 && (
    <section key="skill-levels"><h2 className={style.heading}>Skill Proficiency</h2><div className="mt-4 space-y-3">{data.skillLevels!.map((item,i)=><div key={i}><div className="flex justify-between text-sm"><b>{item.name}</b><span>{item.level}%</span></div><div className="mt-1 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full" style={{width:`${item.level}%`,backgroundColor:data.accentColor || "#2563eb"}}/></div></div>)}</div></section>
  );
  const testimonials = (data.testimonials?.length ?? 0) > 0 && (
    <section key="testimonials"><h2 className={style.heading}>Testimonials</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{data.testimonials!.map((item,i)=><blockquote key={i} className={style.card}>“{item.quote}”<p className={`mt-2 text-sm ${style.muted}`}>{item.author}{item.role ? ` · ${item.role}` : ""}</p></blockquote>)}</div></section>
  );
  const blogPosts = (data.blogPosts?.length ?? 0) > 0 && (
    <section key="blog"><h2 className={style.heading}>Writing & Learning</h2><div className="mt-4 space-y-3">{data.blogPosts!.map((item)=><article key={item.id} className={style.card}><h3 className="font-bold">{item.title}</h3><p className={`mt-2 whitespace-pre-wrap text-sm ${style.muted}`}>{item.body}</p></article>)}</div></section>
  );

  const contact = (
    <section key="contact">
      <h2 className={style.heading}>Contact</h2>
      <div className={`mt-4 space-y-2 break-words ${style.muted}`}>
        {contacts.map((value, i) => <p key={i}>{value}</p>)}
      </div>
    </section>
  );

  const footer = <footer className="border-t border-current/10 p-6 text-center text-sm opacity-50">Made with Portify BD</footer>;


  const layoutKind = layouts[themeId];
  const compact = themeId === "ats-compact";
  const fontClass = data.fontFamily === "serif" ? "font-serif" : data.fontFamily === "mono" ? "font-mono" : data.fontFamily === "display" ? "font-display" : "";
  const animation = data.animationStyle === "rise" ? "portify-reveal-rise" : data.animationStyle === "fade" ? "portify-reveal-fade" : "";
  const accent = data.accentColor || "#1d4ed8";
  const wrapStyle = { ["--portify-accent" as any]: accent } as React.CSSProperties;
  const widthClass = data.layout === "wide" ? "max-w-6xl" : data.layout === "compact" ? "max-w-3xl" : "max-w-4xl";
  const badges = (
    <>
      {data.openToWork && <span className="mt-2 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Open to opportunities</span>}
      {data.verified && <span className="mt-2 ml-1 inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">Verified user</span>}
    </>
  );
  const photo = (cls: string) => (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden bg-slate-100 text-3xl font-bold text-slate-500 ${cls}`}>
      {profilePhoto ? <img src={profilePhoto} alt={name} className="h-full w-full object-cover" /> : name.charAt(0)}
    </div>
  );

  if (layoutKind === "sidebar") {
    const dark = themeId !== "ats-corporate";
    const sideStyle: React.CSSProperties =
      themeId === "ats-modern" ? { backgroundColor: accent }
      : themeId === "ats-executive" ? { backgroundColor: "#0f172a", borderTop: `6px solid ${accent}` }
      : { backgroundColor: `color-mix(in srgb, ${accent} 8%, #ffffff)`, borderRight: `4px solid ${accent}` };
    const sideText = dark ? "text-white" : "text-slate-900";
    const sideMuted = dark ? "text-white/80" : "text-slate-600";
    const sideChip = dark ? "bg-white/15 text-white" : "bg-white text-slate-800 ring-1 ring-slate-200";
    const sideHead = `text-[11px] font-extrabold uppercase tracking-[0.16em] ${dark ? "text-white/70" : "text-slate-500"}`;
    return (
      <article className={`portify-theme ${style.page} ${fontClass} ${animation}`} style={wrapStyle}>
        <div className="grid md:grid-cols-[17rem_minmax(0,1fr)] lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className="order-2 space-y-9 p-6 sm:p-10"><header className="border-b-2 pb-5 sm:text-right" style={{ borderColor: accent }}><h1 className="break-words text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{name}</h1><p className="mt-1 text-base font-semibold" style={{ color: accent }}>{headline}</p>{badges}</header>{[about, experience, education, projects, certificates, achievements, skillLevels, testimonials, blogPosts, socials]}</div>
          <aside className={`order-1 p-6 sm:p-8 ${sideText}`} style={sideStyle}>
            {photo("h-28 w-28 rounded-2xl border-4 border-white/50 shadow-md")}
            {contacts.length > 0 && <div className="mt-6"><p className={sideHead}>Contact</p><div className={`mt-2 space-y-1 break-words text-sm ${sideMuted}`}>{contacts.map((value, i) => <p key={i}>{value}</p>)}</div></div>}
            {data.skills.length > 0 && <div className="mt-6"><p className={sideHead}>Skills</p><div className="mt-2 flex flex-wrap gap-1.5">{data.skills.map((skill, i) => <span key={i} className={`rounded px-2.5 py-1 text-xs font-semibold ${sideChip}`}>{skill}</span>)}</div></div>}
            {data.languages?.length > 0 && <div className="mt-6"><p className={sideHead}>Languages</p><div className="mt-2 flex flex-wrap gap-1.5">{data.languages.map((item, i) => <span key={i} className={`rounded px-2.5 py-1 text-xs font-semibold ${sideChip}`}>{item}</span>)}</div></div>}
          </aside>
        </div>
        {footer}
      </article>
    );
  }

  return (
    <article className={`portify-theme ${style.page} ${fontClass} ${animation}`} style={wrapStyle}>
      <header
        className={`flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between ${compact ? "px-6 py-5 sm:px-10" : "px-6 py-8 sm:px-12 sm:py-10"} ${themeId === "ats-minimal" ? "border-b border-slate-200" : ""}`}
        style={themeId === "ats-minimal" ? undefined : { borderBottom: `3px solid ${accent}` }}
      >
        <div className="flex min-w-0 items-center gap-4">
          {photo(compact ? "h-16 w-16 rounded-xl" : "h-24 w-24 rounded-2xl")}
          <div className={`min-w-0 space-y-1 break-words text-sm ${style.muted}`}>{contacts.map((value, i) => <p key={i}>{value}</p>)}</div>
        </div>
        <div className="min-w-0 sm:text-right">
          <h1 className={`break-words font-extrabold tracking-tight ${compact ? "text-2xl" : "text-3xl sm:text-4xl"}`}>{name}</h1>
          <p className="mt-1 text-base font-semibold" style={{ color: accent }}>{headline}</p>
          {badges}
        </div>
      </header>
      <div className={`mx-auto ${widthClass} ${compact ? "space-y-6 px-6 py-6 sm:px-10" : "space-y-9 px-6 py-8 sm:px-12 sm:py-10"}`}>{[about, skills, skillLevels, experience, education, projects, certificates, achievements, languages, testimonials, blogPosts, socials]}</div>
      {footer}
    </article>
  );
}
