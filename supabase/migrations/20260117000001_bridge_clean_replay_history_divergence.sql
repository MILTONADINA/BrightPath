-- Forward-only bridge for repository history that diverged after deployment.
--
-- This is intentionally an out-of-order NEW migration immediately after the
-- baseline. Production already ran the original 20260207000003 migration,
-- which created auth user 498f71d5-...; the repository later neutralised that
-- applied file after the test-account incident. The still-applied 00007 file
-- assumes that user exists and otherwise aborts a clean replay on its FK.
--
-- Existing databases already have feature_flags (created by 00007), so they
-- receive only the idempotent column reconciliation below. A clean replay has
-- no feature_flags yet: it receives a narrowly targeted INSERT guard plus a
-- tagged placeholder for the historical Prisma-ledger ALTER. The current
-- cleanup migration removes both replay-only objects.
--
-- Because this version predates production's latest recorded version, its
-- eventual owner-run deployment must include older local migrations. No
-- migration-history row needs to be rewritten or fabricated.

BEGIN;

-- These columns were supplied to production by the separate Prisma ledger but
-- were absent from the canonical Supabase history. Later Supabase migrations
-- index or otherwise depend on them.
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS tenant_id uuid;
ALTER TABLE public.login_attempts
  ADD COLUMN IF NOT EXISTS tenant_id uuid;
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.credit_notes
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.fee_structures
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.student_enrollments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.grades
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);

DO $bridge$
BEGIN
  -- feature_flags is the durable proof that 20260207000007 already ran. Never
  -- install replay-only objects on such a database, regardless of whether this
  -- out-of-order migration is applied before or after the cleanup migration.
  IF to_regclass('public.feature_flags') IS NULL THEN
    IF to_regclass('public._prisma_migrations') IS NULL THEN
      CREATE TABLE public._prisma_migrations (
        id text PRIMARY KEY
      );
      COMMENT ON TABLE public._prisma_migrations IS
        'brightpath-clean-replay-placeholder-v1';
      ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;
    END IF;

    EXECUTE $function$
      CREATE OR REPLACE FUNCTION public.bp_skip_retired_test_platform_role()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $body$
      BEGIN
        IF NEW.user_id = '498f71d5-4b67-4791-84f3-8b353eb882ac'::uuid
           AND NEW.role::text = 'platform_admin'
           AND NOT EXISTS (
             SELECT 1 FROM auth.users WHERE id = NEW.user_id
           ) THEN
          RETURN NULL;
        END IF;
        RETURN NEW;
      END;
      $body$
    $function$;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger
      WHERE tgname = 'bp_skip_retired_test_platform_role'
        AND tgrelid = 'public.user_roles'::regclass
        AND NOT tgisinternal
    ) THEN
      CREATE TRIGGER bp_skip_retired_test_platform_role
        BEFORE INSERT ON public.user_roles
        FOR EACH ROW
        EXECUTE FUNCTION public.bp_skip_retired_test_platform_role();
    END IF;
  END IF;
END
$bridge$;

COMMIT;
