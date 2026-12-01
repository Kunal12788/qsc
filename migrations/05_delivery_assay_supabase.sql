-- ============================================================================
-- MIGRATION 05: SUPABASE 04 — DELIVERY (ASSAY CENTER)
-- Operational database & private image storage for Stage 7 final completion.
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
-- 1. DELIVERY ASSAY VERIFICATIONS TABLE
-- ============================================================================

create table if not exists public.delivery_assay_verifications (
    id uuid primary key default gen_random_uuid(),
    workflow_id uuid not null unique,
    idempotency_key text unique,
    customer_id text not null,
    customer_name text not null,
    bill_id text not null,
    bill_no text,
    delivery_verification_id uuid not null,
    final_verification_details jsonb not null default '{}'::jsonb,
    image_refs jsonb not null default '[]'::jsonb,
    delivery_assay_image_paths jsonb not null default '[]'::jsonb,
    verification_status text not null default 'COMPLETED'
        check (verification_status in ('PENDING', 'COMPLETED', 'REJECTED')),
    verified_by text not null,
    submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
    completed_at timestamp with time zone default timezone('utc'::text, now()) not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_delivery_assay_workflow_id on public.delivery_assay_verifications (workflow_id);
create index if not exists idx_delivery_assay_delivery_id on public.delivery_assay_verifications (delivery_verification_id);
create index if not exists idx_delivery_assay_bill_id on public.delivery_assay_verifications (bill_id);
create index if not exists idx_delivery_assay_customer_id on public.delivery_assay_verifications (customer_id);
create index if not exists idx_delivery_assay_status on public.delivery_assay_verifications (verification_status);

drop trigger if exists update_delivery_assay_verifications_modtime on public.delivery_assay_verifications;
create trigger update_delivery_assay_verifications_modtime
    before update on public.delivery_assay_verifications
    for each row execute function public.update_modified_column();

-- ============================================================================
-- 2. ROW LEVEL SECURITY (AUTHENTICATED & SERVICE ROLE)
-- ============================================================================

alter table public.delivery_assay_verifications enable row level security;

drop policy if exists "Authenticated read delivery_assay_verifications" on public.delivery_assay_verifications;
create policy "Authenticated read delivery_assay_verifications" on public.delivery_assay_verifications
    for select to authenticated
    using (true);

drop policy if exists "Authenticated insert delivery_assay_verifications" on public.delivery_assay_verifications;
create policy "Authenticated insert delivery_assay_verifications" on public.delivery_assay_verifications
    for insert to authenticated
    with check (true);

drop policy if exists "Authenticated update delivery_assay_verifications" on public.delivery_assay_verifications;
create policy "Authenticated update delivery_assay_verifications" on public.delivery_assay_verifications
    for update to authenticated
    using (true);

-- ============================================================================
-- 3. PRIVATE STORAGE BUCKET & POLICIES (delivery-assay-images)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('delivery-assay-images', 'delivery-assay-images', false)
on conflict (id) do update set public = false;

drop policy if exists "Authenticated read delivery-assay-images" on storage.objects;
create policy "Authenticated read delivery-assay-images" on storage.objects
    for select to authenticated
    using (bucket_id = 'delivery-assay-images');

drop policy if exists "Authenticated upload delivery-assay-images" on storage.objects;
create policy "Authenticated upload delivery-assay-images" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'delivery-assay-images');

drop policy if exists "Authenticated update delivery-assay-images" on storage.objects;
create policy "Authenticated update delivery-assay-images" on storage.objects
    for update to authenticated
    using (bucket_id = 'delivery-assay-images');

drop policy if exists "Service role full access delivery-assay-images" on storage.objects;
create policy "Service role full access delivery-assay-images" on storage.objects
    for all to service_role
    using (bucket_id = 'delivery-assay-images')
    with check (bucket_id = 'delivery-assay-images');

-- Ensure service_role has full access on all public tables and sequences
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
