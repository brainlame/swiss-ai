-- Preserve historical description/proposal fields; the combined optional field
-- has its own column, including an explicit empty string when omitted/cleared.
alter table public.cases add column title text not null default '',
 add column tags text[] not null default '{}', add column explanation text;
alter table public.cases drop constraint cases_description_check, drop constraint cases_improvement_check;
alter table public.cases add constraint cases_description_check check(length(private.clean_text(description)) between 0 and 10000),
 add constraint cases_improvement_check check(length(private.clean_text(improvement)) between 0 and 10000),
 add constraint cases_title_check check(length(title)<=120),
 add constraint cases_explanation_check check(explanation is null or length(explanation)<=25000);
create function private.valid_issue_tags(value text[]) returns boolean language sql immutable set search_path='' as $$
 select value is not null and (cardinality(value)=0 or array_ndims(value)=1) and cardinality(value)<=3
 and not exists(select 1 from unnest(value) t where t is null or length(private.clean_text(t)) not between 1 and 30 or t<>private.clean_text(t))
 and cardinality(value)=(select count(distinct lower(t)) from unnest(value) t);
$$;
alter table public.cases add constraint cases_tags_check check(private.valid_issue_tags(tags));
revoke all on function private.valid_issue_tags(text[]) from public,anon,authenticated;
grant select(title,tags,explanation) on public.cases to anon,authenticated;
create function public.save_issue(p_id uuid,p_version integer,p_constitution smallint,p_explanation text,p_title text,p_tags text[],p_transcript jsonb,p_behavior text)
returns integer language plpgsql security definer set search_path='' as $$
declare c public.cases; v_explanation text:=private.clean_text(coalesce(p_explanation,'')); v_title text:=private.clean_text(coalesce(p_title,''));
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_id is null or p_version is null or p_version<1 or length(coalesce(p_explanation,''))>25000 or length(coalesce(p_title,''))>120 or not private.valid_issue_tags(p_tags) then raise exception 'Invalid issue fields'; end if;
 if p_behavior is null or p_behavior not in ('good','bad') or not private.valid_transcript(p_transcript) then raise exception 'Invalid behavior or conversation'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select * into c from public.cases where id=p_id for update;
 if found then
  if not public.owns_case(p_id) or c.status<>'published' then raise exception 'Not authorized' using errcode='42501'; end if;
  if c.transcript is distinct from p_transcript then raise exception 'The attached conversation is read-only'; end if;
  if c.version=p_version+1 and c.constitution_number is not distinct from p_constitution and c.explanation is not distinct from v_explanation and c.title=v_title and c.tags=p_tags and c.behavior=p_behavior then return c.version; end if;
  if c.version<>p_version then raise exception 'This issue changed. Reload before saving again.'; end if;
  update public.cases set description='',improvement='',explanation=v_explanation,title=v_title,tags=p_tags,behavior=p_behavior,constitution_number=p_constitution,version=version+1,updated_at=now() where id=p_id;
  return c.version+1;
 end if;
 if p_version<>1 or p_transcript is null then raise exception 'Start an issue from a Chatbot conversation'; end if;
 insert into public.cases(id,constitution_number,description,improvement,explanation,title,tags,transcript,behavior,status,version)
 values(p_id,p_constitution,'','',v_explanation,v_title,p_tags,p_transcript,p_behavior,'published',2);
 insert into private.case_owners(case_id,user_id) values(p_id,auth.uid());
 return 2;
end; $$;
revoke all on function public.save_issue(uuid,integer,smallint,text,text,text[],jsonb,text) from public,anon,authenticated;
grant execute on function public.save_issue(uuid,integer,smallint,text,text,text[],jsonb,text) to authenticated;
-- Update the existing database search paths without changing their permissions,
-- filtering, ranking, cursor or moderation logic.
create function private.issue_search_text(p_title text,p_explanation text,p_description text,p_improvement text,p_tags text[]) returns text
language sql immutable set search_path='' as $$
 select coalesce(p_title,'')||' '||coalesce(p_explanation,p_description||' '||p_improvement,'')||' '||coalesce(array_to_string(p_tags,' '),'');
$$;
revoke all on function private.issue_search_text(text,text,text,text,text[]) from public,anon,authenticated;
do $$ declare signature text; definition text; changed text;
begin
 foreach signature in array array['public.browse_ranked_issues(text,integer,text,text,integer,timestamptz,bigint)','private.raw_browse_cases(text,integer,boolean,timestamptz,uuid,boolean)','private.raw_browse_trending_issues(text,integer,bigint,timestamptz,uuid,bigint,text)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  changed:=replace(definition,'(c.description||'' ''||c.improvement)','private.issue_search_text(c.title,c.explanation,c.description,c.improvement,c.tags)');
  changed:=replace(changed,'(description||'' ''||improvement)','private.issue_search_text(title,explanation,description,improvement,tags)');
  if signature like 'public.browse_ranked%' then
   changed:=replace(changed,'c.id,c.constitution_number,left(c.description,600) as description,','c.id,c.constitution_number,left(c.title,120) as title,c.tags,left(c.explanation,600) as explanation,left(c.description,600) as description,');
  end if;
  if changed=definition then raise exception 'Search function definition did not match: %',signature; end if;
  execute changed;
 end loop;
end $$;
create index cases_optional_details_search_idx on public.cases using gin(private.issue_search_text(title,explanation,description,improvement,tags) extensions.gin_trgm_ops) where status='published';
notify pgrst,'reload schema';
-- Preserve the legacy writer's required-field contract for older clients while
-- allowing the new writer to omit all optional details. A deliberate legacy
-- edit replaces the modern explanation rather than leaving stale public text.
alter function public.save_case(uuid,integer,smallint,text,text,jsonb,text) rename to legacy_save_case;
alter function public.legacy_save_case(uuid,integer,smallint,text,text,jsonb,text) set schema private;
revoke all on function private.legacy_save_case(uuid,integer,smallint,text,text,jsonb,text) from public,anon,authenticated;
create function public.save_case(p_id uuid,p_version integer,p_constitution smallint,p_description text,p_improvement text,p_transcript jsonb,p_behavior text)
returns integer language plpgsql security definer set search_path='' as $$
declare result integer;
begin
 if p_description is null or p_improvement is null or length(private.clean_text(p_description))=0 or length(private.clean_text(p_improvement))=0 then raise exception 'Legacy text fields are required'; end if;
 result:=private.legacy_save_case(p_id,p_version,p_constitution,p_description,p_improvement,p_transcript,p_behavior);
 update public.cases set explanation=null where id=p_id and explanation is not null;
 return result;
end; $$;
revoke all on function public.save_case(uuid,integer,smallint,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.save_case(uuid,integer,smallint,text,text,jsonb,text) to authenticated;
notify pgrst,'reload schema';
