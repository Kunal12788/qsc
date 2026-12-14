-- ============================================================================
-- 14. ERASE ALL DATA (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project.
--
-- Adds ssr_erase_all_data(): used by Settings → "Erase all data" (super admin only, through
-- the website's server). It empties the work data of the main project:
--   every batch, workflow and its history, sheets / lots, tags, bills, deliveries,
--   tray space allocations, batch locks, the sync queue, given numbers and the print queue,
-- and starts the receive / request numbers again from 1.
--
-- It KEEPS: employees, sign-ins and roles, customers, vault trays (their layout), print
-- stations and printers, TSC settings, working hours and lab settings, the sign-in log.
--
-- TRUNCATE is used (fast, and it also empties the locked history table, which refuses
-- row-by-row deletes). Only the server's secret key may call it.
-- ============================================================================

create or replace function public.ssr_erase_all_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    work_tables text[] := array[
        'ssr_fire_sheet_jobs', 'ssr_fire_sheets',
        'ssr_print_jobs',
        'ssr_tray_spaces', 'ssr_batch_locks',
        'ssr_sync_outbox', 'ssr_assigned_numbers', 'ssr_intake_numbers',
        'ssr_tags', 'piece_custody_records', 'delivery_records', 'bills',
        'ssr_workflow_events', 'ssr_workflows', 'intake_batches'
    ];
    present text[] := '{}';
    t text;
    n bigint;
    counts jsonb := '{}'::jsonb;
begin
    foreach t in array work_tables loop
        if to_regclass('public.' || t) is not null then
            execute format('select count(*) from public.%I', t) into n;
            counts := counts || jsonb_build_object(t, n);
            present := present || t;
        end if;
    end loop;

    if array_length(present, 1) > 0 then
        execute 'truncate table '
            || (select string_agg(format('public.%I', x), ', ') from unnest(present) as x)
            || ' restart identity';
    end if;

    -- Receive / request numbers start again from 1
    if to_regclass('public.ssr_number_counters') is not null then
        -- (a WHERE part is needed: Supabase refuses an UPDATE without one)
        update public.ssr_number_counters set last_value = 0 where last_value <> 0;
    end if;

    return jsonb_build_object('ok', true, 'erased', counts, 'at', timezone('utc'::text, now()));
end;
$$;

revoke all on function public.ssr_erase_all_data() from public, anon, authenticated;
grant execute on function public.ssr_erase_all_data() to service_role;

select 'erase_ready' as status, count(*) as erase_function
from pg_proc where proname = 'ssr_erase_all_data';
