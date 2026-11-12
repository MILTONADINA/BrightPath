-- BP-BLUEPRINT-0505-001 (FR-003 / FR-004 / US-88.3).
-- 1. tertiary_registration_policies.accommodation_authority: the policy fixture names its
--    accommodation authority. NULL means no authority is configured, so every accommodation
--    claim refuses (deny by default, LB-07). No default value is assumed.
-- 2. tertiary_registration_accommodations: an approved initial-registration accommodation bound
--    to exactly one tenant, leaf school, learner and offering, approved by the authority the
--    registration policy version names, with an expiry and a single consumption by the
--    committing registration aggregate. Special-category data (health): only the predicate
--    result leaves this table; no direct client access.
BEGIN;

ALTER TABLE public.tertiary_registration_policies
  ADD COLUMN IF NOT EXISTS accommodation_authority varchar(64)
    CHECK (accommodation_authority IS NULL OR char_length(btrim(accommodation_authority)) > 0);

CREATE TABLE IF NOT EXISTS public.tertiary_registration_accommodations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id             uuid NOT NULL,
  offering_id            uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  policy_version         integer NOT NULL CHECK (policy_version >= 1),
  authority              varchar(64) NOT NULL CHECK (char_length(btrim(authority)) > 0),
  status                 varchar(16) NOT NULL CHECK (status IN ('pending', 'approved', 'revoked')),
  approved_by            uuid,
  approved_at            timestamptz,
  expires_at             timestamptz NOT NULL,
  consumed_aggregate_id  uuid,
  consumed_at            timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_registration_accommodations_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT tertiary_registration_accommodations_approval_check
    CHECK (status <> 'approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)),
  CONSTRAINT tertiary_registration_accommodations_consumed_check
    CHECK ((consumed_aggregate_id IS NULL) = (consumed_at IS NULL)),
  -- Same-leaf composite keys: the learner and the policy version belong to this tenant and school.
  CONSTRAINT tertiary_registration_accommodations_student_fkey
    FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_registration_accommodations_policy_fkey
    FOREIGN KEY (tenant_id, organization_id, policy_version)
    REFERENCES public.tertiary_registration_policies (tenant_id, organization_id, version) ON DELETE RESTRICT,
  CONSTRAINT tertiary_registration_accommodations_aggregate_fkey
    FOREIGN KEY (consumed_aggregate_id, tenant_id, organization_id)
    REFERENCES public.tertiary_registration_aggregates (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS tertiary_registration_accommodations_learner_idx
  ON public.tertiary_registration_accommodations (tenant_id, organization_id, student_id, offering_id);

ALTER TABLE public.tertiary_registration_accommodations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_registration_accommodations_deny_direct ON public.tertiary_registration_accommodations;
CREATE POLICY tertiary_registration_accommodations_deny_direct ON public.tertiary_registration_accommodations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
