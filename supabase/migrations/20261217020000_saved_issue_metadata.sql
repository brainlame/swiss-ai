-- Convert historical text without changing source columns, evidence, versions,
-- timestamps, ownership or explicitly saved modern explanations (even empty).
begin;
update public.cases
set explanation = description || E'\n' || improvement
where explanation is null;

-- Older clients still write the two historical fields. Keep their combined
-- public representation in sync using the same exact newline separator.
create or replace function public.save_case(p_id uuid,p_version integer,p_constitution smallint,p_description text,p_improvement text,p_transcript jsonb,p_behavior text)
returns integer language plpgsql security definer set search_path='' as $$
declare result integer;
begin
 if p_description is null or p_improvement is null or length(private.clean_text(p_description))=0 or length(private.clean_text(p_improvement))=0 then raise exception 'Legacy text fields are required'; end if;
 result:=private.legacy_save_case(p_id,p_version,p_constitution,p_description,p_improvement,p_transcript,p_behavior);
 update public.cases set explanation=description||E'\n'||improvement where id=p_id;
 return result;
end; $$;
revoke all on function public.save_case(uuid,integer,smallint,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.save_case(uuid,integer,smallint,text,text,jsonb,text) to authenticated;
notify pgrst,'reload schema';
commit;
