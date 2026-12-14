-- ============================================================================
-- 17. EMPLOYEE WHATSAPP NUMBER (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project. Safe to run more than once.
--
-- Sign-in codes go on WhatsApp to the number the super admin saves for each employee
-- (Settings → Employees). Employees without a number keep getting the code by email.
-- Stored as digits with the country code, for example 919830012345.
-- ============================================================================

alter table public.staff_employees add column if not exists whatsapp_number text;

alter table public.staff_employees drop constraint if exists staff_employees_whatsapp_format;
alter table public.staff_employees add constraint staff_employees_whatsapp_format
    check (whatsapp_number is null or whatsapp_number ~ '^[1-9][0-9]{9,14}$');
