-- ============================================================================
-- MAIN SUPABASE PROJECT (CENTRAL AUTHORITY): COMPLETE SETUP
-- Run this whole file in the MAIN project's SQL Editor. It is non-destructive and
-- safe to run again: it keeps all existing tables and data.
-- Includes the employee sign-in tables (staff_employees, staff_login_codes,
-- staff_access_log) at the end.
-- The other four files are for the other four Supabase projects:
--   02 -> Assay Centre Receive, 03 -> Center Image, 04 -> Delivery,
--   05 -> Delivery (Assay Centre).
-- ============================================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

create or replace function public.update_modified_column()
returns trigger as $$
begin
    new.updated_at = timezone('utc'::text, now());
    return new;
end;
$$ language plpgsql;

-- ============================================================================
-- 1. PRESERVE EXISTING CORE TABLES (CREATE IF NOT EXISTS)
-- ============================================================================

create table if not exists public.customers (
    id text primary key,
    name text not null,
    code text,
    address text,
    area text,
    region text,
    mobile text,
    bis text,
    gst text,
    state_code text,
    active_jobs integer default 0,
    since text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.intake_batches (
    job_docket text primary key,
    receipt_no text,
    customer text not null,
    customer_address text,
    bis text,
    customer_gst text,
    customer_state_code text,
    req_no text,
    metal text default 'Gold',
    article_type text,
    product_breakdown text,
    pcs integer default 1,
    purity text default '22K 916',
    rate numeric(10,2) default 75.00,
    stream text,
    tray text,
    net_wt numeric(12,3) default 0.000,
    gross_wt numeric(12,3) default 0.000,
    depositor text,
    receiver text,
    date text,
    time text,
    status text default 'RECEIVED',
    bill_no text,
    stage1_status text default 'PENDING',
    stage2_status text default 'PENDING',
    stage3_status text default 'PENDING',
    stage4_status text default 'PENDING',
    delivery_photos jsonb default '[]'::jsonb,
    visual_custody jsonb default '[]'::jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.piece_custody_records (
    id text primary key default gen_random_uuid()::text,
    job_docket text not null references public.intake_batches(job_docket) on delete cascade,
    piece_index integer not null,
    hsn_article text,
    gross_wt numeric(12,3),
    net_wt numeric(12,3),
    tag_code text,
    stage_a jsonb default '{}'::jsonb,
    stage_b jsonb default '{}'::jsonb,
    stage_c jsonb default '{}'::jsonb,
    stage_d jsonb default '{}'::jsonb,
    status text default 'PENDING',
    supervisor_override jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    constraint unq_piece_custody unique (job_docket, piece_index)
);

create table if not exists public.bills (
    id text primary key,
    bill_no text not null unique,
    job_docket text,
    customer_name text not null,
    customer_bis text,
    customer_gst text,
    metal text,
    pcs integer default 0,
    gross_weight numeric(12,3) default 0.000,
    net_weight numeric(12,3) default 0.000,
    rate_per_piece numeric(10,2) default 0.00,
    subtotal numeric(12,2) default 0.00,
    cgst numeric(12,2) default 0.00,
    sgst numeric(12,2) default 0.00,
    total_amount numeric(12,2) default 0.00,
    status text default 'PAID',
    payment_mode text default 'CASH',
    date text,
    time text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.delivery_records (
    id text primary key default gen_random_uuid()::text,
    job_docket text not null references public.intake_batches(job_docket) on delete cascade,
    customer_name text not null,
    verified_pieces integer default 0,
    total_pieces integer default 0,
    recipient_name text,
    recipient_phone text,
    gatepass_number text,
    dispatch_time text,
    status text default 'COMPLETED',
    dossier_url text,
    stage_d_verified boolean default false,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    constraint unq_delivery_job unique (job_docket)
);

create table if not exists public.lab_settings (
    id text primary key default 'primary_config',
    legal_name text default 'SSR BULLION HALLMARK & ASSAY CENTER PRIVATE LIMITED',
    recognition_no text default 'AHC/WZ/2019/88492',
    gstin text default '27AAACS1482E1Z8',
    address text default 'Unit 401-404, Sovereign Bullion Tower, Bullion Hub, Zaveri Bazaar, Mumbai 400002',
    phone text default '+91 22 2849 1000',
    email text default 'compliance@ssrhallmark.com',
    parameters jsonb default '{}'::jsonb,
    auto_cloud_sync boolean default true,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.user_profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    email text unique not null,
    full_name text,
    role text not null default 'SUPER ADMIN',
    phone text,
    badge_number text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ============================================================================
-- 2. EXPAND USER ROLES CONSTRAINT (SAFE & IDEMPOTENT)
-- ============================================================================

do $$
declare
    r record;
begin
    for r in
        select conname
        from pg_constraint
        where conrelid = 'public.user_profiles'::regclass
          and contype = 'c'
          and pg_get_constraintdef(oid) ilike '%role%'
    loop
        execute format('alter table public.user_profiles drop constraint if exists %I', r.conname);
    end loop;
end $$;

alter table public.user_profiles
    add constraint user_profiles_role_check
    check (
        role in (
            'SUPER ADMIN',
            'ADMIN',
            'ASSAY CENTER RECEIVE',
            'CENTER IMAGE',
            'RECEIVE BATCH',
            'TAG GENERATION',
            'BILL GENERATION',
            'DELIVERY',
            'DELIVERY (ASSAY CENTER)',
            'PAYMENT'
        )
    );

-- ============================================================================
-- 3. ADD WORKFLOW & IDEMPOTENCY COLUMNS TO EXISTING TABLES
-- ============================================================================

alter table public.customers
    add column if not exists workflow_id uuid,
    add column if not exists idempotency_key text;

alter table public.intake_batches
    add column if not exists workflow_id uuid,
    add column if not exists idempotency_key text;

alter table public.bills
    add column if not exists workflow_id uuid,
    add column if not exists idempotency_key text;

create index if not exists idx_customers_workflow_id on public.customers (workflow_id);
create unique index if not exists idx_customers_idempotency_key on public.customers (idempotency_key) where idempotency_key is not null;

create index if not exists idx_intake_batches_workflow_id on public.intake_batches (workflow_id);
create unique index if not exists idx_intake_batches_idempotency_key on public.intake_batches (idempotency_key) where idempotency_key is not null;

create index if not exists idx_bills_workflow_id on public.bills (workflow_id);
create unique index if not exists idx_bills_idempotency_key on public.bills (idempotency_key) where idempotency_key is not null;

-- ============================================================================
-- 4. CENTRAL WORKFLOW TABLES
-- ============================================================================

-- A. Central Workflow State Table
create table if not exists public.ssr_workflows (
    id uuid primary key default gen_random_uuid(),
    customer_id text not null,
    customer_name text not null,
    assay_receive_record_id uuid,
    center_image_record_id uuid,
    receive_batch_id text,
    tag_record_id uuid,
    bill_id text,
    delivery_record_id uuid,
    delivery_assay_record_id uuid,
    current_stage text not null default 'ASSAY_CENTER_RECEIVE'
        check (current_stage in (
            'ASSAY_CENTER_RECEIVE',
            'CENTER_IMAGE',
            'RECEIVE_BATCH',
            'TAG_GENERATION',
            'BILL_GENERATION',
            'DELIVERY',
            'DELIVERY_ASSAY_CENTER',
            'COMPLETED'
        )),
    workflow_status text not null default 'PENDING_CENTER_IMAGE'
        check (workflow_status in (
            'PENDING_CENTER_IMAGE',
            'IMAGE_VERIFIED',
            'BATCH_CREATED',
            'TAG_GENERATED',
            'BILL_GENERATED',
            'PENDING_DELIVERY',
            'DELIVERY_VERIFIED',
            'COMPLETED'
        )),
    created_by text,
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    completed_at timestamp with time zone
);

create index if not exists idx_ssr_workflows_customer_id on public.ssr_workflows (customer_id);
create index if not exists idx_ssr_workflows_status on public.ssr_workflows (workflow_status);
create index if not exists idx_ssr_workflows_stage on public.ssr_workflows (current_stage);
create index if not exists idx_ssr_workflows_created_at on public.ssr_workflows (created_at desc);

drop trigger if exists update_ssr_workflows_modtime on public.ssr_workflows;
create trigger update_ssr_workflows_modtime
    before update on public.ssr_workflows
    for each row execute function public.update_modified_column();

-- B. Immutable Workflow Audit Events Table
create table if not exists public.ssr_workflow_events (
    id uuid primary key default gen_random_uuid(),
    workflow_id uuid not null references public.ssr_workflows(id) on delete restrict,
    event_type text not null,
    source_project text not null,
    source_record_id text,
    previous_status text,
    new_status text not null,
    performed_by text,
    event_timestamp timestamp with time zone default timezone('utc'::text, now()) not null,
    metadata jsonb not null default '{}'::jsonb
);

create index if not exists idx_ssr_workflow_events_workflow_id on public.ssr_workflow_events (workflow_id, event_timestamp desc);
create index if not exists idx_ssr_workflow_events_type on public.ssr_workflow_events (event_type);

create or replace function public.prevent_workflow_event_mutation()
returns trigger as $$
begin
    raise exception 'ssr_workflow_events is an immutable audit log and cannot be modified or deleted';
end;
$$ language plpgsql;

drop trigger if exists trg_prevent_workflow_event_update on public.ssr_workflow_events;
create trigger trg_prevent_workflow_event_update
    before update or delete on public.ssr_workflow_events
    for each row execute function public.prevent_workflow_event_mutation();

-- C. Cross-Project Sync Outbox Table
create table if not exists public.ssr_sync_outbox (
    id uuid primary key default gen_random_uuid(),
    idempotency_key text not null unique,
    workflow_id uuid references public.ssr_workflows(id) on delete cascade,
    source_project text not null,
    target_project text not null,
    event_type text not null,
    payload jsonb not null default '{}'::jsonb,
    status text not null default 'PENDING' check (status in ('PENDING', 'SYNCED', 'FAILED')),
    retry_count integer not null default 0,
    last_error text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    synced_at timestamp with time zone
);

create index if not exists idx_ssr_sync_outbox_status on public.ssr_sync_outbox (status, created_at);
create index if not exists idx_ssr_sync_outbox_workflow_id on public.ssr_sync_outbox (workflow_id);

-- D. Generated Tags Table (Main Supabase Stage 4)
create table if not exists public.ssr_tags (
    id uuid primary key default gen_random_uuid(),
    workflow_id uuid not null unique references public.ssr_workflows(id) on delete cascade,
    job_docket text references public.intake_batches(job_docket) on delete set null,
    tag_codes jsonb not null default '[]'::jsonb,
    tag_count integer not null default 0 check (tag_count >= 0),
    printer_config jsonb not null default '{}'::jsonb,
    generated_by text,
    generated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    idempotency_key text unique,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_ssr_tags_job_docket on public.ssr_tags (job_docket);

drop trigger if exists update_ssr_tags_modtime on public.ssr_tags;
create trigger update_ssr_tags_modtime
    before update on public.ssr_tags
    for each row execute function public.update_modified_column();

-- ============================================================================
-- 5. AUTHENTICATED ROLE-AWARE ROW LEVEL SECURITY (RLS)
-- ============================================================================

-- First, simple version (the policies below need it to exist). It is replaced at the end of
-- this file by the stricter version that also requires the employee sign-in code.
create or replace function public.current_user_role()
returns text as $$
    select role from public.user_profiles where id = auth.uid() limit 1;
$$ language sql stable security definer set search_path = public;

alter table public.customers enable row level security;
alter table public.intake_batches enable row level security;
alter table public.piece_custody_records enable row level security;
alter table public.bills enable row level security;
alter table public.delivery_records enable row level security;
alter table public.lab_settings enable row level security;
alter table public.user_profiles enable row level security;
alter table public.ssr_workflows enable row level security;
alter table public.ssr_workflow_events enable row level security;
alter table public.ssr_sync_outbox enable row level security;
alter table public.ssr_tags enable row level security;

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
create policy "Role insert customers" on public.customers
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'RECEIVE BATCH', 'BILL GENERATION'));

drop policy if exists "Role update customers" on public.customers;
create policy "Role update customers" on public.customers
    for update to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'RECEIVE BATCH', 'BILL GENERATION'));

drop policy if exists "Admin delete customers" on public.customers;
create policy "Admin delete customers" on public.customers
    for delete to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

-- Intake Batches policies
drop policy if exists "Authenticated read intake_batches" on public.intake_batches;
create policy "Authenticated read intake_batches" on public.intake_batches
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert intake_batches" on public.intake_batches;
create policy "Role insert intake_batches" on public.intake_batches
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'RECEIVE BATCH'));

