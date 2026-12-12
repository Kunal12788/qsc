-- ============================================================================
-- MIGRATION 09: MAIN SUPABASE — PRINTER PROFILES (TAG PRINTERS)
-- Run this in the MAIN project, after 08. Safe to run more than once: it never changes or
-- deletes a profile you have already saved.
--
--   * One list of tag printer profiles for every device. Only the super admin changes it
--     (in the app, on the Tag generation page).
--   * A profile holds one printer's settings: dots per inch, darkness, speed, label gap,
--     direction, position shifts and margins. The tag size is not part of it.
--   * "printer_name" is the printer's name as Windows shows it (or part of it). When staff
--     choose that printer, its profile is picked by itself.
-- ============================================================================

begin;

create table if not exists public.ssr_printer_profiles (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 60),
    brand text not null default '',
    model text not null default '',
    printer_name text not null default '',
    print_method text not null default 'direct' check (print_method in ('direct', 'driver')),
    settings jsonb not null default '{}'::jsonb,
    notes text not null default '',
    sort_order integer not null default 1000,
    updated_by text,
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);

-- Two profiles can't have the same name
create unique index if not exists idx_ssr_printer_profiles_name on public.ssr_printer_profiles (lower(name));

drop trigger if exists update_ssr_printer_profiles_modtime on public.ssr_printer_profiles;
create trigger update_ssr_printer_profiles_modtime
    before update on public.ssr_printer_profiles
    for each row execute function public.update_modified_column();

-- Signed-in staff can see the profiles; only the app's server changes them.
alter table public.ssr_printer_profiles enable row level security;
revoke all on public.ssr_printer_profiles from anon, authenticated;
grant select on public.ssr_printer_profiles to authenticated;
grant all on public.ssr_printer_profiles to service_role;
drop policy if exists "Signed-in staff see printer profiles" on public.ssr_printer_profiles;
create policy "Signed-in staff see printer profiles" on public.ssr_printer_profiles
    for select to authenticated using (public.current_user_role() is not null);

-- A starting profile with the app's current TSC settings (left alone if it already exists)
insert into public.ssr_printer_profiles (name, brand, model, printer_name, print_method, settings, sort_order)
select 'TSC 203 DPI (standard)', 'TSC', '', 'TSC', 'direct',
       '{"dpi":"203","density":"8","speed":"2","gap":"2","direction":"1","shiftX":"-19","shiftY":"3.5","baud":"9600","calTop":"0.5","calLeft":"0.5","calBottom":"0.5","calGap":"0","fontScale":"100"}'::jsonb,
       1
where not exists (select 1 from public.ssr_printer_profiles where lower(name) = lower('TSC 203 DPI (standard)'));

commit;

-- Check: should list the profiles
select name, brand, model, printer_name, print_method, settings from public.ssr_printer_profiles order by sort_order, name;
