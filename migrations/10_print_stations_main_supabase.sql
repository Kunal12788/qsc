-- ============================================================================
-- MIGRATION 10: MAIN SUPABASE — PRINT STATIONS (PRINT ON ANOTHER PC)
-- Run this in the MAIN project, after 09. Safe to run more than once (also if you ran an
-- earlier copy of this file: it adds what is new).
--
--   * A print station is a PC with printers and the small SSR print program: tag
--     printers, bill printers (A4) and receipt printers (thermal roll) - any number of
--     each. Every printer has its own name, its own queue and (tags) its own profile.
--     The super admin adds it in Settings and pairs it with a one-time code.
--   * Any PC sends tags to it; the program prints them within a second or two.
--   * The program never signs in. It holds a printer key that can only collect its
--     own print jobs and say "printed" or "failed" (the two functions below).
--   * Print queue: each printer has its own line, oldest first.
--     Jobs wait as long as needed (a PC that was off prints them when it is back).
--     A waiting job can be cancelled by whoever sent it, or by the super admin.
--     Finished jobs are cleared after 7 days.
-- ============================================================================

begin;

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.ssr_print_stations (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 60),
    profile_id uuid references public.ssr_printer_profiles(id) on delete set null,
    printer_name text not null default '',
    computer_name text not null default '',
    key_hash text unique,
    pair_code_hash text unique,
    pair_expires_at timestamp with time zone,
    paired_at timestamp with time zone,
    last_seen_at timestamp with time zone,
    created_by text,
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);
create unique index if not exists idx_ssr_print_stations_name on public.ssr_print_stations (lower(name));

create table if not exists public.ssr_print_jobs (
    id uuid primary key default gen_random_uuid(),
    station_id uuid not null references public.ssr_print_stations(id) on delete cascade,
    workflow_id uuid,
    label text not null default '',
    commands text not null,
    copies integer not null default 1 check (copies between 1 and 10),
    status text not null default 'QUEUED',
    error text,
    sent_by text,
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    claimed_at timestamp with time zone,
    done_at timestamp with time zone
);
create index if not exists idx_ssr_print_jobs_station on public.ssr_print_jobs (station_id, status, created_at);

-- Bills and receipts too (added later; safe if they are already there)
alter table public.ssr_print_stations add column if not exists bill_printer text not null default '';
alter table public.ssr_print_stations add column if not exists receipt_printer text not null default '';
alter table public.ssr_print_jobs add column if not exists kind text not null default 'TAGS';
alter table public.ssr_print_jobs drop constraint if exists ssr_print_jobs_kind_check;
alter table public.ssr_print_jobs add constraint ssr_print_jobs_kind_check check (kind in ('TAGS', 'BILL', 'RECEIPT'));
-- A bill page with its logo can be large: allow up to 4 million characters
-- Print queue: who sent it (to cancel their own) and the CANCELLED state
alter table public.ssr_print_jobs add column if not exists sent_by_key text;
alter table public.ssr_print_jobs drop constraint if exists ssr_print_jobs_status_check;
alter table public.ssr_print_jobs add constraint ssr_print_jobs_status_check check (status in ('QUEUED', 'PRINTING', 'PRINTED', 'FAILED', 'CANCELLED'));
create index if not exists idx_ssr_print_jobs_queue on public.ssr_print_jobs (station_id, kind, status, created_at);
alter table public.ssr_print_jobs drop constraint if exists ssr_print_jobs_commands_check;
alter table public.ssr_print_jobs add constraint ssr_print_jobs_commands_check check (char_length(commands) between 1 and 4000000);

-- The printers of each PC (several of the same kind are fine)
create table if not exists public.ssr_station_printers (
    id uuid primary key default gen_random_uuid(),
    station_id uuid not null references public.ssr_print_stations(id) on delete cascade,
    kind text not null check (kind in ('TAGS', 'BILL', 'RECEIPT')),
    printer_name text not null check (char_length(printer_name) between 1 and 200),
    label text not null default '',
    profile_id uuid references public.ssr_printer_profiles(id) on delete set null,
    sort_order integer not null default 1,
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    updated_at timestamp with time zone not null default timezone('utc'::text, now())
);
create index if not exists idx_ssr_station_printers_station on public.ssr_station_printers (station_id, kind, sort_order);
drop trigger if exists update_ssr_station_printers_modtime on public.ssr_station_printers;
create trigger update_ssr_station_printers_modtime
    before update on public.ssr_station_printers
    for each row execute function public.update_modified_column();
-- PCs set up with an earlier copy: their printers become entries of the list
insert into public.ssr_station_printers (station_id, kind, printer_name, label, profile_id, sort_order)
select s.id, k.kind, k.pname, k.pname, case when k.kind = 'TAGS' then s.profile_id end, 1
  from public.ssr_print_stations s
  cross join lateral (values ('TAGS', s.printer_name), ('BILL', s.bill_printer), ('RECEIPT', s.receipt_printer)) as k(kind, pname)
 where coalesce(k.pname, '') <> ''
   and not exists (select 1 from public.ssr_station_printers p where p.station_id = s.id and p.kind = k.kind);

-- Each job goes to one printer
alter table public.ssr_print_jobs add column if not exists printer_id uuid references public.ssr_station_printers(id) on delete cascade;
create index if not exists idx_ssr_print_jobs_printer on public.ssr_print_jobs (printer_id, status, created_at);

