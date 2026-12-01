-- ============================================================================
-- MIGRATION 03: SUPABASE 02 — CENTER IMAGE
-- Operational database for Stage 2 image verification.
-- References images stored in Supabase 01 without duplicating files.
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
-- 1. CENTER IMAGE VERIFICATIONS TABLE
-- ============================================================================

create table if not exists public.center_image_verifications (
    id uuid primary key default gen_random_uuid(),
    workflow_id uuid not null unique,
    idempotency_key text unique,
    assay_receive_record_id uuid not null,
    customer_id text not null,
    customer_name text not null,
    customer_details jsonb not null default '{}'::jsonb,
    original_image_refs jsonb not null default '[]'::jsonb,
    selected_image_ref text not null,
    captured_image_paths jsonb not null default '[]'::jsonb,
    verification_notes text,
    verification_status text not null default 'VERIFIED'
        check (verification_status in ('PENDING', 'VERIFIED', 'REJECTED')),
    verified_by text not null,
    verified_at timestamp with time zone default timezone('utc'::text, now()) not null,
    submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_center_image_workflow_id on public.center_image_verifications (workflow_id);
create index if not exists idx_center_image_receive_id on public.center_image_verifications (assay_receive_record_id);
create index if not exists idx_center_image_customer_id on public.center_image_verifications (customer_id);
create index if not exists idx_center_image_status on public.center_image_verifications (verification_status);

drop trigger if exists update_center_image_verifications_modtime on public.center_image_verifications;
create trigger update_center_image_verifications_modtime
    before update on public.center_image_verifications
    for each row execute function public.update_modified_column();

-- ============================================================================
-- 2. ROW LEVEL SECURITY (AUTHENTICATED & SERVICE ROLE)
-- ============================================================================

alter table public.center_image_verifications enable row level security;

drop policy if exists "Authenticated read center_image_verifications" on public.center_image_verifications;
create policy "Authenticated read center_image_verifications" on public.center_image_verifications
    for select to authenticated
    using (true);

drop policy if exists "Authenticated insert center_image_verifications" on public.center_image_verifications;
create policy "Authenticated insert center_image_verifications" on public.center_image_verifications
    for insert to authenticated
    with check (true);

drop policy if exists "Authenticated update center_image_verifications" on public.center_image_verifications;
create policy "Authenticated update center_image_verifications" on public.center_image_verifications
    for update to authenticated
    using (true);

-- Ensure service_role has full access on all public tables and sequences
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

alter table public.center_image_verifications
    add column if not exists captured_image_paths jsonb not null default '[]'::jsonb;

-- ============================================================================
-- 3. PRIVATE STORAGE BUCKET & POLICIES (center-image-captures)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('center-image-captures', 'center-image-captures', false)
on conflict (id) do update set public = false;

drop policy if exists "Authenticated read center-image-captures" on storage.objects;
create policy "Authenticated read center-image-captures" on storage.objects
    for select to authenticated
    using (bucket_id = 'center-image-captures');

drop policy if exists "Authenticated upload center-image-captures" on storage.objects;
create policy "Authenticated upload center-image-captures" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'center-image-captures');

drop policy if exists "Authenticated update center-image-captures" on storage.objects;
create policy "Authenticated update center-image-captures" on storage.objects
    for update to authenticated
    using (bucket_id = 'center-image-captures');
