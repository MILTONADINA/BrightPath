-- FR-021 / FR-008 (feature 60, conduct and due process).
-- Conduct partitions are disclosed only to a principal that holds an exact,
-- current purpose grant for that partition, in the same tenant and school. A
-- role grants nothing. Grants are append-only: a withdrawal is a later record
-- (or expiry), never an UPDATE or DELETE, so the disclosure history is kept.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_purpose_grants (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id      uuid NOT NULL REFERENCES public.public_users(id) ON DELETE CASCADE,
  partition         text NOT NULL CHECK (partition IN (
                      'allegation', 'witness', 'protected_evidence',
                      'safeguarding', 'appeal', 'outcome')),
  reason_code       text NOT NULL CHECK (reason_code ~ '^[a-z0-9_]+$'),
  granted_by        uuid NOT NULL,
  expires_at        timestamptz NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_purpose_grants_expiry_after_grant
    CHECK (expires_at IS NULL OR expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_conduct_purpose_grants_principal
  ON public.conduct_purpose_grants (tenant_id, principal_id, organization_id);

-- Append-only: a grant is an official disclosure decision and cannot be rewritten.
CREATE OR REPLACE FUNCTION public.conduct_purpose_grants_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conduct purpose grants are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_purpose_grants_append_only ON public.conduct_purpose_grants;
CREATE TRIGGER conduct_purpose_grants_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_purpose_grants
  FOR EACH ROW EXECUTE FUNCTION public.conduct_purpose_grants_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and school.
ALTER TABLE public.conduct_purpose_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_purpose_grants_deny_direct ON public.conduct_purpose_grants;
CREATE POLICY conduct_purpose_grants_deny_direct ON public.conduct_purpose_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