drop policy if exists "Role update intake_batches" on public.intake_batches;
create policy "Role update intake_batches" on public.intake_batches
    for update to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'RECEIVE BATCH', 'TAG GENERATION', 'BILL GENERATION', 'DELIVERY', 'DELIVERY (ASSAY CENTER)'));

drop policy if exists "Admin delete intake_batches" on public.intake_batches;
create policy "Admin delete intake_batches" on public.intake_batches
    for delete to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

-- Piece Custody Records policies
drop policy if exists "Authenticated read piece_custody_records" on public.piece_custody_records;
create policy "Authenticated read piece_custody_records" on public.piece_custody_records
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role write piece_custody_records" on public.piece_custody_records;
create policy "Role write piece_custody_records" on public.piece_custody_records
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'RECEIVE BATCH', 'TAG GENERATION', 'DELIVERY', 'DELIVERY (ASSAY CENTER)'));

drop policy if exists "Role update piece_custody_records" on public.piece_custody_records;
create policy "Role update piece_custody_records" on public.piece_custody_records
    for update to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'RECEIVE BATCH', 'TAG GENERATION', 'DELIVERY', 'DELIVERY (ASSAY CENTER)'));

drop policy if exists "Admin delete piece_custody_records" on public.piece_custody_records;
create policy "Admin delete piece_custody_records" on public.piece_custody_records
    for delete to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

