-- J141/J142, feature 60 FR-024 PROVISIONAL. Review: no existing grant is
-- rewritten. A responsibility is NOT a school-wide authority assignment.
-- Restore: before use remove the empty review table and nullable reference;
-- after use forward repair only, preserving the append-only decision history.
BEGIN;
ALTER TABLE public.conduct_purpose_grants ADD COLUMN behavior_incident_id uuid,
  ADD CONSTRAINT conduct_purpose_incident_fk FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents(id, tenant_id) ON DELETE RESTRICT;
CREATE TABLE public.conduct_record_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  family text NOT NULL CHECK (family IN ('purpose','safety')),
  act text NOT NULL CHECK (act IN ('draft','approve','end')),
  version integer NOT NULL CHECK (version > 0),
  previous_id uuid UNIQUE REFERENCES public.conduct_record_reviews(id),
  actor_id uuid NOT NULL,
  author_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  authority_grant_id uuid NOT NULL,
  authority_version integer NOT NULL,
  policy_version_id uuid NOT NULL,
  reason_code text NOT NULL,
  behavior_incident_id uuid,
  student_id uuid,
  measure_id uuid REFERENCES public.conduct_protective_measures(id),
  partition text,
  expires_at timestamptz,
  purpose_grant_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (behavior_incident_id, tenant_id) REFERENCES public.behavior_incidents(id, tenant_id),
  FOREIGN KEY (purpose_grant_id, tenant_id, organization_id) REFERENCES public.conduct_purpose_grants(id, tenant_id, organization_id),
  UNIQUE(tenant_id, organization_id, intent_id),
  CHECK (actor_id <> principal_id AND author_id <> principal_id),
  CHECK (act <> 'approve' OR actor_id <> author_id),
  CHECK ((student_id IS NULL) = (behavior_incident_id IS NULL)),
  CHECK ((family = 'safety' AND measure_id IS NOT NULL AND student_id IS NOT NULL AND partition IS NULL AND expires_at IS NULL AND purpose_grant_id IS NULL)
    OR (family = 'purpose' AND measure_id IS NULL AND partition IS NOT NULL AND expires_at IS NOT NULL AND ((act = 'draft') = (purpose_grant_id IS NULL))))
);
CREATE INDEX conduct_reviews_inbox ON public.conduct_record_reviews(tenant_id, organization_id, family, principal_id, id);
ALTER TABLE public.conduct_record_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY conduct_reviews_deny ON public.conduct_record_reviews AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.conduct_record_reviews FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.conduct_record_reviews TO service_role;
COMMIT;
