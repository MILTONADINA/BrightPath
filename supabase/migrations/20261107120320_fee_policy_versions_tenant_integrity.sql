-- BP-FEE-POLICY-DRAFT-001 tenant integrity, from the PR #438 review (scope and
-- data lens). Additive to 20261107120300 and 20261107120310, which are left
-- unchanged. A version's academic year, grade level and organization were
-- single-column foreign keys, so a draft could point at another tenant's rows;
-- the backend checked this, but it runs as service_role and bypasses RLS, so the
-- database must refuse it too. Composite (id, tenant_id) keys match the invoices
-- key from 20261107120300.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS academic_years_id_tenant_key
  ON public.academic_years (id, tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS grade_levels_id_tenant_key
  ON public.grade_levels (id, tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS organizations_id_tenant_key
  ON public.organizations (id, tenant_id);

ALTER TABLE public.fee_policy_versions DROP CONSTRAINT IF EXISTS fee_policy_versions_academic_year_id_fkey;
ALTER TABLE public.fee_policy_versions DROP CONSTRAINT IF EXISTS fee_policy_versions_cohort_grade_level_id_fkey;
ALTER TABLE public.fee_policy_versions DROP CONSTRAINT IF EXISTS fee_policy_versions_organization_id_fkey;

ALTER TABLE public.fee_policy_versions ADD CONSTRAINT fee_policy_versions_academic_year_tenant_fk
  FOREIGN KEY (academic_year_id, tenant_id)
  REFERENCES public.academic_years (id, tenant_id) ON DELETE CASCADE;

-- Nullable references: MATCH SIMPLE skips the check when the column is null,
-- so a tenant-wide policy (no organization) or an all-grades cohort (no grade
-- level) is still accepted.
ALTER TABLE public.fee_policy_versions ADD CONSTRAINT fee_policy_versions_grade_level_tenant_fk
  FOREIGN KEY (cohort_grade_level_id, tenant_id)
  REFERENCES public.grade_levels (id, tenant_id) ON DELETE CASCADE;

ALTER TABLE public.fee_policy_versions ADD CONSTRAINT fee_policy_versions_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE;

COMMIT;
