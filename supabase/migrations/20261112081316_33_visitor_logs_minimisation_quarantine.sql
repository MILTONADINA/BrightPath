-- Feature 33 (BPA-SECURITY-OPERATIONS) FR-013 / FR-007: minimise the legacy
-- visitor_logs table, quarantine first.
--
-- The legacy table over-collects visitor identity (visitor_id_type,
-- visitor_id_number, visitor_phone, visitor_email). This step:
--   1. adds the ADR-006 leaf organization_id to visitor_logs (nullable: legacy
--      rows have none; NULL is never a wildcard, so an unattributed row is not
--      returned by the school-scoped backend read path);
--   2. moves every non-null over-collected value into a restricted quarantine
--      table (tenant_id + organization_id, RLS enabled, no direct access);
--   3. clears those values from visitor_logs only where they equal what was
--      quarantined, then forbids new values with a validated CHECK. The
--      legacy writer is retired in the backend (SECURITY.VISITOR.LEGACY_WRITE_RETIRED);
--      procedure-named identity is collected only by security_visitor_entries.
-- No column is dropped (contract happens after one release). No value is
-- copied into any receipt, audit row or log.
--
-- Reversible until contract. Rollback, in one transaction:
--   ALTER TABLE public.visitor_logs DROP CONSTRAINT IF EXISTS visitor_logs_identity_minimised;
--   UPDATE public.visitor_logs v
--      SET visitor_id_type = q.visitor_id_type,
--          visitor_id_number = q.visitor_id_number,
--          visitor_phone = q.visitor_phone,
--          visitor_email = q.visitor_email
--     FROM public.visitor_log_identity_quarantine q
--    WHERE q.visitor_log_id = v.id AND q.tenant_id = v.tenant_id;
--   DROP TABLE IF EXISTS public.visitor_log_identity_quarantine;
--   DROP INDEX IF EXISTS public.visitor_logs_id_tenant_key;
--   DROP INDEX IF EXISTS public.idx_visitor_logs_tenant_org_check_in;
--   ALTER TABLE public.visitor_logs DROP COLUMN IF EXISTS organization_id;
BEGIN;

-- ------------------------------------------------------------ leaf scope

ALTER TABLE public.visitor_logs
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_visitor_logs_tenant_org_check_in
  ON public.visitor_logs (tenant_id, organization_id, check_in_time DESC, id DESC);

-- Same-tenant composite key target for the quarantine foreign key.
CREATE UNIQUE INDEX IF NOT EXISTS visitor_logs_id_tenant_key
  ON public.visitor_logs (id, tenant_id);

-- ------------------------------------------------------------ quarantine

CREATE TABLE IF NOT EXISTS public.visitor_log_identity_quarantine (
  visitor_log_id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  visitor_id_type TEXT,
  visitor_id_number TEXT,
  visitor_phone TEXT,
  visitor_email TEXT,
  quarantined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visitor_log_identity_quarantine_log_fk FOREIGN KEY (visitor_log_id, tenant_id)
    REFERENCES public.visitor_logs (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT visitor_log_identity_quarantine_has_value CHECK (
    visitor_id_type IS NOT NULL
    OR visitor_id_number IS NOT NULL
    OR visitor_phone IS NOT NULL
    OR visitor_email IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_visitor_log_identity_quarantine_scope
  ON public.visitor_log_identity_quarantine (tenant_id, organization_id);

COMMENT ON TABLE public.visitor_log_identity_quarantine IS
  'Feature 33 FR-013: over-collected legacy visitor identity, quarantined pending the LB-08 retention decision. No API, export or sync path reads it; service_role only.';

-- Quarantine first: copy before anything is cleared. Re-runnable.
INSERT INTO public.visitor_log_identity_quarantine (
  visitor_log_id, tenant_id, organization_id,
  visitor_id_type, visitor_id_number, visitor_phone, visitor_email
)
SELECT v.id, v.tenant_id, v.organization_id,
       v.visitor_id_type, v.visitor_id_number, v.visitor_phone, v.visitor_email
  FROM public.visitor_logs v
 WHERE v.visitor_id_type IS NOT NULL
    OR v.visitor_id_number IS NOT NULL
    OR v.visitor_phone IS NOT NULL
    OR v.visitor_email IS NOT NULL
ON CONFLICT (visitor_log_id) DO NOTHING;

-- Clear only values that are now held, byte for byte, in quarantine; a value
-- that differs (never expected) stays and makes the CHECK below fail loudly.
UPDATE public.visitor_logs v
   SET visitor_id_type = NULL,
       visitor_id_number = NULL,
       visitor_phone = NULL,
       visitor_email = NULL
  FROM public.visitor_log_identity_quarantine q
 WHERE q.visitor_log_id = v.id
   AND q.tenant_id = v.tenant_id
   AND v.visitor_id_type IS NOT DISTINCT FROM q.visitor_id_type
   AND v.visitor_id_number IS NOT DISTINCT FROM q.visitor_id_number
   AND v.visitor_phone IS NOT DISTINCT FROM q.visitor_phone
   AND v.visitor_email IS NOT DISTINCT FROM q.visitor_email;

-- FR-013: the legacy columns are never collected again.
ALTER TABLE public.visitor_logs DROP CONSTRAINT IF EXISTS visitor_logs_identity_minimised;
ALTER TABLE public.visitor_logs
  ADD CONSTRAINT visitor_logs_identity_minimised CHECK (
    visitor_id_type IS NULL
    AND visitor_id_number IS NULL
    AND visitor_phone IS NULL
    AND visitor_email IS NULL
  ) NOT VALID;
ALTER TABLE public.visitor_logs VALIDATE CONSTRAINT visitor_logs_identity_minimised;

-- ------------------------------------------------------------ RLS (static)

ALTER TABLE public.visitor_log_identity_quarantine ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.visitor_log_identity_quarantine FROM anon, authenticated;
DROP POLICY IF EXISTS visitor_log_identity_quarantine_deny_direct ON public.visitor_log_identity_quarantine;
CREATE POLICY visitor_log_identity_quarantine_deny_direct ON public.visitor_log_identity_quarantine
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