-- Bills policies
drop policy if exists "Authenticated read bills" on public.bills;
create policy "Authenticated read bills" on public.bills
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert bills" on public.bills;
create policy "Role insert bills" on public.bills
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'BILL GENERATION', 'PAYMENT'));

drop policy if exists "Role update bills" on public.bills;
create policy "Role update bills" on public.bills
    for update to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'BILL GENERATION', 'PAYMENT'));

drop policy if exists "Admin delete bills" on public.bills;
create policy "Admin delete bills" on public.bills
    for delete to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

-- Delivery Records policies
drop policy if exists "Authenticated read delivery_records" on public.delivery_records;
create policy "Authenticated read delivery_records" on public.delivery_records
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert delivery_records" on public.delivery_records;
create policy "Role insert delivery_records" on public.delivery_records
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'DELIVERY', 'DELIVERY (ASSAY CENTER)'));

drop policy if exists "Role update delivery_records" on public.delivery_records;
create policy "Role update delivery_records" on public.delivery_records
    for update to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'DELIVERY', 'DELIVERY (ASSAY CENTER)'));

drop policy if exists "Admin delete delivery_records" on public.delivery_records;
create policy "Admin delete delivery_records" on public.delivery_records
    for delete to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

-- Lab Settings policies
drop policy if exists "Authenticated read lab_settings" on public.lab_settings;
create policy "Authenticated read lab_settings" on public.lab_settings
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Admin write lab_settings" on public.lab_settings;
create policy "Admin write lab_settings" on public.lab_settings
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

