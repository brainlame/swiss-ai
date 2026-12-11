-- One shared discussion, without rewriting or deleting historical comment/reply rows.
create or replace function private.author_identity(p_user uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('author',case when p_user is null then 'Deleted user' when coalesce(trim(p.first_name||p.last_name),'')='' then 'Name not set' else upper(left(p.first_name,1)||left(p.last_name,1)) end,'avatar_path',p.avatar_path)
 from (select 1) x left join private.profiles p on p.user_id=p_user;
$$;
create or replace function private.comment_json(c public.case_comments) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',c.id,'parent_id',c.parent_id,'body',c.body,'created_at',c.created_at,'is_deleted',c.is_deleted,
 'author_vote',case when public.is_admin() or exists(select 1 from private.case_votes viewer where viewer.case_id=c.case_id and viewer.user_id=auth.uid()) then coalesce((select v.value from private.case_votes v join private.comment_owners o on o.user_id=v.user_id where o.comment_id=c.id and v.case_id=c.case_id),0) else null end,
 'can_delete',exists(select 1 from private.comment_owners o where o.comment_id=c.id and o.user_id=auth.uid()),
 'reply_count',(select count(*) from public.case_comments r where r.case_id=c.case_id and r.parent_id=c.id and not r.is_deleted))
 ||private.author_identity((select user_id from private.comment_owners where comment_id=c.id));
$$;
create or replace function public.discussion_comments(p_case uuid,p_parent uuid default null,p_time timestamptz default null,p_id uuid default null,p_stance text default 'general')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare page jsonb;
begin
 if not exists(select 1 from public.cases where id=p_case and status='published') then raise exception 'Case not found' using errcode='P0002'; end if;
 if p_stance is null or p_stance not in ('general','wanted','unwanted') then raise exception 'Invalid discussion side'; end if;
 if (p_time is null)<>(p_id is null) then raise exception 'Invalid cursor'; end if;
 if p_parent is not null and not exists(select 1 from public.case_comments where id=p_parent and case_id=p_case and parent_id is null) then raise exception 'Thread not found' using errcode='P0002'; end if;
 select coalesce(jsonb_agg(private.comment_json(p) order by
  case when p_parent is null then p.created_at end desc,case when p_parent is null then p.id end desc,
  case when p_parent is not null then p.created_at end asc,case when p_parent is not null then p.id end asc),'[]'::jsonb) into page from (
  select m.* from public.case_comments m where m.case_id=p_case and m.parent_id is not distinct from p_parent
   and (not m.is_deleted or (p_parent is null and exists(select 1 from public.case_comments r where r.case_id=m.case_id and r.parent_id=m.id and not r.is_deleted)))
   and (p_time is null or (case when p_parent is null then (m.created_at,m.id)<(p_time,p_id) else (m.created_at,m.id)>(p_time,p_id) end))
  order by case when p_parent is null then m.created_at end desc,case when p_parent is null then m.id end desc,
   case when p_parent is not null then m.created_at end asc,case when p_parent is not null then m.id end asc limit 11
 ) p;
 return jsonb_build_object('items',(select coalesce(jsonb_agg(value order by n),'[]'::jsonb) from jsonb_array_elements(page) with ordinality a(value,n) where n<=10), 'has_more',jsonb_array_length(page)>10);
end; $$;

create function private.merged_comment_summary(p_case uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'comment_count',(select count(*) from public.case_comments where case_id=p_case and not is_deleted),
 'root_count',(select count(*) from public.case_comments m where m.case_id=p_case and m.parent_id is null and (not m.is_deleted or exists(select 1 from public.case_comments r where r.parent_id=m.id and not r.is_deleted))),
 'preview',coalesce((select jsonb_agg(private.comment_json(m) order by m.created_at desc,m.id desc) from (
 select * from public.case_comments m where m.case_id=p_case and m.parent_id is null and (not m.is_deleted or exists(select 1 from public.case_comments r where r.parent_id=m.id and not r.is_deleted)) order by m.created_at desc,m.id desc limit 2
 ) m),'[]'::jsonb));
$$;
revoke all on function private.merged_comment_summary(uuid) from public,anon,authenticated;
create or replace function private.raw_case_discussions(p_cases uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if p_cases is null or cardinality(p_cases)>12 then raise exception 'Request at most 12 cases'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('case_id',c.id,'upvotes',c.upvotes,
 'downvotes',c.sample_unwanted_votes+(select count(*) from private.case_votes where case_id=c.id and value=-1),
 'my_vote',coalesce((select value from private.case_votes where case_id=c.id and user_id=auth.uid()),0),
 'threads',jsonb_build_object('wanted',jsonb_build_object('comment_count',0,'root_count',0,'preview','[]'::jsonb),'unwanted',jsonb_build_object('comment_count',0,'root_count',0,'preview','[]'::jsonb)))||private.merged_comment_summary(c.id)) from public.cases c where c.status='published' and c.id=any(p_cases)),'[]'::jsonb);
end; $$;
-- A reply to an old wanted/unwanted root retains that root's stored stance to
-- satisfy the historical composite FK; all stances are displayed together.
alter function public.post_case_comment(uuid,uuid,text,uuid,text) rename to raw_post_case_comment;
alter function public.raw_post_case_comment(uuid,uuid,text,uuid,text) set schema private;
revoke all on function private.raw_post_case_comment(uuid,uuid,text,uuid,text) from public,anon,authenticated;
create function public.post_case_comment(p_case uuid,p_id uuid,p_body text,p_parent uuid default null,p_stance text default 'general') returns uuid language plpgsql security definer set search_path='' as $$
declare root_stance text;
begin
 if p_stance is null or p_stance not in ('general','wanted','unwanted') then raise exception 'Invalid discussion side'; end if;
 select stance into root_stance from public.case_comments where id=p_parent and case_id=p_case and parent_id is null;
 return private.raw_post_case_comment(p_case,p_id,p_body,p_parent,coalesce(root_stance,p_stance));
end; $$;
revoke all on function public.post_case_comment(uuid,uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.post_case_comment(uuid,uuid,text,uuid,text) to authenticated;
notify pgrst,'reload schema';
