-- BP-BLUEPRINT-0508-001 (FR-009 / US-88.6, scenario BP-BLUEPRINT-0508-AC-001).
-- Late-transition override for a drop or swap requested after the semester's add_drop_deadline.
-- tertiary_late_transition_policies: versioned per-school override policy. Only a 'published'
--   version authorises a late transition. It supplies the academic notation and whether notice
--   and refund decisions are required; it sets no penalty, fee or default and holds no money.
-- tertiary_late_transition_permissions: an approved late permission or accommodation bound to one
--   learner, offering (and swap target), transition kind and policy version; consumed by exactly
--   one transition.
-- tertiary_registration_transitions gains the policy version, permission id, notation and the
--   separate pending notice/refund decisions recorded with a late transition.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_late_transition_policies (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version                   integer NOT NULL CHECK (version >= 1),
  status                    varchar(16) NOT NULL CHECK (status IN ('draft', 'published', 'retired')),
  transition_kinds          text[] NOT NULL CHECK (
                              cardinality(transition_kinds) >= 1
                              AND transition_kinds <@ ARRAY['drop', 'swap']::text[]
                            ),
  academic_notation         varchar(64) CHECK (academic_notation IS NULL OR btrim(academic_notation) <> ''),
  notice_decision_required  boolean NOT NULL,
  refund_decision_required  boolean NOT NULL,
  published_at              timestamptz,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_late_transition_policies_version_key UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT tertiary_late_transition_policies_published_check CHECK (status <> 'published' OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.tertiary_late_transition_permissions (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id         uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id              uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  offering_id             uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  target_offering_id      uuid REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  transition_kind         varchar(16) NOT NULL CHECK (transition_kind IN ('drop', 'swap')),
  basis                   varchar(24) NOT NULL CHECK (basis IN ('late_permission', 'accommodation')),
  policy_version          integer NOT NULL CHECK (policy_version >= 1),
  status                  varchar(16) NOT NULL CHECK (status IN ('pending', 'approved', 'refused', 'revoked')),
  approved_by             uuid,
  approved_at             timestamptz,
  consumed_transition_id  uuid,
  created_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_late_transition_permissions_policy_fkey
    FOREIGN KEY (tenant_id, organization_id, policy_version)
    REFERENCES public.tertiary_late_transition_policies (tenant_id, organization_id, version)
    ON DELETE RESTRICT,
  CONSTRAINT tertiary_late_transition_permissions_consumed_key UNIQUE (tenant_id, consumed_transition_id),
  CONSTRAINT tertiary_late_transition_permissions_target_check CHECK (
    (transition_kind = 'swap' AND target_offering_id IS NOT NULL AND target_offering_id <> offering_id)
    OR (transition_kind = 'drop' AND target_offering_id IS NULL)
  ),
  CONSTRAINT tertiary_late_transition_permissions_approved_check CHECK (
    status <> 'approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS tertiary_late_transition_permissions_student_idx
  ON public.tertiary_late_transition_permissions (tenant_id, organization_id, student_id);

ALTER TABLE public.tertiary_registration_transitions
  ADD COLUMN IF NOT EXISTS late_policy_version integer CHECK (late_policy_version IS NULL OR late_policy_version >= 1),
  ADD COLUMN IF NOT EXISTS late_permission_id uuid REFERENCES public.tertiary_late_transition_permissions(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS academic_notation varchar(64),
  ADD COLUMN IF NOT EXISTS notice_decision varchar(16) CHECK (notice_decision IS NULL OR notice_decision IN ('pending', 'not_required')),
  ADD COLUMN IF NOT EXISTS refund_decision varchar(16) CHECK (refund_decision IS NULL OR refund_decision IN ('pending', 'not_required'));

ALTER TABLE public.tertiary_late_transition_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_late_transition_policies_deny_direct ON public.tertiary_late_transition_policies;
CREATE POLICY tertiary_late_transition_policies_deny_direct ON public.tertiary_late_transition_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_late_transition_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_late_transition_permissions_deny_direct ON public.tertiary_late_transition_permissions;
CREATE POLICY tertiary_late_transition_permissions_deny_direct ON public.tertiary_late_transition_permissions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
