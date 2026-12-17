-- ============================================================================
-- 22. WHATSAPP: SIGN-IN CODE DELIVERY + INBOX (main Supabase)
-- Run once in the SQL Editor of the MAIN Supabase project. Safe to run more than once.
--
-- One row per WhatsApp message of the lab's number:
--   OUT CODE  a sign-in code was sent (the code itself is never stored)
--   OUT TEXT  a reply written in MASTER HALLMARK CENTER → WhatsApp
--   IN  ...   a message someone sent to the number
-- Meta reports sent → delivered → read (or failed) through the webhook, and the row follows.
-- Only the server can read or write this table.
-- ============================================================================

create table if not exists public.ssr_whatsapp_messages (
    id uuid primary key default gen_random_uuid(),
    wa_id text,                                   -- Meta's message id
    direction text not null check (direction in ('OUT', 'IN')),
    kind text not null default 'TEXT' check (kind in ('CODE', 'TEXT', 'OTHER')),
    phone text not null,                          -- digits with the country code, e.g. 919830012345
    contact_name text,                            -- the WhatsApp profile name (incoming)
    employee_id text,
    employee_name text,
    role text,                                    -- the role account the code was for
    body text check (body is null or char_length(body) <= 4096),  -- never a sign-in code
    status text not null default 'sent' check (status in ('sending', 'sent', 'delivered', 'read', 'failed', 'received')),
    error text,
    sent_by text,                                 -- employee ID who wrote a reply
    seen boolean not null default false,          -- incoming: opened in the inbox
    created_at timestamp with time zone not null default timezone('utc'::text, now()),
    status_at timestamp with time zone
);
create unique index if not exists ssr_whatsapp_messages_wa_id on public.ssr_whatsapp_messages (wa_id) where wa_id is not null;
create index if not exists idx_ssr_whatsapp_messages_phone on public.ssr_whatsapp_messages (phone, created_at desc);
create index if not exists idx_ssr_whatsapp_messages_kind on public.ssr_whatsapp_messages (kind, created_at desc);
alter table public.ssr_whatsapp_messages enable row level security;
revoke all on public.ssr_whatsapp_messages from anon, authenticated;
grant all on public.ssr_whatsapp_messages to service_role;

select 'whatsapp_messages_ready' as status, count(*) as messages from public.ssr_whatsapp_messages;
