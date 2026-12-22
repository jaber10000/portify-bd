-- Optional: make the admin theme catalogue match the ATS portfolio themes.
-- The app works without this file (it only shows ATS themes from the built-in list).
update public.portify_themes set active = false
 where id in ('minimal','dark-pro','creative','academic','freelancer','professional');

insert into public.portify_themes(id,name,description,category,tier,active)
values
 ('ats-classic','ATS Classic','Single-column ATS layout with your photo on the left and name on the right','ATS','free',true),
 ('ats-modern','ATS Modern','Left sidebar with your photo, contact details and skills','ATS','free',true),
 ('ats-executive','ATS Executive','Serif, leadership-style layout with a dark left sidebar','ATS','free',true),
 ('ats-corporate','ATS Corporate','Structured, recruiter-friendly layout with a tinted left sidebar','ATS','free',true),
 ('ats-minimal','ATS Minimal','Quiet, spacious single column with photo left and name right','ATS','free',true),
 ('ats-compact','ATS Compact','Space-efficient layout that fits more on one page','ATS','free',true)
on conflict(id) do update set name=excluded.name, description=excluded.description, active=true;
notify pgrst, 'reload schema';
