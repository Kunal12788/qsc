-- 11: Print stations: jobs picked up at once, each printer's own state, "printed" only when it really printed.
-- Run in the MAIN Supabase project's SQL Editor (after 10). Safe to run more than once.
--
-- * The print program asks for work and the database answers the moment a job arrives
--   (it waits up to 2 seconds for one), so a print starts within a fraction of a second.
-- * The print program tells the state of each printer (ready / off / out of paper / problem),
--   shown in the Print window and in Settings.
-- * While a job waits for its printer (switched off, out of paper), it says so; it is not
--   "printed" until Windows has really sent it to the printer. The sender can cancel it.

begin;

alter table public.ssr_station_printers
    add column if not exists state text,
    add column if not exists state_text text,
    add column if not exists state_at timestamptz;

alter table public.ssr_print_jobs
    add column if not exists note text,
    add column if not exists progress_at timestamptz;

-- The print program asks for work and tells how its printers are.
-- p_states: [{ "name": "<Windows printer>", "state": "READY|OFF|PAPER_OUT|ERROR|PAUSED|NOT_FOUND", "text": "..." }]
create or replace function public.ssr_print_station_poll(p_key text, p_states jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
    st public.ssr_print_stations%rowtype;
    picked jsonb := '[]'::jsonb;
    s jsonb;
    started timestamptz := clock_timestamp();
begin
    if p_key is null or char_length(p_key) < 32 then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    select * into st from public.ssr_print_stations where key_hash = encode(digest(p_key, 'sha256'), 'hex');
    if not found then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    if st.last_seen_at is null or st.last_seen_at < now() - interval '10 seconds' then
        update public.ssr_print_stations set last_seen_at = now() where id = st.id;
    end if;

    -- How each printer of this PC is right now
    if p_states is not null and jsonb_typeof(p_states) = 'array' then
        for s in select * from jsonb_array_elements(p_states) loop
            update public.ssr_station_printers
               set state = left(coalesce(s->>'state', 'UNKNOWN'), 20),
                   state_text = left(coalesce(s->>'text', ''), 120),
                   state_at = now()
             where station_id = st.id and printer_name = s->>'name';
        end loop;
    end if;

    -- Taken but not heard of for 15 minutes (the PC stopped while printing): not printed again by itself
    update public.ssr_print_jobs
       set status = 'FAILED', error = 'The print station stopped while printing this. Send it again if it did not come out.', done_at = now()
     where station_id = st.id and status = 'PRINTING' and coalesce(progress_at, claimed_at) < now() - interval '15 minutes';
    -- Jobs sent before printers were listed: to the first printer of their kind
    update public.ssr_print_jobs j
       set printer_id = (select p.id from public.ssr_station_printers p where p.station_id = st.id and p.kind = j.kind order by p.sort_order, p.created_at limit 1)
     where j.station_id = st.id and j.status = 'QUEUED' and j.printer_id is null;
    update public.ssr_print_jobs
       set status = 'FAILED', error = 'This PC has no printer for this any more.', done_at = now()
     where station_id = st.id and status = 'QUEUED' and printer_id is null;

    -- Wait (up to 2 seconds) for work, and hand it over the moment it arrives
    loop
        with claimed as (
            update public.ssr_print_jobs j
               set status = 'PRINTING', claimed_at = now(), progress_at = now(), note = null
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
        exit when jsonb_array_length(picked) > 0 or clock_timestamp() - started > interval '2 seconds';
        perform pg_sleep(0.2);
    end loop;

    return jsonb_build_object('ok', true, 'station', st.name, 'printer', st.printer_name,
                              'billPrinter', st.bill_printer, 'receiptPrinter', st.receipt_printer, 'jobs', picked);
end;
$$;

-- While a job waits for its printer: what is happening ("Printer is off - waiting").
-- Answers the job's status, so the program stops if the sender cancelled it.
create or replace function public.ssr_print_station_progress(p_key text, p_job uuid, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
    st_id uuid;
    now_status text;
begin
    if p_key is null or char_length(p_key) < 32 then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    select id into st_id from public.ssr_print_stations where key_hash = encode(digest(p_key, 'sha256'), 'hex');
    if st_id is null then
        return jsonb_build_object('ok', false, 'code', 'REVOKED');
    end if;
    update public.ssr_print_jobs
       set note = nullif(left(coalesce(p_note, ''), 200), ''), progress_at = now()
     where id = p_job and station_id = st_id and status = 'PRINTING';
    select status into now_status from public.ssr_print_jobs where id = p_job and station_id = st_id;
    return jsonb_build_object('ok', true, 'status', coalesce(now_status, 'GONE'));
end;
$$;

-- The print program says how a job went (a cancelled job stays cancelled)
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
           note = null,
           done_at = now()
     where id = p_job and station_id = st_id and status = 'PRINTING';
    -- Old finished jobs are cleared
    delete from public.ssr_print_jobs where station_id = st_id and status in ('PRINTED', 'FAILED', 'CANCELLED') and created_at < now() - interval '7 days';
    return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.ssr_print_station_poll(text, jsonb) from public;
revoke all on function public.ssr_print_station_progress(text, uuid, text) from public;
revoke all on function public.ssr_print_station_report(text, uuid, boolean, text) from public;
grant execute on function public.ssr_print_station_poll(text, jsonb) to anon, authenticated, service_role;
grant execute on function public.ssr_print_station_progress(text, uuid, text) to anon, authenticated, service_role;
grant execute on function public.ssr_print_station_report(text, uuid, boolean, text) to anon, authenticated, service_role;

commit;

-- Check: should say new_columns_ready 5, functions_ready 3
select
  (select count(*) from information_schema.columns where table_schema = 'public'
     and ((table_name = 'ssr_station_printers' and column_name in ('state', 'state_text', 'state_at'))
       or (table_name = 'ssr_print_jobs' and column_name in ('note', 'progress_at')))) as new_columns_ready,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
     and ((p.proname = 'ssr_print_station_poll' and pg_get_function_identity_arguments(p.oid) = 'p_key text, p_states jsonb')
       or p.proname in ('ssr_print_station_progress', 'ssr_print_station_report'))) as functions_ready;