drop policy if exists "Admin update lab_settings" on public.lab_settings;
create policy "Admin update lab_settings" on public.lab_settings
    for update to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

-- User Profiles policies
drop policy if exists "Read own or admin user_profiles" on public.user_profiles;
create policy "Read own or admin user_profiles" on public.user_profiles
    for select to authenticated
    using (id = auth.uid() or public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

-- Nobody can create their own profile or change their own role: only the super admin
-- (signed in with an employee code) can add or change profiles.
drop policy if exists "Admin insert user_profiles" on public.user_profiles;
drop policy if exists "Super admin insert user_profiles" on public.user_profiles;
create policy "Super admin insert user_profiles" on public.user_profiles
    for insert to authenticated
    with check (public.current_user_role() = 'SUPER ADMIN');

drop policy if exists "Self or admin update user_profiles" on public.user_profiles;
drop policy if exists "Super admin update user_profiles" on public.user_profiles;
create policy "Super admin update user_profiles" on public.user_profiles
    for update to authenticated
    using (public.current_user_role() = 'SUPER ADMIN')
    with check (public.current_user_role() = 'SUPER ADMIN');

-- Central Workflow Tables policies
drop policy if exists "Authenticated read ssr_workflows" on public.ssr_workflows;
create policy "Authenticated read ssr_workflows" on public.ssr_workflows
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role insert ssr_workflows" on public.ssr_workflows;
create policy "Role insert ssr_workflows" on public.ssr_workflows
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE'));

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
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

drop policy if exists "Admin manage ssr_sync_outbox" on public.ssr_sync_outbox;
create policy "Admin manage ssr_sync_outbox" on public.ssr_sync_outbox
    for all to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'))
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN'));

drop policy if exists "Authenticated read ssr_tags" on public.ssr_tags;
create policy "Authenticated read ssr_tags" on public.ssr_tags
    for select to authenticated
    using (public.current_user_role() is not null);

drop policy if exists "Role write ssr_tags" on public.ssr_tags;
create policy "Role write ssr_tags" on public.ssr_tags
    for insert to authenticated
    with check (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'TAG GENERATION'));

