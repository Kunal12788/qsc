-- ============================================================================
-- MIGRATION 07: MAIN SUPABASE — MANY DEVICES AT THE SAME TIME
-- Run this in the MAIN project, after 06, before the app version that needs it goes live.
-- Safe to run more than once. It deletes nothing that matters (only expired batch locks).
--
--   1. Bill numbers (BILL-0001 …) and gate pass numbers (GP-00001 …) come from here,
--      one at a time, so two devices never print the same number.
--   2. Batch locks: the first person to open a batch at a stage works on it; everyone else
--      sees who has it. A lock ends when they save, leave, or stop working for 3 minutes.
--   3. Live updates: devices are told the moment a batch changes.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Bill and gate pass numbers
-- ---------------------------------------------------------------------------
create table if not exists public.ssr_assigned_numbers (
    kind text not null check (kind in ('bill_no', 'gate_pass')),
    workflow_id uuid not null,
    number text not null,
    assigned_by text,
    assigned_at timestamp with time zone not null default timezone('utc'::text, now()),
    primary key (kind, workflow_id),
    unique (kind, number)
);
alter table public.ssr_assigned_numbers enable row level security;
revoke all on public.ssr_assigned_numbers from anon, authenticated;
grant all on public.ssr_assigned_numbers to service_role;

insert into public.ssr_number_counters (name, last_value) values ('bill_no', 0), ('gate_pass', 0)
on conflict (name) do nothing;

