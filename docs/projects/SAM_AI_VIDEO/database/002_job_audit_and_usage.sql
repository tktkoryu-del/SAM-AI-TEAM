-- SAM AI VIDEO migration 002: durable job audit and provider usage records.
-- Design artifact only: review and apply through a controlled migration runner.
-- Requires 001_initial_schema.sql to be applied first.

create table if not exists generation_job_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references generation_jobs(id) on delete restrict,
  user_id uuid not null references app_users(id) on delete restrict,
  event_type text not null check (event_type in (
    'created', 'validated', 'credits_reserved', 'provider_submitted',
    'provider_progress', 'succeeded', 'failed', 'cancelled',
    'credits_released', 'credits_settled', 'output_rejected'
  )),
  from_status generation_status,
  to_status generation_status,
  source text not null check (source in ('api', 'worker', 'provider_webhook', 'admin', 'system')),
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (job_id, user_id) references generation_jobs(id, user_id) on delete restrict
);

create index if not exists generation_job_events_job_created_idx
  on generation_job_events(job_id, created_at);
create index if not exists generation_job_events_user_created_idx
  on generation_job_events(user_id, created_at desc);

create table if not exists provider_usage_records (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references generation_jobs(id) on delete restrict,
  provider_key text not null,
  provider_usage_id text not null,
  usage_type text not null check (usage_type in ('estimate', 'actual', 'adjustment', 'refund')),
  amount_micros bigint not null check (amount_micros >= 0),
  currency text not null,
  pricing_version text not null,
  raw_payload_sha256 text not null,
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (provider_key, provider_usage_id)
);

create index if not exists provider_usage_records_job_created_idx
  on provider_usage_records(job_id, created_at);

-- Keep operational audit records append-only for the application role.
-- The production migration must grant SELECT/INSERT to the runtime role only;
-- UPDATE/DELETE should be reserved for a separately controlled maintenance role.
comment on table generation_job_events is
  'Append-only state-transition and operational audit trail for generation jobs.';
comment on table provider_usage_records is
  'Deduplicated provider usage observations for cost reconciliation; never client-authored.';


-- Migration 003: append-only credit ledger protection.
-- Apply as a separate migration step after reviewing database roles and rollback plan.
create or replace function reject_credit_ledger_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'credit_ledger is append-only; create a compensating entry instead'
    using errcode = '55000';
end;
$$;

drop trigger if exists credit_ledger_no_update on credit_ledger;
create trigger credit_ledger_no_update
before update on credit_ledger
for each row execute function reject_credit_ledger_mutation();

drop trigger if exists credit_ledger_no_delete on credit_ledger;
create trigger credit_ledger_no_delete
before delete on credit_ledger
for each row execute function reject_credit_ledger_mutation();

comment on function reject_credit_ledger_mutation() is
  'Rejects mutation of financial history; corrections must be compensating ledger entries.';

-- Triggers do not replace database privileges. The production runtime role must not
-- own these tables and must not have TRUNCATE, ALTER, or trigger-disabling privileges.


-- Migration 004: tenant isolation with PostgreSQL Row-Level Security (RLS).
-- Design artifact only. The trusted API must set app.user_id transaction-locally
-- after validating its server-side session, using SET LOCAL / set_config(..., true).
-- Never derive this setting from an untrusted request field or client-controlled SQL.
-- The runtime role must not own these tables and must not have BYPASSRLS.
create schema if not exists sam_private;

create or replace function sam_private.current_user_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

alter table app_users enable row level security;
alter table app_users force row level security;
create policy app_users_select_self on app_users
  for select using (id = sam_private.current_user_id());

alter table wallets enable row level security;
alter table wallets force row level security;
create policy wallets_select_self on wallets
  for select using (user_id = sam_private.current_user_id());

alter table credit_ledger enable row level security;
alter table credit_ledger force row level security;
create policy credit_ledger_select_self on credit_ledger
  for select using (user_id = sam_private.current_user_id());

alter table projects enable row level security;
alter table projects force row level security;
create policy projects_owner_all on projects
  for all
  using (user_id = sam_private.current_user_id())
  with check (user_id = sam_private.current_user_id());

alter table assets enable row level security;
alter table assets force row level security;
create policy assets_owner_all on assets
  for all
  using (user_id = sam_private.current_user_id())
  with check (user_id = sam_private.current_user_id());

alter table generation_jobs enable row level security;
alter table generation_jobs force row level security;
create policy generation_jobs_owner_all on generation_jobs
  for all
  using (user_id = sam_private.current_user_id())
  with check (user_id = sam_private.current_user_id());

alter table generation_job_events enable row level security;
alter table generation_job_events force row level security;
create policy generation_job_events_owner_select on generation_job_events
  for select using (user_id = sam_private.current_user_id());

alter table provider_usage_records enable row level security;
alter table provider_usage_records force row level security;
create policy provider_usage_records_owner_select on provider_usage_records
  for select using (
    exists (
      select 1 from generation_jobs job
      where job.id = provider_usage_records.job_id
        and job.user_id = sam_private.current_user_id()
    )
  );

-- Payment events and admin audit logs intentionally have no end-user policy:
-- access is denied by RLS unless a separately reviewed privileged backend path is used.
alter table payment_events enable row level security;
alter table payment_events force row level security;
alter table admin_audit_logs enable row level security;
alter table admin_audit_logs force row level security;

comment on function sam_private.current_user_id() is
  'Reads the transaction-local authenticated user UUID set by trusted server middleware.';