drop policy if exists "Role update ssr_tags" on public.ssr_tags;
create policy "Role update ssr_tags" on public.ssr_tags
    for update to authenticated
    using (public.current_user_role() in ('SUPER ADMIN', 'ADMIN', 'TAG GENERATION'));

-- Ensure service_role has full access on all public tables and sequences
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;


-- ============================================================================
-- EMPLOYEE SIGN-IN ON SHARED ROLE ACCOUNTS
-- Each role has one email + password that several employees share. To sign in,
-- an employee also types the employee ID the super admin gave them, and our server
-- emails a 6-digit code (Gmail SMTP) to that employee's personal email.
-- The super admin adds, edits (including the ID), suspends and removes employees
-- from Settings in the app.
-- None of these tables can be read or written from the browser: row level security
-- is on with no policies, so only the server (service key) can use them.
-- Safe to run more than once.
-- ============================================================================

-- A. Employees (managed by the super admin)
create table if not exists public.staff_employees (
    employee_id text primary key,
    full_name text not null,
    personal_email text not null,
    active boolean not null default true,
    created_by text,
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);
-- Employee ID: chosen by the super admin, 1 to 32 letters, numbers, - _ . /
-- with at least one letter or number. Stored in capitals by the app.
alter table public.staff_employees drop constraint if exists staff_employees_id_format;
alter table public.staff_employees add constraint staff_employees_id_format
    check (employee_id ~ '^[A-Z0-9_./-]{1,32}$' and employee_id ~ '[A-Z0-9]');
alter table public.staff_employees drop constraint if exists staff_employees_name_length;
alter table public.staff_employees add constraint staff_employees_name_length
    check (char_length(full_name) between 1 and 120);
