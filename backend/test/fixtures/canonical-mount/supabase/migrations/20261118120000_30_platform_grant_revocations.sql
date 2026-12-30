-- OWNER-GRANT-001 / OWNER-IDENTITY-001: an audited revoke path for the closed
-- PLATFORM grant class (BrightPath platform operator). A PLATFORM grant has no
-- tenant (access_grants_scope_shape), and access_grant_revocations requires a
-- tenant and a (grant_id, tenant_id) foreign key, so a platform grant could
-- never be revoked there. Relaxing that table's tenant key would weaken every
-- SCHOOL revocation, so the platform class gets its own closed control-plane
-- fact table instead (ADR-006 item 5):
--   * one append-only revocation fact per PLATFORM grant (the grant row is
--     never rewritten or deleted);
--   * the referenced grant must be a PLATFORM platform_operator grant
--     (trigger), so a school grant can never be "revoked" here;
--   * backend-only: RLS on, a deny-all policy, no grants to anon/authenticated.
-- The audit fact is written to control_plane_audit_facts in the same
-- transaction by the backend (role-grants platform revoke path).
-- Scope classes (scripts/check-migration-review.mjs):
--   platform_grant_revocations  CONTROL_PLANE  owner: platform operator grant authority; backend role-grants platform revoke path only
-- history: platform_grant_revocations
-- Restore path: forward-only; a new append-only fact table with no data migration.
--   To roll back, drop the table and its trigger function in a new migration; no
--   existing row or grant is rewritten.
BEGIN;

CREATE TABLE IF NOT EXISTS public.platform_grant_revocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grant_id uuid NOT NULL REFERENCES public.access_grants (id) ON DELETE RESTRICT,
  revoked_by uuid NOT NULL,
  revoked_at timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  reason varchar(500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS platform_grant_revocations_grant_key
  ON public.platform_grant_revocations (grant_id);
CREATE UNIQUE INDEX IF NOT EXISTS platform_grant_revocations_intent_key
  ON public.platform_grant_revocations (intent_id);

CREATE OR REPLACE FUNCTION public.platform_grant_revocations_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'platform_grant_revocations rows are append-only'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.access_grants g
    WHERE g.id = NEW.grant_id
      AND g.scope_kind = 'PLATFORM'
      AND g.tenant_id IS NULL
      AND g.role = 'platform_operator'
  ) THEN
    RAISE EXCEPTION 'platform_grant_revocations may only name a PLATFORM grant'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS platform_grant_revocations_guard
  ON public.platform_grant_revocations;
CREATE TRIGGER platform_grant_revocations_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.platform_grant_revocations
  FOR EACH ROW EXECUTE FUNCTION public.platform_grant_revocations_guard();

REVOKE ALL ON FUNCTION public.platform_grant_revocations_guard()
  FROM PUBLIC, anon, authenticated;

ALTER TABLE public.platform_grant_revocations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS platform_grant_revocations_deny_direct
  ON public.platform_grant_revocations;
CREATE POLICY platform_grant_revocations_deny_direct
  ON public.platform_grant_revocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.platform_grant_revocations FROM anon, authenticated;

COMMIT;
