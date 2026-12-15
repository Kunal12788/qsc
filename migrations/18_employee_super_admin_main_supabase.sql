-- ============================================================================
-- 18. SUPER ADMIN BY EMPLOYEE ID (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project. Safe to run more than once.
--
-- During scheduled maintenance (after "Erase all data") only super admins can sign in.
-- Until now that meant "whoever signs in with the super admin role email". From now on it
-- is decided by the EMPLOYEE ID: an employee marked as super admin can sign in during
-- maintenance; anyone else is kept out, even with the super admin role email.
--
-- After running this, mark your own employee ID, for example:
--   update public.staff_employees set is_super_admin = true where employee_id = 'YOUR-ID';
-- (or tick "Super admin" for that employee in Settings → Employees).
-- ============================================================================

alter table public.staff_employees add column if not exists is_super_admin boolean not null default false;

-- The database gives a role only to the signed-in session's employee. During maintenance
-- that employee must be a super admin; outside working hours the super admin role keeps
-- its access as before.
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
    select p.role
    from public.user_profiles p
    join public.staff_access_log l
      on l.user_id = p.id
     and l.session_id is not null
     and l.session_id = (auth.jwt() ->> 'session_id')
     and l.signed_in_at > now() - interval '12 hours'
    join public.staff_employees e on e.employee_id = l.employee_id and e.active
    where p.id = auth.uid()
      -- outside working hours only the super admin role gets a role
      and (p.role = 'SUPER ADMIN'
           or not exists (select 1 from public.lab_access_settings w where w.id = 1 and w.closed))
      -- during maintenance only an employee marked as super admin gets a role
      and (e.is_super_admin
           or not exists (select 1 from public.lab_access_settings w
                          where w.id = 1 and coalesce(w.maintenance_until > now(), false)))
    limit 1;
$$;
revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated, service_role;

select 'employee_super_admin_ready' as status,
       count(*) filter (where is_super_admin) as super_admin_employees
from public.staff_employees;