-- The number of one kind for one batch. Asking again for the same batch gives the same number.
create or replace function public.assign_document_number(p_kind text, p_workflow_id uuid, p_assigned_by text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
    v_last bigint;
    v_number text;
begin
    if p_kind not in ('bill_no', 'gate_pass') or p_workflow_id is null then
        raise exception 'unknown number kind or missing batch';
    end if;

    -- Everyone else waits here until this batch has its number.
    select last_value into v_last from ssr_number_counters where name = p_kind for update;
    if v_last is null then
        raise exception 'number counter % is missing', p_kind;
    end if;

    select n.number into v_number from ssr_assigned_numbers n where n.kind = p_kind and n.workflow_id = p_workflow_id;
    if found then
        return v_number;
    end if;

    loop
        v_last := v_last + 1;
        v_number := case p_kind
            when 'bill_no' then 'BILL-' || lpad(v_last::text, greatest(4, length(v_last::text)), '0')
            else 'GP-' || lpad(v_last::text, greatest(5, length(v_last::text)), '0')
        end;
        exit when not exists (select 1 from ssr_assigned_numbers n where n.kind = p_kind and n.number = v_number)
              and (p_kind <> 'bill_no' or not exists (select 1 from bills b where b.bill_no = v_number));
    end loop;

    update ssr_number_counters set last_value = v_last, updated_at = now() where name = p_kind;
    insert into ssr_assigned_numbers (kind, workflow_id, number, assigned_by) values (p_kind, p_workflow_id, v_number, p_assigned_by);
    return v_number;
end;
$$;
revoke all on function public.assign_document_number(text, uuid, text) from public, anon, authenticated;
grant execute on function public.assign_document_number(text, uuid, text) to service_role;

-- What the bill sheet showed when it was confirmed (pieces passed and rejected, bill date …).
alter table public.bills add column if not exists details jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- 2. Batch locks
-- ---------------------------------------------------------------------------
create table if not exists public.ssr_batch_locks (
    workflow_id uuid not null,
    stage text not null check (stage in ('center_image', 'receive_batch', 'tag', 'bill', 'delivery', 'delivery_assay')),
    holder_hash text not null,           -- which device holds it (a hash: the key itself is never shown)
    employee_id text,
    employee_name text,
    locked_at timestamp with time zone not null default timezone('utc'::text, now()),
    expires_at timestamp with time zone not null,
    primary key (workflow_id, stage)
);
create index if not exists idx_ssr_batch_locks_expires on public.ssr_batch_locks (expires_at);
alter table public.ssr_batch_locks enable row level security;
revoke all on public.ssr_batch_locks from anon, authenticated;
grant select on public.ssr_batch_locks to authenticated;
grant all on public.ssr_batch_locks to service_role;
drop policy if exists "Signed-in staff see batch locks" on public.ssr_batch_locks;
create policy "Signed-in staff see batch locks" on public.ssr_batch_locks
    for select to authenticated
    using (public.current_user_role() is not null);

-- Take, keep or give back the lock on one batch at one stage.
-- -> { ok: true, mine: true, expiresAt } or { ok: false, employeeName, expiresAt }
create or replace function public.claim_batch(p_workflow_id uuid, p_stage text, p_holder text, p_seconds integer default 180, p_release boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_hash text;
    v_emp_id text;
    v_emp_name text;
    v_lock ssr_batch_locks%rowtype;
begin
    if public.current_user_role() is null then
        raise exception 'sign in first' using errcode = '42501';
    end if;
    if p_workflow_id is null or p_stage not in ('center_image', 'receive_batch', 'tag', 'bill', 'delivery', 'delivery_assay')
       or p_holder is null or length(p_holder) not between 16 and 80 then
        raise exception 'bad lock request';
    end if;
    v_hash := md5(p_holder);

    if p_release then
        delete from ssr_batch_locks where workflow_id = p_workflow_id and stage = p_stage and holder_hash = v_hash;
        return jsonb_build_object('ok', true, 'released', true);
    end if;

    -- The employee is the one who signed in on this session with the emailed code.
    select l.employee_id, coalesce(e.full_name, l.employee_name, l.employee_id)
      into v_emp_id, v_emp_name
      from staff_access_log l
      left join staff_employees e on e.employee_id = l.employee_id
     where l.user_id = auth.uid() and l.session_id = (auth.jwt() ->> 'session_id')
     order by l.signed_in_at desc
     limit 1;

    delete from ssr_batch_locks where expires_at < now() - interval '1 day';

    insert into ssr_batch_locks as l (workflow_id, stage, holder_hash, employee_id, employee_name, locked_at, expires_at)
    values (p_workflow_id, p_stage, v_hash, v_emp_id, v_emp_name, now(),
            now() + make_interval(secs => greatest(30, least(coalesce(p_seconds, 180), 600))))
    on conflict (workflow_id, stage) do update
        set holder_hash = excluded.holder_hash,
            employee_id = excluded.employee_id,
            employee_name = excluded.employee_name,
            locked_at = case when l.holder_hash = excluded.holder_hash then l.locked_at else now() end,
            expires_at = excluded.expires_at
        where l.holder_hash = excluded.holder_hash or l.expires_at < now()
    returning * into v_lock;

    if found then
        return jsonb_build_object('ok', true, 'mine', true, 'expiresAt', v_lock.expires_at);
    end if;
    select * into v_lock from ssr_batch_locks where workflow_id = p_workflow_id and stage = p_stage;
    return jsonb_build_object('ok', false, 'mine', false, 'employeeName', v_lock.employee_name, 'expiresAt', v_lock.expires_at);
end;
$$;
revoke all on function public.claim_batch(uuid, text, text, integer, boolean) from public, anon;
grant execute on function public.claim_batch(uuid, text, text, integer, boolean) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Fast "what changed since …" and live updates
-- ---------------------------------------------------------------------------
create index if not exists idx_ssr_workflows_updated_at on public.ssr_workflows (updated_at desc);
create index if not exists idx_customers_updated_at on public.customers (updated_at desc);

-- A jeweller's details changed on one device reach the others.
drop trigger if exists update_customers_modtime on public.customers;
create trigger update_customers_modtime
    before update on public.customers
    for each row execute function public.update_modified_column();

do $$
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ssr_workflows') then
            execute 'alter publication supabase_realtime add table public.ssr_workflows';
        end if;
        if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ssr_batch_locks') then
            execute 'alter publication supabase_realtime add table public.ssr_batch_locks';
        end if;
    end if;
end;
$$;

commit;

notify pgrst, 'reload schema';

-- What you should see: one row saying ready.
select
    (select count(*) from public.ssr_number_counters where name in ('bill_no', 'gate_pass')) = 2 as numbers_ready,
    to_regclass('public.ssr_batch_locks') is not null as locks_ready,
    exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'ssr_workflows') as live_updates_ready;
