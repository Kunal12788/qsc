-- ============================================================================
-- 16. CUSTOMER BUSINESS DETAILS (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project. Safe to run more than once.
--
-- Records → Customers keeps each jeweller's business details. Besides the name, short
-- code, address, mobile, BIS licence and GST number that were already saved, it now also
-- keeps the owner / contact person, PAN, email and a note.
-- ============================================================================

alter table public.customers
    add column if not exists owner text,
    add column if not exists pan text,
    add column if not exists email text,
    add column if not exists notes text;
