-- ============================================================================
-- 21. THREE ROLE ACCOUNTS + DESIGNATIONS BY EMPLOYEE ID + APPROVALS (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project. Safe to run more than once.
--
-- Role accounts (sign-in emails) only decide which pages can be used:
--   MASTER HALLMARK CENTER  every page + approvals; only super admin employee IDs sign in
--   HALLMARK CENTER         centre image, receive batch, sheet entry, tag, bill, delivery
--   ASSAY CENTER PART       assay centre receive, delivery (assay centre)
-- What a person may change is decided by their employee ID: super admin / admin / normal.
-- The old role accounts are renamed: assay centre receive and delivery (assay centre)
-- become ASSAY CENTER PART, every other one becomes HALLMARK CENTER.
-- ============================================================================

-- 1. Designations on the employee (also in migrations 18 and 19)
alter table public.staff_employees add column if not exists is_super_admin boolean not null default false;
alter table public.staff_employees add column if not exists is_admin boolean not null default false;

-- 2. The role accounts
do $$
declare r record;
begin
    for r in
        select conname from pg_constraint
        where conrelid = 'public.user_profiles'::regclass and contype = 'c'
          and pg_get_constraintdef(oid) ilike '%role%'
    loop
        execute format('alter table public.user_profiles drop constraint if exists %I', r.conname);
    end loop;
end $$;

update public.user_profiles set role = 'ASSAY CENTER PART'
    where role in ('ASSAY CENTER RECEIVE', 'DELIVERY (ASSAY CENTER)');
update public.user_profiles set role = 'HALLMARK CENTER'
    where role in ('SUPER ADMIN', 'ADMIN', 'CENTER IMAGE', 'RECEIVE BATCH', 'TAG GENERATION', 'BILL GENERATION', 'PAYMENT', 'DELIVERY');

alter table public.user_profiles alter column role set default 'HALLMARK CENTER';
alter table public.user_profiles
    add constraint user_profiles_role_check
    check (role in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER', 'ASSAY CENTER PART'));

-- 3. Role of the signed-in device: needs a signed-in employee; working hours closed and
--    maintenance let only super admin employee IDs in; MASTER is for super admins only
--    (until someone is marked super admin, so the lab can be set up).
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
    select p.role
    from public.user_profiles p
    join public.staff_access_log l
      on l.user_id = p.id
     and l.session_id is not null
     and l.session_id = (auth.jwt() ->> 'session_id')
     and l.signed_in_at > now() - interval '12 hours'
    join public.staff_employees e on e.employee_id = l.employee_id and e.active
    where p.id = auth.uid()
      and (e.is_super_admin
           or not exists (select 1 from public.lab_access_settings w where w.id = 1 and w.closed))
      and (e.is_super_admin
           or not exists (select 1 from public.lab_access_settings w
                          where w.id = 1 and coalesce(w.maintenance_until > now(), false)))
      and (p.role <> 'MASTER HALLMARK CENTER'
           or e.is_super_admin
           or not exists (select 1 from public.staff_employees s where s.is_super_admin and s.active))
    limit 1;
$$;
revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated, service_role;

-- 4. Table rules for the three role accounts (same as migration 01, new role names)
-- Drop legacy permissive policies
drop policy if exists "Allow all read on customers" on public.customers;
drop policy if exists "Allow all insert on customers" on public.customers;
drop policy if exists "Allow all update on customers" on public.customers;
drop policy if exists "Allow all delete on customers" on public.customers;

drop policy if exists "Allow all read on intake_batches" on public.intake_batches;
drop policy if exists "Allow all insert on intake_batches" on public.intake_batches;
drop policy if exists "Allow all update on intake_batches" on public.intake_batches;
drop policy if exists "Allow all delete on intake_batches" on public.intake_batches;

drop policy if exists "Allow all read on piece_custody_records" on public.piece_custody_records;
drop policy if exists "Allow all insert on piece_custody_records" on public.piece_custody_records;
drop policy if exists "Allow all update on piece_custody_records" on public.piece_custody_records;
drop policy if exists "Allow all delete on piece_custody_records" on public.piece_custody_records;

drop policy if exists "Allow all read on bills" on public.bills;
drop policy if exists "Allow all insert on bills" on public.bills;
drop policy if exists "Allow all update on bills" on public.bills;
drop policy if exists "Allow all delete on bills" on public.bills;

drop policy if exists "Allow all read on delivery_records" on public.delivery_records;
drop policy if exists "Allow all insert on delivery_records" on public.delivery_records;
drop policy if exists "Allow all update on delivery_records" on public.delivery_records;
drop policy if exists "Allow all delete on delivery_records" on public.delivery_records;

drop policy if exists "Allow all read on lab_settings" on public.lab_settings;
drop policy if exists "Allow all insert on lab_settings" on public.lab_settings;
drop policy if exists "Allow all update on lab_settings" on public.lab_settings;

drop policy if exists "Allow all read on user_profiles" on public.user_profiles;
drop policy if exists "Allow self update on user_profiles" on public.user_profiles;
drop policy if exists "Allow insert on user_profiles" on public.user_profiles;

-- Customers policies
drop policy if exists "Authenticated read customers" on public.customers;
create policy "Authenticated read customers" on public.customers
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert customers" on public.customers;
-- (customers: written only by the server, which checks super admin / admin)

drop policy if exists "Role update customers" on public.customers;

drop policy if exists "Admin delete customers" on public.customers;

-- Intake Batches policies
drop policy if exists "Authenticated read intake_batches" on public.intake_batches;
create policy "Authenticated read intake_batches" on public.intake_batches
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert intake_batches" on public.intake_batches;
create policy "Role insert intake_batches" on public.intake_batches
    for insert to authenticated
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER'));

drop policy if exists "Role update intake_batches" on public.intake_batches;
create policy "Role update intake_batches" on public.intake_batches
    for update to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER', 'ASSAY CENTER PART'));

drop policy if exists "Admin delete intake_batches" on public.intake_batches;
create policy "Admin delete intake_batches" on public.intake_batches
    for delete to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER'));

-- Piece Custody Records policies
drop policy if exists "Authenticated read piece_custody_records" on public.piece_custody_records;
create policy "Authenticated read piece_custody_records" on public.piece_custody_records
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role write piece_custody_records" on public.piece_custody_records;
create policy "Role write piece_custody_records" on public.piece_custody_records
    for insert to authenticated
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER', 'ASSAY CENTER PART'));

drop policy if exists "Role update piece_custody_records" on public.piece_custody_records;
create policy "Role update piece_custody_records" on public.piece_custody_records
    for update to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER', 'ASSAY CENTER PART'));

drop policy if exists "Admin delete piece_custody_records" on public.piece_custody_records;
create policy "Admin delete piece_custody_records" on public.piece_custody_records
    for delete to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER'));

-- Bills policies
drop policy if exists "Authenticated read bills" on public.bills;
create policy "Authenticated read bills" on public.bills
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert bills" on public.bills;
create policy "Role insert bills" on public.bills
    for insert to authenticated
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER'));

drop policy if exists "Role update bills" on public.bills;
create policy "Role update bills" on public.bills
    for update to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER'));

drop policy if exists "Admin delete bills" on public.bills;
create policy "Admin delete bills" on public.bills
    for delete to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER'));

-- Delivery Records policies
drop policy if exists "Authenticated read delivery_records" on public.delivery_records;
create policy "Authenticated read delivery_records" on public.delivery_records
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert delivery_records" on public.delivery_records;
create policy "Role insert delivery_records" on public.delivery_records
    for insert to authenticated
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER', 'ASSAY CENTER PART'));

drop policy if exists "Role update delivery_records" on public.delivery_records;
create policy "Role update delivery_records" on public.delivery_records
    for update to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER', 'ASSAY CENTER PART'));

drop policy if exists "Admin delete delivery_records" on public.delivery_records;
create policy "Admin delete delivery_records" on public.delivery_records
    for delete to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER'));

-- Lab Settings policies
drop policy if exists "Authenticated read lab_settings" on public.lab_settings;
create policy "Authenticated read lab_settings" on public.lab_settings
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Admin write lab_settings" on public.lab_settings;
create policy "Admin write lab_settings" on public.lab_settings
    for insert to authenticated
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER'));

drop policy if exists "Admin update lab_settings" on public.lab_settings;
create policy "Admin update lab_settings" on public.lab_settings
    for update to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER'));

-- User Profiles policies
drop policy if exists "Read own or admin user_profiles" on public.user_profiles;
create policy "Read own or admin user_profiles" on public.user_profiles
    for select to authenticated
    using (id = auth.uid() or public.current_user_role() in ('MASTER HALLMARK CENTER'));

-- Nobody can create their own profile or change their own role: only the super admin
-- (signed in with an employee code) can add or change profiles.
drop policy if exists "Admin insert user_profiles" on public.user_profiles;
drop policy if exists "Super admin insert user_profiles" on public.user_profiles;
create policy "Super admin insert user_profiles" on public.user_profiles
    for insert to authenticated
    with check (public.current_user_role() = 'MASTER HALLMARK CENTER');

drop policy if exists "Self or admin update user_profiles" on public.user_profiles;
drop policy if exists "Super admin update user_profiles" on public.user_profiles;
create policy "Super admin update user_profiles" on public.user_profiles
    for update to authenticated
    using (public.current_user_role() = 'MASTER HALLMARK CENTER')
    with check (public.current_user_role() = 'MASTER HALLMARK CENTER');

-- Central Workflow Tables policies
drop policy if exists "Authenticated read ssr_workflows" on public.ssr_workflows;
create policy "Authenticated read ssr_workflows" on public.ssr_workflows
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert ssr_workflows" on public.ssr_workflows;
create policy "Role insert ssr_workflows" on public.ssr_workflows
    for insert to authenticated
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER', 'ASSAY CENTER PART'));

drop policy if exists "Role update ssr_workflows" on public.ssr_workflows;
create policy "Role update ssr_workflows" on public.ssr_workflows
    for update to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Authenticated read ssr_workflow_events" on public.ssr_workflow_events;
create policy "Authenticated read ssr_workflow_events" on public.ssr_workflow_events
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Authenticated insert ssr_workflow_events" on public.ssr_workflow_events;
create policy "Authenticated insert ssr_workflow_events" on public.ssr_workflow_events
    for insert to authenticated
    with check (public.current_user_role() is not null);

drop policy if exists "Admin read ssr_sync_outbox" on public.ssr_sync_outbox;
create policy "Admin read ssr_sync_outbox" on public.ssr_sync_outbox
    for select to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER'));

drop policy if exists "Admin manage ssr_sync_outbox" on public.ssr_sync_outbox;
create policy "Admin manage ssr_sync_outbox" on public.ssr_sync_outbox
    for all to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER'))
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER'));

drop policy if exists "Authenticated read ssr_tags" on public.ssr_tags;
create policy "Authenticated read ssr_tags" on public.ssr_tags
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role write ssr_tags" on public.ssr_tags;
create policy "Role write ssr_tags" on public.ssr_tags
    for insert to authenticated
    with check (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER'));

drop policy if exists "Role update ssr_tags" on public.ssr_tags;
create policy "Role update ssr_tags" on public.ssr_tags
    for update to authenticated
    using (public.current_user_role() in ('MASTER HALLMARK CENTER', 'HALLMARK CENTER'));

-- Older customer write rules (written only by the server now)
drop policy if exists "Role insert customers" on public.customers;
drop policy if exists "Role update customers" on public.customers;
drop policy if exists "Admin delete customers" on public.customers;

-- 5. Customers are removed softly: they leave the lists, their history stays
alter table public.customers add column if not exists removed_at timestamp with time zone;
alter table public.customers add column if not exists removed_by text;
create index if not exists idx_customers_updated_at on public.customers (updated_at desc);

-- 6. Customer changes asked by admins, approved by a super admin (MASTER HALLMARK CENTER)
create table if not exists public.ssr_customer_requests (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('EDIT', 'REMOVE')),
    customer_id text not null,
    customer_name text,
    changes jsonb not null default '{}'::jsonb,   -- EDIT: the new values
    before jsonb not null default '{}'::jsonb,    -- the values when asked
    reason text check (reason is null or char_length(reason) <= 500),
    requested_by text not null,                   -- employee ID
    requested_by_name text,
    requested_role text,
    requested_at timestamp with time zone not null default timezone('utc'::text, now()),
    status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
    decided_by text,
    decided_by_name text,
    decided_at timestamp with time zone,
    decision_note text
);
create index if not exists idx_ssr_customer_requests_status on public.ssr_customer_requests (status, requested_at desc);
create unique index if not exists ssr_customer_requests_one_pending
    on public.ssr_customer_requests (customer_id, kind) where status = 'PENDING';
alter table public.ssr_customer_requests enable row level security;
revoke all on public.ssr_customer_requests from anon, authenticated;
grant all on public.ssr_customer_requests to service_role;

create or replace function public.ssr_protect_customer_requests()
returns trigger as $$
begin
    if tg_op = 'DELETE' then
        raise exception 'ssr_customer_requests is the approval record and cannot be deleted';
    end if;
    if old.status <> 'PENDING' then
        raise exception 'a decided customer request cannot be changed';
    end if;
    return new;
end;
$$ language plpgsql;
drop trigger if exists trg_protect_customer_requests on public.ssr_customer_requests;
create trigger trg_protect_customer_requests
    before update or delete on public.ssr_customer_requests
    for each row execute function public.ssr_protect_customer_requests();

grant all on all tables in schema public to service_role;

select 'three_roles_ready' as status,
       (select count(*) from public.user_profiles where role = 'MASTER HALLMARK CENTER') as master_accounts,
       (select count(*) from public.user_profiles where role = 'HALLMARK CENTER') as hallmark_accounts,
       (select count(*) from public.user_profiles where role = 'ASSAY CENTER PART') as assay_part_accounts,
       (select count(*) from public.staff_employees where is_super_admin) as super_admin_employees;
