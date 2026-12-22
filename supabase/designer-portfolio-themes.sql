-- Optional: list the designer themes in the admin theme catalogue.
insert into public.portify_themes(id,name,description,category,tier,active)
values
 ('pro-aurora','Aurora','Gradient hero with a round photo','Designer','free',true),
 ('pro-midnight','Midnight','Dark layout with soft violet cards','Designer','free',true),
 ('pro-timeline','Timeline','Experience and education on a clear timeline','Designer','free',true),
 ('pro-editorial','Editorial','Serif magazine style with side headings','Designer','free',true),
 ('pro-bento','Bento','Tiled dashboard-style showcase','Designer','free',true),
 ('pro-terminal','Terminal','Dark monospace look for developers','Designer','free',true)
on conflict(id) do nothing;
notify pgrst, 'reload schema';
