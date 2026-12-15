-- Explicit single-result save RPC; membership, ordering and source content are preserved.
create or replace function public.save_starter_collection(p_revision bigint,p_entries jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare current_revision bigint; existing_entries jsonb; total_entries bigint; unique_entries bigint;
begin
 if not public.is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(942171507);
 select max(id) into current_revision from private.starter_revisions;
 if p_revision is distinct from current_revision then raise exception 'Collection changed; refresh before saving' using errcode='40001'; end if;
 if p_entries is null or jsonb_typeof(p_entries)<>'array' or jsonb_array_length(p_entries)>20 then raise exception 'Choose up to 20 starter issues'; end if;
 select count(*),count(distinct x->>'id') into total_entries,unique_entries from jsonb_array_elements(p_entries) x;
 if exists(select 1 from jsonb_array_elements(p_entries) x where jsonb_typeof(x)<>'object' or x->>'id' is null
 or (x->>'summary' is not null and (length(private.clean_text(x->>'summary'))<1 or length(x->>'summary')>400))
 or not exists(select 1 from public.cases c where c.id=(x->>'id')::uuid and (c.status='published' or (c.status='hidden' and exists(select 1 from private.starter_entries e where e.issue_id=c.id)))))
 or total_entries<>unique_entries then raise exception 'Use unique published issues and summaries of at most 400 characters'; end if;
 -- Serialize curation against other curation and membership deletion.
 lock table private.starter_entries in share row exclusive mode;
 perform 1 from public.cases where id in (select (x->>'id')::uuid from jsonb_array_elements(p_entries) x) for share;
 select coalesce(jsonb_agg(jsonb_build_object('id',issue_id,'summary',summary) order by position),'[]'::jsonb) into existing_entries from private.starter_entries;
 if p_entries=existing_entries then return jsonb_build_object('saved',true,'revision',current_revision::text); end if;
 -- Both statements commit together. Revision history retains membership removal and the replacement.
 delete from private.starter_entries;
 insert into private.starter_entries(issue_id,position,summary)
 select (x->>'id')::uuid,n-1,nullif(private.clean_text(x->>'summary'),'') from jsonb_array_elements(p_entries) with ordinality a(x,n);
 select max(id) into current_revision from private.starter_revisions;
 return jsonb_build_object('saved',true,'revision',current_revision::text);
end; $$;
revoke all on function public.save_starter_collection(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.save_starter_collection(bigint,jsonb) to authenticated;
-- Keep older clients working through the same validation and transaction.
create or replace function public.curate_starters(p_revision bigint,p_entries jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.save_starter_collection(p_revision,p_entries);
end; $$;
notify pgrst,'reload schema';
