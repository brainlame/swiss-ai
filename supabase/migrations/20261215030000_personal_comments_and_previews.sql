-- Personal prototype feeds include only the current account's comments, even
-- for admins. Canonical detail/P2 threads remain shared and unchanged.
create function public.prototype_my_comments(p_case uuid,p_time timestamptz default null,p_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare page jsonb;
begin
 if not exists(select 1 from public.cases where id=p_case and status='published') then raise exception 'Issue unavailable' using errcode='P0002'; end if;
 if (p_time is null)<>(p_id is null) then raise exception 'Invalid cursor'; end if;
 select coalesce(jsonb_agg(private.comment_json(m)||jsonb_build_object('reply_count',0) order by m.created_at,m.id),'[]'::jsonb) into page from (
 select c.* from public.case_comments c join private.comment_owners o on o.comment_id=c.id
 where c.case_id=p_case and o.user_id=auth.uid() and not c.is_deleted
 and (p_time is null or (c.created_at,c.id)>(p_time,p_id)) order by c.created_at,c.id limit 11
 ) m;
 return jsonb_build_object('items',(select coalesce(jsonb_agg(value order by n),'[]'::jsonb) from jsonb_array_elements(page) with ordinality a(value,n) where n<=10),'has_more',jsonb_array_length(page)>10);
end; $$;
alter function public.prototype_discussions(uuid[],integer) rename to base_prototype_discussions;
alter function public.base_prototype_discussions(uuid[],integer) set schema private;
revoke all on function private.base_prototype_discussions(uuid[],integer) from public,anon,authenticated;
create function public.prototype_discussions(p_cases uuid[],p_variant integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare item jsonb; result jsonb:='[]'; personal jsonb; n bigint;
begin
 if p_variant=2 then return private.base_prototype_discussions(p_cases,2); end if;
 if p_variant is null or p_variant not in (3,6,7,8) then raise exception 'Invalid prototype'; end if;
 for item in select value from jsonb_array_elements(private.base_prototype_discussions(p_cases,3)) loop
  personal:=public.prototype_my_comments((item->>'case_id')::uuid);
  select count(*) into n from public.case_comments c join private.comment_owners o on o.comment_id=c.id where c.case_id=(item->>'case_id')::uuid and o.user_id=auth.uid() and not c.is_deleted;
  result:=result||jsonb_build_array(item||jsonb_build_object('preview',personal->'items','root_count',n,'comment_count',n));
 end loop;
 return result;
end; $$;
-- Only the last complete attached exchange crosses the application boundary.
create function public.prototype_evidence(p_cases uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_cases is null or cardinality(p_cases)>12 then raise exception 'Invalid page'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('case_id',c.id,'transcript',
 case when c.transcript is not null then (select coalesce(jsonb_agg(value order by n),'[]'::jsonb) from jsonb_array_elements(c.transcript) with ordinality a(value,n) where n>jsonb_array_length(c.transcript)-2)
 when c.chat_prompt is not null and c.chat_response is not null then jsonb_build_array(jsonb_build_object('role','user','text',c.chat_prompt),jsonb_build_object('role','assistant','text',c.chat_response)) else '[]'::jsonb end)) from public.cases c where c.id=any(p_cases) and c.status='published'),'[]'::jsonb);
end; $$;
revoke all on function public.prototype_my_comments(uuid,timestamptz,uuid),public.prototype_discussions(uuid[],integer),public.prototype_evidence(uuid[]) from public,anon,authenticated;
grant execute on function public.prototype_my_comments(uuid,timestamptz,uuid),public.prototype_discussions(uuid[],integer),public.prototype_evidence(uuid[]) to anon,authenticated;
notify pgrst,'reload schema';