alter table public.staff_employees drop constraint if exists staff_employees_email_format;
alter table public.staff_employees add constraint staff_employees_email_format
    check (personal_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
alter table public.staff_employees enable row level security;

-- B. One-time sign-in codes (only a keyed hash of each code is stored)
create table if not exists public.staff_login_codes (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    employee_id text not null,
    code_hash text not null,
    sent_to text not null,
    attempts integer not null default 0,
    expires_at timestamp with time zone not null,
    used_at timestamp with time zone,
    created_at timestamp with time zone not null default timezone('utc'::text, now())
);
-- Renaming an employee ID carries their codes along; removing an employee deletes them.
alter table public.staff_login_codes drop constraint if exists staff_login_codes_employee_id_fkey;
alter table public.staff_login_codes add constraint staff_login_codes_employee_id_fkey
    foreign key (employee_id) references public.staff_employees(employee_id)
    on update cascade on delete cascade;
create index if not exists idx_staff_login_codes_lookup on public.staff_login_codes (user_id, employee_id, created_at desc);
alter table public.staff_login_codes enable row level security;

-- C. Sign-in record: who signed in, on which role account, and when.
--    Append-only. Keeps the employee ID used at the time, even after a rename or removal.
create table if not exists public.staff_access_log (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    account_email text not null,
    role text not null,
    employee_id text not null,
    employee_name text,
    code_sent_to text,
    ip_address text,
    user_agent text,
    signed_in_at timestamp with time zone not null,
    recorded_at timestamp with time zone not null default timezone('utc'::text, now())
);
alter table public.staff_access_log add column if not exists employee_name text;
alter table public.staff_access_log add column if not exists code_sent_to text;
create index if not exists idx_staff_access_log_employee on public.staff_access_log (employee_id, signed_in_at desc);
create index if not exists idx_staff_access_log_account on public.staff_access_log (account_email, signed_in_at desc);
alter table public.staff_access_log enable row level security;

create or replace function public.prevent_staff_access_log_mutation()
returns trigger as $$
begin
    raise exception 'staff_access_log is an append-only record and cannot be modified or deleted';
end;
$$ language plpgsql;

drop trigger if exists trg_prevent_staff_access_log_change on public.staff_access_log;
create trigger trg_prevent_staff_access_log_change
    before update or delete on public.staff_access_log
    for each row execute function public.prevent_staff_access_log_mutation();

-- D. Server only: browsers (anon / signed-in users) get no access at all.
revoke all on public.staff_employees, public.staff_login_codes, public.staff_access_log from anon, authenticated;
grant all on public.staff_employees, public.staff_login_codes, public.staff_access_log to service_role;

-- ============================================================================
-- SECURITY: THE DATABASE ONLY ANSWERS SESSIONS THAT PASSED THE EMPLOYEE CODE
-- The browser can talk to these tables directly with the role account's sign-in, so the
-- employee code must be enforced here too, not only in the app's server. A session gets a
-- role only if, in that same sign-in session (Supabase session_id), an employee confirmed
-- the emailed code within the last 12 hours and is still active. So:
--   * the shared role password alone gives no access to data,
--   * suspending, renaming or removing an employee cuts off their session at once,
--   * a stranger who registers an account gets nothing.
-- ============================================================================
alter table public.staff_access_log add column if not exists session_id text;
create index if not exists idx_staff_access_log_session on public.staff_access_log (user_id, session_id, signed_in_at desc);

-- No role is ever filled in automatically.
alter table public.user_profiles alter column role drop default;

-- Working hours: one switch, set by the super admin from Settings in the app.
-- When closed, only the super admin can sign in or use the data; everyone else is refused.
create table if not exists public.lab_access_settings (
    id integer primary key default 1 check (id = 1),
    closed boolean not null default false,
    updated_by text,
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);
insert into public.lab_access_settings (id, closed) values (1, false) on conflict (id) do nothing;
alter table public.lab_access_settings enable row level security;
revoke all on public.lab_access_settings from anon, authenticated;
grant all on public.lab_access_settings to service_role;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
    select p.role
    from public.user_profiles p
    where p.id = auth.uid()
      -- outside working hours only the super admin gets a role
      and (p.role = 'SUPER ADMIN'
           or not exists (select 1 from public.lab_access_settings w where w.id = 1 and w.closed))
      and exists (
          select 1
          from public.staff_access_log l
          join public.staff_employees e on e.employee_id = l.employee_id and e.active
          where l.user_id = auth.uid()
            and l.session_id is not null
            and l.session_id = (auth.jwt() ->> 'session_id')
            and l.signed_in_at > now() - interval '12 hours'
      )
    limit 1;
$$;
revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated, service_role;

-- ============================================================================
-- PRIVATE PHOTO STORAGE (custody-photos, article-photos, dossiers)
-- The buckets are private. Only a session that passed the employee code can upload or
-- view photos, and the app shows them through short-lived signed links (1 hour).
-- Run this after the app version that uses signed links is live (it is from Dec 2026).
-- ============================================================================
insert into storage.buckets (id, name, public) values
    ('custody-photos', 'custody-photos', false),
    ('article-photos', 'article-photos', false),
    ('dossiers', 'dossiers', false)
on conflict (id) do update set public = false;

-- Remove any older rule that let anyone (not signed in) read or write these buckets.
do $do$
declare r record;
begin
    for r in
        select policyname from pg_policies
        where schemaname = 'storage' and tablename = 'objects'
          and (roles && array['anon', 'public']::name[])
          and (coalesce(qual, '') ~ '(custody-photos|article-photos|dossiers)'
               or coalesce(with_check, '') ~ '(custody-photos|article-photos|dossiers)')
    loop
        execute format('drop policy if exists %I on storage.objects', r.policyname);
    end loop;
end
$do$;

drop policy if exists "Staff view private photos" on storage.objects;
create policy "Staff view private photos" on storage.objects
    for select to authenticated
    using (bucket_id in ('custody-photos', 'article-photos', 'dossiers') and public.current_user_role() is not null);

drop policy if exists "Staff upload private photos" on storage.objects;
create policy "Staff upload private photos" on storage.objects
    for insert to authenticated
    with check (bucket_id in ('custody-photos', 'article-photos', 'dossiers') and public.current_user_role() is not null);

drop policy if exists "Staff replace private photos" on storage.objects;
create policy "Staff replace private photos" on storage.objects
    for update to authenticated
    using (bucket_id in ('custody-photos', 'article-photos', 'dossiers') and public.current_user_role() is not null)
    with check (bucket_id in ('custody-photos', 'article-photos', 'dossiers') and public.current_user_role() is not null);

-- ============================================================================
-- FIRST EMPLOYEE (do this once, separately)
-- Nobody can sign in until at least one employee exists, so add yourself first.
-- Copy the two lines below into a new query, remove the "-- " at the start,
-- put in your own ID, name and personal email, and run it:
--
-- insert into public.staff_employees (employee_id, full_name, personal_email, created_by)
-- values ('ADMIN1', 'Your Name', 'your.personal@gmail.com', 'setup') on conflict (employee_id) do nothing;
-- ============================================================================
