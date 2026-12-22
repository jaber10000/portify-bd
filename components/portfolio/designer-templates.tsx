import type { Portfolio } from "@/lib/portfolio";

const safe = (url?: string) => !!url && /^https?:\/\//i.test(url);

/** One semantic layout for the designer themes; each look lives in app/portfolio-designs.css. */
export default function DesignerTemplate({ design, data }: { design: string; data: Portfolio }) {
  const name = data.fullName || "Your Name";
  const contacts = [data.email, data.phone, data.location].filter(Boolean);
  const style = (data.accentColor ? { "--pd-accent": data.accentColor } : {}) as React.CSSProperties;
  const font = data.fontFamily === "serif" ? "font-serif" : data.fontFamily === "mono" ? "font-mono" : "";
  const motion = data.animationStyle === "rise" ? "portify-reveal-rise" : data.animationStyle === "fade" ? "portify-reveal-fade" : "";
  const block = (title: string, key: string, children: React.ReactNode) => <section className={`pd-section pd-${key}`}><h2>{title}</h2><div className="pd-content">{children}</div></section>;
  const chips = (list: string[]) => <ul className="pd-chips">{list.map((s, i) => <li key={i}>{s}</li>)}</ul>;
  const entry = (key: number | string, title: string, sub?: string, when?: string, text?: string, extra?: React.ReactNode) => (
    <div className="pd-entry" key={key}>
      <h3>{title}</h3>
      {sub && <p className="pd-sub">{sub}</p>}
      {when && <p className="pd-when">{when}</p>}
      {text && <p className="pd-text">{text}</p>}
      {extra}
    </div>
  );

  return (
    <article className={`portify-theme pd pd-${design} pd-w-${data.layout || "standard"} ${font} ${motion}`} style={style}>
      <header className="pd-hero">
        <div className="pd-photo">{data.profileImage ? <img src={data.profileImage} alt={name} /> : name.charAt(0)}</div>
        <div className="pd-id">
          <h1>{name}</h1>
          <p className="pd-headline">{data.headline || "Your Professional Title"}</p>
          <ul className="pd-contacts">{contacts.map((c, i) => <li key={i}>{c}</li>)}</ul>
          {data.openToWork && <span className="pd-badge">Open to opportunities</span>}
          {data.verified && <span className="pd-badge">Verified user</span>}
        </div>
      </header>
      <div className="pd-body">
        {block("About me", "about", <p className="pd-text">{data.bio || "No bio added yet."}</p>)}
        {data.skills.length > 0 && block("Skills", "skills", chips(data.skills))}
        {!!data.skillLevels?.length && block("Proficiency", "levels", data.skillLevels.map((s, i) => <div className="pd-level" key={i}><p><span>{s.name}</span><span>{s.level}%</span></p><i><b style={{ width: `${s.level}%` }} /></i></div>))}
        {data.experience.length > 0 && block("Experience", "experience", data.experience.map((x, i) => entry(i, x.role, x.organization, x.duration, x.description)))}
        {data.projects.length > 0 && block("Projects", "projects", data.projects.map((p, i) => entry(i, p.name, p.technologyStack, undefined, p.description, <>
          {p.image && <img src={p.image} alt={p.name} />}
          {p.problem && <p className="pd-text"><b>Challenge:</b> {p.problem}</p>}
          {p.solution && <p className="pd-text"><b>Solution:</b> {p.solution}</p>}
          {p.results && <p className="pd-text"><b>Result:</b> {p.results}</p>}
          {safe(p.link) && <a href={p.link} target="_blank" rel="noopener noreferrer">View project</a>}
        </>)))}
        {data.education.length > 0 && block("Education", "education", data.education.map((x, i) => entry(i, x.degree, x.institution, x.year)))}
        {data.certificates.length > 0 && block("Certificates", "certificates", data.certificates.map((x, i) => entry(i, x.name, x.issuer, x.year, undefined, safe(x.link) ? <a href={x.link} target="_blank" rel="noopener noreferrer">View certificate</a> : null)))}
        {data.achievements.length > 0 && block("Achievements", "achievements", data.achievements.map((x, i) => entry(i, x.title, x.organization, x.year, x.description)))}
        {data.languages.length > 0 && block("Languages", "languages", chips(data.languages))}
        {!!data.testimonials?.length && block("Testimonials", "testimonials", data.testimonials.map((t) => entry(t.id, t.author, t.role, undefined, `“${t.quote}”`)))}
        {!!data.blogPosts?.length && block("Writing and learning", "blog", data.blogPosts.map((b) => entry(b.id, b.title, undefined, undefined, b.body)))}
        {data.socialLinks.length > 0 && block("Find me online", "socials", <ul className="pd-chips">{data.socialLinks.map((s, i) => <li key={i}>{safe(s.url) ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.platform}</a> : s.platform}</li>)}</ul>)}
      </div>
      <footer className="pd-footer">Made with Portify BD</footer>
    </article>
  );
}
