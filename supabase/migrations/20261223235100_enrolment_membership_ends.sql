-- BP-PROGRESSION-WITHDRAW-001 (feature 96 FR-014): the end-of-membership fact.
--
-- A membership is append-only (20261110122500) and stays so. It ends by one row
-- here. Additive only: enrolment_memberships, student_enrollments and the
-- withdrawal tables keep their rows and their shape.
--
-- Forward recovery: an end fact is never edited. A learner withdrawn in error is
-- enrolled again through BP-ENROLMENT-CREATE-001 into a current cohort version. A
-- faulty release is rolled back by deploying the previous application, which does
-- not read this table.
BEGIN;

CREATE TABLE IF NOT EXISTS public.enrolment_membership_ends (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  membership_id   uuid NOT NULL,
  -- Tenant-local civil day of effective_at.
  ended_on        date NOT NULL,
  effective_at    timestamptz NOT NULL,
  reason_code     text NOT NULL CHECK (reason_code IN ('VOLUNTARY')),
  reason_text     text CHECK (reason_text IS NULL OR char_length(reason_text) <= 500),
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  -- Bed and transport records the same withdrawal closed.
  closed_bed_ids       uuid[] NOT NULL DEFAULT '{}',
  closed_transport_ids uuid[] NOT NULL DEFAULT '{}',
  actor_id        uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT enrolment_membership_ends_membership_fk FOREIGN KEY (tenant_id, organization_id, membership_id)
    REFERENCES public.enrolment_memberships (tenant_id, organization_id, id) ON DELETE RESTRICT,
  -- A membership ends once.
  CONSTRAINT enrolment_membership_ends_membership_key UNIQUE (membership_id),
  CONSTRAINT enrolment_membership_ends_intent_key UNIQUE (tenant_id, intent_id, membership_id),
  CONSTRAINT enrolment_membership_ends_scope_key UNIQUE (tenant_id, organization_id, id)
);

ALTER TABLE public.enrolment_membership_ends ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS enrolment_membership_ends_append_only ON public.enrolment_membership_ends;
CREATE TRIGGER enrolment_membership_ends_append_only
  BEFORE UPDATE OR DELETE ON public.enrolment_membership_ends
  FOR EACH ROW EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

DROP TRIGGER IF EXISTS enrolment_membership_ends_no_truncate ON public.enrolment_membership_ends;
CREATE TRIGGER enrolment_membership_ends_no_truncate
  BEFORE TRUNCATE ON public.enrolment_membership_ends
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

DROP POLICY IF EXISTS enrolment_membership_ends_deny_direct ON public.enrolment_membership_ends;
CREATE POLICY enrolment_membership_ends_deny_direct ON public.enrolment_membership_ends
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.enrolment_membership_ends FROM PUBLIC, anon, authenticated;

COMMIT;
