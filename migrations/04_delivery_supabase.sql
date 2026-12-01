-- ============================================================================
-- MIGRATION 04: SUPABASE 03 — DELIVERY
-- Operational database & private image storage for Stage 6.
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
-- 1. DELIVERY VERIFICATIONS TABLE
-- ============================================================================

create table if not exists public.delivery_verifications (
    id uuid primary key default gen_random_uuid(),
    workflow_id uuid not null unique,
    idempotency_key text unique,
    customer_id text not null,
    customer_name text not null,
    bill_id text not null,
    bill_no text,
    job_docket text,
    article_references jsonb not null default '[]'::jsonb,
    delivery_details jsonb not null default '{}'::jsonb,
    recipient_name text,
    recipient_phone text,
    gatepass_number text,
    delivery_image_paths jsonb not null default '[]'::jsonb,
    verification_status text not null default 'DELIVERY_VERIFIED'
        check (verification_status in ('PENDING', 'DELIVERY_VERIFIED', 'REJECTED')),
    verified_by text not null,
    delivery_date text,
    delivery_time text,
    submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_delivery_verif_workflow_id on public.delivery_verifications (workflow_id);
create index if not exists idx_delivery_verif_bill_id on public.delivery_verifications (bill_id);
create index if not exists idx_delivery_verif_customer_id on public.delivery_verifications (customer_id);
create index if not exists idx_delivery_verif_status on public.delivery_verifications (verification_status);

drop trigger if exists update_delivery_verifications_modtime on public.delivery_verifications;
create trigger update_delivery_verifications_modtime
    before update on public.delivery_verifications
    for each row execute function public.update_modified_column();

-- ============================================================================
-- 2. ROW LEVEL SECURITY (AUTHENTICATED & SERVICE ROLE)
-- ============================================================================

alter table public.delivery_verifications enable row level security;

drop policy if exists "Authenticated read delivery_verifications" on public.delivery_verifications;
create policy "Authenticated read delivery_verifications" on public.delivery_verifications
    for select to authenticated
    using (true);

drop policy if exists "Authenticated insert delivery_verifications" on public.delivery_verifications;
create policy "Authenticated insert delivery_verifications" on public.delivery_verifications
    for insert to authenticated
    with check (true);

drop policy if exists "Authenticated update delivery_verifications" on public.delivery_verifications;
create policy "Authenticated update delivery_verifications" on public.delivery_verifications
    for update to authenticated
    using (true);

-- ============================================================================
-- 3. PRIVATE STORAGE BUCKET & POLICIES (delivery-images)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('delivery-images', 'delivery-images', false)
on conflict (id) do update set public = false;

drop policy if exists "Authenticated read delivery-images" on storage.objects;
create policy "Authenticated read delivery-images" on storage.objects
    for select to authenticated
    using (bucket_id = 'delivery-images');

drop policy if exists "Authenticated upload delivery-images" on storage.objects;
create policy "Authenticated upload delivery-images" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'delivery-images');

drop policy if exists "Authenticated update delivery-images" on storage.objects;
create policy "Authenticated update delivery-images" on storage.objects
    for update to authenticated
    using (bucket_id = 'delivery-images');

drop policy if exists "Service role full access delivery-images" on storage.objects;
create policy "Service role full access delivery-images" on storage.objects
    for all to service_role
    using (bucket_id = 'delivery-images')
    with check (bucket_id = 'delivery-images');

-- Ensure service_role has full access on all public tables and sequences
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