-- Deployment checklist:
-- 1) Create a non-owner runtime role with no BYPASSRLS and least-privilege grants.
-- 2) Revoke direct INSERT/UPDATE/DELETE on wallets and credit_ledger from that role.
-- 3) Expose wallet mutations only through audited SECURITY DEFINER functions owned by a
--    narrowly privileged role, with fixed search_path and strict input/actor checks.
-- 4) Set app.user_id with SET LOCAL inside every transaction; connection-pool state must
--    never leak identity between requests.
-- 5) Admin access requires a separate reviewed backend role/path; do not add a client
--    writable admin flag or a broad user-facing policy.


-- Migration 005: transactional wallet mutation boundary.
-- Design only. Apply after 001-004 using a reviewed migration runner.
-- The application runtime must not receive direct INSERT/UPDATE/DELETE on wallets
-- or credit_ledger. Only the narrowly scoped service role may execute this function.
--
-- FORCE RLS also applies inside SECURITY DEFINER functions unless the function
-- owner has BYPASSRLS. Do NOT grant BYPASSRLS: instead, these narrowly scoped
-- policies let the function owner mutate only the authenticated transaction user.
-- The runtime role still receives no direct table mutation privileges.
create policy wallets_wallet_function_update_self on wallets
  for update
  using (user_id = sam_private.current_user_id())
  with check (user_id = sam_private.current_user_id());

create policy credit_ledger_wallet_function_insert_self on credit_ledger
  for insert
  with check (user_id = sam_private.current_user_id());

create or replace function sam_private.apply_credit_entry(
  p_user_id uuid,
  p_delta bigint,
  p_entry_type text,
  p_reference_type text,
  p_reference_id text,
  p_idempotency_key text,
  p_reason text default null,
  p_actor_user_id uuid default null
)
returns table(entry_id uuid, available_balance bigint, reused boolean)
language plpgsql
security definer
set search_path = pg_catalog, public, sam_private
as $$
declare
  v_wallet wallets%rowtype;
  v_existing credit_ledger%rowtype;
  v_entry_id uuid;
  v_balance bigint;
begin
  if p_user_id is null or p_user_id <> sam_private.current_user_id() then
    raise exception 'wallet actor does not match transaction identity' using errcode = '42501';
  end if;

  if p_delta is null or p_delta = 0
     or p_entry_type is null or p_entry_type not in ('grant','reserve','settle','release','adjustment','refund')
     or nullif(btrim(p_reference_type), '') is null
     or nullif(btrim(p_reference_id), '') is null
     or nullif(btrim(p_idempotency_key), '') is null
     or length(p_idempotency_key) > 128 then
    raise exception 'invalid wallet operation' using errcode = '22023';
  end if;

  if p_entry_type in ('grant','release','refund') and p_delta < 0 then
    raise exception 'entry type requires a positive credit delta' using errcode = '22023';
  end if;
  if p_entry_type in ('reserve','settle') and p_delta > 0 then
    raise exception 'entry type requires a negative credit delta' using errcode = '22023';
  end if;

  -- Serialize globally by idempotency key, then serialize balance changes per wallet.
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key, 0));
  select * into v_existing
    from public.credit_ledger
   where idempotency_key = p_idempotency_key;

  if found then
    if v_existing.user_id <> p_user_id
       or v_existing.amount <> p_delta
       or v_existing.entry_type <> p_entry_type
       or v_existing.reference_type <> p_reference_type
       or v_existing.reference_id <> p_reference_id then
      raise exception 'idempotency key reused with different wallet operation'
        using errcode = '23505';
    end if;
    select w.available_balance into v_balance
      from public.wallets w where w.user_id = p_user_id;
    return query select v_existing.id, coalesce(v_balance, 0), true;
    return;
  end if;

  select * into v_wallet
    from public.wallets
   where user_id = p_user_id
   for update;
  if not found then
    raise exception 'wallet not found' using errcode = 'P0002';
  end if;

  if v_wallet.available_balance + p_delta < 0 then
    raise exception 'insufficient credits' using errcode = 'P0001';
  end if;

  insert into public.credit_ledger (
    user_id, entry_type, amount, reference_type, reference_id,
    idempotency_key, reason, actor_user_id
  ) values (
    p_user_id, p_entry_type, p_delta, p_reference_type, p_reference_id,
    p_idempotency_key, p_reason, p_actor_user_id
  ) returning id into v_entry_id;

  update public.wallets
     set available_balance = available_balance + p_delta,
         updated_at = now()
   where user_id = p_user_id
   returning available_balance into v_balance;

  return query select v_entry_id, v_balance, false;
end;
$$;

revoke all on function sam_private.apply_credit_entry(
  uuid, bigint, text, text, text, text, text, uuid
) from public;

comment on function sam_private.apply_credit_entry(
  uuid, bigint, text, text, text, text, text, uuid
) is
  'Atomic wallet ledger + balance mutation. Grant EXECUTE only to the reviewed server-side wallet service role.';

-- Example after creating the dedicated role:
-- grant usage on schema sam_private to sam_wallet_service;
-- grant execute on function sam_private.apply_credit_entry(
--   uuid, bigint, text, text, text, text, text, uuid
-- ) to sam_wallet_service;
-- Do not grant this function to anon/authenticated browser roles.
-- The function owner must be a non-login, narrowly privileged role with only
-- required table privileges; never own the protected tables as the API runtime role.
