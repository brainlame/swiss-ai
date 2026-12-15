create table private.starter_revisions (
 id bigint generated always as identity primary key,
 entries jsonb not null,
 created_at timestamptz not null default clock_timestamp(),
 editor_id uuid references auth.users(id) on delete set null
);
create table private.starter_entries (
 issue_id uuid primary key references public.cases(id) on delete cascade,
 position integer not null unique deferrable initially deferred check(position>=0),
 summary text check(summary is null or length(summary) between 1 and 400)
);
create table private.starter_presentations (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 revision bigint not null references private.starter_revisions(id),
 issue_ids uuid[] not null,
 presented_at timestamptz not null default clock_timestamp(),
 unique(user_id,revision)
);
alter table private.starter_revisions enable row level security;
alter table private.starter_entries enable row level security;
alter table private.starter_presentations enable row level security;
revoke all on private.starter_revisions,private.starter_entries,private.starter_presentations from public,anon,authenticated;
create index starter_presentations_user_idx on private.starter_presentations(user_id);
-- An empty collection is deliberate, not an automatic choice of participant issues.
insert into private.starter_revisions(entries) values('[]');
create function private.record_starter_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.starter_revisions(entries,editor_id)
 select coalesce(jsonb_agg(jsonb_build_object('issue_id',issue_id,'position',position,'summary',summary) order by position),'[]'),auth.uid() from private.starter_entries;
 return null;
end; $$;
-- Statement triggers also record automatic membership removal after permanent issue deletion.
create trigger starter_revision_changed after insert or update or delete on private.starter_entries for each statement execute function private.record_starter_revision();
revoke all on function private.record_starter_revision() from public,anon,authenticated;
create function public.starter_collection() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('revision',(select max(id)::text from private.starter_revisions),
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',left(c.description,90),
 'summary',coalesce(s.summary,left(c.description,240)),'position',s.position) order by s.position)
 from private.starter_entries s join public.cases c on c.id=s.issue_id where c.status='published'),'[]'::jsonb));
$$;
revoke all on function public.starter_collection() from public,anon,authenticated;
grant execute on function public.starter_collection() to anon,authenticated;
create function public.record_starter_presentation(p_revision bigint,p_issues uuid[]) returns void language plpgsql security definer set search_path='' as $$
declare expected uuid[];
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 -- A stale render cannot fabricate a revision or arbitrary membership. Hidden/deleted IDs are not accepted.
 select array_agg((x->>'issue_id')::uuid order by (x->>'position')::integer) into expected
 from private.starter_revisions r cross join lateral jsonb_array_elements(r.entries) x
 join public.cases c on c.id=(x->>'issue_id')::uuid and c.status='published' where r.id=p_revision;
 if expected is null or p_issues is null or cardinality(p_issues)=0 or cardinality(p_issues)>20 or not p_issues<@expected or cardinality(p_issues)<>(select count(distinct id) from unnest(p_issues) id) then raise exception 'Starter collection changed; refresh'; end if;
 insert into private.starter_presentations(user_id,revision,issue_ids) values(auth.uid(),p_revision,p_issues) on conflict(user_id,revision) do update set issue_ids=(select array_agg(id order by array_position(expected,id)) from (select distinct unnest(private.starter_presentations.issue_ids||excluded.issue_ids) as id) u);
end; $$;
revoke all on function public.record_starter_presentation(bigint,uuid[]) from public,anon,authenticated;
grant execute on function public.record_starter_presentation(bigint,uuid[]) to authenticated;
create function public.curate_starters(p_revision bigint,p_entries jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(942171507);
 if p_revision is distinct from (select max(id) from private.starter_revisions) then raise exception 'Collection changed; refresh before saving' using errcode='40001'; end if;
 if p_entries is null or jsonb_typeof(p_entries)<>'array' or jsonb_array_length(p_entries)>20 then raise exception 'Choose up to 20 starter issues'; end if;
 if exists(select 1 from jsonb_array_elements(p_entries) x where jsonb_typeof(x)<>'object' or x->>'id' is null
 or (x->>'summary' is not null and (length(private.clean_text(x->>'summary'))<1 or length(x->>'summary')>400))
 or not exists(select 1 from public.cases c where c.id=(x->>'id')::uuid and (c.status='published' or (c.status='hidden' and exists(select 1 from private.starter_entries e where e.issue_id=c.id)))))
 or (select count(*)<>count(distinct x->>'id') from jsonb_array_elements(p_entries) x) then raise exception 'Use unique published issues and summaries of at most 400 characters'; end if;
 -- Serialize curation against other curation and membership deletion.
 lock table private.starter_entries in share row exclusive mode;
 perform 1 from public.cases where id in (select (x->>'id')::uuid from jsonb_array_elements(p_entries) x) for share;
 if p_entries=coalesce((select jsonb_agg(jsonb_build_object('id',issue_id,'summary',summary) order by position) from private.starter_entries),'[]'::jsonb) then return; end if;
 -- Both statements commit together. Revision history retains membership removal and the replacement.
 delete from private.starter_entries;
 insert into private.starter_entries(issue_id,position,summary)
 select (x->>'id')::uuid,n-1,nullif(private.clean_text(x->>'summary'),'') from jsonb_array_elements(p_entries) with ordinality a(x,n);
end; $$;
revoke all on function public.curate_starters(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.curate_starters(bigint,jsonb) to authenticated;
notify pgrst,'reload schema';

create function public.admin_starter_collection() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 return jsonb_build_object('revision',(select max(id)::text from private.starter_revisions),'items',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',left(c.description,90),'summary',coalesce(s.summary,''),'position',s.position,'status',c.status) order by s.position) from private.starter_entries s join public.cases c on c.id=s.issue_id),'[]'));
end; $$;
revoke all on function public.admin_starter_collection() from public,anon,authenticated;
grant execute on function public.admin_starter_collection() to authenticated;
notify pgrst,'reload schema';
