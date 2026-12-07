-- 07_staff_employees_and_codes.sql  (run in the MAIN Supabase project, after 06)
-- Role accounts (one email + password per role) are shared by several employees.
-- Each employee is registered here by the super admin with their personal email.
-- Signing in needs the role account's password AND a one-time code that the server
-- emails (through Gmail SMTP) to the personal email of the employee ID that was typed.
-- Browsers can't read or write these tables: RLS is on with no policies, so only the
-- server (service key) can use them.

create extension if not exists pgcrypto;

-- A. Employees, managed by the super admin from Settings
create table if not exists public.staff_employees (
    employee_id text primary key check (employee_id ~ '^[A-Z0-9][A-Z0-9._/-]{1,31}$'),
    full_name text not null check (char_length(full_name) between 1 and 120),
    personal_email text not null check (personal_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    active boolean not null default true,
    created_by text,
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);
alter table public.staff_employees enable row level security;

-- B. One-time sign-in codes. Only a keyed hash of the code is stored.
create table if not exists public.staff_login_codes (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    employee_id text not null references public.staff_employees(employee_id) on delete cascade,
    code_hash text not null,
    sent_to text not null,
    attempts integer not null default 0,
    expires_at timestamp with time zone not null,
    used_at timestamp with time zone,
    created_at timestamp with time zone not null default timezone('utc'::text, now())
);
create index if not exists idx_staff_login_codes_lookup on public.staff_login_codes (user_id, employee_id, created_at desc);
alter table public.staff_login_codes enable row level security;

-- C. The sign-in record (table from 06) also keeps the employee's name and where the code went.
alter table public.staff_access_log add column if not exists employee_name text;
alter table public.staff_access_log add column if not exists code_sent_to text;

-- D. Before anyone can sign in, register at least yourself (the super admin).
--    Fill in your own details and run this once:
-- insert into public.staff_employees (employee_id, full_name, personal_email, created_by)
-- values ('SSR-0001', 'Your Name', 'your.personal@gmail.com', 'setup');
