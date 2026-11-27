-- SAM AI VIDEO initial schema draft (PostgreSQL)
-- Design artifact only: not applied to a database.
-- Requires PostgreSQL 15+ and pgcrypto for gen_random_uuid().

create extension if not exists pgcrypto;

create type app_role as enum ('user', 'admin');
create type generation_status as enum (
  'queued', 'validating', 'reserved', 'submitted', 'processing',
  'succeeded', 'failed', 'cancelled', 'expired'
);
create type asset_kind as enum ('source_image', 'source_audio', 'video_output', 'thumbnail');

create table app_users (
  id uuid primary key default gen_random_uuid(),
  auth_subject text not null unique,
  email text not null,
  role app_role not null default 'user',
  locale text not null default 'ar' check (locale in ('ar','tr','en')),
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table wallets (
  user_id uuid primary key references app_users(id) on delete restrict,
  currency text not null default 'CREDIT' check (currency = 'CREDIT'),
  available_balance bigint not null default 0 check (available_balance >= 0),
  updated_at timestamptz not null default now()
);

create table credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete restrict,
  entry_type text not null check (entry_type in ('grant','reserve','settle','release','adjustment','refund')),
  amount bigint not null check (amount <> 0),
  reference_type text not null,
  reference_id text not null,
  idempotency_key text not null unique,
  reason text,
  actor_user_id uuid references app_users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (user_id, reference_type, reference_id, entry_type)
);

create index credit_ledger_user_created_idx on credit_ledger(user_id, created_at desc);

create table projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete restrict,
  title text not null default 'Untitled project',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null,
  kind asset_kind not null,
  storage_key text not null unique,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  sha256 text,
  validation_status text not null default 'pending'
    check (validation_status in ('pending','valid','rejected')),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (project_id, user_id) references projects(id, user_id) on delete restrict
);

create table generation_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null,
  source_asset_id uuid,
  mode text not null check (mode in ('text_to_video','image_to_video')),
  prompt text not null check (char_length(prompt) between 1 and 12000),
  provider_key text not null,
  provider_job_id text,
  status generation_status not null default 'queued',
  idempotency_key text not null,
  settings jsonb not null default '{}'::jsonb,
  estimated_cost_micros bigint check (estimated_cost_micros >= 0),
  actual_cost_micros bigint check (actual_cost_micros >= 0),
  failure_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (project_id, user_id) references projects(id, user_id) on delete restrict,
  foreign key (source_asset_id, user_id) references assets(id, user_id) on delete restrict,
  unique (id, user_id),
  unique (user_id, idempotency_key),
  unique (provider_key, provider_job_id)
);

create index generation_jobs_user_created_idx on generation_jobs(user_id, created_at desc);
create index generation_jobs_status_created_idx on generation_jobs(status, created_at);

create table payment_events (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null,
  provider_event_id text not null,
  event_type text not null,
  payload_sha256 text not null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider_key, provider_event_id)
);

create table admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references app_users(id) on delete restrict,
  action text not null,
  target_type text not null,
  target_id text not null,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index admin_audit_logs_created_idx on admin_audit_logs(created_at desc);

-- Production hardening still required:
-- 1) Enable and test Row Level Security policies for every user-owned table.
-- 2) Restrict direct writes to wallets/credit_ledger; use audited server transactions.
-- 3) Add retention/deletion workflow and provider usage reconciliation tables.
-- 4) Add database migration tests and transaction concurrency tests.
