-- J118 (feature 04 FR-023): the evidence purposes are a set. The authorship guard
-- of 20261229210800 compared the recorded and published lists in order, so one
-- set written two ways counted as two different values and its author could
-- publish it. Replaces that function body only; triggers, tables and rows are
-- unchanged.
-- Forward recovery: disable the publisher callers, then replace the function in
-- a later migration. Keep the authorship rows: they are evidence of authorship.
BEGIN;
CREATE OR REPLACE FUNCTION public.admission_publication_authorship_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  publication_kind text;
  published_deadline_policy_ref text;
  published_terms_version text;
  published_purposes text[] := '{}';
  published_programme_id uuid;
  published_period_id uuid;
  published_capacity integer;
BEGIN
  IF TG_TABLE_NAME = 'admission_policy_versions' THEN
    publication_kind := NEW.policy_kind;
    published_deadline_policy_ref := NEW.deadline_policy_ref;
    IF NEW.policy_kind = 'OFFER_TERMS' THEN
      published_terms_version := NEW.terms_version;
    ELSE
      published_purposes := NEW.allowed_evidence_purposes;
    END IF;
  ELSIF TG_TABLE_NAME = 'admission_expiry_policy_versions' THEN
    publication_kind := 'EXPIRY';
    published_deadline_policy_ref := NEW.deadline_policy_ref;
  ELSE
    publication_kind := 'CAPACITY';
    published_programme_id := NEW.programme_id;
    published_period_id := NEW.period_id;
    published_capacity := NEW.capacity;
  END IF;
  -- Every value column must match; the purposes by containment both ways, as a set.
  IF NOT EXISTS (SELECT 1 FROM public.admission_publication_authorships a
      WHERE a.tenant_id = NEW.tenant_id AND a.organization_id = NEW.organization_id
        AND a.kind = publication_kind
        AND a.deadline_policy_ref IS NOT DISTINCT FROM published_deadline_policy_ref
        AND a.terms_version IS NOT DISTINCT FROM published_terms_version
        AND a.allowed_evidence_purposes @> published_purposes AND a.allowed_evidence_purposes <@ published_purposes
        AND a.programme_id IS NOT DISTINCT FROM published_programme_id
        AND a.period_id IS NOT DISTINCT FROM published_period_id
        AND a.capacity IS NOT DISTINCT FROM published_capacity) THEN
    RAISE EXCEPTION 'admission publication has no recorded author';
  END IF;
  IF EXISTS (SELECT 1 FROM public.admission_publication_authorships a
      WHERE a.tenant_id = NEW.tenant_id AND a.organization_id = NEW.organization_id
        AND a.kind = publication_kind
        AND a.deadline_policy_ref IS NOT DISTINCT FROM published_deadline_policy_ref
        AND a.terms_version IS NOT DISTINCT FROM published_terms_version
        AND a.allowed_evidence_purposes @> published_purposes AND a.allowed_evidence_purposes <@ published_purposes
        AND a.programme_id IS NOT DISTINCT FROM published_programme_id
        AND a.period_id IS NOT DISTINCT FROM published_period_id
        AND a.capacity IS NOT DISTINCT FROM published_capacity
        AND a.authored_by = NEW.signed_by) THEN
    RAISE EXCEPTION 'admission publication author cannot publish own values';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.admission_publication_authorship_guard() FROM PUBLIC, anon, authenticated;
COMMIT;
