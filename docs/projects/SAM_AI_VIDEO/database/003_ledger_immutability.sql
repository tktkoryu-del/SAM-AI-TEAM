-- SAM AI VIDEO migration 003: make credit ledger entries append-only.
-- Design artifact only. Apply only after reviewing runtime DB roles and backup/rollback plan.
-- Requires 001_initial_schema.sql.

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

-- IMPORTANT:
-- Triggers do not replace database privileges. The production runtime role must not
-- own these tables and must not have TRUNCATE, ALTER, or trigger-disabling privileges.
-- Grant narrowly scoped EXECUTE on audited server-side transaction functions instead
-- of unrestricted direct wallet or ledger writes.
