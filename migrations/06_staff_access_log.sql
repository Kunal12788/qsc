-- 06_staff_access_log.sql  (run in the MAIN Supabase project)
-- Which employee used which work account, and when.
-- Several staff can share one work email; each sign-in needs their employee ID and the
-- one-time code emailed to that account. The server writes one row per sign-in.
-- Append-only: rows can't be changed or deleted, and browsers can't read or write the table
-- (row level security is on with no policies; only the server's service key can insert).

create extension if not exists pgcrypto;

create table if not exists public.staff_access_log (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    account_email text not null,
    role text not null,
    employee_id text not null check (employee_id ~ '^[A-Z0-9][A-Z0-9._/-]{1,31}$'),
    ip_address text,
    user_agent text,
    signed_in_at timestamp with time zone not null,
    recorded_at timestamp with time zone not null default timezone('utc'::text, now())
);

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
