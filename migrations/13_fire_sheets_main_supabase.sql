-- 13: Sheet Entry (fire assay sheets). Gold now; silver will use the same tables.
-- Run in the MAIN Supabase project's SQL Editor. Safe to run more than once.
--
-- ssr_fire_sheets: one sheet (a lot): its lot number (1, 2, 3 ... from 1 each day), date, purity,
--   who saved it, who tested it, the check samples and their mean delta.
-- ssr_fire_sheet_jobs: one row per job number on a sheet: its two tests, fineness, mean and pass/fail.
--   A job number gets one sheet per metal, never two.

begin;

create table if not exists public.ssr_fire_sheets (
    id uuid primary key default gen_random_uuid(),
    metal text not null check (metal in ('GOLD', 'SILVER')),
    sheet_date date not null,
    lot_no integer not null check (lot_no > 0),
    purity text not null,
    purity_value numeric not null,
    employee_id text,
    employee_name text,
    tested_by text not null,
    checks jsonb not null default '[]'::jsonb,
    mean_delta numeric not null,
    created_by text,
    created_at timestamptz not null default now(),
    unique (metal, sheet_date, lot_no)
);

create table if not exists public.ssr_fire_sheet_jobs (
    id uuid primary key default gen_random_uuid(),
    sheet_id uuid not null references public.ssr_fire_sheets(id) on delete cascade,
    metal text not null check (metal in ('GOLD', 'SILVER')),
    workflow_id uuid,
    job_no text not null,
    sample_wt numeric,
    purity_value numeric not null,
    tests jsonb not null default '[]'::jsonb,
    mean numeric not null,
    passed boolean not null,
    position integer not null default 0,
    created_at timestamptz not null default now(),
    unique (metal, job_no)
);

create index if not exists ssr_fire_sheet_jobs_workflow on public.ssr_fire_sheet_jobs (workflow_id);
create index if not exists ssr_fire_sheet_jobs_sheet on public.ssr_fire_sheet_jobs (sheet_id);
create index if not exists ssr_fire_sheets_date on public.ssr_fire_sheets (sheet_date desc, lot_no desc);

-- Only the website's server reads and writes them (it checks the maths and who may save)
alter table public.ssr_fire_sheets enable row level security;
alter table public.ssr_fire_sheet_jobs enable row level security;
drop policy if exists ssr_fire_sheets_service on public.ssr_fire_sheets;
create policy ssr_fire_sheets_service on public.ssr_fire_sheets for all to service_role using (true) with check (true);
drop policy if exists ssr_fire_sheet_jobs_service on public.ssr_fire_sheet_jobs;
create policy ssr_fire_sheet_jobs_service on public.ssr_fire_sheet_jobs for all to service_role using (true) with check (true);

commit;

-- Check: should say 2
select count(*) as sheet_tables_ready
  from information_schema.tables
 where table_schema = 'public' and table_name in ('ssr_fire_sheets', 'ssr_fire_sheet_jobs');
