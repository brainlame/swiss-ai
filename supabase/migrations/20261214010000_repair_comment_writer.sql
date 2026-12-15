-- Restore a private dependency missing on partially upgraded installations.
-- Functions only: no existing contributions, votes, evidence or curation rows change.
create or replace function private.raw_post_case_comment(p_case uuid,p_id uuid,p_body text,p_parent uuid default null,p_stance text default 'general') returns uuid
language plpgsql security definer set search_path='' as $$
declare existing public.case_comments;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_stance is null or p_stance not in ('general','wanted','unwanted') then raise exception 'Invalid discussion side'; end if;
 if p_id is null or p_body is null or length(p_body)>2000 or length(private.clean_text(p_body))<1 then raise exception 'Write a comment of 1–2,000 characters'; end if;
 perform 1 from public.cases where id=p_case and status='published' for share;
 if not found then raise exception 'Case not found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select * into existing from public.case_comments where id=p_id;
 if found then
  if not exists(select 1 from private.comment_owners where comment_id=p_id and user_id=auth.uid())
   or existing.stance<>p_stance or existing.case_id<>p_case or existing.parent_id is distinct from p_parent
   or existing.body<>private.clean_text(p_body) or existing.is_deleted then raise exception 'Comment ID already used' using errcode='42501'; end if;
  return p_id;
 end if;
 if p_parent is not null and not exists(select 1 from public.case_comments where id=p_parent and case_id=p_case and stance=p_stance and parent_id is null) then raise exception 'Thread not found' using errcode='P0002'; end if;
 insert into public.case_comments(id,case_id,parent_id,body,stance) values(p_id,p_case,p_parent,private.clean_text(p_body),p_stance);
 insert into private.comment_owners(comment_id,user_id) values(p_id,auth.uid());
 return p_id;
end; $$;

revoke all on function private.raw_post_case_comment(uuid,uuid,text,uuid,text) from public,anon,authenticated;
notify pgrst,'reload schema';
