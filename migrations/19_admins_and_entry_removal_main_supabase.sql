-- ============================================================================
-- 19. ADMINS AND REMOVING AN ENTRY (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project. Safe to run more than once.
--
-- A. Admins: the super admin can mark any number of employees as "Admin" (by employee ID).
--    Admins (and super admins) can ask to remove an entry that is still at Centre image or
--    Receive batch. The super admin approves or rejects each request.
-- B. Removal requests: every request with its reason, who asked, who decided and when, and
--    the entry's customer, pieces and purity. Kept for good as the removal record: a row can
--    never be deleted, and once approved or rejected it can't be changed.
-- C. ssr_remove_workflow(id): deletes one entry and everything of it in this project.
--    Only the server calls it, and only after the super admin approved.
-- ============================================================================

-- A. Admin tick per employee
alter table public.staff_employees add column if not exists is_admin boolean not null default false;

-- B. Removal requests (also the permanent removal log)
create table if not exists public.ssr_removal_requests (
    id uuid primary key default gen_random_uuid(),
    workflow_id uuid not null,
    stage text not null,                       -- CENTRE IMAGE or RECEIVE BATCH (when asked)
    customer_name text,
    receive_no text,
    pcs integer,
    purity text,
    metal text,
    gross_wt numeric(12,3),
    net_wt numeric(12,3),
    details jsonb not null default '{}'::jsonb, -- articles, dates, numbers of the entry
    reason text not null check (char_length(reason) between 5 and 500),
    requested_by text not null,                -- employee ID
    requested_by_name text,
    requested_at timestamp with time zone not null default timezone('utc'::text, now()),
    status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
    decided_by text,
    decided_by_name text,
    decided_at timestamp with time zone,
    decision_note text,
    removal_report jsonb
);
create index if not exists idx_ssr_removal_requests_status on public.ssr_removal_requests (status, requested_at desc);
-- One open request per entry
create unique index if not exists ssr_removal_requests_one_pending
    on public.ssr_removal_requests (workflow_id) where status = 'PENDING';
alter table public.ssr_removal_requests enable row level security;

-- The record can't be deleted, and a decided request can't be changed
create or replace function public.ssr_protect_removal_requests()
returns trigger as $$
begin
    if tg_op = 'DELETE' then
        raise exception 'ssr_removal_requests is the removal record and cannot be deleted';
    end if;
    if old.status <> 'PENDING' then
        raise exception 'a decided removal request cannot be changed';
    end if;
    return new;
end;
$$ language plpgsql;
drop trigger if exists trg_protect_removal_requests on public.ssr_removal_requests;
create trigger trg_protect_removal_requests
    before update or delete on public.ssr_removal_requests
    for each row execute function public.ssr_protect_removal_requests();

-- C. Delete one entry (workflow) and everything of it in the main project
create or replace function public.ssr_remove_workflow(p_workflow_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    -- every work table that keeps rows per entry (in this order: children first)
    work_tables text[] := array[
        'ssr_fire_sheet_jobs', 'ssr_print_jobs', 'ssr_tray_spaces', 'ssr_batch_locks',
        'ssr_sync_outbox', 'ssr_assigned_numbers', 'ssr_intake_numbers', 'ssr_tags',
        'delivery_records', 'bills', 'intake_batches'
    ];
    t text;
    n bigint;
    counts jsonb := '{}'::jsonb;
    v_status text;
begin
    if p_workflow_id is null then
        raise exception 'workflow id is required';
    end if;
    select workflow_status into v_status from public.ssr_workflows where id = p_workflow_id for update;
    if v_status is null then
        return jsonb_build_object('ok', true, 'missing', true);
    end if;
    -- Only entries not yet past Receive batch
    if v_status not in ('PENDING_CENTER_IMAGE', 'IMAGE_VERIFIED') then
        raise exception 'entry is at %, only entries at Centre image or Receive batch can be removed', v_status;
    end if;

    foreach t in array work_tables loop
        if to_regclass('public.' || t) is not null and exists (
            select 1 from information_schema.columns
            where table_schema = 'public' and table_name = t and column_name = 'workflow_id') then
            execute format('delete from public.%I where workflow_id = $1', t) using p_workflow_id;
            get diagnostics n = row_count;
            if n > 0 then counts := counts || jsonb_build_object(t, n); end if;
        end if;
    end loop;

    -- The entry's history: an append-only log, opened only for this delete
    alter table public.ssr_workflow_events disable trigger trg_prevent_workflow_event_update;
    delete from public.ssr_workflow_events where workflow_id = p_workflow_id;
    get diagnostics n = row_count;
    alter table public.ssr_workflow_events enable trigger trg_prevent_workflow_event_update;
    counts := counts || jsonb_build_object('ssr_workflow_events', n);

    delete from public.ssr_workflows where id = p_workflow_id;
    counts := counts || jsonb_build_object('ssr_workflows', 1);

    return jsonb_build_object('ok', true, 'removed', counts, 'at', timezone('utc'::text, now()));
end;
$$;

revoke all on function public.ssr_remove_workflow(uuid) from public, anon, authenticated;
grant execute on function public.ssr_remove_workflow(uuid) to service_role;

select 'admins_and_removal_ready' as status,
       (select count(*) from pg_proc where proname = 'ssr_remove_workflow') as remove_function,
       (select count(*) filter (where is_admin) from public.staff_employees) as admin_employees;
