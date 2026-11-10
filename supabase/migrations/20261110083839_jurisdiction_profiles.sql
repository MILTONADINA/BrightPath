-- feature-24 (BPA-LOCALE-POLICY): server-derived jurisdiction profile (FR-010,
-- BP-LEGAL-001, BP-PRIVACY-RIGHTS-001).
--
-- Rights deadlines, retention periods and lawful bases come only from the
-- counsel-approved, versioned legal and data-class matrix of the tenant's exact
-- country. This table therefore stores REFERENCES to that matrix and carries no
-- numeric default: there is no day count, retention period or breach clock in
-- the schema. A tenant with no row has no jurisdiction, and every rights
-- operation that depends on one answers as unavailable (never a fallback value).
--
-- Tenant-scoped, RLS on, direct client access denied. A row is append-only:
-- a changed matrix is a new matrix_version row, never an update in place.
--
-- Expand-only: adds one table. No existing row or column changes.

BEGIN;

CREATE TABLE IF NOT EXISTS public.jurisdiction_profiles (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  country_code                varchar(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  matrix_version              varchar(50) NOT NULL CHECK (btrim(matrix_version) <> ''),
  rights_deadline_policy_ref  varchar(120) NOT NULL CHECK (btrim(rights_deadline_policy_ref) <> ''),
  retention_policy_ref        varchar(120) NOT NULL CHECK (btrim(retention_policy_ref) <> ''),
  lawful_basis_policy_ref     varchar(120) NOT NULL CHECK (btrim(lawful_basis_policy_ref) <> ''),
  recorded_at                 timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT jurisdiction_profiles_matrix_key UNIQUE (tenant_id, matrix_version)
);

CREATE INDEX IF NOT EXISTS jurisdiction_profiles_tenant_recorded_idx
  ON public.jurisdiction_profiles (tenant_id, recorded_at DESC);

-- Append-only: a jurisdiction change is a new matrix version row.
CREATE OR REPLACE FUNCTION public.jurisdiction_profiles_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'jurisdiction profiles are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS jurisdiction_profiles_immutable ON public.jurisdiction_profiles;
CREATE TRIGGER jurisdiction_profiles_immutable
  BEFORE UPDATE OR DELETE ON public.jurisdiction_profiles
  FOR EACH ROW EXECUTE FUNCTION public.jurisdiction_profiles_immutable();

ALTER TABLE public.jurisdiction_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS jurisdiction_profiles_deny_direct ON public.jurisdiction_profiles;
CREATE POLICY jurisdiction_profiles_deny_direct ON public.jurisdiction_profiles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.jurisdiction_profiles FROM anon, authenticated;

COMMIT;
