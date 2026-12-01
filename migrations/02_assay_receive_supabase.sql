-- ============================================================================
-- MIGRATION 02: SUPABASE 01 — ASSAY CENTER RECEIVE
-- Operational database & private image storage for Stage 1.
-- ============================================================================

create extension if not exists "pgcrypto";

create or replace function public.update_modified_column()
returns trigger as $$
begin
    new.updated_at = timezone('utc'::text, now());
    return new;
end;
$$ language plpgsql;

-- ============================================================================
-- 1. ASSAY RECEIVE RECORDS TABLE
-- ============================================================================

create table if not exists public.assay_receive_records (
    id uuid primary key default gen_random_uuid(),
    workflow_id uuid not null unique,
    idempotency_key text unique,
    customer_id text not null,
    customer_name text not null,
    customer_phone text,
    customer_bis text,
    customer_gst text,
    customer_address text,
    receive_date text,
    receive_time text,
    article_details jsonb not null default '[]'::jsonb,
    metal text default 'Gold',
    total_pcs integer not null default 0 check (total_pcs >= 0),
    gross_wt numeric(12,3) not null default 0.000,
    net_wt numeric(12,3) not null default 0.000,
    image_paths jsonb not null default '[]'::jsonb,
    status text not null default 'DRAFT' check (status in ('DRAFT', 'SUBMITTED', 'SYNCED')),
    submitted_by text,
    submitted_at timestamp with time zone,
    created_by text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_assay_receive_workflow_id on public.assay_receive_records (workflow_id);
create index if not exists idx_assay_receive_customer_id on public.assay_receive_records (customer_id);
create index if not exists idx_assay_receive_status on public.assay_receive_records (status);
create index if not exists idx_assay_receive_created_at on public.assay_receive_records (created_at desc);

drop trigger if exists update_assay_receive_records_modtime on public.assay_receive_records;
create trigger update_assay_receive_records_modtime
    before update on public.assay_receive_records
    for each row execute function public.update_modified_column();

-- ============================================================================
-- 2. ROW LEVEL SECURITY (AUTHENTICATED & SERVICE ROLE)
-- ============================================================================

alter table public.assay_receive_records enable row level security;

drop policy if exists "Authenticated read assay_receive_records" on public.assay_receive_records;
create policy "Authenticated read assay_receive_records" on public.assay_receive_records
    for select to authenticated
    using (true);

drop policy if exists "Authenticated insert assay_receive_records" on public.assay_receive_records;
create policy "Authenticated insert assay_receive_records" on public.assay_receive_records
    for insert to authenticated
    with check (true);

drop policy if exists "Authenticated update assay_receive_records" on public.assay_receive_records;
create policy "Authenticated update assay_receive_records" on public.assay_receive_records
    for update to authenticated
    using (true);

-- ============================================================================
-- 3. PRIVATE STORAGE BUCKET & POLICIES (assay-receive-images)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('assay-receive-images', 'assay-receive-images', false)
on conflict (id) do update set public = false;

drop policy if exists "Authenticated read assay-receive-images" on storage.objects;
create policy "Authenticated read assay-receive-images" on storage.objects
    for select to authenticated
    using (bucket_id = 'assay-receive-images');

drop policy if exists "Authenticated upload assay-receive-images" on storage.objects;
create policy "Authenticated upload assay-receive-images" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'assay-receive-images');

drop policy if exists "Authenticated update assay-receive-images" on storage.objects;
create policy "Authenticated update assay-receive-images" on storage.objects
    for update to authenticated
    using (bucket_id = 'assay-receive-images');

drop policy if exists "Service role full access assay-receive-images" on storage.objects;
create policy "Service role full access assay-receive-images" on storage.objects
    for all to service_role
    using (bucket_id = 'assay-receive-images')
    with check (bucket_id = 'assay-receive-images');

-- Ensure service_role has full access on all public tables and sequences
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
