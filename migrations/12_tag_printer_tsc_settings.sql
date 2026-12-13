-- 12: The TSC settings of each tag printer (darkness, speed, gap, direction, X/Y shift, DPI).
-- Run in the MAIN Supabase project's SQL Editor (after 11). Safe to run more than once.
-- The super admin sets them on Tag generation; every PC that prints on that TSC uses them.

alter table public.ssr_station_printers
    add column if not exists tspl_settings jsonb;

-- Check: should say 1
select count(*) as tsc_settings_ready
  from information_schema.columns
 where table_schema = 'public' and table_name = 'ssr_station_printers' and column_name = 'tspl_settings';
