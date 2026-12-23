-- Feature 33 FR-016: the append-only guard let through any delete issued from
-- inside any trigger. A nested delete is now allowed only for a tenant-scoped
-- row whose tenant or school row is already gone (ON DELETE CASCADE). Rows of
-- the platform tables, which carry no tenant_id, never leave. Only the function
-- body changes; the triggers of the earlier migrations keep calling it and no
-- row is touched.
--
-- Restore path: forward recovery. Reversal is a new migration that restores the
-- function body of 20261223002000.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_governed_record_reject_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  leaving jsonb;
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    leaving := to_jsonb(OLD);
    IF leaving ? 'tenant_id' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.tenants WHERE id = (leaving ->> 'tenant_id')::uuid
      ) OR NOT EXISTS (
        SELECT 1 FROM public.organizations
        WHERE id = (leaving ->> 'organization_id')::uuid
      ) THEN
        RETURN OLD;
      END IF;
    END IF;
  END IF;
  RAISE EXCEPTION '% is append-only (%)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_governed_record_reject_change()
  FROM PUBLIC, anon, authenticated;

COMMIT;
