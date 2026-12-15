-- Reversible visibility is separate from evidence, ownership and permanent deletion.
alter table public.cases drop constraint cases_status_check;
alter table public.cases add constraint cases_status_check check(status in ('draft','published','hidden','deleting'));
alter table public.case_comments add column is_hidden boolean not null default false;
alter table public.case_comments add column label text;
alter table public.case_comments add constraint comment_label_check check(label in ('wanted','unwanted','mixed'));
-- Preserve the historical explanation label; do not infer it from a current ballot.
update public.case_comments set label=case when stance in ('wanted','unwanted') then stance end;

create table private.moderation_audit (
 id bigint generated always as identity primary key,
 target_kind text not null check(target_kind in ('issue','comment','admin')),
 target_id uuid not null,
 action text not null check(action in ('hide','restore','delete','grant','revoke')),
 moderator_id uuid references auth.users(id) on delete set null,
 reason text,
 created_at timestamptz not null default clock_timestamp()
);
create index moderation_audit_target_idx on private.moderation_audit(target_kind,target_id,created_at);
alter table private.moderation_audit enable row level security;
revoke all on private.moderation_audit from public,anon,authenticated;

-- Owners cannot retrieve moderated source content through table or storage APIs.
drop policy case_read on public.cases;
create policy case_read on public.cases for select to anon,authenticated
 using(status='published' or (status<>'hidden' and public.owns_case(id)) or (status='hidden' and public.is_admin()));
revoke select on public.case_comments from public,anon,authenticated;
-- All comments are read through bounded RPCs that replace hidden bodies with a tombstone.
create or replace function public.can_read_image(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.uploads u join public.cases c on c.id=u.case_id
 where u.path=p_path and (public.is_admin() and c.status in ('hidden','deleting')
 or (c.status<>'hidden' and public.owns_case(c.id))
 or (c.status='published' and exists(select 1 from public.case_screenshots s where s.storage_path=p_path))));
$$;
create or replace function public.can_upload(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.uploads u join public.cases c on c.id=u.case_id where u.path=p_path and not u.cleanup_claimed and c.status in ('draft','published') and public.owns_case(c.id) and not exists(select 1 from public.case_screenshots s where s.storage_path=p_path));
$$;
create or replace function public.case_authors(p_cases uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if p_cases is null or cardinality(p_cases)>12 then raise exception 'At most 12 issues'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('case_id',c.id)||private.author_identity(o.user_id)) from public.cases c left join private.case_owners o on o.case_id=c.id where c.id=any(p_cases) and (c.status='published' or (c.status<>'hidden' and public.owns_case(c.id)) or (c.status in ('hidden','deleting') and public.is_admin()))),'[]'::jsonb);
end; $$;
-- The owner feed is a definer RPC, so explicitly apply the same visibility rule.
create or replace function public.browse_cases(
 p_search text default '',p_constitution integer default null,p_oldest boolean default false,
 p_time timestamptz default null,p_id uuid default null,p_mine boolean default false
) returns setof public.cases language sql stable security definer set search_path='' as $$
 select (jsonb_populate_record(null::public.cases,to_jsonb(c)||jsonb_build_object(
  'upvotes',case when public.is_admin() or exists(select 1 from private.case_votes v where v.case_id=c.id and v.user_id=auth.uid()) then c.upvotes else 0 end,
  'sample_wanted_votes',0,'sample_unwanted_votes',0))).*
 from private.raw_browse_cases(p_search,p_constitution,p_oldest,p_time,p_id,p_mine) c where c.status<>'hidden';
$$;

