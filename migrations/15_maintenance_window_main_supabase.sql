-- ============================================================================
-- 15. MAINTENANCE WINDOW (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project.
--
-- When the super admin uses Settings → "Erase all data", the website starts a 5-minute
-- maintenance window: everyone except the super admin is signed out at once and can't
-- sign in until it ends; the sign-in page shows the time left.
--
-- Also makes sure the working-hours table exists (Settings showed "Could not read working
-- hours" without it). Safe to run more than once.
-- ============================================================================

create table if not exists public.lab_access_settings (
    id integer primary key default 1 check (id = 1),
    closed boolean not null default false,
    updated_by text,
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);
insert into public.lab_access_settings (id, closed) values (1, false) on conflict (id) do nothing;
alter table public.lab_access_settings enable row level security;
revoke all on public.lab_access_settings from anon, authenticated;
grant all on public.lab_access_settings to service_role;

-- End of the maintenance window (empty = none)
alter table public.lab_access_settings add column if not exists maintenance_until timestamp with time zone;

-- The database gives staff no role during maintenance either (the super admin keeps theirs)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
    select p.role
    from public.user_profiles p
    where p.id = auth.uid()
      -- outside working hours and during maintenance only the super admin gets a role
      and (p.role = 'SUPER ADMIN'
           or not exists (select 1 from public.lab_access_settings w
                          where w.id = 1 and (w.closed or coalesce(w.maintenance_until > now(), false))))
      and exists (
          select 1
          from public.staff_access_log l
          join public.staff_employees e on e.employee_id = l.employee_id and e.active
          where l.user_id = auth.uid()
            and l.session_id is not null
            and l.session_id = (auth.jwt() ->> 'session_id')
            and l.signed_in_at > now() - interval '12 hours'
      )
    limit 1;
$$;
revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated, service_role;

select 'maintenance_ready' as status,
       count(*) filter (where column_name = 'maintenance_until') as maintenance_column
from information_schema.columns
where table_schema = 'public' and table_name = 'lab_access_settings';
