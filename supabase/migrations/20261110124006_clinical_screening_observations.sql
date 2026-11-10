-- US-07.6 / FR-006 (BP-HEALTH-SCREENING-001): a consented screening observation
-- under a named approved protocol. A screening result is never a diagnosis or an
-- automatic exclusion, so there is no exclusion column here. A correction is a
-- new version row in the same observation group; earlier versions are retained.
BEGIN;

CREATE TABLE IF NOT EXISTS public.clinical_screening_observations (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  learner_id               uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  actor_id                 uuid NOT NULL,
  intent_id                uuid NOT NULL,
  observation_group_id     uuid NOT NULL,
  version_no               integer NOT NULL CHECK (version_no >= 1),
  protocol_id              varchar(64) NOT NULL CHECK (btrim(protocol_id) <> ''),
  protocol_version         integer NOT NULL CHECK (protocol_version >= 1),
  measured_value           numeric(12,4) NOT NULL,
  measured_unit            varchar(32) NOT NULL CHECK (btrim(measured_unit) <> ''),
  consent_reference        varchar(64),
  -- Invalid units, unknown protocol version and missing consent hold the row for
  -- review; the observation is never released as a diagnosis or exclusion.
  review_state             text NOT NULL
                           CHECK (review_state IN ('recorded', 'review_required')),
  review_reason_codes      text[] NOT NULL DEFAULT '{}',
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_screening_observations_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT clinical_screening_observations_group_version_key
    UNIQUE (tenant_id, observation_group_id, version_no),
  CONSTRAINT clinical_screening_observations_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_clinical_screening_observations_group
  ON public.clinical_screening_observations (tenant_id, observation_group_id, version_no);

-- Observations are attributable history: never edited in place or deleted.
CREATE OR REPLACE FUNCTION public.clinical_screening_observations_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'clinical screening observations are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS clinical_screening_observations_immutable ON public.clinical_screening_observations;
CREATE TRIGGER clinical_screening_observations_immutable
  BEFORE UPDATE OR DELETE ON public.clinical_screening_observations
  FOR EACH ROW EXECUTE FUNCTION public.clinical_screening_observations_immutable();

ALTER TABLE public.clinical_screening_observations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_screening_observations_deny_direct ON public.clinical_screening_observations;
CREATE POLICY clinical_screening_observations_deny_direct ON public.clinical_screening_observations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