drop trigger if exists update_ssr_print_stations_modtime on public.ssr_print_stations;
create trigger update_ssr_print_stations_modtime
    before update on public.ssr_print_stations
    for each row execute function public.update_modified_column();

-- Nobody reads these tables directly: the app's server and the two functions below do.
alter table public.ssr_print_stations enable row level security;
alter table public.ssr_print_jobs enable row level security;
alter table public.ssr_station_printers enable row level security;
revoke all on public.ssr_print_stations from anon, authenticated;
revoke all on public.ssr_print_jobs from anon, authenticated;
revoke all on public.ssr_station_printers from anon, authenticated;
grant all on public.ssr_print_stations to service_role;
grant all on public.ssr_print_jobs to service_role;
grant all on public.ssr_station_printers to service_role;

-- The print program asks for its jobs (every 2 seconds). Returns the oldest waiting job of
-- each printer (each printer is its own line), with the printer's Windows name, and marks
-- them PRINTING.
-- A removed or re-paired station gets code REVOKED and stops.
create or replace function public.ssr_print_station_poll(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
    st public.ssr_print_stations%rowtype;
    picked jsonb;
begin
    if p_key is null or char_length(p_key) < 32 then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    select * into st from public.ssr_print_stations where key_hash = encode(digest(p_key, 'sha256'), 'hex');
    if not found then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    if st.last_seen_at is null or st.last_seen_at < now() - interval '15 seconds' then
        update public.ssr_print_stations set last_seen_at = now() where id = st.id;
    end if;
    -- Taken but never reported (the PC stopped while printing): not printed again by itself
    update public.ssr_print_jobs
       set status = 'FAILED', error = 'The print station stopped while printing this. Send it again if it did not come out.', done_at = now()
     where station_id = st.id and status = 'PRINTING' and claimed_at < now() - interval '15 minutes';
    -- Jobs sent before printers were listed: to the first printer of their kind
    update public.ssr_print_jobs j
       set printer_id = (select p.id from public.ssr_station_printers p where p.station_id = st.id and p.kind = j.kind order by p.sort_order, p.created_at limit 1)
     where j.station_id = st.id and j.status = 'QUEUED' and j.printer_id is null;
    update public.ssr_print_jobs
       set status = 'FAILED', error = 'This PC has no printer for this any more.', done_at = now()
     where station_id = st.id and status = 'QUEUED' and printer_id is null;
    with claimed as (
        update public.ssr_print_jobs j
           set status = 'PRINTING', claimed_at = now()
         where j.id in (
             select q.id from public.ssr_print_jobs q
              where q.station_id = st.id and q.status = 'QUEUED'
                -- the oldest waiting job of its printer (each printer is its own line)
                and q.created_at = (select min(o.created_at) from public.ssr_print_jobs o
                                     where o.printer_id = q.printer_id and o.status = 'QUEUED')
                -- a printer still busy with its previous job takes no new one
                and not exists (select 1 from public.ssr_print_jobs b where b.printer_id = q.printer_id and b.status = 'PRINTING')
              for update skip locked)
        returning j.id, j.kind, j.label, j.commands, j.copies, j.created_at, j.printer_id
    )
    select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'label', c.label, 'commands', c.commands, 'copies', c.copies,
                                                 'printerName', p.printer_name) order by c.created_at), '[]'::jsonb)
      into picked from claimed c left join public.ssr_station_printers p on p.id = c.printer_id;
    return jsonb_build_object('ok', true, 'station', st.name, 'printer', st.printer_name,
                              'billPrinter', st.bill_printer, 'receiptPrinter', st.receipt_printer, 'jobs', picked);
end;
$$;

-- The print program says how a job went.
create or replace function public.ssr_print_station_report(p_key text, p_job uuid, p_ok boolean, p_error text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
    st_id uuid;
begin
    if p_key is null or char_length(p_key) < 32 then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    select id into st_id from public.ssr_print_stations where key_hash = encode(digest(p_key, 'sha256'), 'hex');
    if st_id is null then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    update public.ssr_print_jobs
       set status = case when p_ok then 'PRINTED' else 'FAILED' end,
           error = case when p_ok then null else left(coalesce(p_error, 'Printing failed'), 300) end,
           done_at = now()
     where id = p_job and station_id = st_id and status = 'PRINTING';
    -- Old finished jobs are cleared
    delete from public.ssr_print_jobs where station_id = st_id and status in ('PRINTED', 'FAILED', 'CANCELLED') and created_at < now() - interval '7 days';
    return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.ssr_print_station_poll(text) from public;
revoke all on function public.ssr_print_station_report(text, uuid, boolean, text) from public;
grant execute on function public.ssr_print_station_poll(text) to anon, authenticated, service_role;
grant execute on function public.ssr_print_station_report(text, uuid, boolean, text) to anon, authenticated, service_role;

commit;

-- Check: should say 3 tables, 2 functions and 3 new columns
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('ssr_print_stations', 'ssr_print_jobs', 'ssr_station_printers')) as tables_ready,
  (select count(*) from pg_proc where proname in ('ssr_print_station_poll', 'ssr_print_station_report')) as functions_ready,
  (select count(*) from information_schema.columns where table_schema = 'public'
     and ((table_name = 'ssr_print_stations' and column_name in ('bill_printer', 'receipt_printer'))
       or (table_name = 'ssr_print_jobs' and column_name = 'kind'))) as new_columns_ready;
