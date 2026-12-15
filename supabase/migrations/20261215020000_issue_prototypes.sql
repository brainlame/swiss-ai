-- Private interest collection: independent of ballots and ranking.
create table private.issue_interests (
 user_id uuid not null references auth.users(id) on delete cascade,
 case_id uuid not null references public.cases(id) on delete cascade,
 value text not null check(value in ('interested','not_interested')),
 primary key(user_id,case_id)
);
create index issue_interests_case_idx on private.issue_interests(case_id);
alter table private.issue_interests enable row level security;
revoke all on private.issue_interests from public,anon,authenticated;
create function public.issue_interests(p_cases uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if cardinality(p_cases)>12 then raise exception 'Page too large'; end if;
 return coalesce((select jsonb_object_agg(case_id,value) from private.issue_interests i
 where i.user_id=auth.uid() and i.case_id=any(p_cases)
 and exists(select 1 from public.cases c where c.id=i.case_id and c.status='published')),'{}'::jsonb);
end; $$;
create function public.set_issue_interest(p_case uuid,p_value text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_value is not null and p_value not in ('interested','not_interested') then raise exception 'Invalid preference'; end if;
 perform 1 from public.cases where id=p_case and status='published' for key share;
 if not found then raise exception 'Issue unavailable' using errcode='P0002'; end if;
 if p_value is null then delete from private.issue_interests where case_id=p_case and user_id=auth.uid();
 else insert into private.issue_interests(user_id,case_id,value) values(auth.uid(),p_case,p_value)
 on conflict(user_id,case_id) do update set value=excluded.value; end if;
end; $$;
-- Prototype 2 is public: aggregates are intentionally available to its audience.
-- No voter identities; normal detail RPCs and their masking are unchanged.
create function public.prototype_discussions(p_cases uuid[],p_variant integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_cases is null or cardinality(p_cases)>12 or p_variant is null or p_variant not in (2,3) then raise exception 'Invalid page'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'case_id',c.id,'my_vote',coalesce((select value from private.case_votes where case_id=c.id and user_id=auth.uid()),0),
 'upvotes',case when p_variant=2 then c.upvotes else 0 end,
 'downvotes',case when p_variant=2 then c.sample_unwanted_votes+(select count(*) from private.case_votes where case_id=c.id and value=-1) else 0 end,
 'can_view_results',p_variant=2,
 'comment_count',case when p_variant=2 then (select count(*) from public.case_comments where case_id=c.id and not is_deleted and not is_hidden) else 0 end,
 'root_count',case when p_variant=2 then (select count(*) from public.case_comments m where case_id=c.id and parent_id is null and (not is_deleted or exists(select 1 from public.case_comments r where r.parent_id=m.id and not r.is_deleted))) else 0 end,
 'preview',case when p_variant=2 then coalesce((select jsonb_agg(private.comment_json(m) order by m.created_at,m.id) from (select * from public.case_comments m where case_id=c.id and parent_id is null and (not is_deleted or exists(select 1 from public.case_comments r where r.parent_id=m.id and not r.is_deleted)) order by created_at,id limit 5) m),'[]'::jsonb) else '[]'::jsonb end,
 'threads',jsonb_build_object('wanted',jsonb_build_object('comment_count',0,'root_count',0,'preview','[]'::jsonb),'unwanted',jsonb_build_object('comment_count',0,'root_count',0,'preview','[]'::jsonb))
 )) from public.cases c where c.id=any(p_cases) and c.status='published'),'[]'::jsonb);
end; $$;
create function public.prototype_comments(p_case uuid,p_parent uuid default null,p_time timestamptz default null,p_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 -- Reuse the canonical permission/cursor/parent checks and oldest-first order.
 result:=public.discussion_comments(p_case,p_parent,p_time,p_id,'general');
 return jsonb_build_object('items',(select coalesce(jsonb_agg(value order by n),'[]'::jsonb) from jsonb_array_elements(result->'items') with ordinality a(value,n) where n<=5),
 'has_more',(result->>'has_more')::boolean or jsonb_array_length(result->'items')>5);
end; $$;
revoke all on function public.issue_interests(uuid[]),public.set_issue_interest(uuid,text),public.prototype_discussions(uuid[],integer),public.prototype_comments(uuid,uuid,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.issue_interests(uuid[]),public.prototype_discussions(uuid[],integer),public.prototype_comments(uuid,uuid,timestamptz,uuid) to anon,authenticated;
grant execute on function public.set_issue_interest(uuid,text) to authenticated;
notify pgrst,'reload schema';
