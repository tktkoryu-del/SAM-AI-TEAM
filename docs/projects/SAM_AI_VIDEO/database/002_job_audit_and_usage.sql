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
