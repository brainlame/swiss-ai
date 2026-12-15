-- Runs are awaited by the trusted CLI or bounded server request, never fire-and-forget.
create table private.topic_runs (
 id uuid primary key default gen_random_uuid(),
 status text not null default 'running' check(status in ('running','succeeded','failed')),
 started_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 issue_count integer not null default 0,
 topic_count integer,
 issue_ids uuid[] not null default '{}',
 fingerprints jsonb not null default '{}',
 failure text,
 feed_revision bigint
);
alter table private.topic_runs enable row level security;
revoke all on private.topic_runs from public,anon,authenticated;
create index topic_runs_started_idx on private.topic_runs(started_at desc);
create function public.topic_run_status() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 -- A killed process releases its session lock. Only then may a recorded running job be marked interrupted.
 if pg_try_advisory_xact_lock(942171506::bigint) then
  update private.topic_runs set status='failed',completed_at=clock_timestamp(),failure='The worker stopped before publication. Previous topics were preserved.' where status='running';
 end if;
 return coalesce((select jsonb_agg(r order by started_at desc) from (select id,status,started_at,completed_at,issue_count,topic_count,failure from private.topic_runs order by started_at desc limit 8) r),'[]');
end; $$;
revoke all on function public.topic_run_status() from public,anon,authenticated;
grant execute on function public.topic_run_status() to authenticated;
notify pgrst,'reload schema';