create function public.moderate_contribution(p_kind text,p_id uuid,p_hide boolean,p_reason text default null) returns void
language plpgsql security definer set search_path='' as $$
declare changed boolean;
begin
 if not public.is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('issue','comment') or p_id is null or p_hide is null then raise exception 'Invalid moderation target'; end if;
 if p_hide and (p_reason is null or length(private.clean_text(p_reason)) not between 1 and 500 or length(p_reason)>500) then raise exception 'Provide an internal reason of 1–500 characters'; end if;
 if p_kind='issue' then
  perform 1 from public.cases where id=p_id and status in ('published','hidden') for update;
  if not found then raise exception 'Issue unavailable' using errcode='P0002'; end if;
  update public.cases set status=case when p_hide then 'hidden' else 'published' end
   where id=p_id and status<>case when p_hide then 'hidden' else 'published' end;
 else
  perform 1 from public.case_comments where id=p_id and not is_deleted for update;
  if not found then raise exception 'Comment unavailable' using errcode='P0002'; end if;
  update public.case_comments set is_hidden=p_hide where id=p_id and is_hidden<>p_hide;
 end if;
 changed:=found;
 if changed then insert into private.moderation_audit(target_kind,target_id,action,moderator_id,reason)
 values(p_kind,p_id,case when p_hide then 'hide' else 'restore' end,auth.uid(),case when p_hide then private.clean_text(p_reason) end); end if;
