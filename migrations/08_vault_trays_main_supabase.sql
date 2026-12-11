-- ============================================================================
-- MIGRATION 08: MAIN SUPABASE — SHARED VAULT TRAYS
-- Run this in the MAIN project, after 07. Safe to run more than once: it never changes or
-- deletes a tray you have already edited, and never frees a space that is in use.
--
--   * One list of trays for every device. Only the super admin changes it (in the app).
--   * Each tray space can belong to one batch only. Receive batch reserves the spaces when
--     the batch is saved; they become free again when its gate pass is made in Delivery.
-- ============================================================================

begin;

create table if not exists public.ssr_vault_trays (
    id text primary key check (id ~ '^[A-Z0-9][A-Z0-9-]{0,19}$'),
    name text not null,
    capacity integer not null check (capacity between 1 and 500),
    slot_start integer not null default 1 check (slot_start >= 1),
    type text not null default 'General Ornaments',
    sort_order integer not null default 1000,
    updated_by text,
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);

-- Which batch holds which space. The primary key is what makes a clash impossible.
create table if not exists public.ssr_tray_spaces (
    tray_id text not null,
    slot integer not null,
    workflow_id uuid not null,
    assigned_at timestamp with time zone not null default timezone('utc'::text, now()),
    primary key (tray_id, slot)
);
create index if not exists idx_ssr_tray_spaces_workflow on public.ssr_tray_spaces (workflow_id);

drop trigger if exists update_ssr_vault_trays_modtime on public.ssr_vault_trays;
create trigger update_ssr_vault_trays_modtime
    before update on public.ssr_vault_trays
    for each row execute function public.update_modified_column();

-- Signed-in staff can see the trays and which spaces are taken; only the app's server changes them.
alter table public.ssr_vault_trays enable row level security;
alter table public.ssr_tray_spaces enable row level security;
revoke all on public.ssr_vault_trays from anon, authenticated;
revoke all on public.ssr_tray_spaces from anon, authenticated;
grant select on public.ssr_vault_trays to authenticated;
grant select on public.ssr_tray_spaces to authenticated;
grant all on public.ssr_vault_trays to service_role;
grant all on public.ssr_tray_spaces to service_role;
drop policy if exists "Signed-in staff see trays" on public.ssr_vault_trays;
create policy "Signed-in staff see trays" on public.ssr_vault_trays
    for select to authenticated using (public.current_user_role() is not null);
drop policy if exists "Signed-in staff see tray spaces" on public.ssr_tray_spaces;
create policy "Signed-in staff see tray spaces" on public.ssr_tray_spaces
    for select to authenticated using (public.current_user_role() is not null);

-- The trays the app had built in, as the starting list (trays already saved are left alone)
insert into public.ssr_vault_trays (id, name, capacity, slot_start, type, sort_order) values
    ('A1-10', 'Tray A1-10', 10, 1, 'Cast Rings & Bangles', 1),
    ('A11-20', 'Tray A11-20', 10, 11, 'Cast Rings & Bangles', 2),
    ('A21-30', 'Tray A21-30', 10, 21, 'Cast Rings & Bangles', 3),
    ('A31-40', 'Tray A31-40', 10, 31, 'Cast Rings & Bangles', 4),
    ('B1-5', 'Tray B1-5', 5, 1, 'Bullion Ingot / Heavy Bars', 5),
    ('B6-10', 'Tray B6-10', 5, 6, 'Bullion Ingot / Heavy Bars', 6),
    ('B11-15', 'Tray B11-15', 5, 11, 'Bullion Ingot / Heavy Bars', 7),
    ('B16-20', 'Tray B16-20', 5, 16, 'Bullion Ingot / Heavy Bars', 8),
    ('R1-20', 'Tray R1-20', 20, 1, 'Rings & Studded Pendants', 9),
    ('R21-40', 'Tray R21-40', 20, 21, 'Rings & Studded Pendants', 10),
    ('R41-60', 'Tray R41-60', 20, 41, 'Rings & Studded Pendants', 11),
    ('R61-80', 'Tray R61-80', 20, 61, 'Rings & Studded Pendants', 12),
    ('R25-50', 'Tray R25-50', 25, 25, 'Solitaires & Gem Mounts', 13),
    ('R51-75', 'Tray R51-75', 25, 51, 'Solitaires & Gem Mounts', 14),
    ('R76-100', 'Tray R76-100', 25, 76, 'General Ornaments', 15),
    ('R101-125', 'Tray R101-125', 25, 101, 'General Ornaments', 16),
    ('C1-10', 'Tray C1-10', 10, 1, 'Chains & Mangalsutras', 17),
    ('C11-20', 'Tray C11-20', 10, 11, 'Chains & Mangalsutras', 18),
    ('C21-30', 'Tray C21-30', 10, 21, 'Chains & Mangalsutras', 19),
    ('C31-40', 'Tray C31-40', 10, 31, 'Chains & Mangalsutras', 20),
    ('M1-30', 'Tray M1-30', 30, 1, 'Micro Studs & Nosepins', 21),
    ('M31-60', 'Tray M31-60', 30, 31, 'Micro Studs & Nosepins', 22),
    ('M61-90', 'Tray M61-90', 30, 61, 'Micro Studs & Nosepins', 23),
    ('D1-5', 'Tray D1-5', 5, 1, 'Odd-Lot / Antique Gold', 24)
on conflict (id) do nothing;

-- Every device hears at once when a space is taken or freed
do $$
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ssr_tray_spaces') then
            execute 'alter publication supabase_realtime add table public.ssr_tray_spaces';
        end if;
        if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ssr_vault_trays') then
            execute 'alter publication supabase_realtime add table public.ssr_vault_trays';
        end if;
    end if;
end;
$$;

commit;

notify pgrst, 'reload schema';

-- What you should see: how many trays there are and how many spaces are in use.
select
    (select count(*) from public.ssr_vault_trays) as trays,
    (select coalesce(sum(capacity), 0) from public.ssr_vault_trays) as spaces,
    (select count(*) from public.ssr_tray_spaces) as spaces_in_use;
