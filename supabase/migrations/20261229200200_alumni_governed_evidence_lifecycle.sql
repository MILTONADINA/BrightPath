-- Feature 49 (BP-BLUEPRINT-0726-001, -0727-001, -0728-001, -0733-001): creator
-- submissions and reviewer publications for alumni metric values, geography
-- projections and journey evidence.
--
-- Expand-only and non-activating: two new tables, both append-only history. A
-- correction is a new submission and a new publication version; no row is ever
-- updated or deleted. A publication names a person other than its creator, and
-- the database refuses otherwise. The value columns hold aggregates that passed
-- the cohort floor, never a person identifier.
--
-- Both guard functions are reused unchanged
-- (bp_domain_persistence_append_only_guard, bp_history_no_truncate_guard).
-- Consequence, as for every table they guard: a hard DELETE of a tenant or
-- organization that holds these rows fails; decommission is a status flip.
--
-- Forward recovery: additive. Reversal is a new migration that drops
-- alumni_evidence_publications, then alumni_evidence_submissions; rows written
-- since apply are lost by the removal, so export them first if they must be kept.
BEGIN;

CREATE TABLE IF NOT EXISTS public.alumni_evidence_submissions (
  id                       uuid NOT NULL,
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  family                   varchar(20) NOT NULL
    CHECK (family IN ('METRIC_VALUES', 'GEOGRAPHY', 'JOURNEY')),
  subject_key              varchar(200) NOT NULL CHECK (btrim(subject_key) <> ''),
  receipt_digest           varchar(64) NOT NULL,
  policy_version_ref       varchar(200) NOT NULL CHECK (btrim(policy_version_ref) <> ''),
  supersedes_submission_id uuid,
  snapshot_at              timestamptz NOT NULL,
  expires_at               timestamptz NOT NULL,
  reason                   varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  submitted_by             uuid NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_evidence_submissions_pkey
    PRIMARY KEY (tenant_id, organization_id, id),
  CONSTRAINT alumni_evidence_submissions_author_key
    UNIQUE (tenant_id, organization_id, id, submitted_by)
);

CREATE TABLE IF NOT EXISTS public.alumni_evidence_publications (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  submission_id             uuid NOT NULL,
  family                    varchar(20) NOT NULL
    CHECK (family IN ('METRIC_VALUES', 'GEOGRAPHY', 'JOURNEY')),
  subject_key               varchar(200) NOT NULL CHECK (btrim(subject_key) <> ''),
  version                   integer NOT NULL CHECK (version >= 1),
  supersedes_publication_id uuid,
  state                     varchar(20) NOT NULL CHECK (state IN ('AVAILABLE', 'WITHHELD')),
  -- The frozen values of this publication, typed and written once at publish:
  -- a publication is a record, so no later edit of another table changes it.
  numerator                 integer,
  denominator               integer,
  nonresponse_count         integer,
  level                     varchar(20) CHECK (level IN ('COUNTRY', 'REGION')),
  filter_key                varchar(100),
  region_codes              text[],
  region_counts             integer[],
  journey                   varchar(100),
  surface                   varchar(100),
  mode                      varchar(40) CHECK (mode IN ('SIGNED_CACHE', 'CONNECTED_ONLY')),
  admitted_in_profile       varchar(100),
  cache_max_age_seconds     integer,
  policy_version_ref        varchar(200) NOT NULL,
  snapshot_at               timestamptz NOT NULL,
  expires_at                timestamptz NOT NULL,
  submitted_by              uuid NOT NULL,
  published_by              uuid NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_evidence_publications_not_self
    CHECK (published_by <> submitted_by),
  -- A withheld version holds no value; an available one holds its family's.
  CONSTRAINT alumni_evidence_publications_metric_values
    CHECK (num_nonnulls(numerator, denominator, nonresponse_count)
      = CASE WHEN state = 'AVAILABLE' AND family = 'METRIC_VALUES' THEN 3 ELSE 0 END),
  CONSTRAINT alumni_evidence_publications_geography
    CHECK (num_nonnulls(level, filter_key, region_codes, region_counts)
      = CASE WHEN state = 'AVAILABLE' AND family = 'GEOGRAPHY' THEN 4 ELSE 0 END
      AND cardinality(region_codes) IS NOT DISTINCT FROM cardinality(region_counts)),
  CONSTRAINT alumni_evidence_publications_journey
    CHECK (num_nonnulls(journey, surface, mode)
      = CASE WHEN state = 'AVAILABLE' AND family = 'JOURNEY' THEN 3 ELSE 0 END
      AND (num_nonnulls(admitted_in_profile, cache_max_age_seconds) = 0
        OR (state = 'AVAILABLE' AND family = 'JOURNEY'))),
  CONSTRAINT alumni_evidence_publications_version_key
    UNIQUE (tenant_id, organization_id, family, subject_key, version),
  CONSTRAINT alumni_evidence_publications_once_key
    UNIQUE (tenant_id, organization_id, submission_id),
  CONSTRAINT alumni_evidence_publications_submission_fk
    FOREIGN KEY (tenant_id, organization_id, submission_id, submitted_by)
    REFERENCES public.alumni_evidence_submissions
      (tenant_id, organization_id, id, submitted_by) ON DELETE CASCADE
);

DROP TRIGGER IF EXISTS alumni_evidence_submissions_append_only ON public.alumni_evidence_submissions;
CREATE TRIGGER alumni_evidence_submissions_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_evidence_submissions
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS alumni_evidence_submissions_no_truncate ON public.alumni_evidence_submissions;
CREATE TRIGGER alumni_evidence_submissions_no_truncate
  BEFORE TRUNCATE ON public.alumni_evidence_submissions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS alumni_evidence_publications_append_only ON public.alumni_evidence_publications;
CREATE TRIGGER alumni_evidence_publications_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_evidence_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS alumni_evidence_publications_no_truncate ON public.alumni_evidence_publications;
CREATE TRIGGER alumni_evidence_publications_no_truncate
  BEFORE TRUNCATE ON public.alumni_evidence_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

-- RLS on; no direct client access (backend service_role only).
ALTER TABLE public.alumni_evidence_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_evidence_publications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alumni_evidence_submissions_deny_direct ON public.alumni_evidence_submissions;
CREATE POLICY alumni_evidence_submissions_deny_direct ON public.alumni_evidence_submissions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_evidence_publications_deny_direct ON public.alumni_evidence_publications;
CREATE POLICY alumni_evidence_publications_deny_direct ON public.alumni_evidence_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
