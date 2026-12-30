-- J118/J119/J120 (feature 04 FR-023, feature 30 FR-028): the server's record of
-- who authored admission policy values, and a guard so that nobody publishes
-- values they authored and no values are published without a recorded author.
-- Additive: one new table and INSERT guards on the three version tables. No
-- existing row is changed; no policy value, appointment or admission is seeded.
-- Forward recovery: disable the publisher and authorship callers, keep the
-- authorship rows and published versions, then replace the guards in a later
-- migration. Do not drop the table: it is evidence of who authored a version.
BEGIN;
CREATE TABLE public.admission_publication_authorships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  kind varchar(20) NOT NULL
    CHECK (kind IN ('EVIDENCE_CRITERIA', 'OFFER_TERMS', 'EXPIRY', 'CAPACITY')),
  -- The policy values, typed as the version tables type them.
  deadline_policy_ref varchar(120),
  terms_version varchar(60),
  allowed_evidence_purposes text[] NOT NULL DEFAULT '{}',
  programme_id uuid,
  period_id uuid,
  capacity integer,
  authored_by uuid NOT NULL,
  intent_id varchar(120) NOT NULL CHECK (length(btrim(intent_id)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admission_publication_authorships_intent_key
    UNIQUE (tenant_id, organization_id, intent_id),
  -- Each kind holds all of its own values and none of another kind's.
  CONSTRAINT admission_publication_authorships_values_check CHECK (CASE kind
    WHEN 'EVIDENCE_CRITERIA' THEN deadline_policy_ref IS NOT NULL
      AND cardinality(allowed_evidence_purposes) > 0
      AND num_nonnulls(terms_version, programme_id, period_id, capacity) = 0
    WHEN 'OFFER_TERMS' THEN num_nonnulls(deadline_policy_ref, terms_version) = 2
      AND cardinality(allowed_evidence_purposes) = 0
      AND num_nonnulls(programme_id, period_id, capacity) = 0
    WHEN 'EXPIRY' THEN deadline_policy_ref IS NOT NULL
      AND cardinality(allowed_evidence_purposes) = 0
      AND num_nonnulls(terms_version, programme_id, period_id, capacity) = 0
    WHEN 'CAPACITY' THEN num_nonnulls(programme_id, period_id, capacity) = 3
      AND cardinality(allowed_evidence_purposes) = 0
      AND num_nonnulls(deadline_policy_ref, terms_version) = 0
    END)
);
CREATE INDEX idx_admission_publication_authorships_scope
  ON public.admission_publication_authorships (tenant_id, organization_id, kind);

ALTER TABLE public.admission_publication_authorships ENABLE ROW LEVEL SECURITY;
CREATE POLICY admission_publication_authorships_deny_direct
  ON public.admission_publication_authorships
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_publication_authorships FROM PUBLIC, anon, authenticated;

CREATE TRIGGER admission_publication_authorship_history
  BEFORE UPDATE OR DELETE ON public.admission_publication_authorships
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_history_guard();
CREATE TRIGGER admission_publication_authorship_truncate
  BEFORE TRUNCATE ON public.admission_publication_authorships
  FOR EACH STATEMENT EXECUTE FUNCTION public.admission_publication_history_guard();

-- The values are rebuilt from the version row, so a record for other values
-- never stands in. Runs after the publication guard, which holds the school lock.
CREATE FUNCTION public.admission_publication_authorship_guard() RETURNS trigger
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
  IF NOT EXISTS (SELECT 1 FROM public.admission_publication_authorships a
      WHERE a.tenant_id = NEW.tenant_id AND a.organization_id = NEW.organization_id
        AND a.kind = publication_kind
        AND a.deadline_policy_ref IS NOT DISTINCT FROM published_deadline_policy_ref
        AND a.terms_version IS NOT DISTINCT FROM published_terms_version
        AND a.allowed_evidence_purposes IS NOT DISTINCT FROM published_purposes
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
        AND a.allowed_evidence_purposes IS NOT DISTINCT FROM published_purposes
        AND a.programme_id IS NOT DISTINCT FROM published_programme_id
        AND a.period_id IS NOT DISTINCT FROM published_period_id
        AND a.capacity IS NOT DISTINCT FROM published_capacity
        AND a.authored_by = NEW.signed_by) THEN
    RAISE EXCEPTION 'admission publication author cannot publish own values';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.admission_publication_authorship_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER admission_policy_value_authorship BEFORE INSERT ON public.admission_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_authorship_guard();
CREATE TRIGGER admission_expiry_value_authorship BEFORE INSERT ON public.admission_expiry_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_authorship_guard();
CREATE TRIGGER admission_capacity_value_authorship BEFORE INSERT ON public.admission_capacity_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_authorship_guard();
COMMIT;
