-- Remove the transient objects installed by the forward-only clean-replay
-- bridge. Existing production databases never receive these objects because
-- feature_flags proves the historical 00007 migration already ran.

BEGIN;

DROP TRIGGER IF EXISTS bp_skip_retired_test_platform_role
  ON public.user_roles;
DROP FUNCTION IF EXISTS public.bp_skip_retired_test_platform_role();

DO $cleanup$
BEGIN
  -- Never drop a genuine Prisma ledger. Only the bridge's exact tagged
  -- placeholder is eligible for cleanup.
  IF to_regclass('public._prisma_migrations') IS NOT NULL
     AND obj_description(
       'public._prisma_migrations'::regclass,
       'pg_class'
     ) = 'brightpath-clean-replay-placeholder-v1' THEN
    DROP TABLE public._prisma_migrations;
  END IF;
END
$cleanup$;

COMMIT;
