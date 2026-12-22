import type { CSSProperties } from "react";

type Row = { id: string; [key: string]: string };
export type DesignData = {
  firstName: string; lastName: string; role: string; email: string; phone: string; city: string; country: string; photo: string;
  linkedin: string; website: string; github: string; otherLink: string; summary: string; accent: string; template: string; interests: string;
  experience: Row[]; education: Row[]; skills: string[]; certifications: Row[]; projects: Row[]; languages: string[]; awards: Row[]; volunteer: Row[];
};

export const DESIGNS = [
  { id: "spotlight", name: "Spotlight", desc: "Dark banner, two columns" },
  { id: "atlas", name: "Atlas", desc: "Timeline with numbered skills" },
  { id: "prism", name: "Prism", desc: "Gradient sidebar and timeline" },
  { id: "monogram", name: "Monogram", desc: "Large initials, refined serif" },
  { id: "horizon", name: "Horizon", desc: "Wide color header with contact strip" },
  { id: "cards", name: "Cards", desc: "Each role in its own card" },
];

export default function ResumeDesign({ data }: { data: DesignData }) {
  const name = `${data.firstName} ${data.lastName}`.trim() || "Your Name";
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const contacts = [data.email, data.phone, [data.city, data.country].filter(Boolean).join(", "), data.linkedin, data.website, data.github, data.otherLink].filter(Boolean);
  const section = (key: string, title: string, show: unknown, children: React.ReactNode) => (show ? <section className={`rd-s rd-${key}`}><h3>{title}</h3>{children}</section> : null);
  const entries = (rows: Row[], head: string, sub: string) => rows.filter((r) => r[head] || r[sub] || r.description).map((r) => (
    <div className="rd-entry" key={r.id}>
      <div className="rd-line"><b>{r[head]}</b><em>{r.date}</em></div>
      <div className="rd-sub">{r[sub]}</div>
      {r.description && <p>{r.description}</p>}
    </div>
  ));
  const chips = (list: string[]) => <ul className="rd-chips">{list.map((s, i) => <li key={`${s}-${i}`}>{s}</li>)}</ul>;

  const header = (
    <header className="rd-head">
      {data.photo ? <img className="rd-mark" src={data.photo} alt="Profile" /> : <div className="rd-mark" aria-hidden="true">{initials}</div>}
      <div className="rd-id"><h1>{name}</h1><h2>{data.role || "Professional title"}</h2></div>
      <ul className="rd-contact">{contacts.map((c, i) => <li key={i}>{c}</li>)}</ul>
    </header>
  );
  const main = <div className="rd-main">
    {section("summary", "Profile", data.summary, <p>{data.summary}</p>)}
    {section("exp", "Experience", data.experience.length, entries(data.experience, "role", "company"))}
    {section("proj", "Projects", data.projects.length, entries(data.projects, "name", "role"))}
    {section("vol", "Volunteer work", data.volunteer.length, entries(data.volunteer, "role", "organization"))}
  </div>;
  const side = <div className="rd-side">
    {section("skills", "Skills", data.skills.length, chips(data.skills))}
    {section("edu", "Education", data.education.length, entries(data.education, "degree", "school"))}
    {section("cert", "Certifications", data.certifications.length, entries(data.certifications, "name", "issuer"))}
    {section("award", "Awards", data.awards.length, entries(data.awards, "name", "issuer"))}
    {section("lang", "Languages", data.languages.length, chips(data.languages))}
    {section("int", "Interests", data.interests, <p>{data.interests}</p>)}
  </div>;

  return (
    <article className={`resume-paper rd rd-${data.template}-d`} style={{ "--a": data.accent } as CSSProperties}>
      {header}
      <div className="rd-body">{main}{side}</div>
    </article>
  );
}