end; $$;
revoke all on function public.moderate_contribution(text,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.moderate_contribution(text,uuid,boolean,text) to authenticated;

create function public.moderation_items(p_kind text default 'issue',p_hidden boolean default true,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('issue','comment') or p_hidden is null or p_offset is null or p_offset<0 or p_offset>1000000 then raise exception 'Invalid moderation page'; end if;
 if p_kind='issue' then
  select coalesce(jsonb_agg(x order by x.created_at desc,x.id desc),'[]') into result from (
   select c.id,c.id as issue_id,c.description as body,c.status,c.created_at from public.cases c
   where c.status=case when p_hidden then 'hidden' else 'published' end order by c.created_at desc,c.id desc limit 21 offset p_offset
  ) x;
 else
  select coalesce(jsonb_agg(x order by x.created_at desc,x.id desc),'[]') into result from (
   select c.id,c.case_id as issue_id,c.body,case when c.is_hidden then 'hidden' else 'published' end as status,c.created_at
   from public.case_comments c where c.is_hidden=p_hidden and not c.is_deleted order by c.created_at desc,c.id desc limit 21 offset p_offset
  ) x;
 end if;
 return jsonb_build_object('items',(select coalesce(jsonb_agg(value||jsonb_build_object('audit',(
 select coalesce(jsonb_agg(a order by a.created_at desc),'[]') from (select action,reason,created_at from private.moderation_audit where target_kind=p_kind and target_id=(value->>'id')::uuid order by created_at desc limit 5) a)) order by n),'[]') from jsonb_array_elements(result) with ordinality j(value,n) where n<=20),'has_more',jsonb_array_length(result)>20);
end; $$;
revoke all on function public.moderation_items(text,boolean,integer) from public,anon,authenticated;
grant execute on function public.moderation_items(text,boolean,integer) to authenticated;

-- Log privileged deletion and developer-only membership changes, without source text.
create function private.audit_admin_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.moderation_audit(target_kind,target_id,action,moderator_id)
 values('admin',case when tg_op='INSERT' then new.user_id else old.user_id end,case when tg_op='INSERT' then 'grant' else 'revoke' end,auth.uid());
 return null;
end; $$;
create trigger admin_membership_audit after insert or delete on private.admin_members for each row execute function private.audit_admin_change();
create function private.audit_issue_delete() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() then insert into private.moderation_audit(target_kind,target_id,action,moderator_id) values('issue',old.id,'delete',auth.uid()); end if;
 return old;
end; $$;
create trigger admin_deletion_audit before delete on public.cases for each row execute function private.audit_issue_delete();
revoke all on function private.audit_admin_change(),private.audit_issue_delete() from public,anon,authenticated;

create or replace function private.comment_json(c public.case_comments) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',c.id,'parent_id',c.parent_id,'body',case when c.is_hidden then '' else c.body end,
 'created_at',c.created_at,'is_deleted',c.is_deleted,'is_hidden',c.is_hidden,'label',case when c.is_hidden then null else c.label end,
 'author_vote',case when not c.is_hidden and (public.is_admin() or exists(select 1 from private.case_votes viewer where viewer.case_id=c.case_id and viewer.user_id=auth.uid())) then coalesce((select v.value from private.case_votes v join private.comment_owners o on o.user_id=v.user_id where o.comment_id=c.id and v.case_id=c.case_id),0) else null end,
 'can_delete',exists(select 1 from private.comment_owners o where o.comment_id=c.id and o.user_id=auth.uid()),
 'reply_count',(select count(*) from public.case_comments r where r.case_id=c.case_id and r.parent_id=c.id and not r.is_deleted))
 ||private.author_identity((select user_id from private.comment_owners where comment_id=c.id));
$$;
create or replace function public.discussion_comments(p_case uuid,p_parent uuid default null,p_time timestamptz default null,p_id uuid default null,p_stance text default 'general')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare page jsonb;
begin
 if not exists(select 1 from public.cases where id=p_case and status='published') then raise exception 'Issue unavailable' using errcode='P0002'; end if;
 if p_stance is null or p_stance not in ('general','wanted','unwanted') then raise exception 'Invalid discussion side'; end if;
 if (p_time is null)<>(p_id is null) then raise exception 'Invalid cursor'; end if;
 if p_parent is not null and not exists(select 1 from public.case_comments where id=p_parent and case_id=p_case and parent_id is null) then raise exception 'Thread unavailable' using errcode='P0002'; end if;
 select coalesce(jsonb_agg(private.comment_json(p) order by p.created_at,p.id),'[]'::jsonb) into page from (
  select m.* from public.case_comments m where m.case_id=p_case and m.parent_id is not distinct from p_parent
   and (not m.is_deleted or (p_parent is null and exists(select 1 from public.case_comments r where r.case_id=m.case_id and r.parent_id=m.id and not r.is_deleted)))
   and (p_time is null or (m.created_at,m.id)>(p_time,p_id))
  order by m.created_at,m.id limit 11
 ) p;
 return jsonb_build_object('items',(select coalesce(jsonb_agg(value order by n),'[]'::jsonb) from jsonb_array_elements(page) with ordinality a(value,n) where n<=10), 'has_more',jsonb_array_length(page)>10);
end; $$;
create or replace function private.merged_comment_summary(p_case uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'comment_count',(select count(*) from public.case_comments where case_id=p_case and not is_deleted),
 'root_count',(select count(*) from public.case_comments m where m.case_id=p_case and m.parent_id is null and (not m.is_deleted or exists(select 1 from public.case_comments r where r.parent_id=m.id and not r.is_deleted))),
 'preview',coalesce((select jsonb_agg(private.comment_json(m) order by m.created_at,m.id) from (
 select * from public.case_comments m where m.case_id=p_case and m.parent_id is null and (not m.is_deleted or exists(select 1 from public.case_comments r where r.parent_id=m.id and not r.is_deleted)) order by m.created_at,m.id limit 2
 ) m),'[]'::jsonb));
$$;
create function public.post_labeled_comment(p_case uuid,p_id uuid,p_body text,p_parent uuid default null,p_label text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare stored_stance text:='general'; existed boolean; result uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_label is not null and p_label not in ('wanted','unwanted','mixed') then raise exception 'Invalid comment label'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select true into existed from public.case_comments where id=p_id;
 if existed and exists(select 1 from public.case_comments where id=p_id and label is distinct from p_label) then raise exception 'Comment ID already used' using errcode='42501'; end if;
 if p_parent is not null then
  select stance into stored_stance from public.case_comments where id=p_parent and case_id=p_case and parent_id is null and not is_hidden;
  if not found then raise exception 'Thread unavailable' using errcode='P0002'; end if;
 end if;
 result:=private.raw_post_case_comment(p_case,p_id,p_body,p_parent,stored_stance);
 if not coalesce(existed,false) then update public.case_comments set label=p_label where id=result; end if;
 return result;
end; $$;
revoke all on function public.post_labeled_comment(uuid,uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.post_labeled_comment(uuid,uuid,text,uuid,text) to authenticated;
-- Legacy API keeps its labels; new labels do not participate in the historical reply FK.
create or replace function public.post_case_comment(p_case uuid,p_id uuid,p_body text,p_parent uuid default null,p_stance text default 'general') returns uuid language plpgsql security definer set search_path='' as $$
begin
 if p_stance is null or p_stance not in ('wanted','unwanted','general') then raise exception 'Invalid discussion side'; end if;
 return public.post_labeled_comment(p_case,p_id,p_body,p_parent,case when p_stance='general' then null else p_stance end);
end; $$;
notify pgrst,'reload schema';
