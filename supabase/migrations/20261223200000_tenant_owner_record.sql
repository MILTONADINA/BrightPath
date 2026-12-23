-- Feature 30 FR-070 / FR-071: who owns a tenant. The authority source admits a
-- TENANT_OWNER capability only for the person this record names (FR-042).
--   * one live record per tenant;
--   * backend only: RLS on, a deny-all policy, nothing for anon/authenticated,
--     SELECT and INSERT for service_role, so nothing changes or ends a record
--     until an ownership transfer is specified;
--   * no backfill: a tenant that signed up before this migration has no record
--     and no role label gives it one.
-- Scope classes (scripts/check-migration-review.mjs):
--   tenant_owner_records  TENANT  owner: school sign-up and invitation acceptance; read by the backend authority source
-- Restore path: additive. To roll back, drop the table in a new migration; every
--   owner capability then refuses.
BEGIN;

CREATE TABLE public.tenant_owner_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL
    CONSTRAINT tenant_owner_records_tenant_id_fkey
    REFERENCES public.tenants (id) ON DELETE CASCADE,
  owner_person_id uuid NOT NULL,
  source text NOT NULL
    CONSTRAINT tenant_owner_records_source_check
    CHECK (source IN ('SELF_SIGNUP', 'PROVISIONING_INVITATION')),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT tenant_owner_records_end_check
    CHECK (ended_at IS NULL OR ended_at >= recorded_at)
);
CREATE INDEX idx_tenant_owner_records_tenant
  ON public.tenant_owner_records (tenant_id);
CREATE UNIQUE INDEX tenant_owner_records_one_live
  ON public.tenant_owner_records (tenant_id)
  WHERE ended_at IS NULL;

ALTER TABLE public.tenant_owner_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_owner_records_deny_direct
  ON public.tenant_owner_records
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.tenant_owner_records
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.tenant_owner_records TO service_role;

COMMIT;
