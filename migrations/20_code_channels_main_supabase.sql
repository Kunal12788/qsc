-- ============================================================================
-- 20. SIGN-IN CODES: WHATSAPP OR EMAIL PER ROLE (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project. Safe to run more than once.
--
-- The super admin chooses, for each role account, whether employees get their sign-in code
-- on WhatsApp or by email (Settings → Security → Sign-in codes).
-- Stored as {"RECEIVE BATCH": "EMAIL", "DELIVERY": "WHATSAPP", ...}; a role that is not
-- listed uses WhatsApp. If WhatsApp fails, the code still goes by email.
-- ============================================================================

create table if not exists public.lab_access_settings (
    id integer primary key default 1 check (id = 1),
    closed boolean not null default false,
    updated_by text,
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);
insert into public.lab_access_settings (id, closed) values (1, false) on conflict (id) do nothing;

alter table public.lab_access_settings add column if not exists code_channels jsonb not null default '{}'::jsonb;
alter table public.lab_access_settings add column if not exists code_channels_updated_by text;
alter table public.lab_access_settings add column if not exists code_channels_updated_at timestamp with time zone;

alter table public.lab_access_settings drop constraint if exists lab_access_settings_code_channels_object;
alter table public.lab_access_settings add constraint lab_access_settings_code_channels_object
    check (jsonb_typeof(code_channels) = 'object');

alter table public.lab_access_settings enable row level security;
revoke all on public.lab_access_settings from anon, authenticated;
grant all on public.lab_access_settings to service_role;
