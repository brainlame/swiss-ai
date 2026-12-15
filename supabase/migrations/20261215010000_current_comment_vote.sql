-- Comment alignment is the author's current issue ballot, not a stored comment
-- label. Visible to all thread readers; aggregate result masking is unchanged.
-- Historical labels remain stored for compatibility and are no longer returned.
create or replace function private.comment_json(c public.case_comments)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
  'id',c.id,'parent_id',c.parent_id,
  'body',case when c.is_hidden then '' else c.body end,
  'created_at',c.created_at,'is_deleted',c.is_deleted,'is_hidden',c.is_hidden,
  'author_vote',case when not c.is_hidden then coalesce((
    select v.value from private.case_votes v
    join private.comment_owners o on o.user_id=v.user_id
    where o.comment_id=c.id and v.case_id=c.case_id
  ),0) else null end,
  'can_delete',exists(select 1 from private.comment_owners o where o.comment_id=c.id and o.user_id=auth.uid()),
  'reply_count',(select count(*) from public.case_comments r where r.case_id=c.case_id and r.parent_id=c.id and not r.is_deleted)
 ) || private.author_identity((select user_id from private.comment_owners where comment_id=c.id));
$$;
revoke all on function private.comment_json(public.case_comments) from public,anon,authenticated;
