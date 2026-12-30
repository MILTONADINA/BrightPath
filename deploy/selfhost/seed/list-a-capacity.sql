-- One-time capacity arrangement for an existing synthetic staging seed, not a migration.
-- Invoke only through list-a-capacity.mjs (pins the local stack-B container/project).
-- No auth/session/authority writes, deletes, reservation changes or per-run cap increments.
BEGIN;
DO $$
DECLARE
  seed_tenant constant uuid := '5e1f0001-0000-4000-8000-000000000001';
  old_limit integer;
  retained bigint;
  held bigint;
  fixed_limit constant integer := 200;
  max_run_consumption constant integer := 5;
BEGIN
  SELECT max_students INTO STRICT old_limit FROM public.tenants
    WHERE id = seed_tenant AND slug = 'synthetic-demo-school' FOR UPDATE;
  IF old_limit IS NULL OR old_limit NOT IN (100, fixed_limit) THEN
    RAISE EXCEPTION 'capacity arrangement refuses unexpected existing quota';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.schools
    WHERE id = '5e1f0002-0000-4000-8000-000000000001' AND tenant_id = seed_tenant
      AND organization_id = id AND code = 'SYN-DS-001') THEN
    RAISE EXCEPTION 'capacity arrangement requires the synthetic journey school';
  END IF;
  SELECT count(*) INTO retained FROM public.students WHERE tenant_id = seed_tenant;
  SELECT COALESCE(sum(units), 0) INTO held FROM public.quota_reservations
    WHERE tenant_id = seed_tenant AND counter_key = 'max_students' AND state = 'held';
  -- Reserve three complete proof runs, exceeding the authorized minimum of twice a run.
  -- Count ALL retained records (even deleted) and preserve every ambiguous hold.
  IF retained + held + 3 * max_run_consumption > fixed_limit THEN
    RAISE EXCEPTION 'fixed synthetic capacity cannot cover three runs; rebuild/owner decision required';
  END IF;
  UPDATE public.tenants SET max_students = fixed_limit WHERE id = seed_tenant;
  RAISE NOTICE 'LIST_A_CAPACITY before=% after=% retained=% held=% max_per_run=% proof_runs=3',
    old_limit, fixed_limit, retained, held, max_run_consumption;
END;
$$;
COMMIT;
