-- ============================================================================
-- MIGRATION 06: MAIN SUPABASE — RECEIVE NUMBERS AND JOB NUMBERS
-- Run this in the MAIN project (the same one as 01_main_supabase.sql), before the app
-- version that needs it goes live. Safe to run more than once: it never lowers a counter,
-- never changes a number that was already given and deletes nothing.
--
-- Every intake gets its ASSAY-nn and JOB-yyyy-nnnn from here, one intake at a time, so any
-- number of people, tabs or computers can save at the same moment without a clash.
-- ============================================================================

begin;

-- The last number given, one row per kind of number.
create table if not exists public.ssr_number_counters (
    name text primary key,
    last_value bigint not null default 0 check (last_value >= 0),
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);

-- Which intake got which number. The unique rules are the final guarantee against a clash.
create table if not exists public.ssr_intake_numbers (
    workflow_id uuid primary key,
    receive_no text not null unique,
    job_docket text not null unique,
    assigned_by text,
    assigned_at timestamp with time zone not null default timezone('utc'::text, now())
);

-- Only the app's server may use these; a browser can neither read nor change them.
alter table public.ssr_number_counters enable row level security;
alter table public.ssr_intake_numbers enable row level security;
revoke all on public.ssr_number_counters from anon, authenticated;
revoke all on public.ssr_intake_numbers from anon, authenticated;
grant all on public.ssr_number_counters to service_role;
grant all on public.ssr_intake_numbers to service_role;

-- Makes "was this number used before?" quick to answer.
create index if not exists idx_ssr_workflow_events_receive_no
    on public.ssr_workflow_events ((upper(metadata ->> 'receiveNo'))) where metadata ? 'receiveNo';
create index if not exists idx_ssr_workflow_events_job_docket
    on public.ssr_workflow_events ((upper(metadata ->> 'jobDocket'))) where metadata ? 'jobDocket';

-- Start after the highest number already used.
insert into public.ssr_number_counters (name, last_value)
select 'receive_no', coalesce(max(substring(upper(metadata ->> 'receiveNo') from '^ASSAY-([0-9]{1,9})$')::bigint), 0)
from public.ssr_workflow_events
where metadata ? 'receiveNo'
on conflict (name) do update
    set last_value = greatest(public.ssr_number_counters.last_value, excluded.last_value);

insert into public.ssr_number_counters (name, last_value)
select 'job_docket', greatest(2370, coalesce(max(substring(upper(d.docket) from '^JOB-[0-9]{4}-([0-9]{1,9})$')::bigint), 0))
from (
    select metadata ->> 'jobDocket' as docket from public.ssr_workflow_events where metadata ? 'jobDocket'
    union all
    select receive_batch_id from public.ssr_workflows
    union all
    select job_docket from public.intake_batches
) d
on conflict (name) do update
    set last_value = greatest(public.ssr_number_counters.last_value, excluded.last_value);

-- Gives an intake its numbers. Asking again for the same intake returns the same numbers,
-- so a retry after a bad connection never uses up a second one.
create or replace function public.assign_intake_numbers(p_workflow_id uuid, p_assigned_by text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_receive bigint;
    v_job bigint;
    v_receive_no text;
    v_job_docket text;
    v_year text := to_char(now() at time zone 'Asia/Kolkata', 'YYYY');
begin
    if p_workflow_id is null then
        raise exception 'workflow id is required';
    end if;

    -- Everyone else waits here until this intake has its numbers.
    select last_value into v_receive from ssr_number_counters where name = 'receive_no' for update;
    select last_value into v_job from ssr_number_counters where name = 'job_docket' for update;
    if v_receive is null or v_job is null then
        raise exception 'number counters are missing';
    end if;

    select n.receive_no, n.job_docket into v_receive_no, v_job_docket
    from ssr_intake_numbers n where n.workflow_id = p_workflow_id;
    if found then
        return jsonb_build_object('receiveNo', v_receive_no, 'jobDocket', v_job_docket);
    end if;

    -- Next number that no intake has ever used (an old open page may have used one meanwhile).
    loop
        v_receive := v_receive + 1;
        v_receive_no := 'ASSAY-' || lpad(v_receive::text, greatest(2, length(v_receive::text)), '0');
        exit when not exists (select 1 from ssr_intake_numbers n where n.receive_no = v_receive_no)
              and not exists (select 1 from ssr_workflow_events e
                              where e.metadata ? 'receiveNo' and upper(e.metadata ->> 'receiveNo') = v_receive_no);
    end loop;
    loop
        v_job := v_job + 1;
        v_job_docket := 'JOB-' || v_year || '-' || v_job;
        exit when not exists (select 1 from ssr_intake_numbers n where n.job_docket = v_job_docket)
              and not exists (select 1 from intake_batches b where b.job_docket = v_job_docket)
              and not exists (select 1 from ssr_workflow_events e
                              where e.metadata ? 'jobDocket' and upper(e.metadata ->> 'jobDocket') = v_job_docket);
    end loop;

    update ssr_number_counters set last_value = v_receive, updated_at = now() where name = 'receive_no';
    update ssr_number_counters set last_value = v_job, updated_at = now() where name = 'job_docket';
    insert into ssr_intake_numbers (workflow_id, receive_no, job_docket, assigned_by)
    values (p_workflow_id, v_receive_no, v_job_docket, p_assigned_by);

    return jsonb_build_object('receiveNo', v_receive_no, 'jobDocket', v_job_docket);
end;
$$;

revoke all on function public.assign_intake_numbers(uuid, text) from public, anon, authenticated;
grant execute on function public.assign_intake_numbers(uuid, text) to service_role;

-- Old intakes: their receive number, purity and employee were kept only in the history log,
-- so they disappeared from the screen after a refresh. Copy them onto the intake itself.
-- (The "last changed" time is left as it was.)
alter table public.ssr_workflows disable trigger update_ssr_workflows_modtime;
update public.ssr_workflows w
set metadata = e.metadata || w.metadata
from (
    select distinct on (workflow_id) workflow_id, metadata - 'signedInEmployeeId' as metadata
    from public.ssr_workflow_events
    where event_type = 'ASSAY_RECEIVE_SUBMITTED'
    order by workflow_id, event_timestamp
) e
where e.workflow_id = w.id
  and not (w.metadata @> e.metadata);
alter table public.ssr_workflows enable trigger update_ssr_workflows_modtime;

commit;

-- Lets the app's server see the new function straight away.
notify pgrst, 'reload schema';

-- What you should see: the last numbers used so far, and how many old numbers are shared.
select
    (select last_value from public.ssr_number_counters where name = 'receive_no') as last_receive_number,
    (select last_value from public.ssr_number_counters where name = 'job_docket') as last_job_number,
    (select count(*) from (select 1 from public.ssr_workflows where metadata ? 'receiveNo'
        group by upper(metadata ->> 'receiveNo') having count(*) > 1) a) as old_receive_numbers_shared,
    (select count(*) from (select 1 from public.ssr_workflows where metadata ? 'jobDocket'
        group by upper(metadata ->> 'jobDocket') having count(*) > 1) b) as old_job_numbers_shared;
